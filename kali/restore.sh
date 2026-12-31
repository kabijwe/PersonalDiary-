#!/bin/bash
# Mero Diary: brings everything back from a copy made by the admin page (Google Drive, .enc).
#   sudo bash restore.sh FILE.enc
set -euo pipefail
say() { printf '\n%s\n' "$1"; }; stop() { say "रोकियो: $1"; exit 1; }
[ "$(id -u)" = 0 ] || stop "sudo सहित चलाउनुहोस्: sudo bash $0 FILE.enc"
F="${1:-}"; [ -s "$F" ] || stop "ब्याकअपको file दिनुहोस्: sudo bash $0 FILE.enc"; F=$(realpath "$F")
[ -r /etc/merodiary.conf ] || stop "यो computer मा Mero Diary राखिएको छैन। पहिले kali/setup.sh चलाउनुहोस्।"
. /etc/merodiary.conf; . /etc/merodiary.env
read -rsp "ब्याकअपको साँचो (देखिँदैन): " KEY; echo; KEY=$(printf %s "$KEY" | tr -d '[:space:]'); [ -n "$KEY" ] || stop "साँचो खाली छ।"
T=$(mktemp -d "$APP/backups/.restore.XXXXXX"); chmod 700 "$T"; HELD=""
end() { rm -rf -- "$T"; [ -z "$HELD" ] || { rm -f /etc/merodiary.hold; systemctl start merodiary; }; }; trap end EXIT
export KEY; openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:KEY -in "$F" 2>/dev/null | tar -x --no-same-owner -C "$T" 2>/dev/null || stop "साँचो मिलेन वा file बिग्रिएको छ। केही फेरिएको छैन।"; unset KEY
[ -s "$T/database.dump" ] || stop "file मा डाटाबेस छैन। केही फेरिएको छैन।"
pg_restore -l "$T/database.dump" > /dev/null || stop "डाटाबेसको प्रति पढिएन। केही फेरिएको छैन।"
say "अहिलेको सबै डाटा हटेर यो ब्याकअपको डाटा बस्छ। अगाडि बढ्न YES लेख्नुहोस्।"; read -r A; [ "$A" = YES ] || stop "केही फेरिएको छैन।"
# the updater must not wake the server in the middle
[ -e /etc/merodiary.hold ] || touch /etc/merodiary.hold; HELD=1; systemctl stop merodiary
run() { (cd / && PGPASSWORD="$MERO_DB_PASSWORD" "$@"); }; C=(-h 127.0.0.1 -p "$MERO_DB_PORT" -U "$MERO_DB_USER")
OLD="$APP/backups/before-restore-$(date +%Y%m%d-%H%M%S)"; run pg_dump -w -Fc "${C[@]}" -f "$OLD.dump" "$DB"; chmod 600 "$OLD.dump"; say "अहिलेको प्रति: $OLD.dump"
run pg_restore -w --clean --if-exists --no-owner --no-privileges --single-transaction --exit-on-error "${C[@]}" -d "$DB" "$T/database.dump" || stop "डाटाबेस फर्काउन सकिएन, पुरानै डाटा जस्ताको तस्तै छ।"
if [ -d "$T/uploads" ]; then cp -a "$T/uploads/." "$APP/uploads/"; fi; chown -R merodiary: "$APP/uploads"
say "फर्कियो। सर्भर चल्दै छ।"
