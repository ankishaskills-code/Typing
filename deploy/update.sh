#!/usr/bin/env bash
# Pull the latest code from GitHub, rebuild, apply new database migrations and restart. Run as root:
#   sudo bash deploy/update.sh
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"
git pull --ff-only
npm ci
npm run build
npm run db:migrate
pm2 reload typing-tutor
echo "Updated and restarted."
