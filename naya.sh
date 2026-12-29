#!/bin/sh
# Mero Diary: नयाँ संस्करण ल्याएर चलाउने, एउटै आदेशमा।
#   sh naya.sh          अहिले चलिरहेकै शाखाको नयाँ
#   sh naya.sh test     परीक्षण शाखा     sh naya.sh main     मुख्य शाखा
#   sh naya.sh test link     अरूको फोनका लागि HTTPS लिङ्क पनि
# पाना र डाटा (PostgreSQL) छोइँदैन।
naya() {
  cd "$(dirname "$0")" || exit 1
  now=$(git rev-parse --abbrev-ref HEAD 2>/dev/null); want=${1:-$([ "$now" = main ] && echo main || echo test)}
  case "$want" in
    main) git fetch origin main && git checkout main && git merge --ff-only FETCH_HEAD ;;
    test) git fetch origin claude/home-feature-row && git checkout -B mero-test FETCH_HEAD ;;
    *) echo "sh naya.sh test  वा  sh naya.sh main"; exit 1 ;;
  esac || echo "नयाँ ल्याउन सकिएन (इन्टरनेट वा git)। भएकै संस्करण चल्छ।"
  pkill -f "python[0-9.]* server.py" 2>/dev/null && sleep 1
  db="$PREFIX/var/lib/postgresql"; if [ -d "$db" ] && ! pg_ctl -D "$db" status >/dev/null 2>&1; then pg_ctl -D "$db" -l "$db/server.log" start && sleep 2; fi
  echo "संस्करण: $(sed -n 's/.*mero-version" content="\([0-9]*\)".*/\1/p' index.html)"
  [ "$2" = link ] && sh link.sh &
  exec python server.py
}
naya "$@"; exit
