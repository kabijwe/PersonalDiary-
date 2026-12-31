#!/bin/bash
# Mero Diary: the password of the admin page.   sudo bash kali/admin.sh
set -euo pipefail; [ "$(id -u)" = 0 ] || { echo "sudo चाहिन्छ"; exit 1; }
. /etc/merodiary.conf; cd "$APP"
set -a; . /etc/merodiary.env; set +a
exec runuser -u merodiary -- env MERO_PORT="$PORT" PYTHONDONTWRITEBYTECODE=1 python3 server.py admin
