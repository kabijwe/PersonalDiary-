#!/bin/sh
# Mero Diary: अरूको फोनमा चेतावनीबिना खुल्ने HTTPS लिङ्क (Cloudflare को निःशुल्क सुरुङ)।
#   sh naya.sh test link     नयाँ संस्करण, सर्भर र लिङ्क एकैचोटि
#   sh link.sh               सर्भर चलिरहेकै बेला, अर्को Termux session मा
# लिङ्क हरेक पटक नयाँ बन्छ; Ctrl + C थिचेपछि बन्द हुन्छ।
port=${MERO_PORT:-8080}; log="${TMPDIR:-/tmp}/mero-link.$$"
command -v cloudflared >/dev/null 2>&1 || { echo "लिङ्क बनाउने साधन राख्दै…"; pkg install -y cloudflared || { echo "cloudflared राख्न सकिएन। इन्टरनेट हेरेर फेरि प्रयास गर्नुहोस्।"; exit 1; }; }
n=0; until curl -s -o /dev/null "http://127.0.0.1:$port/"; do n=$((n + 1)); [ $n -gt 30 ] && { echo "सर्भर चलेको छैन। पहिले: sh naya.sh test"; exit 1; }; sleep 1; done
cloudflared tunnel --no-autoupdate --protocol http2 --url "http://127.0.0.1:$port" >"$log" 2>&1 & pid=$!
trap 'kill $pid 2>/dev/null; rm -f "$log"' EXIT; trap 'exit 0' INT TERM HUP
n=0; url=
while [ -z "$url" ]; do
  url=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$log" | grep -v '//api\.' | head -n 1); n=$((n + 1))
  if [ -z "$url" ]; then { [ $n -gt 60 ] || ! kill -0 $pid 2>/dev/null; } && { echo "लिङ्क बनेन:"; tail -n 5 "$log"; exit 1; }; sleep 1; fi
done
n=0; until grep -q "Registered tunnel connection" "$log" || [ $n -gt 20 ]; do n=$((n + 1)); sleep 1; done
echo; echo "════════════════════════════════════════"; echo "अरूलाई पठाउने लिङ्क:"; echo; echo "  $url"; echo; echo "लिङ्क पाएको जोसुकैले खोल्न सक्छ, चिनेकालाई मात्र पठाउनुहोस्।"; echo "यो Termux खुला रहुन्जेल मात्र चल्छ।"; echo "════════════════════════════════════════"
command -v termux-clipboard-set >/dev/null 2>&1 && (timeout 5 termux-clipboard-set "$url" 2>/dev/null && echo "लिङ्क कपी भयो।")
# सर्भर बन्द भए लिङ्क पनि बन्द
miss=0; while kill -0 $pid 2>/dev/null && [ $miss -lt 3 ]; do sleep 4; curl -s -m 5 -o /dev/null "http://127.0.0.1:$port/manifest.webmanifest" && miss=0 || miss=$((miss + 1)); done; echo "लिङ्क बन्द भयो।"
