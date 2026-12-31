#!/bin/bash
# Mero Diary: the live server on Kali/Debian. Safe to run again.
#   sudo bash kali/setup.sh
# It makes its own system user, its own database (merodiary_live) and its own folder (/opt/merodiary).
# Other programs, their databases and any older copy of the diary on this machine are not touched.
set -euo pipefail
REPO=${MERO_REPO:-https://github.com/kabijwe/PersonalDiary-.git}; APP=/opt/merodiary; WHO=merodiary; DB=merodiary_live; ROLE=merodiary_live; PORT=${MERO_PORT:-8090}
say() { printf '\n%s\n' "$*"; }; stop() { say "रोकियो: $*"; exit 1; }
[ "$(id -u)" = 0 ] || stop "sudo चाहिन्छ:  sudo bash kali/setup.sh"

say "१. चाहिने साधन"
need=(); command -v git >/dev/null || need+=(git); command -v python3 >/dev/null || need+=(python3); command -v curl >/dev/null || need+=(curl); command -v pg_lsclusters >/dev/null || need+=(postgresql)
if [ ${#need[@]} -gt 0 ]; then apt-get update -q && apt-get install -y "${need[@]}"; fi
python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' || stop "Python 3.9 वा नयाँ चाहिन्छ।"

say "२. डाटाबेस"
online() { pg_lsclusters -h | awk '$4 ~ /^online/ {print $3; exit}'; }
PGP=$(online); if [ -z "$PGP" ]; then systemctl start postgresql; sleep 3; PGP=$(online); fi
[ -n "$PGP" ] || stop "PostgreSQL चलेको छैन। हेर्नुहोस्: pg_lsclusters"
id "$WHO" >/dev/null 2>&1 || useradd --system --home-dir /var/lib/merodiary --shell /usr/sbin/nologin "$WHO"
pg() { (cd / && runuser -u postgres -- psql -p "$PGP" -v ON_ERROR_STOP=1 -Atqc "$1"); }
# A database user of its own with a made-up password, over 127.0.0.1: works however this machine lets local programs in,
# and a "merodiary" user or database that an older diary may have here is left as it is.
SECRET=/etc/merodiary.env
[ -s "$SECRET" ] || (umask 077; printf 'MERO_DB_HOST=127.0.0.1\nMERO_DB_PORT=%s\nMERO_DB_USER=%s\nMERO_DB_PASSWORD=%s\nMERO_DB_NAME=%s\n' "$PGP" "$ROLE" "$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')" "$DB" > "$SECRET")
sed -i "s/^MERO_DB_PORT=.*/MERO_DB_PORT=$PGP/" "$SECRET"; . "$SECRET"
[ "$(pg "SELECT 1 FROM pg_roles WHERE rolname='$ROLE'")" = 1 ] || pg "CREATE ROLE $ROLE LOGIN"
printf "ALTER ROLE %s PASSWORD '%s';\n" "$ROLE" "$MERO_DB_PASSWORD" | (cd / && runuser -u postgres -- psql -p "$PGP" -v ON_ERROR_STOP=1 -q)   # through a pipe, so it never shows in the list of programs
[ "$(pg "SELECT 1 FROM pg_database WHERE datname='$DB'")" = 1 ] || pg "CREATE DATABASE $DB OWNER $ROLE"
if [ "$(pg "SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='$DB'")" != "$ROLE" ]; then
  # an earlier try of this script made it for another user; it is only taken over while it is still empty
  [ "$(cd / && runuser -u postgres -- psql -p "$PGP" -d "$DB" -Atqc "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public'")" = 0 ] || stop "$DB मा पहिल्यै अरूको डाटा छ, त्यसैले छोइएन।"
  pg "ALTER DATABASE $DB OWNER TO $ROLE"
fi
(cd / && PGPASSWORD="$MERO_DB_PASSWORD" psql -w -h 127.0.0.1 -p "$PGP" -U "$ROLE" -d "$DB" -Atqc 'SELECT 1' >/dev/null) || stop "डाटाबेस खुलेन। माथिको error पठाउनुहोस्।"

say "३. एप"
if [ -d "$APP/.git" ]; then git -C "$APP" fetch -q origin main && git -C "$APP" merge -q --ff-only origin/main
elif [ -e "$APP" ]; then stop "$APP पहिल्यै छ, तर Mero Diary होइन।"
else git clone -q --branch main "$REPO" "$APP"; fi
for d in uploads logs backups; do install -d -m 700 -o "$WHO" -g "$WHO" "$APP/$d"; done
if ! systemctl is-active -q merodiary && ss -ltnH "sport = :$PORT" | grep -q .; then stop "port $PORT अर्को program ले चलाइरहेको छ। अर्को छान्नुहोस्:  sudo MERO_PORT=8095 bash kali/setup.sh"; fi

say "४. आफैँ चल्ने सेवा र आफैँ आउने नयाँ संस्करण"
cat > /etc/systemd/system/merodiary.service <<U
[Unit]
Description=Mero Diary
After=network-online.target postgresql.service
Wants=network-online.target
[Service]
User=$WHO
WorkingDirectory=$APP
ExecStart=/usr/bin/python3 -u $APP/server.py
Environment=MERO_HOST=127.0.0.1 MERO_PORT=$PORT MERO_HTTPS=0 PYTHONDONTWRITEBYTECODE=1
EnvironmentFile=$SECRET
Environment=GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0=$APP
Restart=always
RestartSec=3
StateDirectory=merodiary
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
CapabilityBoundingSet=
ReadWritePaths=$APP/uploads $APP/logs $APP/backups
LimitNOFILE=65536
[Install]
WantedBy=multi-user.target
U
install -m 755 "$APP/kali/update.sh" /usr/local/sbin/merodiary-update
printf 'APP=%s\nPORT=%s\nDB=%s\nPGP=%s\n' "$APP" "$PORT" "$DB" "$PGP" > /etc/merodiary.conf
printf '[Unit]\nDescription=Mero Diary: the newest version from main\n[Service]\nType=oneshot\nExecStart=/usr/local/sbin/merodiary-update\n' > /etc/systemd/system/merodiary-update.service
printf '[Unit]\nDescription=Mero Diary: look for a new version\n[Timer]\nOnBootSec=2min\nOnUnitActiveSec=3min\n[Install]\nWantedBy=timers.target\n' > /etc/systemd/system/merodiary-update.timer
printf '[Unit]\nDescription=Mero Diary: daily copy\n[Service]\nType=oneshot\nExecStart=/usr/local/sbin/merodiary-update copy\n' > /etc/systemd/system/merodiary-copy.service
printf '[Unit]\nDescription=Mero Diary: daily copy\n[Timer]\nOnCalendar=*-*-* 02:30\nPersistent=true\n[Install]\nWantedBy=timers.target\n' > /etc/systemd/system/merodiary-copy.timer
systemctl daemon-reload; systemctl enable -q merodiary merodiary-update.timer merodiary-copy.timer; systemctl restart merodiary; systemctl start merodiary-update.timer merodiary-copy.timer
n=0; until curl -fsS -m 5 -o /dev/null "http://127.0.0.1:$PORT/" 2>/dev/null; do n=$((n + 1)); [ $n -lt 30 ] || { journalctl -u merodiary -n 20 --no-pager; stop "सर्भर उठेन।"; }; sleep 1; done
say "तयार। संस्करण $(sed -n 's/.*mero-version" content="\([0-9]*\)".*/\1/p' "$APP/index.html") यो computer मा चल्दै छ: http://localhost:$PORT
main मा नयाँ आएको ३ मिनेटभित्र आफैँ चल्छ।

अब दुई कुरा:
  sudo bash $APP/kali/admin.sh     admin को पासवर्ड राख्ने (अनि http://localhost:$PORT/admin)
  sudo bash $APP/kali/link.sh      अरूले खोल्ने HTTPS लिङ्क बनाउने"
