# FashionTravelAI

**Know the weather, know what to wear.**

A travel outfit planner. You enter a place, your dates and your plans. It checks the weather and shows an outfit for each day, on a model that looks like you, using clothes you already own.

**Live site:** https://muppalla-niharika.github.io/FashionTravelAI/

Made by **Muppalla Niharika**, starting from a 2026 hackathon idea, with help from AI coding assistants (Antigravity and Claude). I chose the features, tested the site and decided what to change.

> **Status:** working student project, still being improved. It works without an account. An account (username, email, password, kept in Supabase) saves trips and groups on every device.

## What it does

1. **Your model:** face, skin, hair, size and body type
2. **Your trip:** place search, dates and the weather for those dates
3. **Your plans and style:** what you will do, the look you like, colours you love or avoid, with or without layering
4. **Just in case:** optional extras
5. **Your clothes:** add photos. The browser finds each piece, its name and its colour. A saree or lehenga is kept as one complete set

Then it shows:

- an outfit for each plan of each day, with a button to change any piece
- layers that suit the weather, or none if you turn layering off
- a packing list
- what you still need to buy or borrow, with approximate prices in India and what your budget can cover
- the whole plan as a PDF
- a history of your trips, which you can open again or delete
- trip groups: sign in, make a code for 2 to 20 people, and chat about where to go (up to 15 groups each)

## Privacy

Without an account, trips stay in your own browser. Clothing photos are always read on your device and are never uploaded. See `privacy.html` for the services the site uses.

## Built with

HTML, CSS and plain JavaScript.

| File | Job |
| --- | --- |
| `js/planner.js` | the 5 steps and the results page |
| `js/recommendation-engine.js` | chooses and layers the outfits |
| `js/weather-service.js` | place search and weather |
| `js/avatar-preview.js` | draws the clothes, jewellery, watch and gloves on the model |
| `js/model-viewer.js` | zooms into the model and turns it round |
| `js/wardrobe-vision.js`, `js/clothes-worker.js`, `js/clothes-core.js` | read clothes from photos |
| `js/prices.js` | price ranges and what a budget can buy |
| `js/colors.js` | colour names and matching |
| `js/storage-service.js` | saves trips in the browser |
| `js/main.js`, `js/stage.js`, `js/animations.js` | the front page |

Services: Open-Meteo (weather), Photon by Komoot (place search), BigDataCloud (place name for "use my location"), Google Fonts, Transformers.js with models from Hugging Face.

## Run it on your computer

```
git clone https://github.com/Muppalla-Niharika/FashionTravelAI.git
cd FashionTravelAI
python -m http.server 8080
```

Then open http://localhost:8080. On Windows you can also double-click `Start website.bat`.

## Known limits

- A photo of someone who already wears layers is read as one top.
- Hair, hands or the edge of the photo can hide part of a garment. The site warns about this.
- Prices are ranges checked in December 2026, not live prices.
- The model turns all the way round, but its sides and back are worked out from the front picture, so they are approximate.
- Forecasts reach 9 to 16 days. Later days show an estimate or the usual weather of past years, and say so.
- The clothes reader uses the SegFormer clothes model, whose licence limits commercial use. It must be replaced or licensed before the site earns money.

## Credits

Place photos are credited in [CREDITS.md](CREDITS.md). The models and example outfit pictures are computer-made.
