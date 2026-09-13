/**
 * FashionTravelAI — Smart Outfit Recommendation Engine (Stage 6: Intelligent Stylist & Realistic Reuse)
 * 
 * Multi-dimensional algorithmic capsule synthesis evaluating:
 * 1. Physical Profile & Fit (Gender, Height, Clothing Size, Preferred Fit, Measurements)
 * 2. Exact Trip Duration as Master Constraint (Start & End Dates determine exact day count)
 * 3. Wardrobe Intelligence & Realistic Reuse Heuristics:
 *    - Consecutive-day repetition penalties (Tops rotate daily; bottoms rotate with spacing)
 *    - Cumulative wear frequency penalties preventing single-garment dominance
 *    - Balanced realistic reuse: footwear, outerwear, and accessories repeat appropriately
 * 4. 3-Tier Wardrobe Sufficiency Analysis (Fully Sufficient, Partially Sufficient, Insufficient)
 * 5. Smart Shopping Gap Detection with 3 Tiers (Option A: Budget, Option B: Balanced, Option C: Premium)
 * 6. Dual Outfit Generation: Primary Look + Distinct Alternative Look on every day card
 * 7. 100% Strict Avoided Color Exclusion
 * 8. Live Microclimate & Forecast Synchronization (Open-Meteo)
 * 9. Non-judgmental editorial styling rationales
 */

