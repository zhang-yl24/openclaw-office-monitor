#!/bin/zsh
set -euo pipefail
cd /Users/zhangyl/Projects/openclaw-office-monitor
mkdir -p logs
exec /usr/local/bin/node server.js >> logs/launchd.stdout.log 2>> logs/launchd.stderr.log
