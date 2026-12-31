#!/bin/bash
# Mero Diary: a lasting HTTPS address that anyone can open, through Tailscale Funnel.
#   sudo bash kali/link.sh          open it        sudo bash kali/link.sh off     close it
# Only the diary is opened. Addresses already in use on this machine are left as they are.
set -euo pipefail; [ "$(id -u)" = 0 ] || { echo "sudo चाहिन्छ"; exit 1; }
. /etc/merodiary.conf; KEEP=/etc/merodiary.link
command -v tailscale >/dev/null || { echo "Tailscale छैन।"; exit 1; }
if [ "${1:-}" = off ]; then [ -s "$KEEP" ] || { echo "लिङ्क खुला छैन।"; exit 0; }; tailscale funnel --https="$(cat "$KEEP")" off; rm -f "$KEEP" /etc/merodiary.url; echo "लिङ्क बन्द भयो।"; exit 0; fi
curl -fsS -m 5 -o /dev/null "http://127.0.0.1:$PORT/" || { echo "डायरी चलेको छैन। पहिले: sudo bash kali/setup.sh"; exit 1; }
used=$(tailscale serve status --json 2>/dev/null || echo '{}'); at=$(cat "$KEEP" 2>/dev/null || true)
if [ -z "$at" ]; then for p in 8443 10000; do
  printf '%s' "$used" | python3 -c 'import json,sys; d=json.load(sys.stdin) or {}; sys.exit(sys.argv[1] in (d.get("TCP") or {}))' "$p" && { at=$p; break; }
done; fi
[ -n "$at" ] || { echo "8443 र 10000 दुवै अरू कामले चलाइरहेका छन्।"; exit 1; }
echo "Tailscale ले अनुमति मागे देखाएको लिङ्क खोलेर Enable थिच्नुहोस्।"
tailscale funnel --bg --https="$at" "http://127.0.0.1:$PORT"; echo "$at" > "$KEEP"
name=$(tailscale status --json | python3 -c 'import json,sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))')
printf 'https://%s:%s\n' "$name" "$at" > /etc/merodiary.url; chmod 644 /etc/merodiary.url
printf '\n════════════════════════════════════════\nलिङ्क:  https://%s:%s\n════════════════════════════════════════\nयो लिङ्क फेरिँदैन। पाएको जोसुकैले खोल्न सक्छ।\nबन्द गर्न: sudo bash %s/kali/link.sh off\n' "$name" "$at" "$APP"
