#!/bin/bash
# Mero Diary: puts the edition that reads bank SMS on your own phone, over a USB cable.
#   bash phone.sh
set -euo pipefail
stop() { printf '\nरोकियो: %s\n' "$1"; exit 1; }
command -v adb >/dev/null || stop "adb छैन। चलाउनुहोस्: sudo apt install adb"
echo "फोनमा: Settings → About phone → Build number ७ पटक थिच्नुहोस्, अनि Developer options → USB debugging खोल्नुहोस्।"
echo "केबल जोडेर फोनमा “Allow USB debugging?” आए Allow थिच्नुहोस्।"
adb start-server >/dev/null 2>&1; n=0
until [ "$(adb devices | awk 'NR>1 && $2=="device"' | wc -l)" = 1 ]; do n=$((n + 1)); [ $n -lt 60 ] || stop "फोन भेटिएन, वा एकभन्दा बढी जोडिएको छ।"; sleep 2; done
T=$(mktemp -d); trap 'rm -rf -- "$T"' EXIT
echo "नयाँ एप ल्याउँदै…"; curl -fL --proto '=https' --progress-bar -o "$T/MeroDiary-sms.apk" https://github.com/kabijwe/PersonalDiary-/releases/latest/download/MeroDiary-sms.apk || stop "एप ल्याउन सकिएन, इन्टरनेट हेर्नुहोस्।"
adb install -r "$T/MeroDiary-sms.apk" || stop "फोनले लिएन। माथिको अन्तिम लाइन हेर्नुहोस्। पुरानो एप नहटाउनुहोस्, हटाए डायरी मेटिन्छ।"
printf '\nतयार। भएको डायरी जस्ताको तस्तै छ।\nएप → खर्च → SMS → “अनुमति दिनुहोस् र सबै खर्च लेख्नुहोस्” थिच्नुहोस्।\nअन्त्यमा USB debugging बन्द गर्नुहोस्।\n'
