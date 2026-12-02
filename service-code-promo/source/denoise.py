import sys, wave, numpy as np, torch
from df.enhance import init_df, enhance
w = wave.open(sys.argv[1]); sr = w.getframerate()
a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
import os; model, st, _ = init_df(os.path.expanduser("~/.cache/DeepFilterNet/DeepFilterNet3"))
assert st.sr() == sr, (st.sr(), sr)
lim = float(sys.argv[3]) if len(sys.argv) > 3 else None
y = enhance(model, st, torch.from_numpy(a)[None], atten_lim_db=lim)[0].numpy()
o = wave.open(sys.argv[2], 'w'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr)
o.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()); o.close()
print('ok', len(y) / sr)
