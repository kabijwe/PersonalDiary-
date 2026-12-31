#!/bin/sh
# Mero Diary: the final Android app, signed with the owner's own key.
#   sh final-apk.sh          makes the key once, keeps it in GitHub's secrets, builds, and puts the APK in Downloads
#   sh final-apk.sh play     the same, and the file for Google Play (MeroDiary-play.aab)
#   sh final-apk.sh share    the same, and two links for friends: the app for Android, the page for iPhone
#   sh final-apk.sh copy     copies the key to Downloads, to be kept somewhere safe
# The key is what lets a new version install over the old one. Lose it, and the app can never be updated again.
set -eu
REPO=kabijwe/PersonalDiary-; BRANCH=main
DIR="${MERO_KEY_DIR:-$HOME/mero-diary-key}"; KEY="$DIR/mero-diary.jks"; PASS="$DIR/password.txt"
DOWN="${MERO_DOWNLOADS:-$HOME/storage/downloads}"; umask 077
say() { printf '\n%s\n' "$*"; }
if [ ! -d "$DOWN" ] && command -v termux-setup-storage >/dev/null 2>&1; then say "फोनको Downloads को अनुमति दिनुहोस् (Allow)…"; termux-setup-storage; sleep 8; fi
[ -d "$DOWN" ] || DOWN="$HOME"

case "${1:-}" in ""|play|share|copy) ;; *) say "“$1” भन्ने आदेश छैन। यीमध्ये एउटा:
  sh final-apk.sh        sh final-apk.sh share        sh final-apk.sh play        sh final-apk.sh copy"; exit 1;; esac
if [ "${1:-}" = copy ]; then
  [ -s "$KEY" ] && [ -s "$PASS" ] || { say "key अझै बनेको छैन। पहिले: sh final-apk.sh"; exit 1; }
  mkdir -p "$DOWN/mero-diary-key"; cp "$KEY" "$PASS" "$DOWN/mero-diary-key/"
  say "Downloads/mero-diary-key मा राखियो। आफ्नो Google Drive वा pendrive मा सार्नुहोस्, अनि Downloads बाट मेटाउनुहोस्। कसैलाई नपठाउनुहोस्।"; exit 0
fi

need() { command -v "$1" >/dev/null 2>&1 && return 0; if command -v pkg >/dev/null 2>&1; then say "$2 राख्दै…"; pkg install -y "$2"; else say "$1 चाहिन्छ। पहिले $2 install गर्नुहोस्।"; exit 1; fi; }
need gh gh; need keytool openjdk-17
gh auth status >/dev/null 2>&1 || { say "GitHub मा login गर्नुहोस् (GitHub.com → HTTPS → Login with a web browser):"; gh auth login -h github.com -p https -w; }

if [ -s "$KEY" ] && [ -s "$PASS" ]; then say "पहिलेकै key चलाइन्छ: $KEY"
elif [ -e "$KEY" ] || [ -e "$PASS" ]; then say "$DIR मा आधा मात्र key छ। केही मेटाइएन। Claude लाई सोध्नुहोस्।"; exit 1
else
  if gh secret list -R "$REPO" | grep -q '^KEY_FILE'; then say "GitHub मा पहिल्यै एउटा key छ, तर यो फोनमा छैन। नयाँ बनाए पुरानो app update हुँदैन, त्यसैले रोकियो।"; exit 1; fi
  mkdir -p "$DIR"; MERO_KP=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n'); export MERO_KP
  keytool -genkeypair -storetype PKCS12 -keystore "$KEY.new" -storepass:env MERO_KP -keypass:env MERO_KP -alias merodiary -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Mero Diary"
  printf '%s\n' "$MERO_KP" > "$PASS"; mv "$KEY.new" "$KEY"; unset MERO_KP; say "key बन्यो: $KEY"
fi

say "key लाई GitHub को गोप्य ठाउँमा राख्दै…"
base64 < "$KEY" | tr -d '\n' | gh secret set KEY_FILE -R "$REPO"
tr -d '\n' < "$PASS" | gh secret set KEY_STORE_PASSWORD -R "$REPO"
tr -d '\n' < "$PASS" | gh secret set KEY_PASSWORD -R "$REPO"
printf merodiary | gh secret set KEY_ALIAS -R "$REPO"

