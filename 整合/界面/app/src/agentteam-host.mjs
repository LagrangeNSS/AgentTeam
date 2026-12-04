// Starts AgentTeam instead of DeepSeek Harness and reports the same ready IPC
// the Electron shell already waits for.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

const send = (message) => new Promise((resolve, reject) => {
  if (!process.connected || process.send === undefined) { resolve(); return }
  process.send(message, (error) => { if (error === null) resolve(); else reject(error) })
})

export function agentTeamRoot() {
  if (process.env.AT_ROOT) return process.env.AT_ROOT
  return join(here, '..', '..', '..', 'AgentTeam')
}

function readPort(root) {
  const fromEnv = Number(process.env.AT_PORT || '')
  if (Number.isInteger(fromEnv) && fromEnv > 0) return fromEnv
  try {
    const text = readFileSync(join(root, '配置', '配置.yaml'), 'utf8')
    const web = text.split(/\n(?=\S)/).find((block) => block.startsWith('web:'))
    const match = /port:\s*(\d+)/.exec(web || '')
    if (match) return Number(match[1])
  } catch { /* default */ }
  return 8848
}

function pythonOf(root) {
  if (process.env.WDA_PYTHON && existsSync(process.env.WDA_PYTHON)) return process.env.WDA_PYTHON
  const venv = join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
  if (existsSync(venv)) return venv
  return process.platform === 'win32' ? 'python' : 'python3'
}

async function probe(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/status`)
    return response.ok
  } catch {
    return false
  }
}

function killTree(child) {
  if (!child?.pid) return
  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
    return
  }
  child.kill('SIGTERM')
}

export async function startAgentTeamHost() {
  const root = agentTeamRoot()
  const entry = join(root, '启动.py')
  if (!existsSync(entry)) throw new Error(`找不到 AgentTeam 启动入口：${entry}`)
  const port = readPort(root)
  let child
  let stopping = false
  const already = await probe(port)
  if (!already) {
    child = spawn(pythonOf(root), [entry, '--server', '--no-desktop-launcher'], {
      cwd: root,
      env: {
        ...process.env,
        WDA_BOOTSTRAPPED: '1',
        WDA_SHELL: 'ds-bot',
        WDA_SHELL_DIR: join(here, '..', '..'),
        WDA_SHELL_DIST: join(here, '..', 'ui', 'dist'),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { process.stdout.write(chunk) })
    child.stderr.on('data', (chunk) => { process.stderr.write(chunk) })
    const ready = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`AgentTeam 在 ${port} 端口没有起来`)), 180000)
      const tick = async () => {
        if (await probe(port)) { clearInterval(poll); clearTimeout(timer); resolve() }
      }
      const poll = setInterval(() => { void tick() }, 400)
      child.once('exit', (code) => {
        clearInterval(poll)
        clearTimeout(timer)
        void probe(port).then((up) => {
          if (up) resolve()
          else reject(new Error(`AgentTeam 退出了（${code}）`))
        })
      })
      child.once('error', (error) => { clearInterval(poll); clearTimeout(timer); reject(error) })
    })
    void ready
  }
  const url = `http://127.0.0.1:${port}/`
  await send({ type: 'ready', url, injections: [] })
  if (child) {
    child.on('exit', (code) => {
      if (stopping) return
      void send({ type: 'fatal', message: `AgentTeam 退出了（${code}）`, diagnostic: '' })
    })
  }
  await new Promise((resolve) => {
    const stop = () => {
      if (stopping) return
      stopping = true
      if (child) killTree(child)
      resolve()
    }
    process.on('message', (message) => { if (message?.type === 'shutdown') stop() })
    process.once('disconnect', stop)
  })
  await send({ type: 'shutdown-complete' })
}
