# FashionTravelAI — Pack Less. Travel Smarter.

A travel capsule-wardrobe planner: you enter your trip and your style, and it builds a packing plan with day-by-day outfits that fits your luggage limit.

Built solo by **Muppalla Niharika** for a hackathon, 2026, with the help of an AI coding assistant (Antigravity), which I directed and edited.

**Live demo:** [https://muppalla-niharika.github.io/FashionTravelAI/](https://muppalla-niharika.github.io/FashionTravelAI/)

> **Status: prototype.** A static website (HTML, CSS, JavaScript) with no backend, database or sign-in. Everything runs in the browser.

## What it does

- **Landing page:** how it works, features, and an interactive capsule demo (Amalfi Coast, Tokyo, St. Moritz)
- **Trip planner (10 steps):**
  1. Profile: gender, height, size, fit, style tags, colours loved/avoided, optional photo for colour suggestions
  2. Destination (search, or use current location)
  3. Dates and number of pieces
  4. Activities
  5. Weather for the destination (Open-Meteo)
  6. Dress codes
  7. Your own wardrobe (upload photos or enter quantities)
  8. Backup items (rain, socks, etc.)
  9. Luggage size and optional airline weight limit
  10. Summary, then generate the plan
- **Result page:** day-by-day outfits, what to pack / not to pack, shopping gaps, backups, hygiene list, print/save, and an avatar preview of each day's look
- **Privacy:** The project currently has no backend, database or user sign-in. Photo and camera processing behaviour has not yet been independently verified.

## Tech stack

HTML5 · CSS3 (5 stylesheets in `css/`) · Vanilla JavaScript (`js/`) · Open-Meteo weather API · Google Fonts · Unsplash images

## Run it

To run the project locally:

1. Clone the repository:
   `git clone https://github.com/Muppalla-Niharika/FashionTravelAI.git`

2. Open the project folder:
   `cd FashionTravelAI`

3. Start the local server:
   `python -m http.server 8000`

## Known limitations

- Nothing is saved between visits; no sign-in
- How the outfits are chosen: The outfit recommendation logic has not yet been independently documented or evaluated.
- The numbers on the landing page (68% lighter, 6.4 kg) are sample values, not calculated
- The avatar is a stylised illustration, not a body scan or realistic try-on

## Planned

Sign-in and saved plan history · budget and shopping links · virtual try-on on a real photo · language and unit choice · more accurate outfit logic

## Author

Muppalla Niharika — B.Tech CSE (AI/ML), 3rd year · [GitHub](https://github.com/Muppalla-Niharika)
