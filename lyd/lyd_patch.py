# Bruk: python3 lyd/lyd_patch.py INN.html UT.html [musikkBase]
# Bytter de to gamle mp3-styringene med Musikkdirigenten (lyd/dirigent.js) og
# får den gamle synth-melodien til å tie mens innspilt musikk spiller.
import sys, re, os
src, dst = sys.argv[1], sys.argv[2]
base = sys.argv[3] if len(sys.argv) > 3 else ''
h = open(src, encoding='utf-8').read()
if 'Musikkdirigent' in h:
    sys.exit('allerede patchet')
# 1) gammel lobby-styring
a = h.index('// ===== Lobbymusikk fra innspilt låt')
b = h.index('})();', a) + len('})();')
h = h[:a] + '// (lobbymusikk styres nå av Musikkdirigenten)' + h[b:]
# 2) gammel spillmusikk-styring
a = h.index('<script>// Bakgrunnsmusikk inne i spillene')
b = h.index('</script>', a) + len('</script>')
h = h[:a] + h[b:]
# 3) synth-melodi tier når innspilt musikk spiller
old = 'want = on && (lob || think || sc || fin) && !document.hidden'
assert h.count(old) == 1
h = h.replace(old, old + ' && !window.MUS_MP3_OK')
# 4) gjør spillets interne variabler synlige for dirigenten
old = 'window.__elg = { '
assert h.count(old) == 1
h = h.replace(old, old + 'SFX: SFX, INPUT_PH: INPUT_PH, getMode: function () { return mode; }, ')
# 5) dirigenten
js = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dirigent.js'), encoding='utf-8').read()
pre = "<script>window.__musikkBase=%r;</script>\n" % base if base else ''
i = h.rindex('</script>') + len('</script>')
h = h[:i] + '\n' + pre + '<script>' + js + '</script>\n' + h[i:]
# 6) undersider: stemmefilene ligger også i rotmappa
if base:
    for k in range(4):
        h = h.replace('"stemme/s%d.mp3"' % k, '"%sstemme/s%d.mp3"' % (base, k))
open(dst, 'w', encoding='utf-8').write(h)
print('ok', len(h))
