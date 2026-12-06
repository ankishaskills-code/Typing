#!/usr/bin/env bash
# Read-only check: shows what is already on the server. Changes nothing.
#   bash deploy/check.sh
echo "== OS";            . /etc/os-release 2>/dev/null && echo "$PRETTY_NAME" || uname -a
echo "== Control panel"; for d in /usr/local/cpanel /usr/local/psa /usr/local/hestia /usr/local/CyberCP /www/server/panel /usr/local/directadmin; do [ -d "$d" ] && echo "found: $d"; done; echo "(none listed = no panel found)"
echo "== Web server on port 80/443"; ss -ltnp 2>/dev/null | grep -E ':(80|443) ' || echo "nothing listening"
echo "== Nginx sites";   ls /etc/nginx/sites-enabled 2>/dev/null || echo "no nginx sites dir"
echo "== Apache sites";  ls /etc/apache2/sites-enabled 2>/dev/null || ls /etc/httpd/conf.d 2>/dev/null || echo "no apache sites dir"
echo "== Node.js";       node -v 2>/dev/null || echo "not installed"
echo "== PM2 apps";      pm2 list 2>/dev/null || echo "pm2 not installed"
echo "== Database";      (mysql --version || mariadb --version) 2>/dev/null || echo "not installed"
echo "== Port 3100";     ss -ltn 2>/dev/null | grep -q ':3100 ' && echo "IN USE" || echo "free"
echo "== Disk / RAM";    df -h / | tail -1; free -h | sed -n 2p
