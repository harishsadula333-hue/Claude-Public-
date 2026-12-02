"""Corrective matching EQ: measure the speech spectrum and pull it toward a
natural long-term speech curve (LTASS-like), with capped, smoothed gains.
Usage: python3 voice_eq.py in.wav out.wav [max_boost_db]"""
import sys, wave, numpy as np
from scipy.signal import stft, firwin2, fftconvolve

SR = 48000
w = wave.open(sys.argv[1]); x = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768.
cap = float(sys.argv[3]) if len(sys.argv) > 3 else 15.0

f, t, Z = stft(x, SR, nperseg=4096); P = np.abs(Z) ** 2; e = P.sum(0)
m = P[:, e > np.percentile(e, 60)].mean(1)

# target curve (dB relative to 300-500 Hz) for clear, natural speech
tf = np.array([0, 80, 150, 300, 500, 700, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 8000, 10000, 12000, 16000, 24000])
tg = np.array([-30, -8, -2, 0, 0, -2, -5, -8, -11, -15, -18, -21, -24, -29, -34, -40, -50, -60])
ref = 10 * np.log10(m[(f > 300) & (f < 500)].mean())
meas = 10 * np.log10(m + 1e-20) - ref
# 1/3-octave smoothing of the measured curve
sm = np.array([meas[(f > fc / 1.26) & (f < fc * 1.26)].mean() if fc > 40 else meas[i] for i, fc in enumerate(f)])
gain = np.interp(f, tf, tg) - sm
lim = np.where(f < 9000, cap, np.interp(f, [9000, 14000], [cap, 4]))   # gentler above 9 kHz (no hiss)
gain = np.clip(gain, -6, lim)
gain[f < 70] = np.minimum(gain[f < 70], -12)                            # rumble cut
gain -= np.interp(400, f, gain)                                          # 0 dB at 400 Hz
g = 10 ** (gain / 20)
taps = firwin2(2047, f / (SR / 2), g)
y = fftconvolve(x, taps, mode='full')[1023:1023 + len(x)]
y *= np.sqrt((x ** 2).mean() / ((y ** 2).mean() + 1e-12)) * 1.0
y /= max(1.0, np.abs(y).max() / 0.98)
for fc in (150, 300, 700, 1000, 2000, 3000, 4000, 6000, 8000, 12000):
    print(f'{fc:>6} Hz  {np.interp(fc, f, gain):+5.1f} dB')
o = wave.open(sys.argv[2], 'w'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR)
o.writeframes((y * 32767).astype(np.int16).tobytes()); o.close()
