"""Levels and spectrograms of rendered scenes:  python tools/audio/look.py out.png a.wav b.wav ..."""
import sys
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
import pyloudnorm
import soundfile as sf
import warnings
warnings.filterwarnings('ignore')

files = sys.argv[2:]
fig, ax = plt.subplots(len(files), 1, figsize=(15, 2.9 * len(files)), squeeze=False)
for a, f in zip(ax[:, 0], files):
    x, sr = sf.read(f)
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    m = pyloudnorm.Meter(sr)
    n = int(sr * 1.0)
    st = [m.integrated_loudness(x[i:i + n]) for i in range(0, len(x) - n, n // 2)]
    st = np.array([v if np.isfinite(v) else -90 for v in st])
    mono = x.mean(1)
    X = np.abs(np.fft.rfft(mono)) ** 2
    fr = np.fft.rfftfreq(len(mono), 1 / sr)
    e = lambda lo, hi: 10 * np.log10(X[(fr >= lo) & (fr < hi)].sum() / X.sum() + 1e-12)
    side = 10 * np.log10(((x[:, 0] - x[:, 1]) ** 2).mean() / max(1e-12, ((x[:, 0] + x[:, 1]) ** 2).mean()) + 1e-12)
    name = f.split('/')[-1][:-4]
    print(f"{name:22s} LUFS {m.integrated_loudness(x):6.1f}  1s p10/50/90/max {np.percentile(st, 10):6.1f} {np.median(st):6.1f} {np.percentile(st, 90):6.1f} {st.max():6.1f}  peak {20 * np.log10(np.abs(x).max() + 1e-9):5.1f} dB  <120 {e(0, 120):5.1f} 120-500 {e(120, 500):5.1f} 500-2k {e(500, 2000):5.1f} 2k-6k {e(2000, 6000):5.1f} >6k {e(6000, 20000):5.1f}  side {side:5.1f}  dc {mono.mean():.5f}")
    a.specgram(mono + 1e-8 * np.random.randn(len(mono)), NFFT=4096, noverlap=2600, Fs=sr, vmin=-140, vmax=-45, cmap='magma')
    a.set_yscale('symlog', linthresh=400)
    a.set_ylim(40, 12000)
    a.set_yticks([60, 120, 250, 500, 1000, 2000, 4000, 8000], ['60', '120', '250', '500', '1k', '2k', '4k', '8k'], fontsize=6)
    a.set_title(name, fontsize=8, loc='left')
    b = a.twinx()
    b.plot(np.arange(len(st)) * 0.5 + 0.5, st, color='cyan', lw=0.8)
    b.set_ylim(-70, 0)
    b.tick_params(labelsize=6)
plt.tight_layout(pad=0.4)
plt.savefig(sys.argv[1], dpi=75)
