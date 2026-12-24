# Mero Diary · Android

The app carries the diary's own files (copied from the folder above at build time) and shows them on an address only the app answers. No server is needed.

- `sms` edition: holds `READ_SMS`. The inbox is read on the phone, only after the user says yes and picks senders; only finished transactions reach the page.
- `plain` edition: the same app without the SMS permission, for when Google Play does not grant it.
- `trial` build: installs beside the real app as `np.merodiary.app.test`.

Build: `gradle testSmsTrialUnitTest assembleSmsTrial assemblePlainTrial` (SDK 36, JDK 17+). Signing details go in `signing.properties` (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`); neither it nor the key belongs in git.

`python tests/sms_cases.py` rewrites the answers the reader is tested against from `server.py`; run it after changing `sms_parse`. `node tests/android.test.js` tests the page side with a stand-in for the phone.
