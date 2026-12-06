#!/usr/bin/env bash
# One-time installer for an Ubuntu/Debian VPS (run as root from inside the cloned repository):
#   sudo bash deploy/install.sh typing.ankisha.in you@example.com
# Installs what is missing (Node.js 20, PM2, certbot; MariaDB and Nginx only if no database/web server exists), creates the database,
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
for d in /usr/local/cpanel /usr/local/psa /usr/local/hestia /usr/local/CyberCP /www/server/panel /usr/local/directadmin; do
  [ -d "$d" ] && die "A hosting control panel is installed ($d). Add the site from the panel instead (see deploy/DEPLOY.md) so the panel does not overwrite manual changes."
done
# Use the web server that is already running; install Nginx only if port 80 is free.
LISTEN80=$(ss -ltnp 2>/dev/null | grep -E ':80 ' || true)
if echo "$LISTEN80" | grep -q nginx; then WEB=nginx
elif echo "$LISTEN80" | grep -qE 'apache2|httpd'; then WEB=apache
elif [ -n "$LISTEN80" ]; then die "Port 80 is used by an unknown program: $LISTEN80"
else WEB=nginx; fi
if ss -ltn 2>/dev/null | grep -q ":$PORT "; then
  die "Port $PORT is already in use. Re-run with another port, e.g.: PORT=3200 sudo -E bash deploy/install.sh $DOMAIN"
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
PKGS=(curl git ca-certificates openssl)
# don't reinstall/upgrade a web server or certbot that is already there (other sites depend on them)
[ "$WEB" = nginx ] && ! command -v nginx >/dev/null && PKGS+=(nginx)
if ! command -v certbot >/dev/null; then
  PKGS+=(certbot "python3-certbot-$WEB")
elif ! certbot plugins 2>/dev/null | grep -q "^\* $WEB"; then
  PKGS+=("python3-certbot-$WEB")
fi
if command -v mysqld >/dev/null || command -v mariadbd >/dev/null || systemctl list-unit-files 2>/dev/null | grep -qE '^(mysql|mariadb)\.service'; then
  say "Existing MySQL/MariaDB found — using it (not installing another one)"
else
  PKGS+=(mariadb-server)
fi
say "Installing packages: ${PKGS[*]}"
apt-get install -y -o Dpkg::Options::=--force-confold "${PKGS[@]}"
systemctl enable --now mariadb 2>/dev/null || systemctl enable --now mysql 2>/dev/null || true
[ "$WEB" = nginx ] && systemctl enable --now nginx

# root access to the database: socket auth, or ask for the existing root password
MYSQL=(mysql -uroot)
if ! "${MYSQL[@]}" -e "SELECT 1" >/dev/null 2>&1; then
  read -rsp "MySQL root password (existing database server): " MYSQL_ROOT_PW; echo
  MYSQL=(mysql -uroot "-p$MYSQL_ROOT_PW")
  "${MYSQL[@]}" -e "SELECT 1" >/dev/null || die "Could not log in to MySQL as root."
fi

if command -v node >/dev/null; then
  NV=$(node -v | sed 's/^v//'); NMAJ=${NV%%.*}; NMIN=$(echo "$NV" | cut -d. -f2)
  if [ "$NMAJ" -lt 18 ] || { [ "$NMAJ" -eq 18 ] && [ "$NMIN" -lt 18 ]; }; then
    die "Node.js $NV is installed and is too old (need 18.18+). Other apps may depend on it, so it is not changed automatically. Install nvm or upgrade Node, then re-run."
  fi
  say "Using existing Node.js $NV"
else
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
  "${MYSQL[@]}" <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
FLUSH PRIVILEGES;
SQL
  # connect over the local socket: MySQL 8 accounts (caching_sha2_password) need a secure transport
  DB_SOCKET=$("${MYSQL[@]}" -N -e "SELECT @@socket" 2>/dev/null)
  [ -S "$DB_SOCKET" ] || DB_SOCKET=""
  umask 077
  cat > .env <<ENV
NODE_ENV=production
PORT=$PORT
DB_HOST=127.0.0.1
DB_PORT=3306
${DB_SOCKET:+DB_SOCKET=$DB_SOCKET}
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

if [ -e "/etc/nginx/sites-enabled/$DOMAIN.conf" ] || [ -e "/etc/apache2/sites-enabled/$DOMAIN.conf" ]; then
  say "Web server config for $DOMAIN already exists — rewriting only that file"
fi
if [ "$WEB" = nginx ]; then
  say "Configuring Nginx for $DOMAIN (own file, other sites untouched)"
  NGX="$DOMAIN.conf"
  sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__PORT__/$PORT/g" "$APP_DIR/deploy/nginx.conf" > "/etc/nginx/sites-available/$NGX"
  ln -sf "/etc/nginx/sites-available/$NGX" "/etc/nginx/sites-enabled/$NGX"
  nginx -t || { rm -f "/etc/nginx/sites-enabled/$NGX"; die "Nginx config test failed — new site removed, other sites unchanged."; }
  systemctl reload nginx
else
  say "Configuring Apache for $DOMAIN (own file, other sites untouched)"
  a2enmod proxy proxy_http headers rewrite >/dev/null
  sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__PORT__/$PORT/g" "$APP_DIR/deploy/apache.conf" > "/etc/apache2/sites-available/$DOMAIN.conf"
  a2ensite "$DOMAIN.conf" >/dev/null
  apache2ctl configtest || { a2dissite "$DOMAIN.conf" >/dev/null; die "Apache config test failed — new site disabled, other sites unchanged."; }
  systemctl reload apache2
fi

if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp >/dev/null || true; ufw allow 443/tcp >/dev/null || true
fi

say "Getting a free SSL certificate for $DOMAIN only"
if [ -n "$EMAIL" ]; then CERT_MAIL=(-m "$EMAIL"); else CERT_MAIL=(--register-unsafely-without-email); fi
if certbot "--$WEB" -d "$DOMAIN" --non-interactive --agree-tos --redirect "${CERT_MAIL[@]}"; then
  URL="https://$DOMAIN"
else
  URL="http://$DOMAIN"
  echo "SSL failed (is the DNS A record of $DOMAIN pointing to this server?). Re-run later:  certbot --$WEB -d $DOMAIN"
fi

say "Done!  Open $URL"
[ -n "$ADMIN_PASSWORD_NOTE" ] && echo "$ADMIN_PASSWORD_NOTE"
echo "Logs: pm2 logs $APP_NAME     Update later: sudo bash deploy/update.sh"
