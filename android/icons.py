#!/usr/bin/env python3
"""The letter icons of the Android app, one for every way a Nepali name can begin, and "मेरो" for a diary without a name.
Android cannot draw an app icon while the app runs, so every one must lie ready in the app.
   pip install uharfbuzz fonttools brotli    then    python3 android/icons.py
Writes res/mipmap-anydpi-v26/icl_*.xml, the aliases between the marks in AndroidManifest.xml, ic_launcher.xml, icon_lal/seto.xml, icons/icon.svg.
Never take a letter away again: whoever has it would lose the app's icon with the next version."""
import io, os, re, glob
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); RES = os.path.join(ROOT, "android/app/src/main/res/mipmap-anydpi-v26/")
tt = TTFont(os.path.join(ROOT, "fonts/baloo-2-devanagari.woff2"))
if "fvar" in tt: tt = instantiateVariableFont(tt, {"wght": 700})
tt.flavor = None; b = io.BytesIO(); tt.save(b); font = hb.Font(hb.Face(b.getvalue())); glyphs = tt.getGlyphSet(); names = tt.getGlyphOrder()

def outline(text, size=46, wide=54, high=46, place=None):
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(font, buf)
    if any(i.codepoint == 0 for i in buf.glyph_infos): raise SystemExit("no glyph for " + text)
    def draw(pen, m):
        x = 0
        for i, p in zip(buf.glyph_infos, buf.glyph_positions):
            a, _, _, d, e, f = m; glyphs[names[i.codepoint]].draw(TransformPen(pen, (a, 0, 0, d, e + a * (x + p.x_offset), f + d * p.y_offset))); x += p.x_advance
    bp = BoundsPen(glyphs); draw(bp, (1, 0, 0, 1, 0, 0)); x0, y0, x1, y1 = bp.bounds; k = min(size / tt["head"].unitsPerEm * 1.25, wide / (x1 - x0), high / (y1 - y0))
    # inside the circle that every phone shows
    r = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5 / 2 * k; k *= min(1, 31.5 / r)
    sp = SVGPathPen(glyphs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip(".")); draw(sp, (k, 0, 0, -k, 54 - k * (x0 + x1) / 2, 54 + k * (y0 + y1) / 2)); place is not None and place.extend((k, 54 + k * (y0 + y1) / 2)); return sp.getCommands()

SIGNS = ["", *"ािीुूेैोौ"]
LETTERS = list("अआइईउऊऋएऐओऔ") + [c + s for c in list("कखगघचछजझटठडढतथदधनपफबभमयरलवशषसह") for s in SIGNS] + [c + "ृ" for c in "कगतदधनपबभमवह"] + \
          [c + s for c in ["क्ष", "त्र", "ज्ञ", "श्र", "प्र", "क्र", "ग्र", "ब्र", "भ्र", "द्र", "ध्र", "स्व", "श्य", "द्व", "त्य", "ज्य", "ध्य"] for s in SIGNS]
assert len(set(LETTERS)) == len(LETTERS)
key = lambda t: "".join(f"{ord(c) - 0x900:02x}" for c in t)

def icon(path, back, ink): return ('<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt"><background android:drawable="@color/%s" /><foreground><aapt:attr name="android:drawable">'
    '<vector android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="%s" android:strokeColor="%s" android:strokeWidth="2.2" android:strokeLineJoin="round" android:pathData="%s" /></vector></aapt:attr></foreground></adaptive-icon>\n') % (back, ink, ink, path)

if __name__ == "__main__":
    for f in glob.glob(RES + "icl_*.xml"): os.remove(f)
    put = lambda n, s: open(os.path.join(RES, n + ".xml"), "w", encoding="utf-8").write(s); mero = outline("मेरो", 46, 58, 40)
    put("ic_launcher", icon(mero, "ink", "#ffffff")); put("icon_lal", icon(mero, "icon_lal", "#ffffff")); put("icon_seto", icon(mero, "icon_seto", "#c40014"))
    for t in LETTERS: put("icl_" + key(t), icon(outline(t), "ink", "#ffffff"))
    F = '<intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter>'
    lines = "".join(f'        <activity-alias android:name=".L_{key(t)}" android:targetActivity=".DiaryActivity" android:exported="true" android:enabled="false" android:icon="@mipmap/icl_{key(t)}" android:label="@string/app_name">{F}</activity-alias>\n' for t in LETTERS)
    m = os.path.join(ROOT, "android/app/src/main/AndroidManifest.xml"); s = open(m, encoding="utf-8").read(); A, Z = "        <!-- letters: written by android/icons.py -->\n", "        <!-- end of letters -->\n"
    if A not in s: s = s.replace("        <receiver ", A + Z + "        <receiver ", 1)
    s = s[:s.index(A) + len(A)] + lines + s[s.index(Z):]; open(m, "w", encoding="utf-8").write(s)
    open(os.path.join(ROOT, "icons/icon.svg"), "w", encoding="utf-8").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="18 18 72 72"><rect x="18" y="18" width="72" height="72" rx="16" fill="#080b10"/><path fill="#ffffff" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round" d="{mero}"/></svg>\n')
    print(len(LETTERS), "letters")
