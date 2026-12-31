#!/bin/bash
# Mero Diary: brings the newest main to the live server. If the new one does not come up, the old one goes back.
#   merodiary-update          look for a new version (a timer does this every 3 minutes)
#   merodiary-update copy     only a copy of the database
set -euo pipefail
. /etc/merodiary.conf; . /etc/merodiary.env; BAD=/var/lib/merodiary/bad-version; HOLD=/etc/merodiary.hold
exec 9>/run/merodiary-update.lock; flock -n 9 || exit 0
copy() {
  local tmp="$APP/backups/.daily" name; name="$APP/backups/$1-$(date +%Y%m%d-%H%M%S).dump"
  (cd / && PGPASSWORD="$MERO_DB_PASSWORD" runuser -u merodiary -- pg_dump -w -Fc -h 127.0.0.1 -p "$MERO_DB_PORT" -U "$MERO_DB_USER" -f "$tmp" "$DB") && mv "$tmp" "$name" && chmod 600 "$name"
  ls -1t "$APP/backups/$1"-*.dump | tail -n +"$2" | xargs -r rm --
}
up() { local n=0; until curl -fsS -m 5 -o /dev/null "http://127.0.0.1:$PORT/api/notice" 2>/dev/null; do n=$((n + 1)); [ $n -lt 30 ] || return 1; sleep 1; done; }
[ "${1:-}" != copy ] || { copy daily 15; exit 0; }
[ ! -e "$HOLD" ] || exit 0
cd "$APP"; git fetch -q origin main; old=$(git rev-parse HEAD); new=$(git rev-parse origin/main)
[ "$old" != "$new" ] && [ "$(cat "$BAD" 2>/dev/null || true)" != "$new" ] || exit 0
git merge-base --is-ancestor "$old" "$new" || { echo "main को इतिहास फेरिएको छ, आफैँ राखिएन।"; exit 1; }
if git diff --name-only "$old" "$new" | grep -q '\.py$'; then
  copy update 6; git reset -q --hard "$new"; systemctl restart merodiary 9>&-; sleep 2
  if ! up; then git reset -q --hard "$old"; echo "$new" > "$BAD"; systemctl restart merodiary 9>&-; echo "नयाँ ${new:0:7} उठेन, पुरानै ${old:0:7} फर्काइयो।"; exit 1; fi
else git reset -q --hard "$new"; fi
echo "नयाँ संस्करण चल्यो: $(git log -1 --format='%h %s')"
