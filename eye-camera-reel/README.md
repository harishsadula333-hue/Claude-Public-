# Why Can't Your Phone Camera See Everything Your Eyes See? 3D reel (Telugu, ~86 s)

**Final video:** `output/eye-camera-telugu.mp4` (1080×1920, 30 fps). There is no follow-us outro.

Hook: "మీ కళ్ళు, మీ Phone Camera ఒకే ప్రపంచాన్ని చూస్తాయి. కానీ ఒకే నిజాన్ని కాదు!" (Your eyes and your phone camera see the same world, but not the same reality.)

## Facts covered
All are simplified:
1. **Dynamic range:** the eye handles a much wider brightness range at once than a single sensor exposure, so photos blow out skies or crush shadows. HDR merges several exposures.
2. **Brain processing:** the eyes make constant small movements (saccades) and the brain stitches them into one detailed scene. A camera captures a single frame.
3. **Colour:** behind a Bayer filter, each sensor pixel records only red, green or blue, and software interpolates the rest (demosaicing). The brain's colour constancy keeps white paper looking white under a yellow bulb; the camera's white balance has to guess.
4. **Low light:** the eye dark-adapts gradually. A camera needs longer exposure or higher gain, which brings noise (grain) and blur.
5. **Depth:** two eyes give binocular depth (stereopsis); a single lens records a flat 2D image.
6. **Twist:** many phone cameras pick up the near-infrared light from TV remotes, which our eyes can't see (often clearest on front cameras).

## How it's made
three.js scenes rendered frame by frame, Gemini TTS (voice *Achird*) with DTW-aligned captions, and synthesized music and effects.