ID=$(gh run list -R "$REPO" -w apk.yml -b "$BRANCH" -L 1 --json databaseId -q '.[0].databaseId'); [ -n "$ID" ] || { say "GitHub मा APK बनाउने काम भेटिएन।"; exit 1; }
if [ "$(gh run view "$ID" -R "$REPO" --json status -q .status)" != completed ]; then say "पहिलेको काम सकिँदै छ…"; gh run watch "$ID" -R "$REPO" --interval 15 >/dev/null || true; fi
WHAT=$(gh run view "$ID" -R "$REPO" --json displayTitle -q .displayTitle | cut -d: -f1)
# the Play file is only there when GitHub built with the owner's key, so then the final app is ready as well
if gh api "repos/$REPO/actions/runs/$ID/artifacts" -q '.artifacts[] | select(.expired | not) | .name' 2>/dev/null | grep -q '^mero-diary-play$'; then say "$WHAT पहिल्यै बनिसकेको छ, ल्याउँदै…"
else
  say "अन्तिम APK बनाउँदै: $WHAT (करिब ३–५ मिनेट)…"; gh run rerun "$ID" -R "$REPO"; sleep 15
  gh run watch "$ID" -R "$REPO" --interval 15 --exit-status >/dev/null || { say "APK बनेन: https://github.com/$REPO/actions/runs/$ID"; exit 1; }
fi
TMP=$(mktemp -d); gh run download "$ID" -R "$REPO" -n mero-diary-apk -D "$TMP"
SMS=$(find "$TMP" -name '*sms-release.apk' | head -1); PLAIN=$(find "$TMP" -name '*plain-release.apk' | head -1)
[ -n "$SMS" ] && [ -n "$PLAIN" ] || { say "final APK भेटिएन, test मात्र बन्यो। key हेर्नुपर्छ।"; rm -rf "$TMP"; exit 1; }
cp "$SMS" "$DOWN/MeroDiary-sms.apk"; cp "$PLAIN" "$DOWN/MeroDiary.apk"
if [ "${1:-}" = play ]; then
  if gh run download "$ID" -R "$REPO" -n mero-diary-play -D "$TMP/play"; then cp "$(find "$TMP/play" -name '*.aab' | head -1)" "$DOWN/MeroDiary-play.aab"; say "Play Store को फाइल: Downloads/MeroDiary-play.aab (install हुँदैन, Play Console मा मात्र राख्ने)"
  else say "Play को फाइल यो संस्करणमा बनेको छैन।"; fi
fi
if [ "${1:-}" = share ]; then
  TAG=${WHAT:-app}; SHA=$(gh run view "$ID" -R "$REPO" --json headSha -q .headSha)
  gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || gh release create "$TAG" -R "$REPO" --target "$SHA" --latest -t "Mero Diary $TAG" -n "Android: MeroDiary.apk"
  gh release upload "$TAG" "$DOWN/MeroDiary.apk" "$DOWN/MeroDiary-sms.apk" -R "$REPO" --clobber
  gh api "repos/$REPO/pages" >/dev/null 2>&1 || gh api -X POST "repos/$REPO/pages" -f 'source[branch]=main' -f 'source[path]=/' >/dev/null || say "iPhone को लिङ्क खुलेन। GitHub → Settings → Pages → Branch: main → Save"
  say "साथीलाई पठाउने लिङ्क:
  Android:  https://github.com/$REPO/releases/latest/download/MeroDiary.apk
  iPhone:   https://${REPO%%/*}.github.io/${REPO#*/}/     (Safari → Share → Add to Home Screen; पहिलो पटक ५ मिनेट पर्खनुहोस्)"
fi
rm -rf "$TMP"
say "$WHAT तयार। Downloads मा छ:
  MeroDiary-sms.apk   बैंकको SMS बाट खर्च पढ्ने
  MeroDiary.apk       SMS को अनुमति नमाग्ने
एउटा मात्र install गर्नुहोस्। अब key सुरक्षित राख्न:  sh final-apk.sh copy"
