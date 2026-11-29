# How Do Wireless Earbuds Work? 3D reel (Telugu, ~69 s)

**Final video:** `output/earbuds-telugu.mp4` (1080×1920, 30 fps). There is no follow-us outro, and no brand logos are used.

## Facts covered
All are simplified:
- The phone digitizes and compresses audio (with a codec) and sends it over Bluetooth radio at 2.4 GHz. Classic Bluetooth uses frequency hopping: about 1600 channel changes per second, which reduces interference.
- In the bud, an antenna receives the signal, the Bluetooth chip decodes it, and a DAC (digital-to-analog converter) turns the digital audio into an analog electrical signal.
- In the speaker driver, current through a voice coil in a magnet's field moves the coil and diaphragm back and forth, creating air pressure waves (sound).
- Two buds: older true-wireless designs relay audio from one bud to the other; newer ones (LE Audio and similar) receive streams directly from the phone.
- Active noise cancellation: microphones pick up outside noise, and the chip generates an inverted (anti-phase) wave so the two cancel.
- The case's larger battery charges the buds through contacts, with magnets holding them in place. In-ear sensors detect wearing and play or pause audio.

## How it's made
three.js scenes rendered frame by frame, Gemini TTS (voice *Achird*) with DTW-aligned captions, and synthesized music and effects. Same toolchain as the other reels.
