#!/usr/bin/env python
"""打开 DS-Bot 原界面，后面跑 AgentTeam。

在这个目录双击或执行：

    python 打开界面.py
"""

from __future__ import annotations

import os
import subprocess
import sys
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
AGENT = ROOT / "AgentTeam"
UI = ROOT / "DS-Bot" / "app" / "ui" / "dist" / "index.html"
LAUNCH = AGENT / "启动.py"


def main() -> int:
    if not LAUNCH.is_file():
        print(f"找不到 AgentTeam：{LAUNCH}")
        return 1
    if not UI.is_file():
        print(f"找不到已经构建的 DS-Bot 界面：{UI}")
        print("先在 DS-Bot/app 里用 Vite 构建 ui/dist。")
        return 1
    env = os.environ.copy()
    env["WDA_BOOTSTRAPPED"] = "1"
    env["WDA_SHELL"] = "ds-bot"
    env["WDA_SHELL_DIR"] = str(ROOT / "DS-Bot")
    env["WDA_SHELL_DIST"] = str(UI.parent)
    webbrowser.open("http://127.0.0.1:8848/")
    return subprocess.call(
        [sys.executable, str(LAUNCH), "--server", "--no-desktop-launcher"],
        cwd=str(AGENT),
        env=env,
    )


if __name__ == "__main__":
    raise SystemExit(main())
