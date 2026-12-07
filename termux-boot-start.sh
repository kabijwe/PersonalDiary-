#!/data/data/com.termux/files/usr/bin/sh
# Mero Diary: फोन खुल्नासाथ PostgreSQL र server.py आफैँ सुरु गर्ने (Termux:Boot एप चाहिन्छ)
# स्थापना:
#   mkdir -p ~/.termux/boot && cp ~/kabijwe/termux-boot-start.sh ~/.termux/boot/mero-diary.sh && chmod +x ~/.termux/boot/mero-diary.sh
termux-wake-lock
pg_ctl -D "$PREFIX/var/lib/postgresql" -l "$PREFIX/var/lib/postgresql/server.log" start >/dev/null 2>&1
sleep 3
cd "$HOME/kabijwe" && nohup python server.py >> "$HOME/kabijwe/server.log" 2>&1 &
