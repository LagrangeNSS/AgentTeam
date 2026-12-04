#!/usr/bin/env python
"""整合后的入口：AgentTeam 内核 + DS-Bot 界面。

    python 启动.py
"""

from __future__ import annotations

import os
import subprocess
import sys
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
KERNEL = ROOT / "内核"
UI = ROOT / "界面" / "app" / "ui" / "dist" / "index.html"
LAUNCH = KERNEL / "启动.py"


def main() -> int:
    if not LAUNCH.is_file():
        print(f"找不到内核：{LAUNCH}")
        return 1
    if not UI.is_file():
        print(f"找不到界面：{UI}")
        return 1
    env = os.environ.copy()
    env["WDA_BOOTSTRAPPED"] = "1"
    env["WDA_SHELL"] = "ds-bot"
    env["WDA_SHELL_DIR"] = str(ROOT / "界面")
    env["WDA_SHELL_DIST"] = str(UI.parent)
    webbrowser.open("http://127.0.0.1:8848/")
    return subprocess.call(
        [sys.executable, str(LAUNCH), "--server", "--no-desktop-launcher"],
        cwd=str(KERNEL),
        env=env,
    )


if __name__ == "__main__":
    raise SystemExit(main())
