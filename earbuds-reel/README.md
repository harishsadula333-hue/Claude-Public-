# How Do Wireless Earbuds Work? 3D reel (Telugu, ~104 s)

**Final video:** `output/earbuds-telugu.mp4` (1080×1920, 30 fps). There is no follow-us outro, and no brand logos are used.

## Facts covered
All are simplified:
- Digital audio is the sound wave measured (sampled) 44,100 times a second, each sample stored as a number.
- Bluetooth can't carry that raw data, so a codec (SBC, AAC and others) removes sounds we can't hear and shrinks the data about 4–5× (for example, ~1411 kbps down to ~250–330 kbps).
- The data is split into packets with an address (which device it's for) and an error-check code (CRC).
- Packets travel on 2.4 GHz radio waves, with 0s and 1s encoded as small changes in the wave (phase or frequency). Classic Bluetooth hops channels about 1600 times per second to avoid interference.
- In the bud, the antenna receives the signal. The Bluetooth chip checks the packets, puts them back in order, and decodes them back into numbers.
- A DAC (digital-to-analog converter) turns the numbers into stepped voltages that are smoothed into a continuous wave, and an amplifier boosts it. The whole journey takes only a fraction of a second.
- In the speaker driver, current through a voice coil in a magnet's field moves the coil and diaphragm back and forth, creating air pressure waves (sound).
- Two buds: older true-wireless designs relay audio from one bud to the other; newer ones (LE Audio and similar) receive streams directly from the phone.
- Active noise cancellation: microphones pick up outside noise, and the chip generates an inverted (anti-phase) wave so the two cancel.
- The case's larger battery charges the buds through contacts, with magnets holding them in place. In-ear sensors detect wearing and play or pause audio.

## How it's made
three.js scenes rendered frame by frame, Gemini TTS (voice *Achird*) with DTW-aligned captions, and synthesized music and effects. Same toolchain as the other reels.
