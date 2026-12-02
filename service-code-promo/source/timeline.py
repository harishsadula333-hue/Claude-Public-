"""Single source of truth for timings (seconds on the final timeline)."""
INTRO = 2.6          # animated book-cover intro
VOICE_END = 18.75    # raw clip is used 0 .. VOICE_END
OUTRO = 8.4
SPK_END = INTRO + VOICE_END
TOTAL = SPK_END + OUTRO

def R(t): return INTRO + t  # raw-clip time -> final time

# Caption chunks: list of (word, start, end, highlight) in raw-clip time
CAPTIONS = [
    [("HI!", 0.00, 0.88, True)],
    [("Aapne", 1.06, 1.34, False), ("THE", 1.34, 1.52, True), ("SERVICE", 1.52, 1.90, True), ("CODE", 1.90, 2.08, True)],
    [("ka", 2.08, 2.20, False), ("E-BOOK", 2.20, 2.52, True), ("liya", 2.52, 2.80, False), ("ya", 2.80, 2.94, False), ("nahi?", 2.94, 3.32, False)],
    [("Nahi", 3.40, 3.58, False), ("liya?", 3.58, 3.86, False)],
    [("Jaldi", 3.94, 4.38, True), ("BUY", 4.38, 4.80, True), ("kijiye!", 4.80, 5.06, False)],
    [("Kyunki", 5.06, 5.22, False), ("ye", 5.22, 5.40, False), ("bahut", 5.40, 5.78, False)],
    [("USEFUL", 5.78, 6.22, True), ("kitaab", 6.22, 6.54, False), ("hai", 6.54, 6.80, False)],
    [("Ye", 7.02, 7.22, False), ("HINDI", 7.22, 7.50, True), ("aur", 7.50, 7.66, False)],
    [("ENGLISH", 7.66, 7.90, True), ("dono", 7.90, 8.20, False), ("mein", 8.20, 8.32, False), ("aayega", 8.32, 8.70, False)],
    [("Aapko", 8.80, 9.04, False), ("iske", 9.04, 9.24, False), ("liye", 9.24, 9.36, False), ("hamari", 9.36, 9.60, False)],
    [("WEBSITE", 9.60, 9.96, True), ("pe", 9.96, 10.08, False), ("jaana", 10.08, 10.42, False), ("hai", 10.42, 10.70, False)],
    [("aur", 10.96, 11.10, False), ("PAYMENT", 11.10, 11.36, True), ("karna", 11.36, 11.66, False), ("hai", 11.66, 11.80, False)],
    [("Aapko", 11.86, 12.14, False), ("E-BOOK", 12.14, 12.52, True), ("aapke", 12.52, 12.84, False)],
    [("EMAIL", 12.84, 13.10, True), ("ID", 13.10, 13.32, True), ("mein", 13.32, 13.48, False), ("aa", 13.48, 13.80, False), ("jayega!", 13.80, 14.20, False)],
    [("Bahut", 14.34, 14.66, False), ("accha", 14.66, 14.72, True), ("kitaab", 14.72, 15.10, False), ("hai", 15.10, 15.22, False)],
    [("WAITERS", 15.28, 15.70, True), ("ke", 15.70, 15.78, False), ("liye", 15.78, 15.94, False), ("toh", 15.94, 16.22, False)],
    [("bahut", 16.22, 16.50, False), ("ACCHA", 16.50, 16.78, True), ("hai!", 16.78, 17.10, False)],
    [("THANK", 17.24, 17.50, True), ("YOU!", 17.50, 17.76, True)],
    [("Der", 17.78, 18.04, True), ("mat", 18.04, 18.16, True), ("kijiye!", 18.16, 18.70, False)],
]

# Top-of-frame callout cards (raw-clip time): (kind, start, end)
CALLOUTS = [
    ("cover", 1.10, 3.35),
    ("price", 3.45, 6.90),
    ("lang", 7.00, 8.75),
    ("url", 8.80, 10.85),
    ("pay", 10.90, 11.85),
    ("email", 11.90, 14.25),
    ("audience", 14.30, 17.15),
    ("hurry", 17.20, 18.75),
]

# Punch-in zoom per segment (raw-clip time start, scale)
ZOOMS = [(0.0, 1.00), (3.38, 1.13), (7.00, 1.00), (8.80, 1.10), (11.86, 1.00), (14.30, 1.12), (17.20, 1.04)]

# Outro beats (final time)
O = SPK_END
OUT_STEPS_T0 = O + 1.25
OUT_STEP_GAP = 0.55

SFX = [
    ("riser", 0.0, 0.35),
    ("whoosh", 0.05, 0.9),
    ("impact", 0.55, 0.9),
    ("sparkle", 1.25, 0.55),
    ("whoosh", INTRO - 0.35, 0.8),
    ("impact", INTRO, 0.45),
    # callouts
    ("whoosh", R(1.10) - 0.1, 0.55), ("pop", R(1.20), 0.7),
    ("cash", R(3.75), 0.75),
    ("pop", R(7.10), 0.7), ("pop", R(7.70), 0.7),
    ("whoosh", R(8.80) - 0.05, 0.45),
] + [("click", R(9.05) + i * 0.045, 0.5) for i in range(23)] + [
    ("ding", R(10.95), 0.6),
    ("whoosh", R(11.85), 0.45), ("ding", R(12.95), 0.55),
    ("whoosh", R(14.30) - 0.05, 0.5), ("pop", R(14.55), 0.5), ("pop", R(14.85), 0.5), ("pop", R(15.15), 0.5), ("pop", R(15.45), 0.5), ("impact", R(5.76), 0.3),
    ("whoosh", R(17.15), 0.5), ("impact", R(17.25), 0.35),
    # outro
    ("whoosh", O - 0.3, 0.8), ("impact", O + 0.05, 0.7),
    ("cash", O + 0.55, 0.65),
] + [("pop", OUT_STEPS_T0 + i * OUT_STEP_GAP, 0.7) for i in range(5)] + [
    ("sparkle", OUT_STEPS_T0 + 5 * OUT_STEP_GAP + 0.25, 0.6),
    ("ding", TOTAL - 1.6, 0.5),
]
