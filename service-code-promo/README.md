# The Service Code: Promo Reel

| File | Use |
|---|---|
| `TheServiceCode_Promo_Reel_HQ.mp4` | Instagram Reels, YouTube Shorts, Facebook (1080×1920, 30 fps, −14 LUFS) |
| `TheServiceCode_Promo_Reel_WhatsApp.mp4` | WhatsApp Status and groups (about 9 MB) |
| `TheServiceCode_Reel_Cover.jpg` | Reel cover or thumbnail |

## Edit structure (29.7 s)
1. **0–2.6 s, hook:** the book flies in with a riser, a boom and a shine sweep. The text reads "WAITER? CAPTAIN? F&B STUDENT? / YE BOOK AAPKE LIYE HAI!"
2. **2.6–21.4 s, speaker:** the voice is cleaned (noise reduction, EQ, compression). Hinglish captions highlight each word as it is spoken, and the shot punches in at sentence changes. Animated cards line up with the speech:
   book cover → ₹299 badge with a cash-register sound and BUY NOW → हिंदी + ENGLISH → typed website URL → GPay / PhonePe → email delivery → "Perfect for" → DER MAT KIJIYE!
3. **21.4–29.7 s, call to action:** "HOW TO BUY" with 5 animated steps, the price badge and an ORDER NOW button.

## Suggested post caption
```
Waiter ho, Captain ho ya F&B student? 🍽️
📘 THE SERVICE CODE: Food & Beverage Service ka compact guide
💰 Sirf ₹299 | 📄 PDF (English + हिंदी, ek hi e-book mein)

Kaise kharidein:
1️⃣ www.theservicenexus.com par jaayein
2️⃣ "E-Book" par click karein
3️⃣ Name, Mobile Number & Email ID bharein
4️⃣ GPay / PhonePe se payment karein
5️⃣ E-book seedha aapke email par aa jayegi ✅

#TheServiceCode #FoodAndBeverage #FnBService #HotelManagement #Waiter #HospitalityTraining #RestaurantService #HotelJobs #IHM #Ebook
```

## Voice processing
1. AI noise and echo removal with DeepFilterNet3 (`source/denoise.py`)
2. Corrective matching EQ (`source/voice_eq.py`): the lapel mic recorded a muffled voice, so this adds up to +15 dB above 1 kHz to restore clarity
3. De-esser, gentle compression, a noise gate for the pauses, and loudness normalisation
4. Background music sits about 16–19 dB below the voice

`source/` holds the Python scripts that generated the video (`timeline.py` sets all timings and caption text).
