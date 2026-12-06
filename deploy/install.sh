#!/usr/bin/env bash
# One-time installer for an Ubuntu/Debian VPS (run as root from inside the cloned repository):
#   sudo bash deploy/install.sh typing.ankisha.in you@example.com
# Installs Node.js 20, MariaDB, Nginx, PM2 and a free Let's Encrypt certificate, creates the database,
# writes .env with random secrets, builds the app and keeps it running on 127.0.0.1:$PORT.
# Other sites on the server are left alone: it only adds its own Nginx site file and PM2 process.
set -euo pipefail

DOMAIN="${1:-typing.ankisha.in}"
EMAIL="${2:-}"
PORT="${PORT:-3100}"
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME="typing-tutor"
DB_NAME="typing_tutor"
DB_USER="typing_tutor"

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Run as root: sudo bash deploy/install.sh $DOMAIN"
[ -f "$APP_DIR/package.json" ] || die "Run this from the cloned repository (package.json not found in $APP_DIR)"
command -v apt-get >/dev/null || die "This script supports Ubuntu/Debian only."
[ -d /usr/local/cpanel ] && die "cPanel server detected. Use the cPanel 'Setup Node.js App' steps in deploy/DEPLOY.md instead."
if ss -ltnp 2>/dev/null | grep -E ':80 ' | grep -qvE 'nginx'; then
  die "Port 80 is used by another web server (Apache?). See deploy/DEPLOY.md, section 'Apache already installed'."
fi
if ss -ltn 2>/dev/null | grep -q ":$PORT "; then
  die "Port $PORT is already in use. Re-run with another port, e.g.: PORT=3200 sudo -E bash deploy/install.sh $DOMAIN"
fi

say "Installing system packages (nginx, mariadb, git, certbot)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl git nginx mariadb-server certbot python3-certbot-nginx ca-certificates
systemctl enable --now mariadb nginx

NODE_MAJOR=$(node -v 2>/dev/null | sed -E 's/^v([0-9]+).*/\1/' || echo 0)
if [ "${NODE_MAJOR:-0}" -lt 20 ]; then
  say "Installing Node.js 20"
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
command -v pm2 >/dev/null || npm install -g pm2

cd "$APP_DIR"
ADMIN_PASSWORD_NOTE=""
if [ ! -f .env ]; then
  say "Creating database and .env with random secrets"
  DB_PASS=$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 24)
  JWT=$(openssl rand -base64 48 | tr -d '\n')
  ADMIN_PASS="Adm$(openssl rand -base64 12 | tr -dc 'A-Za-z0-9' | head -c 10)9"
  mysql -uroot <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
FLUSH PRIVILEGES;
SQL
  umask 077
  cat > .env <<ENV
NODE_ENV=production
PORT=$PORT
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=$DB_USER
DB_PASSWORD=$DB_PASS
DB_NAME=$DB_NAME
JWT_SECRET=$JWT
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_PASSWORD=$ADMIN_PASS
SEED_DEMO_DATA=false
ENV
  ADMIN_PASSWORD_NOTE="Admin login:  username: admin   password: $ADMIN_PASS   (change it after first login)"
else
  say ".env already exists — keeping it"
fi

say "Installing dependencies and building (takes a few minutes)"
npm ci
npm run build
npm run db:setup

say "Starting the app with PM2 on 127.0.0.1:$PORT"
pm2 delete "$APP_NAME" >/dev/null 2>&1 || true
PORT="$PORT" pm2 start npm --name "$APP_NAME" --cwd "$APP_DIR" -- run start:prod
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null || true

say "Configuring Nginx for $DOMAIN"
sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__PORT__/$PORT/g" "$APP_DIR/deploy/nginx.conf" > "/etc/nginx/sites-available/$DOMAIN"
ln -sf "/etc/nginx/sites-available/$DOMAIN" "/etc/nginx/sites-enabled/$DOMAIN"
nginx -t
systemctl reload nginx

if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 'Nginx Full' || true
fi

say "Getting a free SSL certificate (https)"
if [ -n "$EMAIL" ]; then CERT_MAIL=(-m "$EMAIL"); else CERT_MAIL=(--register-unsafely-without-email); fi
if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --redirect "${CERT_MAIL[@]}"; then
  URL="https://$DOMAIN"
else
  URL="http://$DOMAIN"
  echo "SSL failed (is the DNS A record of $DOMAIN pointing to this server?). Re-run later:  certbot --nginx -d $DOMAIN"
fi

say "Done!  Open $URL"
[ -n "$ADMIN_PASSWORD_NOTE" ] && echo "$ADMIN_PASSWORD_NOTE"
echo "Logs: pm2 logs $APP_NAME     Update later: sudo bash deploy/update.sh"
