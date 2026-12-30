#!/bin/bash
# Mero Diary: the password of the admin page.   sudo bash kali/admin.sh
set -euo pipefail; [ "$(id -u)" = 0 ] || { echo "sudo चाहिन्छ"; exit 1; }
. /etc/merodiary.conf; cd "$APP"
exec runuser -u merodiary -- env MERO_PORT="$PORT" MERO_DB_HOST=/var/run/postgresql MERO_DB_PORT="$PGP" MERO_DB_USER=merodiary MERO_DB_NAME="$DB" PYTHONDONTWRITEBYTECODE=1 python3 server.py admin
