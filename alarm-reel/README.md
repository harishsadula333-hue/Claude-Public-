# Why Do You Wake Up Just Before Your Alarm? 3D reel (Telugu, ~56 s)

**Final video:** `output/alarm-telugu.mp4` (1080×1920, 30 fps). There is no follow-us outro.

Hook: "అలారం మోగడానికి, సరిగ్గా రెండు నిమిషాల ముందే, ఒక్కసారిగా మెలకువ వచ్చేసిందా?" (Did you suddenly wake up exactly two minutes before your alarm went off?)

## Facts covered
All are simplified:
1. **Master clock:** the suprachiasmatic nucleus (SCN) in the hypothalamus runs the body's ~24 h rhythm. If you wake at the same time every day, it learns that time.
2. **Hormones:** before waking, melatonin falls and core body temperature rises. Cortisol rises in the last hour or so (the cortisol awakening rhythm), which gets the body ready to wake.
3. **German study:** Born et al. (Lübeck, *Nature* 1999). Sleepers who were told they would be woken at 6 AM showed a rise in the stress hormone ACTH from about 5 AM. Those who weren't told did not. The brain anticipates the wake time even during sleep.
4. **Light morning sleep:** deep sleep is concentrated early in the night. Morning sleep is lighter (more REM and stage N1/N2), so small sounds or light wake you easily.
5. **Tip:** regularly waking before the alarm is a sign of a well-entrained body clock. Snoozing breaks sleep into fragments and makes grogginess (sleep inertia) worse.

## How it's made
- three.js scenes rendered frame by frame in headless Chromium.
- Voice: Gemini TTS (voice *Achird*), with captions aligned to it by DTW.
- Music and sound effects are synthesized.

```
python3 src/gen_voice.py && python3 src/align.py     # voice + timeline
node tools/render.js 0 1690 build/video.mp4          # frames
python3 tools/audio.py                               # music + sfx + voice mix
```
