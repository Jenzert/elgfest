# Bruk: python3 lag_julelobby.py INN.mp3 UT.wav [slutt-sekund]  (så ffmpeg -i UT.wav -af alimiter=limit=0.97:level=false -b:a 160k UT.mp3)
# Legger syntetiske dombjeller i takt (librosa beat-tracking) oppå en låt.
import librosa, numpy as np, soundfile as sf, sys
src, dst = sys.argv[1], sys.argv[2]
end = float(sys.argv[3]) if len(sys.argv) > 3 else 141.0  # der låtens stillhet begynner
y, sr = librosa.load(src, sr=44100, mono=False)
mono = librosa.to_mono(y)
tempo, beats = librosa.beat.beat_track(y=mono, sr=sr, units='time', tightness=200)
beats = np.array(beats)
d=np.diff(beats); print('tempo', tempo, len(beats), 'diff', d.mean(), d.std(), d.min(), d.max(), 'first', beats[:3])
rng = np.random.default_rng(7)
def bell(dur=0.22, amp=1.0):
    n = int(sr*dur); t = np.arange(n)/sr
    out = np.zeros(n)
    for f in [2420, 3310, 4870, 6230, 7410]:
        f2 = f*(1+rng.uniform(-0.01,0.01))
        out += np.sin(2*np.pi*f2*t + rng.uniform(0,6)) * np.exp(-t*rng.uniform(18,30))
    nz = rng.standard_normal(n) * np.exp(-t*40)
    nz = np.diff(np.concatenate([[0], nz]))  # høypass
    # en bjelle = flere små klokker som rister litt forskjøvet
    s = (out*0.6 + nz*0.5)
    return s*amp
L = y.shape[1]; layer = np.zeros(L)
med = np.median(np.diff(beats)); skipped = 0
for i in range(len(beats)-1):
    b0, b1 = beats[i], beats[i+1]
    if b0 > end - 1: break
    # usikker takt (sprang i beat-trackingen): ingen bjeller der, heller stille enn i utakt
    dprev = b0 - beats[i-1] if i > 0 else med
    if abs(b1 - b0 - med) > 0.03 * med or abs(dprev - med) > 0.03 * med:
        skipped += 1; continue
    for k, (pos, a) in enumerate([(0, 0.85), (0.5, 0.75)]):
        t0 = b0 + (b1-b0)*pos
        for j in range(3):  # rist
            st = int((t0 + j*0.012 + rng.uniform(0, 0.006))*sr)
            s = bell(amp=a*(1-0.25*j))
            e = min(L, st+len(s)); layer[st:e] += s[:e-st]
# fade inn/ut som låten
fi = int(sr*2.0); layer[:fi] *= np.linspace(0,1,fi)
fo0 = int(sr*(end-6)); fo1 = int(sr*end); layer[fo0:fo1] *= np.linspace(1,0,fo1-fo0); layer[fo1:] = 0
lr = np.sqrt(np.mean(mono[int(sr*10):int(sr*60)]**2)); br = np.sqrt(np.mean(layer[int(sr*10):int(sr*60)]**2))
layer *= (lr/br) * 10**(-13/20)
out = y + np.stack([layer*0.9, layer*1.0])
pk = np.max(np.abs(out))
print("orig peak", np.max(np.abs(y)))
sf.write(dst, out.T, sr)
print('peak', pk, 'hoppet over', skipped)
