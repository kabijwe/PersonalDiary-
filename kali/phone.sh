#!/bin/bash
# Mero Diary: puts the edition that reads bank SMS on your own phone, over a USB cable or WiFi.
#   bash phone.sh
set -euo pipefail
stop() { printf '\nरोकियो: %s\n' "$1"; exit 1; }
command -v adb >/dev/null || stop "adb छैन। चलाउनुहोस्: sudo apt install adb"
echo "फोनमा: Settings → About phone → Build number ७ पटक थिच्नुहोस्, अनि Developer options खोल्नुहोस्।"
echo "केबलले: USB debugging खोल्नुहोस्, केबल जोडेर Allow थिच्नुहोस्।"
echo "WiFi ले: Wireless debugging खोल्नुहोस् (फोन र यो computer एउटै WiFi मा)।"
adb start-server >/dev/null 2>&1; S=""
list() { S=$(adb devices | awk -F'\t' 'NR>1 && $2=="device"{print $1; exit}'); }      # one phone may stand there twice over WiFi: the first is taken
for _ in 1 2 3 4 5; do list; [ -n "$S" ] && break; sleep 2; done
if [ -z "$S" ]; then
  adb disconnect >/dev/null 2>&1 || true
  read -rp "WiFi ले जोड्ने भए Wireless debugging मा देखिने IP:port लेख्नुहोस् (केबल भए Enter): " A || A=""
  if [ -n "$A" ] && ! adb connect "$A" | grep -q "^connected"; then
    echo "पहिले चिनाउनुपर्छ। फोनमा “Pair device with pairing code” थिच्नुहोस्।"
    read -rp "त्यो बक्सको IP:port: " P; read -rp "६ अङ्कको कोड: " C; adb pair "$P" "$C" || stop "चिनाउन सकिएन। नयाँ कोड लिएर फेरि चलाउनुहोस्।"
    read -rp "बक्स बन्द गर्नुहोस्। मुख्य पानाको IP:port: " A; adb connect "$A" || true
  fi
  for _ in $(seq 30); do list; [ -n "$S" ] && break; sleep 2; done
fi
[ -n "$S" ] || stop "फोन भेटिएन। Wireless debugging बन्द गरेर फेरि खोल्नुहोस्, वा केबल जोड्नुहोस्।"
T=$(mktemp -d); trap 'rm -rf -- "$T"' EXIT
echo "नयाँ एप ल्याउँदै…"; curl -fL --proto '=https' --progress-bar -o "$T/MeroDiary-sms.apk" https://github.com/kabijwe/PersonalDiary-/releases/latest/download/MeroDiary-sms.apk || stop "एप ल्याउन सकिएन, इन्टरनेट हेर्नुहोस्।"
adb -s "$S" install -r "$T/MeroDiary-sms.apk" || stop "फोनले लिएन। माथिको अन्तिम लाइन हेर्नुहोस्। पुरानो एप नहटाउनुहोस्, हटाए डायरी मेटिन्छ।"
printf '\nतयार। भएको डायरी जस्ताको तस्तै छ।\nएप → खर्च → SMS → “अनुमति दिनुहोस् र सबै खर्च लेख्नुहोस्” थिच्नुहोस्।\nअन्त्यमा debugging बन्द गर्नुहोस्।\n'