(function () {
  'use strict';

  // Base luxury capsule item templates for complementary fallback when wardrobe has gaps
  const CAPSULE_TEMPLATES = {
    women: {
      tops: [
        { name: 'Merino Wool Ribbed Knit', defaultColor: 'ivory', warmth: 3, styles: ['classic', 'minimal'], weatherSuitability: ['mild', 'cool', 'cold'], formality: 3, versatility: 5, material: 'Merino Wool', dressLevel: 3 },
        { name: 'Mulberry Silk Day-to-Night Blouse', defaultColor: 'champagne', warmth: 2, styles: ['luxury', 'classic'], weatherSuitability: ['mild', 'warm'], formality: 4, versatility: 4, material: 'Silk', dressLevel: 4 },
        { name: 'Structured Supima Cotton Tee', defaultColor: 'white', warmth: 1, styles: ['minimal', 'casual'], weatherSuitability: ['sunny', 'mild', 'warm'], formality: 2, versatility: 5, material: 'Cotton', dressLevel: 2 },
        { name: 'Airy Linen Resort Top', defaultColor: 'beige', warmth: 1, styles: ['resort', 'casual'], weatherSuitability: ['sunny', 'warm'], formality: 2, versatility: 4, material: 'Linen', dressLevel: 2 },
        { name: 'Fine-Knit Cashmere Turtleneck', defaultColor: 'slate', warmth: 4, styles: ['classic', 'luxury'], weatherSuitability: ['cool', 'cold', 'windy'], formality: 4, versatility: 5, material: 'Cashmere', dressLevel: 4 },
        { name: 'Sleeveless Drape Shell Top', defaultColor: 'onyx', warmth: 1, styles: ['minimal', 'elegant'], weatherSuitability: ['sunny', 'warm', 'mild'], formality: 3, versatility: 4, material: 'Silk', dressLevel: 3 }
      ],
      bottoms: [
        { name: 'Tailored Fluid Pleated Trousers', defaultColor: 'navy', warmth: 2, styles: ['classic', 'minimal'], weatherSuitability: ['mild', 'cool', 'warm'], formality: 4, versatility: 5, material: 'Merino Wool', dressLevel: 4 },
        { name: 'Sculpted Straight Raw Denim', defaultColor: 'onyx', warmth: 3, styles: ['casual', 'classic'], weatherSuitability: ['mild', 'cool'], formality: 2, versatility: 5, material: 'Denim', dressLevel: 2 },
        { name: 'Linen Belted Culottes', defaultColor: 'camel', warmth: 1, styles: ['resort', 'minimal'], weatherSuitability: ['sunny', 'warm'], formality: 3, versatility: 4, material: 'Linen', dressLevel: 3 },
        { name: 'Classic High-Waist Chinos', defaultColor: 'beige', warmth: 2, styles: ['casual', 'classic'], weatherSuitability: ['mild', 'sunny', 'warm'], formality: 3, versatility: 5, material: 'Cotton', dressLevel: 3 }
      ],
      outerwear: [
        { name: 'Double-Breasted Wool Trench', defaultColor: 'camel', warmth: 4, styles: ['classic', 'luxury'], weatherSuitability: ['cool', 'cold', 'rainy', 'windy'], formality: 4, versatility: 5, material: 'Technical Waterproof', dressLevel: 4 },
        { name: 'Relaxed Architectural Blazer', defaultColor: 'navy', warmth: 2, styles: ['classic', 'minimal'], weatherSuitability: ['mild', 'cool'], formality: 4, versatility: 5, material: 'Merino Wool', dressLevel: 4 },
        { name: 'Featherlight Travel Mac', defaultColor: 'slate', warmth: 3, styles: ['minimal', 'casual'], weatherSuitability: ['mild', 'rainy', 'windy'], formality: 3, versatility: 5, material: 'Technical Waterproof', dressLevel: 3 }
      ],
      footwear: [
        { name: 'Ergonomic Minimalist Leather Sneakers', defaultColor: 'white', warmth: 2, styles: ['casual', 'minimal'], weatherSuitability: ['sunny', 'mild', 'cool'], formality: 2, versatility: 5, material: 'Leather', dressLevel: 2 },
        { name: 'Hand-Stitched Italian Loafers', defaultColor: 'black', warmth: 2, styles: ['classic', 'luxury'], weatherSuitability: ['mild', 'cool'], formality: 4, versatility: 4, material: 'Leather', dressLevel: 4 }
      ],
      accessories: [
        { name: 'Brushed Cashmere Wrap Scarf', defaultColor: 'champagne', warmth: 3, styles: ['luxury', 'classic'], weatherSuitability: ['cool', 'cold', 'windy'], formality: 3, versatility: 5, material: 'Cashmere', dressLevel: 3 },
        { name: 'Structured Leather Crossbody', defaultColor: 'camel', warmth: 1, styles: ['classic', 'minimal'], weatherSuitability: ['sunny', 'mild', 'cool', 'rainy'], formality: 3, versatility: 5, material: 'Leather', dressLevel: 3 }
      ]
    },
    men: {
      tops: [
        { name: 'Fine Merino Crewneck Knit', defaultColor: 'navy', warmth: 3, styles: ['classic', 'minimal'], weatherSuitability: ['mild', 'cool', 'cold'], formality: 3, versatility: 5, material: 'Merino Wool', dressLevel: 3 },
        { name: 'Crisp Oxford Button-Down', defaultColor: 'white', warmth: 2, styles: ['classic', 'smart casual'], weatherSuitability: ['mild', 'cool', 'warm'], formality: 3, versatility: 5, material: 'Cotton', dressLevel: 3 },
        { name: 'Heavyweight Egyptian Cotton Tee', defaultColor: 'onyx', warmth: 1, styles: ['minimal', 'casual'], weatherSuitability: ['sunny', 'mild', 'warm'], formality: 2, versatility: 5, material: 'Cotton', dressLevel: 2 },
        { name: 'Breezy Linen Safari Shirt', defaultColor: 'beige', warmth: 1, styles: ['resort', 'casual'], weatherSuitability: ['sunny', 'warm'], formality: 2, versatility: 4, material: 'Linen', dressLevel: 2 },
        { name: 'Waffle Thermal Layering Henley', defaultColor: 'slate', warmth: 3, styles: ['casual', 'minimal'], weatherSuitability: ['mild', 'cool'], formality: 2, versatility: 4, material: 'Cotton', dressLevel: 2 }
      ],
      bottoms: [
        { name: 'Tailored Wool-Blend Chinos', defaultColor: 'navy', warmth: 2, styles: ['classic', 'minimal'], weatherSuitability: ['mild', 'cool', 'warm'], formality: 3, versatility: 5, material: 'Cotton', dressLevel: 3 },
        { name: 'Selvedge Slim-Straight Denim', defaultColor: 'onyx', warmth: 3, styles: ['casual', 'classic'], weatherSuitability: ['mild', 'cool'], formality: 2, versatility: 5, material: 'Denim', dressLevel: 2 },
        { name: 'Airy Linen-Cotton Drawstring Trousers', defaultColor: 'camel', warmth: 1, styles: ['resort', 'casual'], weatherSuitability: ['sunny', 'warm'], formality: 2, versatility: 4, material: 'Linen', dressLevel: 2 },
        { name: 'Structured Charcoal City Trousers', defaultColor: 'slate', warmth: 2, styles: ['classic', 'minimal'], weatherSuitability: ['mild', 'cool'], formality: 4, versatility: 5, material: 'Merino Wool', dressLevel: 4 }
      ],
      outerwear: [
        { name: 'Technical Weatherproof Mac Coat', defaultColor: 'navy', warmth: 3, styles: ['minimal', 'classic'], weatherSuitability: ['mild', 'cool', 'rainy', 'windy'], formality: 4, versatility: 5, material: 'Technical Waterproof', dressLevel: 4 },
        { name: 'Unstructured Travel Blazer', defaultColor: 'slate', warmth: 2, styles: ['classic', 'smart casual'], weatherSuitability: ['mild', 'cool'], formality: 4, versatility: 5, material: 'Merino Wool', dressLevel: 4 }
      ],
      footwear: [
        { name: 'Low-Profile Leather Court Sneakers', defaultColor: 'white', warmth: 2, styles: ['minimal', 'casual'], weatherSuitability: ['sunny', 'mild', 'cool'], formality: 2, versatility: 5, material: 'Leather', dressLevel: 2 },
        { name: 'Goodyear-Welted Penny Loafers', defaultColor: 'black', warmth: 2, styles: ['classic', 'luxury'], weatherSuitability: ['mild', 'cool'], formality: 4, versatility: 4, material: 'Leather', dressLevel: 4 }
      ],
      accessories: [
        { name: 'Merino Travel Beanie & Scarf Set', defaultColor: 'navy', warmth: 4, styles: ['classic', 'minimal'], weatherSuitability: ['cool', 'cold', 'windy'], formality: 2, versatility: 5, material: 'Merino Wool', dressLevel: 2 },
        { name: 'Supple Leather Daypack', defaultColor: 'black', warmth: 1, styles: ['classic', 'minimal'], weatherSuitability: ['sunny', 'mild', 'cool', 'rainy'], formality: 3, versatility: 5, material: 'Leather', dressLevel: 3 }
      ]
    }
  };

  // Curated Shopping Gaps Library with 3 Options (Budget, Balanced, Premium)
  const SHOPPING_GAP_CATALOG = {
    bottom_neutral: {
      category: 'bottom',
      title: 'Lightweight Neutral Trousers',
      role: 'Foundational Anchor & Combinatorial Multiplier',
      reason: (days, owned) => `Your itinerary includes ${days} days but only ${owned} suitable bottom is available. A second versatile bottom prevents wear fatigue and expands your styling options.`,
      unlockText: (days) => `Unlocks 3+ new distinct outfit combinations across your ${days}-day journey without adding luggage bulk.`,
      options: [
        {
          tier: 'Option A — Budget',
          name: 'Straight-Fit Stretch Chinos',
          price: '₹899 – ₹1,299 · $25 – $35',
          material: 'Wrinkle-Resistant Cotton Blend',
          desc: 'Durable, breathable stretch twill engineered for active walking and transit.'
        },
        {
          tier: 'Option B — Balanced',
          name: 'Tailored Fluid Pleated Trousers',
          price: '₹1,799 – ₹2,499 · $55 – $75',
          material: 'Lightweight Wool / Viscose Blend',
          desc: 'Sophisticated architectural drape transitioning effortlessly from day sights to candlelit dining.'
        },
        {
          tier: 'Option C — Premium',
          name: 'Italian Linen-Silk Relaxed Trousers',
          price: '₹3,499+ · $110+',
          material: 'Fine Italian Linen & Mulberry Silk',
          desc: 'Ultra-luxurious natural fibers delivering supreme thermo-regulation and an effortless bespoke silhouette.'
        }
      ]
    },
    top_versatile: {
      category: 'top',
      title: 'Versatile Day-to-Night Layering Tops',
      role: 'Daily Rotation & Fresh Foundation',
      reason: (days, owned) => `With ${days} days of travel, adding versatile tops ensures each morning starts with a crisp, unworn foundation layer.`,
      unlockText: (days) => `Prevents repeated combinations and keeps your daily ensembles feeling fresh and distinguished.`,
      options: [
        {
          tier: 'Option A — Budget',
          name: 'Structured Supima Heavyweight Tee',
          price: '₹699 – ₹999 · $18 – $28',
          material: '100% Long-Staple Supima Cotton',
          desc: 'Substantial opacity and clean drape that maintains crisp structure through long travel days.'
        },
        {
          tier: 'Option B — Balanced',
          name: 'Merino Wool Featherweight Knit',
          price: '₹1,999 – ₹2,899 · $65 – $85',
          material: '100% Ultra-Fine Australian Merino (17.5 Micron)',
          desc: 'Naturally odor-resistant and thermoregulating; wears multiple days comfortably without washing.'
        },
        {
          tier: 'Option C — Premium',
          name: 'Sandwashed Mulberry Silk Shirt',
          price: '₹3,899+ · $125+',
          material: 'Heavyweight Sandwashed Silk Charmeuse',
          desc: 'Subtle matte sheen with fluid liquid drape that elevates even the simplest daytime trousers.'
        }
      ]
    },
    outerwear_weather: {
      category: 'outerwear',
      title: 'Technical Weather-Resilient Outer Layer',
      role: 'Microclimate & Rain Protection',
      reason: (days, owned) => `Rain or temperature drops are expected during your journey. A dedicated weather layer prevents climate discomfort.`,
      unlockText: (days) => `Provides seamless protection against unpredictable rain squalls and brisk evening breezes.`,
      options: [
        {
          tier: 'Option A — Budget',
          name: 'Packable Windproof Travel Mac',
          price: '₹1,499 – ₹1,999 · $45 – $60',
          material: 'Recycled Hydrophobic Ripstop Nylon',
          desc: 'Featherlight 180g water-resistant shell rolling into its own compact travel pouch.'
        },
        {
          tier: 'Option B — Balanced',
          name: 'Modern Single-Breasted Trench Coat',
          price: '₹2,999 – ₹4,299 · $95 – $140',
          material: 'Bonded Cotton Twill with DWR Finish',
          desc: 'Timeless Parisian editorial silhouette providing windproof, water-repellent coverage.'
        },
        {
          tier: 'Option C — Premium',
          name: 'Technical Storm-Shield Travel Coat',
          price: '₹6,500+ · $210+',
          material: '3-Layer Breathable Waterproof Membrane with Merino Lining',
          desc: 'Bespoke tailoring meets high-altitude alpine weather protection in an elegant city overcoat.'
        }
      ]
    },
    footwear_dining: {
      category: 'footwear',
      title: 'Refined Evening & Dining Footwear',
      role: 'Dress Code Compliance & Elegance',
      reason: (days, owned) => `Your itinerary features fine dining or business engagements requiring polished dress shoe standards.`,
      unlockText: (days) => `Ensures effortless entry into exclusive venues without sacrificing ergonomic walking comfort.`,
      options: [
        {
          tier: 'Option A — Budget',
          name: 'Minimalist Faux-Leather City Loafers',
          price: '₹1,199 – ₹1,699 · $35 – $48',
          material: 'Microfiber Vegan Leather with Memory Foam',
          desc: 'Sleek slip-on silhouette with cushioned insoles for comfortable evening walking.'
        },
        {
          tier: 'Option B — Balanced',
          name: 'Hand-Crafted Italian Penny Loafers',
          price: '₹2,899 – ₹4,200 · $90 – $130',
          material: 'Full-Grain Calfskin Leather',
          desc: 'Supple Blake-stitched construction molding to your feet for lifelong refinement.'
        },
        {
          tier: 'Option C — Premium',
          name: 'Goodyear-Welted Belgian Loafers',
          price: '₹5,500+ · $180+',
          material: 'Hand-Polished Box Calf & Leather Outsole',
          desc: 'The pinnacle of luxury sartorial footwear, handmade with unparalleled craftsmanship.'
        }
      ]
    },
    footwear_walking: {
      category: 'footwear',
      title: 'Ergonomic City Walking Sneakers',
      role: 'All-Day Walking & Pavement Comfort',
      reason: (days, owned) => `Your itinerary involves active sightseeing and exploration requiring proper arch support and cushioning.`,
      unlockText: (days) => `Guarantees 12,000+ daily steps across historic cobblestones without foot fatigue or blisters.`,
      options: [
        {
          tier: 'Option A — Budget',
          name: 'Cushioned Breathable Court Sneaker',
          price: '₹1,299 – ₹1,799 · $38 – $52',
          material: 'Engineered Knit Mesh & EVA Outsole',
          desc: 'Lightweight, high-rebound cushioning for daily walking comfort.'
        },
        {
          tier: 'Option B — Balanced',
          name: 'Minimalist Napa Leather Low-Top',
          price: '₹2,999 – ₹3,999 · $90 – $120',
          material: 'Supple Napa Leather & OrthoLite Footbed',
          desc: 'Clean, unbranded architectural luxury sneaker that dresses up or down effortlessly.'
        },
        {
          tier: 'Option C — Premium',
          name: 'Handmade Italian Calfskin Trainer',
          price: '₹5,800+ · $190+',
          material: 'Italian Vachetta Leather & Margom Rubber Sole',
          desc: 'Couture craftsmanship delivering supreme longevity and refined aesthetics.'
        }
      ]
    }
  };

  const RecommendationEngine = {

    /**
     * Helper to compute foundational piece thresholds based on exact trip days
     */
    calculateThresholds: function (days, activities, weather, dressReqs) {
      const d = Math.max(1, parseInt(days, 10) || 5);
      const acts = activities || [];
      const temp = weather ? (weather.temp != null ? weather.temp : 20) : 20;
      const rain = weather ? (weather.rainProb != null ? weather.rainProb : 15) : 15;

      // Realistic tops needed
      let minTops = 1;
      if (d === 2) minTops = 2;
      else if (d === 3) minTops = 2;
      else if (d === 4) minTops = 3;
      else if (d === 5) minTops = 3;
      else if (d >= 6) minTops = Math.min(d, Math.max(3, Math.ceil(d * 0.7)));

      // Realistic bottoms needed
      let minBottoms = 1;
      if (d >= 3 && d <= 4) minBottoms = 2;
      else if (d >= 5 && d <= 7) minBottoms = 2;
      else if (d >= 8) minBottoms = 3;

      const needsOuterwear = temp <= 18 || rain >= 30 || acts.includes('fine_dining') || acts.includes('business');
      const needsRainProtection = rain >= 35;
      const needsDiningFootwear = acts.includes('fine_dining') || acts.includes('business') || (dressReqs && dressReqs.includes('formal'));
      const needsWalkingFootwear = acts.includes('sightseeing') || acts.includes('hiking') || acts.includes('casual_outing');

      return {
        days: d,
        minTops,
        minBottoms,
        needsOuterwear,
        needsRainProtection,
        needsDiningFootwear,
        needsWalkingFootwear
      };
    },

    /**
     * 1. Build Full Capsule Catalog prioritizing user-owned items with rich metadata
     */
    buildCapsuleCatalog: function (state) {
      const profile = (state.genderProfile || 'women').toLowerCase();
      const catalogSource = CAPSULE_TEMPLATES[profile] || CAPSULE_TEMPLATES.women;
      const catalog = [];

      const loved = (state.colorsLove && state.colorsLove.length > 0) ? state.colorsLove : ['champagne', 'navy', 'ivory'];
      const avoided = (state.colorsAvoid || []).map(c => c.toLowerCase().trim());

      // Safe color selector avoiding user-disliked shades
      const pickSafeColor = (preferredColors, fallback = 'ivory') => {
        for (const c of preferredColors) {
          if (!avoided.includes(c.toLowerCase())) return c;
        }
        for (const c of loved) {
          if (!avoided.includes(c.toLowerCase())) return c;
        }
        return avoided.includes(fallback.toLowerCase()) ? 'ivory' : fallback;
      };

      // --- A. Process Rich Wardrobe Items (Stage 4) ---
      if (state.wardrobeItems && state.wardrobeItems.length > 0) {
        state.wardrobeItems.forEach((wItem, idx) => {
          // 100% strict exclusion: do not load item if color is strictly avoided
          if (wItem.color && avoided.includes(wItem.color.toLowerCase().trim())) {
            return;
          }

          catalog.push({
            id: wItem.id || `user_item_${idx}`,
            name: wItem.name || `Wardrobe Item #${idx + 1}`,
            category: wItem.category || 'top',
            subCategory: wItem.subCategory || '',
            color: wItem.color || 'navy',
            material: wItem.material || 'Cotton',
            styles: [wItem.style ? wItem.style.toLowerCase() : 'classic'],
            warmth: parseInt(wItem.warmth, 10) || 3,
            weatherSuitability: Array.isArray(wItem.weatherSuitability) ? wItem.weatherSuitability : ['mild', 'cool', 'sunny'],
            activitySuitability: Array.isArray(wItem.activitySuitability) ? wItem.activitySuitability : ['sightseeing', 'casual_outing'],
            formality: parseInt(wItem.dressLevel, 10) || 3,
            dressLevel: parseInt(wItem.dressLevel, 10) || 3,
            versatility: 5,
            rewearCount: 0,
            isUserOwned: true,
            photoUrl: wItem.photoUrl || null
          });
        });
      }

      // --- B. Fallback to Legacy Uploaded Images if wardrobeItems is empty ---
      if (catalog.length === 0 && state.wardrobeImages && state.wardrobeImages.length > 0) {
        state.wardrobeImages.forEach((img, idx) => {
          const color = pickSafeColor(loved, 'ivory');
          catalog.push({
            id: `user_img_${idx}`,
            name: img.name ? img.name.replace(/\.[^/.]+$/, "") : `Personal Wardrobe Item #${idx + 1}`,
            category: idx % 2 === 0 ? 'top' : 'bottom',
            subCategory: idx % 2 === 0 ? 'T-Shirt / Top' : 'Trousers',
            color: color,
            material: 'Cotton',
            styles: state.styles || ['casual', 'comfortable'],
            warmth: 2,
            weatherSuitability: ['sunny', 'mild', 'cool'],
            activitySuitability: ['sightseeing', 'casual_outing', 'fine_dining'],
            formality: 3,
            dressLevel: 3,
            versatility: 5,
            rewearCount: 0,
            isUserOwned: true,
            photoUrl: img.dataUrl
          });
        });
      }

      // --- C. Fallback to Manual Category Counts if still empty ---
      if (catalog.length === 0 && state.wardrobeCategories) {
        const catMap = {
          tshirts: { name: 'Cotton Jersey Tee', cat: 'top', warmth: 1, form: 1, mat: 'Cotton' },
          shirts: { name: 'Tailored Button-Down Shirt', cat: 'top', warmth: 2, form: 3, mat: 'Cotton' },
          tops: { name: 'Refined Day Top', cat: 'top', warmth: 2, form: 3, mat: 'Silk' },
          dresses: { name: 'Versatile Day-to-Night Dress', cat: 'top', warmth: 2, form: 4, mat: 'Linen' },
          jeans: { name: 'Comfort Straight Denim', cat: 'bottom', warmth: 3, form: 2, mat: 'Denim' },
          trousers: { name: 'Tailored Trousers', cat: 'bottom', warmth: 2, form: 4, mat: 'Merino Wool' },
          shorts: { name: 'Breathable Shorts', cat: 'bottom', warmth: 1, form: 1, mat: 'Linen' },
          skirts: { name: 'Fluid Midi Skirt', cat: 'bottom', warmth: 2, form: 3, mat: 'Silk' },
          jackets: { name: 'Modular Outer Blazer / Jacket', cat: 'outerwear', warmth: 3, form: 4, mat: 'Merino Wool' },
          sweaters: { name: 'Merino Wool Knit', cat: 'top', warmth: 4, form: 3, mat: 'Merino Wool' },
          shoes: { name: 'Ergonomic City Footwear', cat: 'footwear', warmth: 2, form: 3, mat: 'Leather' },
          accessories: { name: 'Curated Accent Accessory', cat: 'accessory', warmth: 1, form: 3, mat: 'Cashmere' }
        };

        Object.entries(state.wardrobeCategories).forEach(([key, count]) => {
          if (count > 0 && catMap[key]) {
            const meta = catMap[key];
            for (let c = 0; c < count; c++) {
              const color = pickSafeColor([loved[(c + catalog.length) % loved.length]], 'navy');
              catalog.push({
                id: `user_cat_${key}_${c}`,
                name: count > 1 ? `${meta.name} (${c + 1})` : meta.name,
                category: meta.cat,
                subCategory: meta.name,
                color: color,
                material: meta.mat,
                styles: state.styles || ['casual', 'minimal'],
                warmth: meta.warmth,
                weatherSuitability: ['sunny', 'mild', 'cool'],
                activitySuitability: ['sightseeing', 'casual_outing', 'fine_dining'],
                formality: meta.form,
                dressLevel: meta.form,
                versatility: 5,
                rewearCount: 0,
                isUserOwned: true
              });
            }
          }
        });
      }

      // --- D. Smart Complementary Gap Filling ---
      // Evaluate user pieces vs realistic trip requirements
      const days = Math.max(1, state.durationDays || 5);
      const thresholds = this.calculateThresholds(days, state.activities, state.weather, state.dressRequirements);

      const userTops = catalog.filter(i => i.category === 'top');
      const userBottoms = catalog.filter(i => i.category === 'bottom');
      const userFootwear = catalog.filter(i => i.category === 'footwear');
      const userOuterwear = catalog.filter(i => i.category === 'outerwear');

      // 1. Supplement curated tops if below threshold to prevent forced repetitive wear
      catalogSource.tops.forEach((t, i) => {
        if (avoided.includes(t.defaultColor.toLowerCase())) return;
        if (userTops.length < thresholds.minTops || i < 2) {
          const color = pickSafeColor([t.defaultColor, ...loved], 'ivory');
          catalog.push({
            id: `capsule_top_${i}`,
            name: t.name,
            category: 'top',
            subCategory: 'Curated Capsule Top',
            color: color,
            material: t.material,
            styles: t.styles,
            warmth: t.warmth,
            weatherSuitability: t.weatherSuitability,
            activitySuitability: ['sightseeing', 'casual_outing', 'fine_dining'],
            formality: t.formality,
            dressLevel: t.dressLevel,
            versatility: t.versatility,
            rewearCount: 0,
            isUserOwned: false
          });
        }
      });

      // 2. Supplement curated bottoms if below threshold to prevent single-bottom dominance
      catalogSource.bottoms.forEach((b, i) => {
        if (avoided.includes(b.defaultColor.toLowerCase())) return;
        if (userBottoms.length < thresholds.minBottoms || i < 2) {
          const color = pickSafeColor([b.defaultColor, ...loved], 'navy');
          catalog.push({
            id: `capsule_bottom_${i}`,
            name: b.name,
            category: 'bottom',
            subCategory: 'Curated Capsule Bottom',
            color: color,
            material: b.material,
            styles: b.styles,
            warmth: b.warmth,
            weatherSuitability: b.weatherSuitability,
            activitySuitability: ['sightseeing', 'casual_outing', 'fine_dining'],
            formality: b.formality,
            dressLevel: b.dressLevel,
            versatility: b.versatility,
            rewearCount: 0,
            isUserOwned: false
          });
        }
      });

      // 3. Supplement curated outerwear if destination demands it
      if (thresholds.needsOuterwear || userOuterwear.length === 0) {
        catalogSource.outerwear.forEach((o, i) => {
          if (avoided.includes(o.defaultColor.toLowerCase())) return;
          const color = pickSafeColor([o.defaultColor, ...loved], 'camel');
          catalog.push({
            id: `capsule_outer_${i}`,
            name: o.name,
            category: 'outerwear',
            subCategory: 'Curated Capsule Outerwear',
            color: color,
            material: o.material,
            styles: o.styles,
            warmth: o.warmth,
            weatherSuitability: o.weatherSuitability,
            activitySuitability: ['sightseeing', 'travel_day', 'fine_dining'],
            formality: o.formality,
            dressLevel: o.dressLevel,
            versatility: o.versatility,
            rewearCount: 0,
            isUserOwned: false
          });
        });
      }

      // 4. Supplement curated footwear
      catalogSource.footwear.forEach((f, i) => {
        if (avoided.includes(f.defaultColor.toLowerCase())) return;
        const color = pickSafeColor([f.defaultColor, ...loved], 'white');
        catalog.push({
          id: `capsule_foot_${i}`,
          name: f.name,
          category: 'footwear',
          subCategory: 'Curated Capsule Footwear',
          color: color,
          material: f.material,
          styles: f.styles,
          warmth: f.warmth,
          weatherSuitability: f.weatherSuitability,
          activitySuitability: ['sightseeing', 'casual_outing', 'fine_dining'],
          formality: f.formality,
          dressLevel: f.dressLevel,
          versatility: f.versatility,
          rewearCount: 0,
          isUserOwned: false
        });
      });

      // 5. Supplement curated accent accessories
      catalogSource.accessories.forEach((a, i) => {
        if (avoided.includes(a.defaultColor.toLowerCase())) return;
        const color = pickSafeColor([a.defaultColor, ...loved], 'champagne');
        catalog.push({
          id: `capsule_acc_${i}`,
          name: a.name,
          category: 'accessory',
          subCategory: 'Curated Accessory',
          color: color,
          material: a.material,
          styles: a.styles,
          warmth: a.warmth,
          weatherSuitability: a.weatherSuitability,
          activitySuitability: ['sightseeing', 'fine_dining'],
          formality: a.formality,
          dressLevel: a.dressLevel,
          versatility: a.versatility,
          rewearCount: 0,
          isUserOwned: false
        });
      });

      return catalog;
    },

    /**
     * 2. Weather Suitability Scoring (0.0 to 1.0)
     */
    scoreWeatherMatch: function (item, weather) {
      if (!weather) return 0.85;

      let score = 0.80;
      const temp = weather.maxTemp != null ? weather.maxTemp : (weather.temp != null ? weather.temp : 20);
      const rainProb = parseInt(weather.rainProb, 10) || 0;
      const windSpeed = parseInt(weather.wind, 10) || 10;
      const warmth = item.warmth || 3;
      const weatherSuit = item.weatherSuitability || [];
      const mat = (item.material || '').toLowerCase();

      // Cold conditions (<= 13°C)
      if (temp <= 13) {
        if (warmth >= 4 || mat.includes('merino') || mat.includes('wool') || mat.includes('cashmere') || mat.includes('fleece')) {
          score += 0.25;
        }
        if (warmth <= 1 && item.category === 'bottom') {
          score -= 0.60;
        }
        if (warmth <= 1 && item.category === 'top') {
          score -= 0.40;
        }
        if (weatherSuit.includes('cold') || weatherSuit.includes('cool')) {
          score += 0.15;
        }
      }
      // Hot / Tropical conditions (>= 24°C)
      else if (temp >= 24) {
        if (warmth === 5) {
          return 0.05;
        }
        if (warmth >= 4) {
          score -= 0.55;
        }
        if (warmth <= 2 || mat.includes('linen') || mat.includes('cotton') || mat.includes('silk')) {
          score += 0.25;
        }
        if (weatherSuit.includes('sunny') || weatherSuit.includes('hot')) {
          score += 0.15;
        }
      }
      // Mild / Temperate (14°C - 23°C)
      else {
        if (warmth === 2 || warmth === 3) score += 0.20;
        if (warmth === 5) score -= 0.40;
      }

      // Rain Resilience (> 35% rain chance)
      if (rainProb >= 35) {
        if (mat.includes('waterproof') || mat.includes('leather') || weatherSuit.includes('rainy') || item.name.toLowerCase().includes('trench') || item.name.toLowerCase().includes('mac')) {
          score += 0.30;
        }
        if (mat.includes('silk') || mat.includes('suede')) {
          score -= 0.45;
        }
      }

      // Wind Protection (> 20 km/h)
      if (windSpeed >= 20) {
        if (item.category === 'outerwear' || weatherSuit.includes('windy') || mat.includes('waterproof') || mat.includes('leather')) {
          score += 0.20;
        }
      }

      return Math.max(0.1, Math.min(1.0, score));
    },

    /**
     * 3. Activity Match Scoring (0.0 to 1.0)
     */
    scoreActivityMatch: function (item, activityKey, dressReqs) {
      let score = 0.75;
      const name = item.name.toLowerCase();
      const mat = (item.material || '').toLowerCase();
      const dressLvl = item.dressLevel || item.formality || 3;
      const actSuit = item.activitySuitability || [];

      // Direct tag match bonus
      if (actSuit.includes(activityKey)) {
        score += 0.25;
      }

      switch (activityKey) {
        case 'hiking':
          if (mat.includes('waterproof') || mat.includes('synthetic') || name.includes('sneaker') || name.includes('stretch')) score += 0.25;
          if (item.category === 'footwear' && (dressLvl >= 4 || name.includes('heel') || name.includes('loaf'))) return 0.05;
          if (dressLvl >= 4 || mat.includes('silk')) score -= 0.45;
          break;

        case 'beach':
          if (mat.includes('linen') || name.includes('slide') || name.includes('short') || name.includes('culotte') || item.warmth === 1) score += 0.25;
          if (item.warmth >= 4 || mat.includes('merino') || mat.includes('wool') || name.includes('blazer')) score -= 0.50;
          break;

        case 'fine_dining':
          if (dressLvl >= 3 || mat.includes('silk') || mat.includes('wool') || name.includes('blazer') || name.includes('trouser') || name.includes('loaf')) score += 0.25;
          if (dressLvl <= 1 || name.includes('short') || name.includes('cargo') || name.includes('gym')) return 0.10;
          break;

        case 'business':
          if (dressLvl >= 3 || name.includes('blazer') || name.includes('oxford') || name.includes('trouser') || name.includes('shirt')) score += 0.25;
          if (dressLvl <= 1 || name.includes('slide') || name.includes('short')) return 0.10;
          break;

        case 'party':
          if (dressLvl >= 3 || mat.includes('silk') || name.includes('denim') || name.includes('boot') || name.includes('blazer')) score += 0.20;
          break;

        case 'cultural':
          if (item.category === 'bottom' && item.name.toLowerCase().includes('short')) score -= 0.50;
          if (dressLvl >= 2 && (name.includes('trouser') || name.includes('skirt') || name.includes('oxford'))) score += 0.20;
          break;

        case 'travel_day':
          if (mat.includes('cotton') || mat.includes('merino') || name.includes('stretch') || name.includes('sneaker') || name.includes('knit')) score += 0.25;
          break;

        default:
          if (name.includes('sneaker') || name.includes('trouser') || name.includes('tee') || name.includes('knit')) score += 0.20;
      }

      return Math.max(0.1, Math.min(1.0, score));
    },

    /**
     * 4. Color Matching Algorithm
     */
    scoreColorMatch: function (topColor, bottomColor, outerColor, state) {
      const loved = (state.colorsLove || []).map(c => c.toLowerCase().trim());
      const avoided = (state.colorsAvoid || []).map(c => c.toLowerCase().trim());

      const cTop = (topColor || '').toLowerCase().trim();
      const cBot = (bottomColor || '').toLowerCase().trim();
      const cOut = outerColor ? outerColor.toLowerCase().trim() : null;

      // Strict check: if any garment has an avoided color, fail hard
      if (avoided.includes(cTop) || avoided.includes(cBot) || (cOut && avoided.includes(cOut))) {
        return 0.05;
      }

      let score = 0.80;

      // Loved colors bonus
      if (loved.includes(cTop)) score += 0.10;
      if (loved.includes(cBot)) score += 0.10;
      if (cOut && loved.includes(cOut)) score += 0.05;

      // Harmonic neutral pairings
      const neutralColors = ['ivory', 'navy', 'onyx', 'black', 'white', 'slate', 'grey', 'camel', 'beige'];
      if (neutralColors.includes(cTop) && neutralColors.includes(cBot)) {
        score += 0.10;
      }

      // Monochromatic luxury harmony
      if (cTop === cBot && ['navy', 'onyx', 'black', 'ivory', 'camel'].includes(cTop)) {
        score += 0.15;
      }

      return Math.min(1.0, score);
    },

    /**
     * 5. Style Profile & Silhouette Match Scoring
     */
    scoreStyleAndFit: function (item, state) {
      let score = 0.80;
      const userStyles = (state.styles || ['classic', 'minimal']).map(s => s.toLowerCase());
      const itemStyles = (item.styles || []).map(s => s.toLowerCase());

      const hasMatch = itemStyles.some(s => userStyles.includes(s));
      if (hasMatch) score += 0.15;

      const fitPref = state.fitPreference || 'regular';
      if (fitPref === 'oversized' && item.name.toLowerCase().includes('relaxed')) score += 0.10;
      if (fitPref === 'fitted' && item.name.toLowerCase().includes('tailored')) score += 0.10;
      if (fitPref === 'flowing' && (item.name.toLowerCase().includes('fluid') || (item.material && item.material.toLowerCase().includes('silk')))) score += 0.10;

      return Math.min(1.0, score);
    },

    /**
     * 6. Composite Outfit Compatibility Score (0–100%)
     */
    calculateCompatibilityScore: function (top, bottom, outer, footwear, activityKey, weather, state) {
      if (!top || !bottom) return 80;
      const sWeatherTop = this.scoreWeatherMatch(top, weather);
      const sWeatherBot = this.scoreWeatherMatch(bottom, weather);
      const sWeather = (sWeatherTop + sWeatherBot) / 2;

      const sActTop = this.scoreActivityMatch(top, activityKey, state.dressRequirements);
      const sActBot = this.scoreActivityMatch(bottom, activityKey, state.dressRequirements);
      const sActFoot = footwear ? this.scoreActivityMatch(footwear, activityKey, state.dressRequirements) : 0.85;
      const sAct = (sActTop + sActBot + sActFoot) / 3;

      const sColor = this.scoreColorMatch(top.color, bottom.color, outer ? outer.color : null, state);
      const sStyle = (this.scoreStyleAndFit(top, state) + this.scoreStyleAndFit(bottom, state)) / 2;

      const raw = (sWeather * 0.30) + (sAct * 0.30) + (sColor * 0.20) + (sStyle * 0.20);
      const percentage = Math.round(78 + (raw * 20));
      return Math.min(99, Math.max(80, percentage));
    },

    /**
     * 7. Multi-Day Trip Itinerary Generator with Realistic Reuse Rules & No Blind Repetition
     * Exact Trip Days is the Master Constraint: generates Day 1 through Day N only.
     */
    generateTripItinerary: function (state) {
      const catalog = this.buildCapsuleCatalog(state);
      const days = Math.max(1, parseInt(state.durationDays, 10) || 5);
      const itinerary = [];
      const activities = state.activities && state.activities.length ? state.activities : ['sightseeing', 'fine_dining', 'casual_outing'];
      const weatherForecasts = (state.weather && state.weather.dailyForecasts) || [];

      const tops = catalog.filter(i => i.category === 'top');
      const bottoms = catalog.filter(i => i.category === 'bottom');
      const outers = catalog.filter(i => i.category === 'outerwear');
      const shoes = catalog.filter(i => i.category === 'footwear');
      const accessories = catalog.filter(i => i.category === 'accessory');

      const fitPref = state.fitPreference || 'regular';
      const fitAdjectives = {
        fitted: 'Sculpted Tailored',
        regular: 'Classic Balanced',
        relaxed: 'Relaxed Fluid',
        oversized: 'Architectural Oversized',
        flowing: 'Cascading Breezy',
        none: 'Tailored'
      };
      const fitAdj = fitAdjectives[fitPref] || 'Tailored';

      // Tracking wear history across days
      const wornTopsHistory = [];
      const wornBottomsHistory = [];
      const wornCombosHistory = new Set();
      const itemWearCounts = {};

      const selectGarment = (candidates, slot, actKey, forecast, dayIndex, excludeId = null, pairedItem = null) => {
        if (!candidates || candidates.length === 0) return null;

        let eligible = candidates;
        if (excludeId) {
          eligible = candidates.filter(c => c.id !== excludeId);
          if (eligible.length === 0) eligible = candidates;
        }

        let bestItem = eligible[0];
        let bestScore = -99999;

        eligible.forEach(item => {
          const sWeather = this.scoreWeatherMatch(item, forecast);
          const sActivity = this.scoreActivityMatch(item, actKey, state.dressRequirements);
          const sStyle = this.scoreStyleAndFit(item, state);

          if (sWeather < 0.20 || sActivity < 0.20) return;

          let score = (sWeather * 0.35) + (sActivity * 0.35) + (sStyle * 0.30);

          if (item.isUserOwned) {
            score += 0.35;
          }

          // REPETITION PENALTY LOGIC:
          // 1. Used Yesterday (dayIndex - 1)
          if (dayIndex > 0) {
            const yesterdayItem = slot === 'top' ? wornTopsHistory[dayIndex - 1] : (slot === 'bottom' ? wornBottomsHistory[dayIndex - 1] : null);
            if (yesterdayItem && yesterdayItem.id === item.id) {
              if (slot === 'top') {
                score -= 0.70;
              } else if (slot === 'bottom') {
                const otherBottoms = candidates.filter(b => b.id !== item.id);
                score -= otherBottoms.length > 0 ? 0.55 : 0.15;
              } else if (slot === 'outerwear') {
                score += 0.05;
              } else if (slot === 'footwear') {
                score -= 0.08;
              }
            }
          }

          // 2. Used 2 Days Ago (dayIndex - 2)
          if (dayIndex >= 2) {
            const twoDaysAgoItem = slot === 'top' ? wornTopsHistory[dayIndex - 2] : (slot === 'bottom' ? wornBottomsHistory[dayIndex - 2] : null);
            if (twoDaysAgoItem && twoDaysAgoItem.id === item.id) {
              if (slot === 'top') {
                score -= 0.30;
              } else if (slot === 'bottom') {
                score += 0.12;
              }
            }
          }

          // 3. Complete Outfit Repetition Penalty (Same Top + Same Bottom)
          if (pairedItem) {
            const comboKey = slot === 'top' ? `${item.id}__${pairedItem.id}` : `${pairedItem.id}__${item.id}`;
            if (wornCombosHistory.has(comboKey)) {
              score -= 1.20;
            }
          }

          // 4. Cumulative Wear-Frequency Penalty
          const priorWears = itemWearCounts[item.id] || 0;
          score -= (priorWears * 0.15);
          if (slot === 'bottom' && priorWears >= Math.ceil(days / 2)) {
            score -= 0.35;
          }

          if (score > bestScore) {
            bestScore = score;
            bestItem = item;
          }
        });

        return bestItem;
      };

      // Loop strictly through days 1 to N
      for (let d = 1; d <= days; d++) {
        const dayIdx = d - 1;

        let actKey;
        if (d === 1 && activities.includes('travel_day')) actKey = 'travel_day';
        else if (d === days && activities.includes('travel_day')) actKey = 'travel_day';
        else actKey = activities[(d - 1) % activities.length];

        const dayForecast = weatherForecasts[d - 1] || null;
        const temp = dayForecast ? dayForecast.maxTemp : (state.weather ? state.weather.temp : 21);
        const rainProb = dayForecast ? dayForecast.rainProb : 15;

        // --- PRIMARY OUTFIT SELECTION ---
        const primaryBottom = selectGarment(bottoms, 'bottom', actKey, dayForecast, dayIdx) || bottoms[0];
        const primaryTop = selectGarment(tops, 'top', actKey, dayForecast, dayIdx, null, primaryBottom) || tops[0];

        let primaryOuter = null;
        if (outers.length > 0 && (temp <= 18 || rainProb >= 30 || actKey === 'fine_dining' || actKey === 'travel_day')) {
          primaryOuter = selectGarment(outers, 'outerwear', actKey, dayForecast, dayIdx);
        }

        let primaryFootwear = shoes[0];
        if (actKey === 'fine_dining' || actKey === 'business') {
          primaryFootwear = shoes.find(s => s.dressLevel >= 3 || s.formality >= 3) || shoes[0];
        } else if (actKey === 'hiking' || actKey === 'sightseeing') {
          primaryFootwear = shoes.find(s => s.name.toLowerCase().includes('sneaker') || s.name.toLowerCase().includes('walking') || (s.material && s.material.toLowerCase().includes('leather'))) || shoes[0];
        } else if (actKey === 'beach') {
          primaryFootwear = shoes.find(s => s.name.toLowerCase().includes('slide') || s.warmth === 1) || shoes[0];
        }

        const primaryAcc = accessories.length > 0 ? accessories[(d - 1) % accessories.length] : null;

        // Record Primary in History
        wornTopsHistory[dayIdx] = primaryTop;
        wornBottomsHistory[dayIdx] = primaryBottom;
        if (primaryTop && primaryBottom) {
          wornCombosHistory.add(`${primaryTop.id}__${primaryBottom.id}`);
          itemWearCounts[primaryTop.id] = (itemWearCounts[primaryTop.id] || 0) + 1;
          itemWearCounts[primaryBottom.id] = (itemWearCounts[primaryBottom.id] || 0) + 1;
        }
        if (primaryOuter) itemWearCounts[primaryOuter.id] = (itemWearCounts[primaryOuter.id] || 0) + 1;
        if (primaryFootwear) itemWearCounts[primaryFootwear.id] = (itemWearCounts[primaryFootwear.id] || 0) + 1;

        const primaryComp = this.calculateCompatibilityScore(primaryTop, primaryBottom, primaryOuter, primaryFootwear, actKey, dayForecast, state);
        const primaryRationale = this.generateStylingRationale(primaryTop, primaryBottom, primaryOuter, primaryFootwear, actKey, dayForecast, state);

        // --- DISTINCT ALTERNATIVE OUTFIT SELECTION ---
        const altTop = selectGarment(tops, 'top', actKey, dayForecast, dayIdx, primaryTop ? primaryTop.id : null) || primaryTop;
        const altBottom = selectGarment(bottoms, 'bottom', actKey, dayForecast, dayIdx, primaryBottom ? primaryBottom.id : null) || primaryBottom;
        
        let altFootwear = primaryFootwear;
        const otherShoes = shoes.filter(s => s.id !== (primaryFootwear ? primaryFootwear.id : ''));
        if (otherShoes.length > 0) {
          altFootwear = (actKey === 'fine_dining' || actKey === 'business') 
            ? (otherShoes.find(s => s.dressLevel >= 3) || otherShoes[0])
            : otherShoes[0];
        }

        let altOuter = primaryOuter;
        if (outers.length > 1 && primaryOuter) {
          altOuter = outers.find(o => o.id !== primaryOuter.id) || primaryOuter;
        }

        const altComp = this.calculateCompatibilityScore(altTop, altBottom, altOuter, altFootwear, actKey, dayForecast, state);
        const altRationale = this.generateStylingRationale(altTop, altBottom, altOuter, altFootwear, actKey, dayForecast, state);

        itinerary.push({
          dayNumber: d,
          activityKey: actKey,
          activityTitle: this.getActivityTitle(actKey),
          forecast: dayForecast,
          top: primaryTop,
          bottom: primaryBottom,
          outerwear: primaryOuter,
          footwear: primaryFootwear,
          accessory: primaryAcc,
          fitAdjective: fitAdj,
          compatibility: primaryComp,
          rationale: primaryRationale,
          alternative: {
            top: altTop,
            bottom: altBottom,
            outerwear: altOuter,
            footwear: altFootwear,
            accessory: primaryAcc,
            fitAdjective: fitAdj,
            compatibility: altComp,
            rationale: altRationale
          },
          activeLook: 'primary'
        });
      }

      return {
        catalog: catalog,
        itinerary: itinerary,
        sufficiency: this.analyzeWardrobeSufficiency(catalog, itinerary, state),
        efficiency: this.calculatePackingEfficiency(catalog, itinerary, state),
        priorities: this.getPackingPriorities(catalog, itinerary, state),
        reuseMatrix: this.getWardrobeReuseMatrix(catalog, itinerary),
        travelEssentials: this.getTravelEssentials(state),
        whatNotToPack: this.getWhatNotToPack(catalog, state, itinerary)
      };
    },

    /**
     * 8. 3-Tier Wardrobe Sufficiency & Smart Shopping Gap Detection
     */
    analyzeWardrobeSufficiency: function (catalog, itinerary, state) {
      const destination = state.destination || 'your destination';
      const days = Math.max(1, parseInt(state.durationDays, 10) || (itinerary ? itinerary.length : 5));
      const thresholds = this.calculateThresholds(days, state.activities, state.weather, state.dressRequirements);

      const totalPiecesInItinerary = new Set();
      const ownedPiecesUsed = new Set();
      const capsulePiecesUsed = new Set();

      itinerary.forEach(day => {
        ['top', 'bottom', 'outerwear', 'footwear', 'accessory'].forEach(slot => {
          const item = day[slot];
          if (item) {
            totalPiecesInItinerary.add(item.id);
            if (item.isUserOwned) {
              ownedPiecesUsed.add(item.id);
            } else {
              capsulePiecesUsed.add(item.id);
            }
          }
        });
      });

      const totalCount = totalPiecesInItinerary.size;
      const ownedCount = ownedPiecesUsed.size;
      const capsuleCount = capsulePiecesUsed.size;

      const userTops = catalog.filter(i => i.isUserOwned && i.category === 'top');
      const userBottoms = catalog.filter(i => i.isUserOwned && i.category === 'bottom');
      const userOuters = catalog.filter(i => i.isUserOwned && i.category === 'outerwear');
      const userFootwear = catalog.filter(i => i.isUserOwned && i.category === 'footwear');
      const totalUserPieces = userTops.length + userBottoms.length + userOuters.length + userFootwear.length;

      const hasUserItems = (state.wardrobeItems && state.wardrobeItems.length > 0) || 
                           (state.wardrobeImages && state.wardrobeImages.length > 0) ||
                           (state.wardrobeCategories && Object.values(state.wardrobeCategories).some(v => v > 0));

      let coveragePct = 0;
      if (totalCount > 0) {
        coveragePct = Math.round((ownedCount / totalCount) * 100);
      }

      // --- Detect Specific Shopping Gaps ---
      const shoppingGaps = [];

      // 1. Bottoms Gap: Not enough bottoms for the duration (e.g. 1 bottom for 5 days)
      if (userBottoms.length < thresholds.minBottoms && days >= 3) {
        const gapInfo = SHOPPING_GAP_CATALOG.bottom_neutral;
        shoppingGaps.push({
          key: 'bottom_neutral',
          category: 'bottom',
          title: gapInfo.title,
          role: gapInfo.role,
          reason: gapInfo.reason(days, userBottoms.length),
          unlockText: gapInfo.unlockText(days),
          options: gapInfo.options
        });
      }

      // 2. Tops Gap: Not enough tops for trip duration
      if (userTops.length < thresholds.minTops) {
        const gapInfo = SHOPPING_GAP_CATALOG.top_versatile;
        shoppingGaps.push({
          key: 'top_versatile',
          category: 'top',
          title: gapInfo.title,
          role: gapInfo.role,
          reason: gapInfo.reason(days, userTops.length),
          unlockText: gapInfo.unlockText(days),
          options: gapInfo.options
        });
      }

      // 3. Weather Outerwear Gap: Rain or cold expected without user outer piece
      if (thresholds.needsOuterwear && userOuters.length === 0) {
        const gapInfo = SHOPPING_GAP_CATALOG.outerwear_weather;
        shoppingGaps.push({
          key: 'outerwear_weather',
          category: 'outerwear',
          title: gapInfo.title,
          role: gapInfo.role,
          reason: gapInfo.reason(days, userOuters.length),
          unlockText: gapInfo.unlockText(days),
          options: gapInfo.options
        });
      }

      // 4. Dining / Formal Footwear Gap: Fine dining/business without formal shoes
      if (thresholds.needsDiningFootwear) {
        const hasFormalShoe = userFootwear.some(s => s.dressLevel >= 3 || s.formality >= 3);
        if (!hasFormalShoe) {
          const gapInfo = SHOPPING_GAP_CATALOG.footwear_dining;
          shoppingGaps.push({
            key: 'footwear_dining',
            category: 'footwear',
            title: gapInfo.title,
            role: gapInfo.role,
            reason: gapInfo.reason(days, userFootwear.length),
            unlockText: gapInfo.unlockText(days),
            options: gapInfo.options
          });
        }
      }

      // --- CLASSIFICATION INTO 3 TIERS ---

      // CASE 1: INSUFFICIENT (Zero or near-zero wardrobe logged)
      if (!hasUserItems || totalUserPieces <= 1) {
        const starterCapsule = {
          headline: "Smart Starter Capsule Synthesized",
          totalPieces: totalCount,
          breakdown: [
            { category: 'Tops', count: Math.max(3, thresholds.minTops), detail: 'Neutral tees, fine merino knit, and day-to-night shirt' },
            { category: 'Bottoms', count: Math.max(2, thresholds.minBottoms), detail: 'Tailored fluid trousers and dark straight denim' },
            { category: 'Outerwear', count: thresholds.needsOuterwear ? 1 : 1, detail: 'Technical weather-resilient trench or unstructured blazer' },
            { category: 'Footwear', count: 2, detail: 'Ergonomic walking sneakers and Italian leather loafers' },
            { category: 'Accessories', count: 2, detail: 'Compact leather crossbody and brushed cashmere scarf' }
          ]
        };

        return {
          status: 'INSUFFICIENT',
          isSufficient: false,
          coveragePercentage: 0,
          ownedPiecesCount: 0,
          totalPiecesCount: totalCount,
          capsulePiecesCount: totalCount,
          headline: "Your wardrobe doesn't currently cover this trip.",
          badgeText: "✦ STARTER CAPSULE RECOMMENDED",
          description: `No personal wardrobe was logged for ${destination}. Our algorithmic stylist has synthesized a minimalist Smart Starter Capsule calibrated for your ${days}-day itinerary, scheduled activities, and local microclimate.`,
          highlights: [
            { val: `${totalCount}`, label: "Curated Pieces" },
            { val: "100%", label: "Microclimate Match" },
            { val: "Starter", label: "Capsule Architecture" }
          ],
          shoppingGaps: shoppingGaps.length > 0 ? shoppingGaps : [SHOPPING_GAP_CATALOG.bottom_neutral, SHOPPING_GAP_CATALOG.top_versatile],
          starterCapsule: starterCapsule
        };
      }

      // CASE 2: PARTIALLY SUFFICIENT (Wardrobe covers basics, but lacks rotation depth or weather piece)
      if (shoppingGaps.length > 0 || capsuleCount > 0 || (userBottoms.length === 1 && days >= 4)) {
        return {
          status: 'PARTIALLY_SUFFICIENT',
          isSufficient: false,
          coveragePercentage: coveragePct,
          ownedPiecesCount: ownedCount,
          totalPiecesCount: totalCount,
          capsulePiecesCount: capsuleCount,
          headline: "Your wardrobe covers the basics, but needs a few additions.",
          badgeText: "✦ WARDROBE NEEDS A FEW ADDITIONS",
          description: `Your wardrobe covers key essentials, but doesn't provide enough rotation variety for this ${days}-day itinerary. We've supplemented targeted capsule pieces to eliminate repetitive combinations and safeguard against microclimate shifts.`,
          highlights: [
            { val: `${ownedCount}`, label: "Owned Pieces Utilized" },
            { val: `${shoppingGaps.length}`, label: "Suggested Additions" },
            { val: `${coveragePct}%`, label: "Wardrobe Coverage" }
          ],
          shoppingGaps: shoppingGaps,
          starterCapsule: null
        };
      }

      // CASE 3: FULLY SUFFICIENT (100% Wardrobe Coverage without forced reuse)
      return {
        status: 'FULLY_SUFFICIENT',
        isSufficient: true,
        coveragePercentage: 100,
        ownedPiecesCount: ownedCount,
        totalPiecesCount: totalCount,
        capsulePiecesCount: 0,
        headline: "You don't need to buy anything.",
        badgeText: "✦ WARDROBE SUFFICIENCY VERIFIED",
        description: `Your existing wardrobe completely covers your trip to ${destination}. Every microclimate variation, scheduled activity, and evening dress code is 100% satisfied by pieces you already own.`,
        highlights: [
          { val: `${ownedCount}`, label: "Owned Pieces Utilized" },
          { val: "0", label: "New Purchases Required" },
          { val: "100%", label: "Microclimate Match" },
          { val: "Maximized", label: "Combinatorial Variety" }
        ],
        shoppingGaps: [],
        starterCapsule: null
      };
    },

    /**
     * 9. Uplifting, Non-Judgmental Styling Rationale
     */
    generateStylingRationale: function (top, bottom, outer, footwear, actKey, forecast, state) {
      if (!top || !bottom) {
        return {
          whyThisWorks: 'Effortless tailored harmony engineered for balanced travel comfort.',
          colorPairing: 'Refined tonal palette.',
          fitComfort: 'Balanced classic drape.',
          weatherSuitability: 'Calibrated for mild conditions.',
          activitySuitability: 'Curated for your day itinerary.',
          anotherOption: 'Explore alternate knit or shirt layering.'
        };
      }

      const fitPref = state.fitPreference || 'regular';
      const weatherText = forecast ? `${forecast.condition} (${forecast.maxTemp}°C)` : (state.weather ? `${state.weather.dayTemp} · ${state.weather.condition}` : 'mild conditions');
      const lovedColors = state.colorsLove || ['champagne', 'navy', 'ivory'];

      const whyMap = {
        travel_day: 'Engineered for thermal balance and freedom of movement during transit. Breathable base fibers pair with a structured outer silhouette so you arrive poised and uncreased.',
        fine_dining: 'Dignified nighttime refinement without packing excess single-use garments. Draping the outer layer over the shoulders shifts the silhouette into effortless evening luxury.',
        beach: 'Natural breathable weaves encourage sea-breeze airflow while offering gentle UV protection during midday coastal strolls.',
        hiking: 'Ergonomic stretch separates maintain joint agility on varied terrain, while modular mid-layers regulate core temperature across elevation changes.',
        business: 'Clean, architectural proportions balance modern minimalism with executive poise. Crisp neckline definition projects confidence without rigid constriction.',
        party: 'High-octane tonal harmony catching evening candlelight, grounded by walking-friendly footwear that carries you comfortably from aperitifs to late hours.',
        cultural: 'Thoughtfully calibrated to respect cultural etiquette and sacred site modesty through generous coverage, without adding thermal weight or bulk.',
        default: `Calibrated for 10,000+ steps across city pavements in ${weatherText}. Foundation bottoms match effortlessly with your top layer, eliminating morning decision fatigue.`
      };
      const whyThisWorks = whyMap[actKey] || whyMap.default;

      let colorPairing = `Anchored in your preferred palette (${this.getColorLabel(top.color)} and ${this.getColorLabel(bottom.color)}), balanced with soft tonal depth. Creates rich visual cohesion without stark contrast.`;
      if (state.photoColorData && state.photoColorData.isWarm) {
        colorPairing += ` Warm undertones harmonize seamlessly with your natural chromatic illumination.`;
      }

      const fitMap = {
        relaxed: 'Cut with relaxed shoulder ease and generous room to move, prioritizing all-day fluid comfort across cobblestones and transit corridors.',
        fitted: 'Sculpted with tailored precision that follows your natural contours cleanly, utilizing ergonomic natural stretch to maintain complete comfort.',
        oversized: 'Contemporary architectural volume creates editorial statement presence while ensuring maximum air circulation during active daylight hours.',
        flowing: 'Lightweight cascading drape catches gentle breezes, providing cooling ease and buoyant mobility.',
        regular: 'Balanced classic drape calibrated for versatile comfort, giving you effortless mobility while holding clean, timeless tailoring lines.'
      };
      const fitComfort = fitMap[fitPref] || fitMap.regular;

      const rainProb = forecast ? forecast.rainProb : 15;
      const rainNote = rainProb >= 35 ? ` Reinforced with water-resistant layering for the ${rainProb}% rain probability.` : ` Accommodates diurnal shifts between sunny daylight and cooler evening breezes.`;
      const weatherSuitability = `Calibrated for ${weatherText}.${rainNote}`;

      const actTitle = this.getActivityTitle(actKey);
      const activitySuitability = `Curated specifically for ${actTitle}—ensuring you feel completely poised without feeling restricted or overdressed.`;

      const altColor = lovedColors.find(c => c !== top.color) || 'champagne';
      const anotherOption = `Prefer a slightly different tone? Swap the primary layer for a ${this.getColorLabel(altColor)} knit layer to introduce gentle textural variety using already-packed capsule pieces.`;

      return {
        whyThisWorks: whyThisWorks,
        colorPairing: colorPairing,
        fitComfort: fitComfort,
        weatherSuitability: weatherSuitability,
        activitySuitability: activitySuitability,
        anotherOption: anotherOption
      };
    },

    /**
     * 10. Packing Efficiency Score (0–100)
     */
    calculatePackingEfficiency: function (catalog, itinerary, state) {
      const days = itinerary.length || 5;
      const uniqueItemsUsed = new Set();

      itinerary.forEach(day => {
        if (day.top) uniqueItemsUsed.add(day.top.id);
        if (day.bottom) uniqueItemsUsed.add(day.bottom.id);
        if (day.outerwear) uniqueItemsUsed.add(day.outerwear.id);
        if (day.footwear) uniqueItemsUsed.add(day.footwear.id);
      });

      const uniqueCount = Math.max(3, uniqueItemsUsed.size);
      const totalOutfitsPossible = Math.max(days * 2, Math.round(uniqueCount * 2.6));

      const ratio = totalOutfitsPossible / uniqueCount;
      const efficiencyScore = Math.min(99, Math.round(72 + (ratio * 8)));

      const luggageCapacity = state.clothingCount || 7;
      const luggageVolumePct = Math.min(95, Math.max(40, Math.round((uniqueCount / luggageCapacity) * 75)));

      let verdict = 'Outstanding Combinatorial Ratio';
      if (efficiencyScore < 85) verdict = 'Efficient Multi-Look Matrix';

      return {
        score: efficiencyScore,
        uniquePieces: uniqueCount,
        totalCombinations: totalOutfitsPossible,
        luggageVolumePct: luggageVolumePct,
        verdict: verdict
      };
    },

    /**
     * 11. Packing Priority Matrix / Consolidated "What to Pack" List (4 Columns)
     */
    getPackingPriorities: function (catalog, itinerary, state) {
      const days = (state && state.durationDays) || (itinerary ? itinerary.length : 5);

      const itineraryUsage = new Map();

      if (Array.isArray(itinerary)) {
        itinerary.forEach(day => {
          ['top', 'bottom', 'outerwear', 'footwear', 'accessory'].forEach(slot => {
            const it = day[slot];
            if (!it) return;

            const normName = (it.name || '').toLowerCase().replace(/\s*\(your wardrobe\)\s*/i, '').trim();
            const normColor = (it.color || '').toLowerCase().trim();
            const normCat = (it.category || '').toLowerCase().trim();
            const canonicalKey = it.id ? `${it.id.toLowerCase()}__${normColor}` : `${normName}__${normColor}__${normCat}`;

            if (!itineraryUsage.has(canonicalKey)) {
              itineraryUsage.set(canonicalKey, {
                item: it,
                canonicalKey: canonicalKey,
                days: new Set([day.dayNumber]),
                count: 1
              });
            } else {
              const entry = itineraryUsage.get(canonicalKey);
              entry.days.add(day.dayNumber);
              entry.count = entry.days.size;
            }
          });
        });
      }

      const mustPack = [];
      const recommended = [];
      const optional = [];
      const skip = [];
      const seenItemKeys = new Set();

      const addItemToPriority = (targetList, it, count, reason) => {
        const normName = (it.name || '').toLowerCase().replace(/\s*\(your wardrobe\)\s*/i, '').trim();
        const normColor = (it.color || '').toLowerCase().trim();
        const normCat = (it.category || '').toLowerCase().trim();
        const canonicalKey = it.id ? `${it.id.toLowerCase()}__${normColor}` : `${normName}__${normColor}__${normCat}`;

        if (seenItemKeys.has(canonicalKey)) return;
        seenItemKeys.add(canonicalKey);

        const isOwned = it.isUserOwned;
        const ownedLabel = isOwned ? ' (Your Wardrobe)' : '';
        const wearLabel = count > 1 ? ` × ${count} wears` : '';

        targetList.push({
          name: `${it.name}${ownedLabel}${wearLabel}`,
          baseName: it.name,
          category: it.category,
          wears: count,
          isUserOwned: isOwned,
          reason: reason
        });
      };

      itineraryUsage.forEach(entry => {
        const it = entry.item;
        const count = entry.count;
        const cat = it.category;

        if (count >= 2 || cat === 'bottom' || cat === 'footwear') {
          const reasonText = count >= 2
            ? `Worn in ${count} distinct looks across ${days}-day trip.`
            : 'Foundational footwear / wardrobe anchor.';
          addItemToPriority(mustPack, it, count, reasonText);
        } else if (count === 1) {
          if (cat === 'accessory') {
            addItemToPriority(optional, it, count, 'Compact accent piece; negligible luggage weight.');
          } else {
            const suit = it.weatherSuitability && it.weatherSuitability[0] ? it.weatherSuitability[0] : 'scheduled';
            addItemToPriority(recommended, it, count, `Calibrated for ${suit} excursion.`);
          }
        }
      });

      if (Array.isArray(catalog)) {
        catalog.forEach(item => {
          const normName = (item.name || '').toLowerCase().replace(/\s*\(your wardrobe\)\s*/i, '').trim();
          const normColor = (item.color || '').toLowerCase().trim();
          const normCat = (item.category || '').toLowerCase().trim();
          const canonicalKey = item.id ? `${item.id.toLowerCase()}__${normColor}` : `${normName}__${normColor}__${normCat}`;

          if (seenItemKeys.has(canonicalKey)) return;

          if (item.category === 'accessory') {
            addItemToPriority(optional, item, 0, 'Compact accent piece; negligible luggage weight.');
          }
        });
      }

      skip.push(
        { name: 'Single-Use Cocktail Dresses', reason: 'Unnecessary bulk. Foundation separates accessorize into evening glamour.' },
        { name: 'Bulky Non-Modular Fleece', reason: 'Takes 40% luggage volume. Fine merino layering provides identical warmth.' }
      );

      return {
        mustPack: mustPack,
        recommended: recommended,
        optional: optional,
        skip: skip
      };
    },

    /**
     * 12. Wardrobe Reuse Matrix ("One Item → Multiple Looks")
     */
    getWardrobeReuseMatrix: function (catalog, itinerary) {
      const matrix = [];
      const itemUsage = {};

      itinerary.forEach(day => {
        ['bottom', 'outerwear', 'top', 'footwear'].forEach(slot => {
          const item = day[slot];
          if (item) {
            if (!itemUsage[item.id]) {
              itemUsage[item.id] = {
                name: item.name + (item.isUserOwned ? ' (Your Wardrobe)' : ''),
                category: item.category,
                days: []
              };
            }
            if (!itemUsage[item.id].days.includes(day.dayNumber)) {
              itemUsage[item.id].days.push(day.dayNumber);
            }
          }
        });
      });

      Object.values(itemUsage).forEach(entry => {
        matrix.push({
          name: entry.name,
          category: entry.category,
          days: entry.days.sort((a, b) => a - b)
        });
      });

      return matrix.sort((a, b) => b.days.length - a.days.length);
    },

    /**
     * 13. Travel Essentials & Hygiene Checklist
     */
    getTravelEssentials: function (state) {
      const essentials = [
        { name: 'Universal Plug Adapter & 65W GaN Charger', detail: 'Compact power block charging phone and laptop simultaneously.' },
        { name: 'Solid Bar Grooming & Refillable Toiletries', detail: 'TSA-compliant liquid-free shampoo and solid cleanser.' },
        { name: 'Blister Relief & Ergonomic Insoles', detail: 'Hydrocolloid patches for 12,000+ daily steps.' },
        { name: 'Wrinkle Release Spray & Steamer Cloth', detail: 'Eliminates luggage creases without searching for a hotel iron.' }
      ];

      const backups = state.backups || [];
      if (backups.includes('period_care')) {
        essentials.push({
          name: 'Discreet Period & Menstrual Comfort Kit',
          detail: 'Compact emergency pouch with organic cotton care and heat patches.'
        });
      }
      if (backups.includes('stain_remover')) {
        essentials.push({
          name: 'Active Enzyme Stain Remover Pen',
          detail: 'Removes coffee, wine, and olive oil spots instantly on capsule fabrics.'
        });
      }
      if (backups.includes('rain_backup')) {
        essentials.push({
          name: 'Ultra-Light Titanium Pocket Umbrella',
          detail: 'Windproof 140g shelter fitting inside a coat pocket.'
        });
      }

      return essentials;
    },

    /**
     * 14. What Not To Pack Editorial Advice (Single Consolidated List)
     */
    getWhatNotToPack: function (catalog, state, itinerary) {
      const temp = state.weather ? state.weather.temp : 20;
      const dest = state.destination || 'your destination';
      
      // Determine pieces actually selected for the trip itinerary
      const packedIds = new Set();
      if (Array.isArray(itinerary)) {
        itinerary.forEach(day => {
          if (day.top && day.top.id) packedIds.add(day.top.id);
          if (day.bottom && day.bottom.id) packedIds.add(day.bottom.id);
          if (day.outerwear && day.outerwear.id) packedIds.add(day.outerwear.id);
          if (day.footwear && day.footwear.id) packedIds.add(day.footwear.id);
          if (day.accessory && day.accessory.id) packedIds.add(day.accessory.id);
        });
      }
      if (packedIds.size === 0 && Array.isArray(catalog)) {
        catalog.forEach(i => packedIds.add(i.id));
      }

      const list = [];

      // 1. User wardrobe items left behind with intelligent rationale (Pack Less, Wear More)
      if (Array.isArray(state.wardrobeItems) && state.wardrobeItems.length > 0) {
        const excludedUserItems = state.wardrobeItems.filter(item => item && item.id && !packedIds.has(item.id));
        excludedUserItems.forEach(item => {
          let reason = '';
          const cat = (item.category || '').toLowerCase();
          const sub = (item.subCategory || '').toLowerCase();

          if (cat.includes('outer') || sub.includes('jacket') || sub.includes('coat')) {
            if (temp >= 20) {
              reason = `Excessive thermal insulation for forecasted ${temp}°C conditions in ${dest}. Capsule outer layer provides all needed evening coverage without suitcase bulk.`;
            } else {
              reason = `Redundant outerwear layer. The selected capsule coat delivers primary weatherproofing and interlocks with all base layers.`;
            }
          } else if (cat.includes('foot') || sub.includes('shoe') || sub.includes('boot') || sub.includes('sneaker') || sub.includes('pump') || sub.includes('heel')) {
            reason = `Footwear adds disproportionate volume and luggage weight (~800g). Selected ergonomic walking shoes and polished evening pair fulfill all scheduled activities.`;
          } else if (cat.includes('bottom') || sub.includes('pant') || sub.includes('jean') || sub.includes('trouser') || sub.includes('skirt') || sub.includes('short') || sub.includes('sweatpant')) {
            reason = `Redundant bottom piece. Leaving this home preserves carry-on space while your core capsule trousers/denim achieve 100% daily outfit variety.`;
          } else if (cat.includes('top') || sub.includes('shirt') || sub.includes('tee') || sub.includes('blouse') || sub.includes('knit') || sub.includes('sweater') || sub.includes('t-shirt')) {
            reason = `Redundant top layer beyond your optimized rotation. Leaving it home reduces luggage weight while preventing capsule decision fatigue.`;
          } else if (cat.includes('dress') || sub.includes('gown')) {
            reason = `Occasion-specific silhouette with limited recombining versatility. Capsule separates provide superior day-to-night flexibility.`;
          } else {
            reason = `Redundant piece beyond your core capsule threshold. Pack less and travel lighter without sacrificing styling options.`;
          }

          list.push({
            item: `${item.name} (${item.category || 'Wardrobe Piece'})`,
            reason: reason
          });
        });
      }

      // 2. Intelligent Travel Avoidances (Destination & Microclimate calibrated)
      list.push(
        { item: 'Multiple Pairs of High Heels', reason: `Historic cobblestones and prolonged walking in ${dest} demand ergonomic arch support. Replaced with sleek leather loafers/flats.` },
        { item: 'Single-Wear Heavy Occasion Garments', reason: 'Occasion-only garments pack large and wear once. Replaced with modular separates that dress up effortlessly.' }
      );

      if (temp >= 22) {
        list.push({ item: 'Heavy Rigid Denim Jackets', reason: `Too dense and thermally unbreathable for sunny daytime exploration at ${temp}°C.` });
      } else {
        list.push({ item: 'Thin Synthetic Beach Slides', reason: 'Ineffective against brisk breezes, damp pavements, and prolonged walking.' });
      }

      if (state.weather && state.weather.rainProb >= 30) {
        list.push({ item: 'Unprotected Raw Suede Footwear', reason: 'Susceptible to permanent water stains and rain damage on wet pavements.' });
      }

      // 3. Deduplicate consolidated list
      const seen = new Set();
      const consolidated = [];
      list.forEach(it => {
        if (!it || !it.item) return;
        const normKey = it.item.toLowerCase().trim();
        if (!seen.has(normKey)) {
          seen.add(normKey);
          consolidated.push(it);
        }
      });

      return consolidated;
    },

    /**
     * 15. ✨ Surprise Me: Alternate Outfit Generation
     */
    surpriseMe: function (dayNumber, currentItinerary, state) {
      const catalog = this.buildCapsuleCatalog(state);
      const dayIndex = dayNumber - 1;
      const day = currentItinerary[dayIndex];
      if (!day) return null;

      const tops = catalog.filter(i => i.category === 'top');
      const bottoms = catalog.filter(i => i.category === 'bottom');
      const shoes = catalog.filter(i => i.category === 'footwear');
      const outers = catalog.filter(i => i.category === 'outerwear');

      const otherTops = tops.filter(t => t.id !== (day.top ? day.top.id : ''));
      const newTop = otherTops.length > 0 ? otherTops[Math.floor(Math.random() * otherTops.length)] : day.top;

      const otherBottoms = bottoms.filter(b => b.id !== (day.bottom ? day.bottom.id : ''));
      const newBottom = otherBottoms.length > 0 ? otherBottoms[Math.floor(Math.random() * otherBottoms.length)] : day.bottom;

      const otherShoes = shoes.filter(s => s.id !== (day.footwear ? day.footwear.id : ''));
      const newFootwear = otherShoes.length > 0 ? otherShoes[Math.floor(Math.random() * otherShoes.length)] : day.footwear;

      const compatibility = this.calculateCompatibilityScore(newTop, newBottom, day.outerwear, newFootwear, day.activityKey, day.forecast, state);
      const rationale = this.generateStylingRationale(newTop, newBottom, day.outerwear, newFootwear, day.activityKey, day.forecast, state);

      return {
        dayNumber: dayNumber,
        activityKey: day.activityKey,
        activityTitle: day.activityTitle,
        forecast: day.forecast,
        top: newTop,
        bottom: newBottom,
        outerwear: day.outerwear,
        footwear: newFootwear,
        accessory: day.accessory,
        fitAdjective: day.fitAdjective,
        compatibility: compatibility,
        rationale: rationale,
        alternative: day.alternative,
        activeLook: 'primary'
      };
    },

    /**
     * 16. Single-Day Activity Re-Optimization
     */
    reoptimizeDay: function (dayNumber, newActivityKey, currentItinerary, state) {
      const catalog = this.buildCapsuleCatalog(state);
      const dayIndex = dayNumber - 1;
      const day = currentItinerary[dayIndex];
      if (!day) return null;

      const tops = catalog.filter(i => i.category === 'top');
      const bottoms = catalog.filter(i => i.category === 'bottom');
      const outers = catalog.filter(i => i.category === 'outerwear');
      const shoes = catalog.filter(i => i.category === 'footwear');

      let top = day.top;
      let bottom = day.bottom;

      if (newActivityKey === 'fine_dining' || newActivityKey === 'business') {
        top = tops.find(t => t.dressLevel >= 3 || t.formality >= 3) || top;
        bottom = bottoms.find(b => b.dressLevel >= 3 || b.formality >= 3) || bottom;
      } else if (newActivityKey === 'beach') {
        top = tops.find(t => (t.material && t.material.toLowerCase().includes('linen')) || t.warmth === 1) || top;
        bottom = bottoms.find(b => (b.material && b.material.toLowerCase().includes('linen')) || b.warmth === 1) || bottom;
      }

      let footwear = shoes[0];
      if (newActivityKey === 'fine_dining' || newActivityKey === 'business') {
        footwear = shoes.find(s => s.dressLevel >= 3 || s.formality >= 3) || shoes[0];
      } else if (newActivityKey === 'hiking' || newActivityKey === 'sightseeing') {
        footwear = shoes.find(s => s.name.toLowerCase().includes('sneaker') || s.name.toLowerCase().includes('walking')) || shoes[0];
      } else if (newActivityKey === 'beach') {
        footwear = shoes.find(s => s.name.toLowerCase().includes('slide') || s.warmth === 1) || shoes[0];
      }

      let outer = day.outerwear;
      if (newActivityKey === 'fine_dining' && outers.length > 0) {
        outer = outers.find(o => o.dressLevel >= 4 || o.formality >= 4) || outers[0];
      }

      const compatibility = this.calculateCompatibilityScore(top, bottom, outer, footwear, newActivityKey, day.forecast, state);
      const rationale = this.generateStylingRationale(top, bottom, outer, footwear, newActivityKey, day.forecast, state);

      return {
        dayNumber: dayNumber,
        activityKey: newActivityKey,
        activityTitle: this.getActivityTitle(newActivityKey),
        forecast: day.forecast,
        top: top,
        bottom: bottom,
        outerwear: outer,
        footwear: footwear,
        accessory: day.accessory,
        fitAdjective: day.fitAdjective,
        compatibility: compatibility,
        rationale: rationale,
        alternative: day.alternative,
        activeLook: day.activeLook || 'primary'
      };
    },

    // Helper: Human-readable activity titles
    getActivityTitle: function (actKey) {
      const titles = {
        sightseeing: 'Sightseeing & Culture',
        hiking: 'Hiking & Adventure',
        beach: 'Beach & Coastal',
        casual_outing: 'Casual Outing',
        fine_dining: 'Fine Dining',
        business: 'Business Meeting',
        party: 'Party & Nightlife',
        concert: 'Concert & Performance',
        sports: 'Sports Event & Stadium',
        shopping: 'Shopping & Exploration',
        cultural: 'Cultural & Religious Visit',
        travel_day: 'Travel & Airport Day'
      };
      return titles[actKey] || 'Day Itinerary';
    },

    // Helper: Human-readable color labels
    getColorLabel: function (colorKey) {
      const labels = {
        champagne: 'Champagne Gold',
        ivory: 'Ivory / Cream',
        onyx: 'Onyx Black',
        navy: 'Deep Navy',
        slate: 'Slate Grey',
        olive: 'Olive / Forest',
        camel: 'Warm Camel',
        terracotta: 'Terracotta / Rust',
        burgundy: 'Burgundy / Wine',
        forest: 'Forest Green',
        rose: 'Dusty Rose',
        skyblue: 'Sky Blue',
        sky_blue: 'Sky Blue',
        lavender: 'Soft Lilac',
        chocolate: 'Rich Espresso',
        black: 'Onyx Black',
        white: 'Crisp White',
        beige: 'Beige / Stone',
        grey: 'Slate Grey'
      };
      return labels[colorKey] || colorKey || 'Neutral';
    }
  };

  // Expose globally
  window.RecommendationEngine = RecommendationEngine;

})();