/* ==========================================================================
   FashionTravelAI: chooses the outfits for each day
   Priority order:
     1. Weather rules (strict - never break even for style)
     2. Activities & cultural modesty (temple covered shoulders & knees)
     3. Fit, style, colours & proportion suggestions
   Strict garment separation for Women / Men; zero match scores or repeats.
   ========================================================================== */

(function () {
  'use strict';

  // Every plan in step 3. `like` is the clothing rule it follows, `time` the usual part of the day,
  // `group` marks plans one outfit can cover.
  const PLANS = {
    sightseeing: { label: 'Sightseeing', time: 'day', group: 'daytime', outdoor: true },
    beach: { label: 'Beach', time: 'morning', group: 'beach', outdoor: true },
    temple: { label: 'Temple visit', time: 'morning', group: 'temple' },
    shopping: { label: 'Shopping', time: 'day', group: 'daytime' },
    dinner: { label: 'Dinner', time: 'evening', group: 'dressy' },
    party: { label: 'Party', time: 'evening', group: 'party' },
    hiking: { label: 'Hiking', time: 'morning', group: 'active', outdoor: true },
    relaxing: { label: 'Relaxing', time: 'day', group: 'daytime' },
    work: { label: 'Work', time: 'day', group: 'work' },
    wedding: { label: 'Wedding', time: 'evening', group: 'festive' },
    date: { label: 'Date', time: 'evening', group: 'dressy', like: 'dinner' },
    concert: { label: 'Concert', time: 'evening', group: 'party', like: 'concert' },
    cafe: { label: 'Café', time: 'day', group: 'daytime', like: 'shopping' },
    museum: { label: 'Museum', time: 'day', group: 'daytime', like: 'sightseeing' },
    travel_day: { label: 'Flight or long journey', time: 'morning', group: 'daytime', like: 'relaxing' },
    festival: { label: 'Festival or puja', time: 'day', group: 'festive', like: 'wedding' },
    photoshoot: { label: 'Photo shoot', time: 'day', group: 'photo', like: 'dinner' },
    family: { label: 'Family function', time: 'evening', group: 'festive', like: 'wedding' },
    theme_park: { label: 'Theme park', time: 'day', group: 'active', like: 'sightseeing', outdoor: true },
    safari: { label: 'Safari or wildlife', time: 'morning', group: 'active', like: 'hiking', outdoor: true },
    sports: { label: 'Gym or sports', time: 'morning', group: 'active', like: 'hiking' },
    picnic: { label: 'Picnic', time: 'day', group: 'daytime', like: 'relaxing', outdoor: true },
    swimming: { label: 'Swimming', time: 'morning', group: 'beach', like: 'beach' },
    boating: { label: 'Boat ride', time: 'day', group: 'active', like: 'sightseeing', outdoor: true },
    snow: { label: 'Snow and skiing', time: 'morning', group: 'active', like: 'hiking', outdoor: true },
    free: { label: 'Free day', time: 'day', group: 'daytime', like: 'relaxing' }
  };
  // These happen once on a trip. The others can fill a second day.
  const ONE_TIME = new Set(['wedding', 'temple', 'party', 'concert', 'date', 'festival', 'photoshoot', 'family', 'theme_park', 'safari', 'travel_day', 'picnic', 'boating', 'hiking', 'museum']);
  // A lehenga, saree or sherwani is one complete set with its own blouse and dupatta. Nothing else is mixed in.
  const COMPLETE_SETS = new Set(['saree', 'lehenga', 'sherwani']);
  const SET_PLANS = { lehenga: ['wedding'], sherwani: ['wedding'], saree: ['wedding', 'temple', 'dinner', 'work'] };
  const setSuits = (item, rule) => !COMPLETE_SETS.has(item.subCategory) || (SET_PLANS[item.subCategory] || []).includes(rule);
  const planOf = (key) => PLANS[key] || { label: 'Daily plan', time: 'day', group: 'daytime' };
  const ruleOf = (key) => planOf(key).like || key;
  const TIME_ORDER = { morning: 0, day: 1, evening: 2 };
  const TIME_LABEL = { morning: 'Morning', day: 'Afternoon', evening: 'Evening' };

  // Styles that share rules with a basic one
  const STYLE_LIKE = {
    boho: ['floral', 'cute', 'casual'], vintage: ['classic', 'elegant', 'cute'], formal: ['elegant', 'work', 'minimal'],
    classic: ['minimal', 'elegant'], fusion: ['traditional', 'trendy'], comfy: ['casual', 'sporty'], glam: ['elegant', 'trendy'],
    feminine: ['cute', 'floral', 'elegant'], edgy: ['streetwear', 'trendy'], soft: ['cute', 'minimal'], resort: ['casual', 'floral'], preppy: ['classic', 'elegant', 'minimal']
  };
  const styleKeys = (state) => [...new Set((state.styles || []).flatMap(s => [s].concat(STYLE_LIKE[s] || [])))];

  const FULL_OUTFIT_TYPES = new Set([
    'dress', 'jumpsuit', 'saree', 'kurta', 'kurti', 'lehenga', 'sherwani', 'suit', 'kurta_set'
  ]);

  const OUTERWEAR_TYPES = new Set([
    'jacket', 'waterproof_jacket', 'blazer', 'coat', 'cardigan', 'overshirt'
  ]);

  const FOOTWEAR_TYPES = new Set([
    'shoes', 'waterproof_shoes', 'boots', 'sandals', 'heels', 'sneakers', 'loafers'
  ]);

  const ACCESSORY_TYPES = new Set([
    'bag', 'scarf', 'hat', 'sunglasses', 'dupatta', 'other'
  ]);

  const WOMEN_ONLY_TYPES = new Set([
    'blouse', 'saree_blouse', 'saree', 'lehenga', 'dress', 'skirt', 'palazzo',
    'culottes', 'heels', 'kurti', 'salwar', 'dupatta', 'crop_top', 'off_shoulder'
  ]);

  const MEN_ONLY_TYPES = new Set([
    'sherwani'
  ]);

  /* ========================================================================
     Curated Idea Catalogs (Only used when user hasn't added clothes)
     Separated cleanly for Women and Men; colors chosen excluding colorsAvoid
     ======================================================================== */
  const WOMEN_IDEA_ITEMS = [
    // Tops
    { id: 'w_top_linen', name: 'Breathable linen shirt', category: 'top', subCategory: 'shirt', warmth: 1, minTemp: 18, maxTemp: 42, sleeveless: false, material: 'linen', waterSafe: false, styles: ['casual', 'minimal', 'elegant'], acts: ['sightseeing', 'beach', 'relaxing', 'shopping', 'temple'], defaultColors: ['white', 'beige', 'sky_blue'] },
    { id: 'w_top_cotton_tee', name: 'Soft cotton T-shirt', category: 'top', subCategory: 't-shirt', warmth: 1, minTemp: 16, maxTemp: 42, sleeveless: false, material: 'cotton', waterSafe: true, styles: ['casual', 'streetwear', 'minimal', 'sporty', 'cute'], acts: ['sightseeing', 'hiking', 'shopping', 'relaxing', 'beach'], defaultColors: ['white', 'beige', 'olive', 'black'] },
    { id: 'w_top_poplin', name: 'Crisp cotton shirt', category: 'top', subCategory: 'shirt', warmth: 2, minTemp: 8, maxTemp: 30, sleeveless: false, material: 'cotton', waterSafe: true, styles: ['elegant', 'minimal', 'casual', 'modest', 'work'], acts: ['work', 'dinner', 'sightseeing', 'temple', 'shopping'], defaultColors: ['white', 'sky_blue', 'navy'] },
    { id: 'w_top_blouse', name: 'Draped evening blouse', category: 'top', subCategory: 'blouse', warmth: 2, minTemp: 12, maxTemp: 30, sleeveless: false, material: 'viscose', waterSafe: false, styles: ['elegant', 'cute', 'floral', 'trendy'], acts: ['dinner', 'party', 'wedding'], defaultColors: ['pink', 'maroon', 'beige', 'navy'] },
    { id: 'w_top_sweater', name: 'Warm wool knit sweater', category: 'top', subCategory: 'sweater', warmth: 4, minTemp: -15, maxTemp: 17, sleeveless: false, material: 'wool', waterSafe: true, styles: ['classic', 'casual', 'minimal', 'elegant', 'modest'], acts: ['sightseeing', 'work', 'dinner', 'shopping', 'relaxing'], defaultColors: ['beige', 'brown', 'grey', 'navy', 'olive'] },
    { id: 'w_top_thermal_ls', name: 'Warm long-sleeve top', category: 'top', subCategory: 'shirt', warmth: 3, minTemp: -15, maxTemp: 18, sleeveless: false, material: 'cotton', waterSafe: true, styles: ['casual', 'minimal', 'modest', 'sporty'], acts: ['sightseeing', 'hiking', 'work', 'relaxing', 'temple'], defaultColors: ['black', 'grey', 'navy', 'white'] },
    { id: 'w_top_turtleneck', name: 'Soft roll-neck knit', category: 'top', subCategory: 'sweater', warmth: 4, minTemp: -20, maxTemp: 16, sleeveless: false, material: 'wool', waterSafe: true, styles: ['elegant', 'minimal', 'modest', 'trendy'], acts: ['work', 'dinner', 'party', 'sightseeing', 'wedding'], defaultColors: ['black', 'maroon', 'beige', 'navy'] },
    { id: 'w_top_cardigan', name: 'Buttoned knit cardigan', category: 'top', subCategory: 'sweater', warmth: 3, minTemp: -10, maxTemp: 20, sleeveless: false, material: 'wool', waterSafe: true, styles: ['cute', 'casual', 'elegant', 'modest'], acts: ['shopping', 'relaxing', 'dinner', 'sightseeing'], defaultColors: ['maroon', 'beige', 'olive', 'grey'] },
    { id: 'w_top_offshoulder', name: 'Off-shoulder top', category: 'top', subCategory: 'off_shoulder', warmth: 1, minTemp: 22, maxTemp: 44, sleeveless: true, material: 'cotton', waterSafe: true, styles: ['cute', 'trendy', 'casual', 'streetwear', 'floral'], acts: ['sightseeing', 'shopping', 'dinner', 'concert', 'party', 'beach', 'relaxing'], defaultColors: ['white', 'pink', 'black', 'red'] },
    { id: 'w_top_tank', name: 'Sleeveless cotton top', category: 'top', subCategory: 'tank', warmth: 1, minTemp: 22, maxTemp: 46, sleeveless: true, material: 'cotton', waterSafe: true, styles: ['casual', 'minimal', 'trendy', 'cute', 'sporty', 'streetwear'], acts: ['sightseeing', 'shopping', 'beach', 'cafe', 'date', 'concert', 'relaxing'], defaultColors: ['white', 'black', 'pink', 'sky_blue'] },
    { id: 'w_top_crop', name: 'Fitted crop T-shirt', category: 'top', subCategory: 'crop_top', warmth: 1, minTemp: 20, maxTemp: 44, sleeveless: true, material: 'cotton', waterSafe: true, styles: ['trendy', 'streetwear', 'cute', 'edgy'], acts: ['shopping', 'concert', 'party', 'cafe', 'date'], defaultColors: ['white', 'black', 'pink'] },
    { id: 'w_top_light_blouse', name: 'Light cotton blouse', category: 'top', subCategory: 'blouse', warmth: 1, minTemp: 20, maxTemp: 44, sleeveless: false, material: 'cotton', waterSafe: true, styles: ['elegant', 'cute', 'floral', 'modest', 'minimal', 'traditional'], acts: ['dinner', 'temple', 'work', 'shopping', 'wedding', 'relaxing'], defaultColors: ['white', 'pink', 'lavender', 'sky_blue'] },
    // Bottoms
    { id: 'w_bot_wide_jeans', name: 'Light wide-leg jeans', category: 'bottom', subCategory: 'jeans', cut: 'baggy', warmth: 2, minTemp: 15, maxTemp: 34, kneeCovered: true, material: 'denim', waterSafe: true, styles: ['casual', 'streetwear', 'trendy', 'cute'], acts: ['concert', 'shopping', 'party', 'sightseeing'], defaultColors: ['blue', 'black', 'grey'] },
    { id: 'w_bot_baggy', name: 'Baggy cotton trousers', category: 'bottom', subCategory: 'trousers', cut: 'baggy', warmth: 1, minTemp: 18, maxTemp: 44, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['casual', 'streetwear', 'trendy', 'sporty', 'minimal'], acts: ['sightseeing', 'shopping', 'relaxing', 'hiking'], defaultColors: ['beige', 'olive', 'white', 'grey'] },
    { id: 'w_bot_linen', name: 'Light linen trousers', category: 'bottom', subCategory: 'trousers', warmth: 1, minTemp: 20, maxTemp: 44, kneeCovered: true, material: 'linen', waterSafe: false, styles: ['elegant', 'minimal', 'modest', 'casual', 'traditional'], acts: ['work', 'temple', 'dinner', 'sightseeing', 'relaxing'], defaultColors: ['white', 'beige', 'grey', 'olive'] },
    { id: 'w_bot_lined', name: 'Fleece-lined straight trousers', category: 'bottom', subCategory: 'trousers', warmth: 4, minTemp: -25, maxTemp: 14, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['casual', 'sporty', 'minimal', 'modest', 'streetwear'], acts: ['sightseeing', 'hiking', 'shopping', 'relaxing', 'temple'], defaultColors: ['black', 'grey', 'olive', 'navy'] },
    { id: 'w_bot_cord', name: 'Straight corduroy trousers', category: 'bottom', subCategory: 'trousers', warmth: 3, minTemp: -15, maxTemp: 17, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['casual', 'trendy', 'minimal', 'modest', 'cute'], acts: ['sightseeing', 'shopping', 'relaxing', 'work', 'temple'], defaultColors: ['brown', 'olive', 'navy', 'beige'] },
    { id: 'w_bot_trousers', name: 'Tailored straight trousers', category: 'bottom', subCategory: 'trousers', warmth: 2, minTemp: 2, maxTemp: 28, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['minimal', 'elegant', 'casual', 'modest'], acts: ['work', 'dinner', 'sightseeing', 'shopping', 'temple'], defaultColors: ['black', 'navy', 'beige', 'grey'] },
    { id: 'w_bot_jeans', name: 'Dark straight jeans', category: 'bottom', subCategory: 'jeans', warmth: 3, minTemp: -10, maxTemp: 24, kneeCovered: true, material: 'denim', waterSafe: true, styles: ['casual', 'streetwear', 'trendy'], acts: ['sightseeing', 'shopping', 'hiking', 'relaxing'], defaultColors: ['navy', 'black', 'grey'] },
    { id: 'w_bot_wool_trousers', name: 'Heavyweight warm trousers', category: 'bottom', subCategory: 'trousers', warmth: 4, minTemp: -20, maxTemp: 15, kneeCovered: true, material: 'wool', waterSafe: true, styles: ['elegant', 'minimal', 'casual', 'modest'], acts: ['sightseeing', 'work', 'dinner', 'shopping'], defaultColors: ['black', 'brown', 'grey', 'navy'] },
    { id: 'w_bot_palazzo', name: 'Loose wide-leg palazzo trousers', category: 'bottom', subCategory: 'palazzo', warmth: 1, minTemp: 20, maxTemp: 44, kneeCovered: true, material: 'cotton', waterSafe: false, styles: ['casual', 'cute', 'modest', 'floral', 'elegant'], acts: ['beach', 'relaxing', 'sightseeing', 'temple', 'dinner'], defaultColors: ['white', 'beige', 'olive'] },
    { id: 'w_bot_shorts', name: 'Breathable cotton shorts', category: 'bottom', subCategory: 'shorts', warmth: 1, minTemp: 24, maxTemp: 44, kneeCovered: false, material: 'cotton', waterSafe: false, styles: ['casual', 'sporty', 'cute', 'streetwear', 'trendy'], acts: ['beach', 'hiking', 'relaxing'], defaultColors: ['beige', 'white', 'olive'] },
    { id: 'w_bot_leggings', name: 'Stretch sports leggings', category: 'bottom', subCategory: 'leggings', warmth: 3, minTemp: -12, maxTemp: 34, kneeCovered: true, material: 'stretch', waterSafe: true, only: 'active', styles: ['sporty', 'casual', 'comfy'], acts: ['sports', 'hiking'], defaultColors: ['black', 'navy', 'grey', 'olive'] },
    { id: 'w_bot_skirt', name: 'Midi A-line skirt', category: 'bottom', subCategory: 'skirt', warmth: 1, minTemp: 14, maxTemp: 40, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['cute', 'elegant', 'floral', 'modest', 'trendy'], acts: ['dinner', 'party', 'temple', 'shopping'], defaultColors: ['olive', 'beige', 'maroon', 'navy'] },
    // Full outfits
    { id: 'w_full_dress', name: 'Cotton midi dress', category: 'full', subCategory: 'dress', warmth: 1, minTemp: 20, maxTemp: 42, sleeveless: false, kneeCovered: true, material: 'cotton', waterSafe: false, styles: ['elegant', 'cute', 'floral', 'casual'], acts: ['dinner', 'party', 'beach', 'sightseeing', 'relaxing'], defaultColors: ['green', 'pink', 'beige', 'blue'] },
    { id: 'w_full_evening', name: 'Elegant satin midi dress', category: 'full', subCategory: 'dress', warmth: 2, minTemp: -25, maxTemp: 33, sleeveless: false, kneeCovered: true, material: 'satin', waterSafe: false, dressy: true, styles: ['elegant', 'glam', 'feminine', 'classic', 'formal', 'minimal', 'trendy'], acts: ['wedding', 'party', 'dinner', 'date'], defaultColors: ['green', 'maroon', 'navy', 'pink', 'sky_blue'] },
    { id: 'w_full_sdress', name: 'Short sleeveless dress', category: 'full', subCategory: 'dress', warmth: 1, minTemp: 24, maxTemp: 46, sleeveless: true, kneeCovered: false, material: 'cotton', waterSafe: true, styles: ['cute', 'trendy', 'casual', 'floral', 'feminine', 'glam', 'resort'], acts: ['dinner', 'party', 'date', 'beach', 'cafe', 'shopping', 'photoshoot', 'sightseeing'], defaultColors: ['pink', 'white', 'sky_blue', 'yellow'] },
    { id: 'w_full_kurta', name: 'Cotton kurta with trousers', category: 'full', subCategory: 'kurta', warmth: 2, minTemp: 16, maxTemp: 42, sleeveless: false, kneeCovered: true, material: 'cotton', waterSafe: false, styles: ['traditional', 'modest', 'elegant', 'cute'], acts: ['temple', 'wedding', 'dinner', 'sightseeing'], defaultColors: ['yellow', 'pink', 'olive', 'maroon'] },
    { id: 'w_full_lehenga', name: 'Lehenga with blouse and dupatta', category: 'full', subCategory: 'lehenga', warmth: 2, minTemp: 16, maxTemp: 38, sleeveless: false, kneeCovered: true, material: 'cotton', waterSafe: false, southAsian: true, styles: ['traditional', 'elegant', 'glam', 'trendy'], acts: ['wedding'], defaultColors: ['pink', 'maroon', 'green', 'sky_blue'] },
    { id: 'w_full_jumpsuit', name: 'Wide-leg jumpsuit', category: 'full', subCategory: 'jumpsuit', warmth: 1, minTemp: 20, maxTemp: 38, sleeveless: true, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['trendy', 'minimal', 'elegant', 'streetwear'], acts: ['dinner', 'party', 'concert', 'shopping'], defaultColors: ['black', 'olive', 'maroon', 'navy'] },
    { id: 'w_full_saree', name: 'Light cotton saree', category: 'full', subCategory: 'saree', warmth: 1, minTemp: 20, maxTemp: 42, sleeveless: false, kneeCovered: true, material: 'cotton', waterSafe: false, southAsian: true, styles: ['traditional', 'elegant'], acts: ['temple', 'wedding'], defaultColors: ['maroon', 'green', 'yellow', 'pink'] },
    // Outerwear
    { id: 'w_out_rain', name: 'Hooded waterproof jacket', category: 'outerwear', subCategory: 'waterproof_jacket', warmth: 3, minTemp: -5, maxTemp: 24, rainProof: true, material: 'waterproof', waterSafe: true, styles: ['casual', 'sporty', 'minimal', 'streetwear', 'modest'], acts: ['sightseeing', 'hiking', 'shopping', 'relaxing', 'work'], defaultColors: ['olive', 'navy', 'black', 'beige'] },
    { id: 'w_out_coat', name: 'Warm long winter coat', category: 'outerwear', subCategory: 'coat', warmth: 5, minTemp: -25, maxTemp: 12, rainProof: false, material: 'wool', waterSafe: true, styles: ['elegant', 'minimal', 'modest'], acts: ['sightseeing', 'work', 'dinner', 'party', 'shopping', 'wedding', 'temple'], defaultColors: ['brown', 'black', 'grey', 'navy'] },
    { id: 'w_out_trench', name: 'Belted trench coat', category: 'outerwear', subCategory: 'trench', warmth: 3, minTemp: 6, maxTemp: 23, rainProof: true, material: 'coated cotton', waterSafe: true, styles: ['elegant', 'classic', 'minimal', 'formal', 'modest', 'glam'], acts: ['work', 'dinner', 'wedding', 'party', 'date', 'temple', 'museum', 'cafe'], defaultColors: ['beige', 'navy', 'black'] },
    { id: 'w_out_blazer', name: 'Light cotton blazer', category: 'outerwear', subCategory: 'blazer', warmth: 2, minTemp: 12, maxTemp: 22, rainProof: false, material: 'cotton', waterSafe: false, styles: ['elegant', 'minimal', 'work'], acts: ['work', 'dinner', 'party', 'wedding'], defaultColors: ['beige', 'navy', 'black'] },
    { id: 'w_out_jacket', name: 'Light everyday jacket', category: 'outerwear', subCategory: 'jacket', warmth: 3, minTemp: 6, maxTemp: 19, rainProof: false, material: 'cotton', waterSafe: false, styles: ['casual', 'streetwear', 'trendy', 'sporty'], acts: ['sightseeing', 'shopping', 'relaxing', 'hiking'], defaultColors: ['olive', 'black', 'beige', 'navy'] },
    // Shoes
    { id: 'w_shoe_wp', name: 'Waterproof closed walking boots', category: 'footwear', subCategory: 'waterproof_shoes', warmth: 4, minTemp: -25, maxTemp: 24, rainProof: true, closedToe: true, material: 'waterproof', waterSafe: true, styles: ['casual', 'minimal', 'sporty', 'streetwear'], acts: ['sightseeing', 'hiking', 'shopping', 'work', 'temple'], defaultColors: ['black', 'brown', 'navy'] },
    { id: 'w_shoe_walk', name: 'Closed walking shoes', category: 'footwear', subCategory: 'shoes', warmth: 2, minTemp: 5, maxTemp: 32, rainProof: false, closedToe: true, isWhiteSneaker: false, material: 'leather', waterSafe: false, styles: ['casual', 'sporty', 'minimal', 'streetwear'], acts: ['sightseeing', 'hiking', 'shopping', 'work', 'relaxing'], defaultColors: ['beige', 'brown', 'black', 'grey'] },
    { id: 'w_shoe_sneaker', name: 'Breathable walking sneakers', category: 'footwear', subCategory: 'sneakers', warmth: 1, minTemp: 14, maxTemp: 46, rainProof: false, closedToe: true, material: 'mesh', waterSafe: true, styles: ['casual', 'sporty', 'minimal', 'streetwear', 'trendy', 'cute'], acts: ['sightseeing', 'hiking', 'shopping', 'concert', 'relaxing', 'work'], defaultColors: ['grey', 'black', 'beige', 'navy'] },
    { id: 'w_shoe_heel', name: 'Low block heels', category: 'footwear', subCategory: 'heels', warmth: 1, minTemp: 17, maxTemp: 44, rainProof: false, closedToe: false, material: 'leather', waterSafe: false, styles: ['elegant', 'trendy', 'cute', 'floral', 'traditional', 'minimal', 'modest'], acts: ['dinner', 'party', 'wedding'], defaultColors: ['beige', 'black', 'gold'] },
    { id: 'w_shoe_loafer', name: 'Leather loafers', category: 'footwear', subCategory: 'loafers', warmth: 2, minTemp: 7, maxTemp: 30, rainProof: false, closedToe: true, material: 'leather', waterSafe: false, styles: ['elegant', 'minimal', 'classic', 'preppy', 'work'], acts: ['work', 'dinner', 'date', 'cafe', 'museum'], defaultColors: ['black', 'brown'] },
    { id: 'w_shoe_ankle', name: 'Smart ankle boots', category: 'footwear', subCategory: 'boots', warmth: 3, minTemp: -20, maxTemp: 16, rainProof: false, closedToe: true, material: 'leather', waterSafe: false, styles: ['elegant', 'trendy', 'classic', 'casual', 'edgy', 'minimal', 'glam'], acts: ['wedding', 'party', 'dinner', 'date', 'work', 'shopping', 'cafe', 'concert'], defaultColors: ['black', 'brown'] },
    { id: 'w_shoe_sandal', name: 'Flat leather sandals', category: 'footwear', subCategory: 'sandals', warmth: 1, minTemp: 21, maxTemp: 44, rainProof: false, closedToe: false, material: 'leather', waterSafe: false, styles: ['casual', 'cute', 'minimal', 'traditional', 'floral'], acts: ['beach', 'relaxing', 'temple', 'shopping'], defaultColors: ['brown', 'beige', 'gold'] }
  ];

  const MEN_IDEA_ITEMS = [
    // Tops
    { id: 'm_top_linen', name: 'Breathable linen shirt', category: 'top', subCategory: 'shirt', warmth: 1, minTemp: 18, maxTemp: 44, sleeveless: false, material: 'linen', waterSafe: false, styles: ['casual', 'minimal', 'elegant'], acts: ['beach', 'sightseeing', 'dinner', 'relaxing', 'temple'], defaultColors: ['white', 'beige', 'sky_blue', 'olive'] },
    { id: 'm_top_tee', name: 'Soft cotton T-shirt', category: 'top', subCategory: 't-shirt', warmth: 1, minTemp: 16, maxTemp: 44, sleeveless: false, material: 'cotton', waterSafe: true, styles: ['casual', 'streetwear', 'minimal', 'sporty'], acts: ['sightseeing', 'hiking', 'shopping', 'relaxing', 'beach'], defaultColors: ['white', 'navy', 'olive', 'black', 'grey'] },
    { id: 'm_top_tank', name: 'Sleeveless T-shirt', category: 'top', subCategory: 'tank', warmth: 1, minTemp: 26, maxTemp: 46, sleeveless: true, material: 'cotton', waterSafe: true, styles: ['sporty', 'streetwear', 'casual'], acts: ['beach', 'relaxing', 'hiking'], defaultColors: ['white', 'grey', 'black'] },
    { id: 'm_top_oxford', name: 'Long-sleeve cotton shirt', category: 'top', subCategory: 'shirt', warmth: 2, minTemp: 6, maxTemp: 30, sleeveless: false, material: 'cotton', waterSafe: true, styles: ['elegant', 'minimal', 'casual', 'modest'], acts: ['work', 'dinner', 'sightseeing', 'wedding', 'temple'], defaultColors: ['white', 'sky_blue', 'navy', 'grey'] },
    { id: 'm_top_sweater', name: 'Warm wool sweater', category: 'top', subCategory: 'sweater', warmth: 4, minTemp: -18, maxTemp: 17, sleeveless: false, material: 'wool', waterSafe: true, styles: ['casual', 'minimal', 'elegant'], acts: ['sightseeing', 'work', 'dinner', 'shopping', 'relaxing'], defaultColors: ['navy', 'grey', 'brown', 'olive', 'black'] },
    { id: 'm_top_hoodie', name: 'Cotton fleece pullover', category: 'top', subCategory: 'hoodie', warmth: 3, minTemp: -5, maxTemp: 18, sleeveless: false, material: 'cotton', waterSafe: true, styles: ['casual', 'streetwear', 'sporty'], acts: ['sightseeing', 'hiking', 'relaxing', 'shopping'], defaultColors: ['grey', 'navy', 'black', 'olive'] },
    { id: 'm_top_rollneck', name: 'Fine roll-neck knit', category: 'top', subCategory: 'sweater', warmth: 4, minTemp: -20, maxTemp: 16, sleeveless: false, material: 'wool', waterSafe: true, styles: ['elegant', 'minimal', 'trendy', 'modest'], acts: ['work', 'dinner', 'party', 'wedding', 'sightseeing'], defaultColors: ['black', 'navy', 'maroon', 'grey'] },
    // Bottoms
    { id: 'm_bot_wide_jeans', name: 'Light relaxed jeans', category: 'bottom', subCategory: 'jeans', cut: 'baggy', warmth: 2, minTemp: 15, maxTemp: 34, kneeCovered: true, material: 'denim', waterSafe: true, styles: ['casual', 'streetwear', 'trendy'], acts: ['concert', 'shopping', 'party', 'sightseeing'], defaultColors: ['blue', 'black', 'grey'] },
    { id: 'm_bot_baggy', name: 'Loose cotton cargo trousers', category: 'bottom', subCategory: 'trousers', cut: 'baggy', warmth: 1, minTemp: 18, maxTemp: 44, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['casual', 'streetwear', 'trendy', 'sporty', 'minimal'], acts: ['sightseeing', 'shopping', 'relaxing', 'hiking'], defaultColors: ['olive', 'beige', 'grey', 'black'] },
    { id: 'm_bot_linen', name: 'Light linen trousers', category: 'bottom', subCategory: 'trousers', warmth: 1, minTemp: 20, maxTemp: 44, kneeCovered: true, material: 'linen', waterSafe: false, styles: ['elegant', 'minimal', 'modest', 'casual', 'traditional'], acts: ['work', 'temple', 'dinner', 'sightseeing', 'relaxing'], defaultColors: ['beige', 'white', 'grey', 'navy'] },
    { id: 'm_bot_chinos', name: 'Straight cotton trousers', category: 'bottom', subCategory: 'trousers', warmth: 2, minTemp: 4, maxTemp: 34, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['casual', 'minimal', 'elegant', 'modest'], acts: ['work', 'dinner', 'sightseeing', 'temple', 'shopping'], defaultColors: ['beige', 'navy', 'grey', 'olive'] },
    { id: 'm_bot_jeans', name: 'Dark straight jeans', category: 'bottom', subCategory: 'jeans', warmth: 3, minTemp: -12, maxTemp: 25, kneeCovered: true, material: 'denim', waterSafe: true, styles: ['casual', 'streetwear', 'trendy'], acts: ['sightseeing', 'shopping', 'relaxing', 'hiking'], defaultColors: ['navy', 'black', 'grey'] },
    { id: 'm_bot_wool_trousers', name: 'Warm wool trousers', category: 'bottom', subCategory: 'trousers', warmth: 4, minTemp: -20, maxTemp: 15, kneeCovered: true, material: 'wool', waterSafe: true, styles: ['elegant', 'minimal', 'modest'], acts: ['work', 'dinner', 'sightseeing', 'wedding'], defaultColors: ['grey', 'black', 'navy', 'brown'] },
    { id: 'm_bot_track', name: 'Soft track trousers', category: 'bottom', subCategory: 'track_pants', warmth: 3, minTemp: -12, maxTemp: 32, kneeCovered: true, material: 'cotton', waterSafe: true, only: 'active', styles: ['sporty', 'casual', 'comfy'], acts: ['sports'], defaultColors: ['black', 'navy', 'grey'] },
    { id: 'm_bot_suit', name: 'Tailored suit trousers', category: 'bottom', subCategory: 'trousers', warmth: 2, minTemp: 5, maxTemp: 32, kneeCovered: true, material: 'suiting', waterSafe: false, dressy: true, styles: ['elegant', 'formal', 'classic'], acts: ['wedding', 'work', 'party'], defaultColors: ['navy', 'grey', 'black'] },
    { id: 'm_bot_shorts', name: 'Breathable cotton shorts', category: 'bottom', subCategory: 'shorts', warmth: 1, minTemp: 22, maxTemp: 44, kneeCovered: false, material: 'cotton', waterSafe: false, styles: ['casual', 'sporty', 'streetwear'], acts: ['beach', 'hiking', 'relaxing', 'sightseeing'], defaultColors: ['beige', 'navy', 'olive'] },
    { id: 'm_bot_lined', name: 'Fleece-lined straight trousers', category: 'bottom', subCategory: 'trousers', warmth: 4, minTemp: -25, maxTemp: 14, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['casual', 'sporty', 'minimal', 'modest', 'streetwear'], acts: ['sightseeing', 'hiking', 'shopping', 'relaxing', 'temple'], defaultColors: ['black', 'grey', 'olive', 'navy'] },
    { id: 'm_bot_cord', name: 'Straight corduroy trousers', category: 'bottom', subCategory: 'trousers', warmth: 3, minTemp: -15, maxTemp: 17, kneeCovered: true, material: 'cotton', waterSafe: true, styles: ['casual', 'trendy', 'minimal', 'modest'], acts: ['sightseeing', 'shopping', 'relaxing', 'work', 'temple'], defaultColors: ['brown', 'olive', 'navy', 'beige'] },
    // Full outfits
    { id: 'm_full_sherwani', name: 'Sherwani set', category: 'full', subCategory: 'sherwani', warmth: 3, minTemp: 15, maxTemp: 34, sleeveless: false, kneeCovered: true, material: 'cotton', waterSafe: false, southAsian: true, styles: ['traditional', 'elegant', 'glam', 'formal'], acts: ['wedding'], defaultColors: ['cream', 'maroon', 'navy', 'green'] },
    { id: 'm_full_kurta', name: 'Cotton kurta pajama', category: 'full', subCategory: 'kurta', warmth: 2, minTemp: 16, maxTemp: 40, sleeveless: false, kneeCovered: true, material: 'cotton', waterSafe: false, styles: ['traditional', 'modest', 'elegant'], acts: ['temple', 'wedding', 'dinner'], defaultColors: ['beige', 'white', 'navy', 'maroon'] },
    // Outerwear
    { id: 'm_out_rain', name: 'Waterproof shell jacket', category: 'outerwear', subCategory: 'waterproof_jacket', warmth: 3, minTemp: -5, maxTemp: 24, rainProof: true, material: 'waterproof', waterSafe: true, styles: ['casual', 'sporty', 'minimal', 'streetwear'], acts: ['sightseeing', 'hiking', 'work', 'shopping', 'relaxing'], defaultColors: ['navy', 'olive', 'black', 'grey'] },
    { id: 'm_out_coat', name: 'Warm wool overcoat', category: 'outerwear', subCategory: 'coat', warmth: 5, minTemp: -25, maxTemp: 12, rainProof: false, material: 'wool', waterSafe: true, styles: ['elegant', 'minimal', 'casual'], acts: ['work', 'dinner', 'sightseeing', 'party', 'wedding', 'temple'], defaultColors: ['black', 'grey', 'brown', 'navy'] },
    { id: 'm_out_trench', name: 'Belted trench coat', category: 'outerwear', subCategory: 'trench', warmth: 3, minTemp: 6, maxTemp: 23, rainProof: true, material: 'coated cotton', waterSafe: true, styles: ['elegant', 'classic', 'minimal', 'formal', 'modest', 'glam'], acts: ['work', 'dinner', 'wedding', 'party', 'date', 'temple', 'museum', 'cafe'], defaultColors: ['beige', 'navy', 'black'] },
    { id: 'm_out_blazer', name: 'Structured blazer', category: 'outerwear', subCategory: 'blazer', warmth: 2, minTemp: 12, maxTemp: 22, rainProof: false, material: 'cotton', waterSafe: false, styles: ['elegant', 'minimal'], acts: ['work', 'dinner', 'wedding', 'party'], defaultColors: ['navy', 'grey', 'beige'] },
    { id: 'm_out_jacket', name: 'Light overshirt jacket', category: 'outerwear', subCategory: 'jacket', warmth: 3, minTemp: 6, maxTemp: 19, rainProof: false, material: 'cotton', waterSafe: false, styles: ['casual', 'streetwear', 'trendy'], acts: ['sightseeing', 'shopping', 'relaxing'], defaultColors: ['olive', 'navy', 'brown', 'black'] },
    // Shoes
    { id: 'm_shoe_wp', name: 'Waterproof walking boots', category: 'footwear', subCategory: 'waterproof_shoes', warmth: 4, minTemp: -25, maxTemp: 24, rainProof: true, closedToe: true, material: 'waterproof', waterSafe: true, styles: ['casual', 'minimal', 'sporty', 'streetwear'], acts: ['sightseeing', 'hiking', 'work', 'shopping'], defaultColors: ['black', 'brown'] },
    { id: 'm_shoe_walk', name: 'Closed walking shoes', category: 'footwear', subCategory: 'shoes', warmth: 2, minTemp: 5, maxTemp: 32, rainProof: false, closedToe: true, isWhiteSneaker: false, material: 'leather', waterSafe: false, styles: ['casual', 'sporty', 'minimal', 'streetwear'], acts: ['sightseeing', 'work', 'shopping', 'relaxing'], defaultColors: ['brown', 'black', 'navy', 'grey'] },
    { id: 'm_shoe_sneaker', name: 'Breathable walking sneakers', category: 'footwear', subCategory: 'sneakers', warmth: 1, minTemp: 14, maxTemp: 46, rainProof: false, closedToe: true, material: 'mesh', waterSafe: true, styles: ['casual', 'sporty', 'minimal', 'streetwear', 'trendy'], acts: ['sightseeing', 'hiking', 'shopping', 'concert', 'relaxing'], defaultColors: ['grey', 'black', 'navy', 'beige'] },
    { id: 'm_shoe_loafer', name: 'Leather loafers', category: 'footwear', subCategory: 'loafers', warmth: 2, minTemp: 12, maxTemp: 44, rainProof: false, closedToe: true, material: 'leather', waterSafe: false, styles: ['elegant', 'minimal', 'trendy', 'traditional'], acts: ['dinner', 'party', 'wedding', 'work'], defaultColors: ['brown', 'black'] },
    { id: 'm_shoe_boot', name: 'Leather ankle boots', category: 'footwear', subCategory: 'boots', warmth: 3, minTemp: -20, maxTemp: 15, rainProof: false, closedToe: true, material: 'leather', waterSafe: false, styles: ['elegant', 'trendy', 'classic', 'casual', 'minimal'], acts: ['wedding', 'party', 'dinner', 'date', 'work', 'shopping', 'cafe', 'concert'], defaultColors: ['brown', 'black'] },
    { id: 'm_shoe_sandal', name: 'Leather sandals', category: 'footwear', subCategory: 'sandals', warmth: 1, minTemp: 22, maxTemp: 44, rainProof: false, closedToe: false, material: 'leather', waterSafe: false, styles: ['casual', 'traditional'], acts: ['beach', 'relaxing', 'temple'], defaultColors: ['brown', 'black'] }
  ];

  // Small things that finish a look. The weather and the plan decide which ones come along.
  const WOMEN_EXTRAS = [
    { id: 'w_x_hat', name: 'Wide sun hat', subCategory: 'hat', use: 'sun', defaultColors: ['beige'] },
    { id: 'w_x_glasses', name: 'Sunglasses', subCategory: 'sunglasses', use: 'sun', defaultColors: ['black'] },
    { id: 'w_x_tote', name: 'Everyday handbag', subCategory: 'bag', use: 'day', defaultColors: ['tan', 'brown', 'black'] },
    { id: 'w_x_small', name: 'Small evening bag', subCategory: 'bag', use: 'evening', defaultColors: ['gold', 'black', 'beige'] },
    { id: 'w_x_jhumka', name: 'Statement earrings', subCategory: 'jewellery', use: 'festive', defaultColors: ['gold'] },
    { id: 'w_x_studs', name: 'Small earrings', subCategory: 'jewellery', use: 'evening', defaultColors: ['gold'] },
    { id: 'w_x_set', name: 'Festive necklace', subCategory: 'jewellery', use: 'festive', defaultColors: ['gold'] },
    { id: 'w_x_bangles', name: 'Bangles', subCategory: 'jewellery', use: 'festive', defaultColors: ['gold'] },
    { id: 'w_x_chain', name: 'Fine necklace', subCategory: 'jewellery', use: 'evening', defaultColors: ['gold'] },
    { id: 'w_x_watch', name: 'Slim watch', subCategory: 'watch', use: 'day', defaultColors: ['brown', 'black'] },
    { id: 'w_x_beanie', name: 'Warm knitted cap', subCategory: 'beanie', use: 'cold', defaultColors: ['maroon', 'grey', 'black'] },
    { id: 'w_x_scarf', name: 'Thick wool scarf', subCategory: 'scarf', use: 'cold', defaultColors: ['grey', 'maroon', 'navy'] },
    { id: 'w_x_gloves', name: 'Warm gloves', subCategory: 'gloves', use: 'freezing', defaultColors: ['black'] }
  ];
  /* Gold belongs with sarees, lehengas and kurtas. Everything else gets silver, or platinum when it is dressy.
     Someone who loves or avoids one of these colours in step 3 always gets their way. */
  const WESTERN_JEWELLERY = {
    w_x_jhumka: ['drop earrings'], w_x_studs: ['drop earrings'], w_x_set: ['Fine', 'necklace'], w_x_chain: ['Fine', 'necklace'], w_x_bangles: ['Slim', 'bracelet']
  };
  const SOUTH_ASIA = /india|nepal|sri lanka|bangladesh|pakistan|bhutan|maldives/i;
  // Lehengas, sarees and kurtas are everyday ideas at home. Abroad they are only offered to someone who picked a traditional or fusion style.
  function isAbroad(profile, state) {
    const where = (profile && profile.country) || (state.selectedPlace && state.selectedPlace.country) || '';
    return Boolean(where) && !SOUTH_ASIA.test(`${where} ${profile && profile.country ? '' : state.destination || ''}`);
  }
  const lovesTradition = (state) => (state.styles || []).some(s => ['traditional', 'fusion'].includes(s));
  const INDIAN_WEAR = /saree|lehenga|sherwani|kurta|kurti|salwar|anarkali/;
  const isIndianLook = (look) => [look.fullOutfit, look.top, look.bottom].some(i => i && INDIAN_WEAR.test(`${i.subCategory || ''} ${i.name || ''}`.toLowerCase()));
  function metalFor(look, state) {
    const loves = (state.colorsLove || []).map(c => c.toLowerCase()), no = (c) => colorIn(c, state.colorsAvoid);
    const dressy = ['dressy', 'party', 'festive', 'photo'].includes(planOf(look.activityKey).group), pale = dressy ? 'platinum' : 'silver';
    if (isIndianLook(look)) return no('gold') ? 'silver' : 'gold';
    return loves.includes('gold') && !no('gold') ? 'gold' : pale;
  }
  const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // Our own jewellery ideas change their metal with the clothes. Real pieces from the wardrobe are never renamed.
  function matchJewellery(look, state) {
    const metal = metalFor(look, state), indian = isIndianLook(look);
    look.accessories = (look.accessories || []).map(a => {
      if (a.isUserOwned) return a;
      if (a.id === 'w_x_small' && metal !== 'gold' && a.color === 'gold') return Object.assign({}, a, { color: colorIn('black', state.colorsAvoid) ? 'beige' : 'black' });
      if (!WESTERN_JEWELLERY[a.id]) return a;
      const first = WOMEN_EXTRAS.find(x => x.id === a.id), w = WESTERN_JEWELLERY[a.id];
      return Object.assign({}, a, { color: metal, name: indian ? upper(`${metal} ${first.name.toLowerCase()}`) : (w.length > 1 ? `${w[0]} ${metal} ${w[1]}` : upper(`${metal} ${w[0]}`)) });
    });
    look.accessory = look.accessories[0] || null;
    look.jewellery = jewelleryTip(look, state, metal, indian);
    return look;
  }
  // One friendly line about jewellery for the text beside the outfit, and the same pieces on the model
  function jewelleryTip(look, state, metal, indian) {
    const men = state.who === 'men' || (state.who === 'neutral' && state.modelChoice === 'men'), group = planOf(look.activityKey).group, worn = String(state.extras || '');
    if (['active', 'beach'].includes(group) || ['swimming', 'snow', 'hiking', 'sports'].includes(look.activityKey) || (!look.fullOutfit && !look.top)) return null;
    const full = look.fullOutfit ? look.fullOutfit.subCategory : '', what = /^(saree|lehenga|dress|jumpsuit|sherwani)$/.test(full) ? full : (isTunic(look.fullOutfit) || isTunic(look.top) ? (look.fullOutfit || look.top).subCategory : 'look');
    const has = (re) => look.accessories.find(a => re.test(`${a.name} ${a.subCategory}`.toLowerCase()));
    if (men) {
      const m = indian ? 'gold' : 'silver', own = has(/watch/);
      if (look.profile && look.profile.band === 'snow_or_cold') return null; // gloves and sleeves cover it
      if (own && own.isUserOwned) return { text: `Your ${own.name.toLowerCase()} will look good with this ${what}.` };
      return { watch: own ? own.color : 'brown', metal: m, text: `A watch with a ${m} case will look good with this ${what}.` };
    }
    const mine = look.accessories.find(a => a.isUserOwned && /earring|jhumk|necklace|chain|pendant|bangle|bracelet|jewel/.test(`${a.name} ${a.subCategory}`.toLowerCase()));
    if (mine) return { text: `Your ${mine.name.toLowerCase()} will look good with this ${what}.` };
    const hidden = /hijab|beanie/.test(worn) || has(/beanie|knitted cap/), scarf = has(/scarf/) || /hijab|scarf/.test(worn);
    const closed = look.outerwear || /sweater|hoodie/.test((look.top || {}).subCategory || '') || (look.layer && look.layer.kind === 'blazer');
    if (hidden) return null;
    const dressy = ['dressy', 'party', 'festive', 'photo'].includes(group);
    const kind = indian ? (['dressy', 'party', 'festive'].includes(group) || COMPLETE_SETS.has(full) ? 'jhumka' : 'stud') : (dressy ? 'drop' : (group === 'work' || group === 'temple' ? 'stud' : 'hoop'));
    const ears = { jhumka: `${metal} jhumka earrings`, stud: `small ${metal} studs`, drop: `${metal} drop earrings`, hoop: `small ${metal} hoop earrings` }[kind];
    const neck = has(/necklace/) || (dressy && !closed && !scarf) ? (kind === 'jhumka' ? `a ${metal} festive necklace` : `a fine ${metal} necklace`) : '';
    return { earrings: kind, necklace: neck ? (kind === 'jhumka' ? 'festive' : 'fine') : '', metal, text: `${upper(ears)}${neck ? ` and ${neck}` : ''} will look good with this ${what}.` };
  }

  const MEN_EXTRAS = [
    { id: 'm_x_cap', name: 'Cotton cap', subCategory: 'cap', use: 'sun', defaultColors: ['navy', 'beige', 'black'] },
    { id: 'm_x_glasses', name: 'Sunglasses', subCategory: 'sunglasses', use: 'sun', defaultColors: ['black'] },
    { id: 'm_x_watch3', name: 'Wrist watch', subCategory: 'watch', use: 'day', defaultColors: ['brown', 'black'] },
    { id: 'm_x_watch', name: 'Wrist watch', subCategory: 'watch', use: 'evening', defaultColors: ['brown', 'black'] },
    { id: 'm_x_watch2', name: 'Wrist watch', subCategory: 'watch', use: 'festive', defaultColors: ['brown', 'black'] },
    { id: 'm_x_beanie', name: 'Warm knitted cap', subCategory: 'beanie', use: 'cold', defaultColors: ['grey', 'navy', 'black'] },
    { id: 'm_x_scarf', name: 'Thick wool scarf', subCategory: 'scarf', use: 'cold', defaultColors: ['grey', 'navy', 'maroon'] },
    { id: 'm_x_gloves', name: 'Warm gloves', subCategory: 'gloves', use: 'freezing', defaultColors: ['black'] }
  ];

  // Nice-to-add suggestions (optional, max 3, mapped cleanly with images)
  const NICE_TO_ADD_LIBRARY = [
    {
      id: 'add_rain_shell', piece: 'waterproof_jacket', pieceColor: 'olive',
      name: 'Waterproof hooded jacket',
      meaning: 'A light water-repellent jacket that keeps rain out without feeling heavy.',
      matchesHint: 'Fits over your daily tops and trousers.',
      img: 'assets/images/flatlay-capsule-city.webp',
      suitableWhen: (ctx) => ctx.hasRain,
      gender: 'both',
      forbidCold: false
    },
    {
      id: 'add_warm_coat', piece: 'coat', pieceColor: 'camel',
      name: 'Warm insulated coat',
      meaning: 'A thick lined coat that holds warmth in freezing air and wind.',
      matchesHint: 'Layers easily over sweaters and long-sleeve shirts.',
      img: 'assets/images/flatlay-capsule-alpine.webp',
      suitableWhen: (ctx) => ctx.hasSnowOrFreezing || ctx.hasCool,
      gender: 'both',
      forbidCold: false
    },
    {
      id: 'add_wp_boots', piece: 'rainboots', pieceColor: 'black',
      name: 'Waterproof closed boots',
      meaning: 'Grippy closed-toe boots built for wet streets and cold mornings.',
      matchesHint: 'Works with jeans and straight trousers.',
      img: 'assets/images/flatlay-capsule-alpine.webp',
      suitableWhen: (ctx) => ctx.hasRain || ctx.hasSnowOrFreezing,
      gender: 'both',
      forbidCold: false
    },
    {
      id: 'add_palazzo', piece: 'palazzo', pieceColor: 'beige',
      name: 'Palazzo trousers',
      meaning: 'Loose trousers that are very wide from the waist to the ankle.',
      matchesHint: 'Matches relaxed shirts and tops in warm weather.',
      img: 'assets/images/palazzo-trousers.webp',
      suitableWhen: (ctx) => ctx.hasWarm && !ctx.hasSnowOrFreezing && !ctx.hasCold,
      gender: 'women',
      forbidCold: true
    },
    {
      id: 'add_linen_shirt', piece: 'shirt_loose', pieceColor: 'white',
      name: 'Loose linen shirt',
      meaning: 'An airy woven shirt that lets heat escape in warm sun.',
      matchesHint: 'Pairs well with light trousers and walking shoes.',
      img: 'assets/images/flatlay-capsule-resort.webp',
      suitableWhen: (ctx) => ctx.hasWarm || ctx.hasHot,
      gender: 'both',
      forbidCold: true
    },
    {
      id: 'add_straw_hat', piece: 'sunhat', pieceColor: '',
      name: 'Wide sun hat',
      meaning: 'A breathable woven hat that shields your face and neck from strong sun.',
      matchesHint: 'Works cleanly with daytime warm-weather outfits.',
      img: 'assets/images/lookbook-coastal-linen.webp',
      suitableWhen: (ctx) => ctx.hasHot,
      gender: 'both',
      forbidCold: true
    }
  ];

  /* ========================================================================
     1. Weather Band & Strict Item Eligibility Check
     ======================================================================== */
  /* ---------- Layering: something light worn open over the base ----------
     Each kind says which base it goes over, which plans it suits and how warm the day may be. */
  const LAYER_KINDS = {
    open_shirt: { over: ['tee', 'dress'], max: 34, min: 14, groups: ['daytime', 'party', 'beach', 'travel'], how: (b) => `Wear the shirt open over the ${b}. Roll up the sleeves, and tie it at your waist when it gets hot.` },
    denim_jacket: { over: ['tee', 'dress'], max: 25, min: 8, groups: ['daytime', 'party', 'travel'], how: (b) => `The jacket goes on top of the ${b} and stays open. Take it off indoors.` },
    cardigan: { over: ['tee', 'dress', 'shirt'], max: 23, min: 8, groups: ['daytime', 'dinner', 'work', 'travel'], who: 'women', how: (b) => `The long cardigan hangs open over the ${b}, so you see both layers.` },
    blazer: { over: ['tee', 'shirt', 'dress'], max: 26, min: 10, groups: ['dinner', 'work', 'party'], how: (b) => `The blazer makes the ${b} smart enough for this plan.` },
    ethnic_jacket: { over: ['kurta'], max: 33, min: 14, groups: ['daytime', 'dinner', 'festive', 'temple'], who: 'women', how: (b) => `The long ethnic jacket is worn open over the ${b}, so no dupatta is needed.` },
    shawl: { over: ['set', 'dress'], max: 22, min: 5, groups: ['festive', 'dinner', 'party', 'temple', 'work'], who: 'women', how: (b) => `Put the shawl over your shoulders when it gets cool. It does not hide the ${b}.` },
    nehru_jacket: { over: ['kurta'], max: 33, min: 8, groups: ['dinner', 'festive', 'temple', 'work'], who: 'men', how: (b) => `The Nehru jacket is buttoned over the ${b}.` }
  };
  const LAYER_IDEAS = [
    { id: 'l_linen', kind: 'open_shirt', name: 'Light linen shirt, worn open', material: 'linen', warmth: 1, colors: ['sky_blue', 'white', 'olive', 'beige', 'pink', 'lavender'], min: 24 },
    { id: 'l_cotton', kind: 'open_shirt', name: 'Cotton shirt, worn open', material: 'cotton', warmth: 2, colors: ['olive', 'sky_blue', 'terracotta', 'white', 'navy', 'maroon'], max: 29 },
    { id: 'l_denim', kind: 'denim_jacket', name: 'Denim jacket', material: 'denim', warmth: 3, colors: ['blue', 'black', 'navy'] },
    { id: 'l_cardi', kind: 'cardigan', name: 'Long open cardigan', material: 'cotton', warmth: 3, colors: ['beige', 'grey', 'maroon', 'olive', 'lavender'] },
    { id: 'l_blazer', kind: 'blazer', name: 'Relaxed blazer, worn open', material: 'cotton', warmth: 2, colors: ['beige', 'navy', 'grey', 'black', 'brown'] },
    { id: 'l_ethnic', kind: 'ethnic_jacket', name: 'Long ethnic jacket', material: 'cotton', warmth: 1, colors: ['maroon', 'navy', 'green', 'terracotta', 'gold'] },
    { id: 'l_shawl', kind: 'shawl', name: 'Soft wool shawl', material: 'wool', warmth: 3, colors: ['cream', 'grey', 'maroon', 'navy', 'beige'] },
    { id: 'l_nehru', kind: 'nehru_jacket', name: 'Nehru jacket', material: 'cotton', warmth: 2, colors: ['navy', 'maroon', 'olive', 'beige', 'black'] }
  ];
  const QUIET = /^(white|cream|ivory|beige|black|grey|light_grey|dark_grey|charcoal|navy|brown|tan|khaki|blue|denim|dark_blue|denim_blue)$/;

  // The switch in step 3 and on the outfits page
  function wantsLayers(state) { return state.layering !== 'off'; }

  function baseOf(look) {
    const full = look.fullOutfit, top = look.top;
    if (full) return COMPLETE_SETS.has(full.subCategory) ? (full.subCategory === 'sherwani' ? '' : 'set') : (/kurta|kurti/.test(full.subCategory) ? 'kurta' : (/dress|jumpsuit/.test(full.subCategory) ? 'dress' : ''));
    if (!top) return '';
    if (isTunic(top)) return 'kurta';
    if (/^(t-shirt|tshirt|crop_top|tank|sleeveless_top)$/.test(top.subCategory) || /t-shirt|tank|crop|sleeveless/i.test(top.name)) return 'tee';
    if (/shirt|blouse/.test(top.subCategory)) return 'shirt';
    return '';
  }
  // Which layer an own garment can be
  function layerKindOf(item) {
    const s = item.subCategory;
    if (s === 'shirt') return 'open_shirt';
    if (s === 'jacket' || s === 'denim_jacket') return 'denim_jacket';
    if (['cardigan', 'blazer', 'ethnic_jacket', 'nehru_jacket'].includes(s)) return s;
    return '';
  }
  // Fashion rule: one strong colour among quiet ones, and never the same colour twice in a row
  function layerHarmony(layer, look) {
    const base = look.fullOutfit || look.top, bottom = look.fullOutfit ? null : look.bottom;
    let v = 0;
    if (sameFamily(base.color, layer.color)) v -= 30;
    const loud = [base, layer, bottom].filter(i => i && !QUIET.test(i.color)).length;
    v += loud === 1 ? 14 : (loud === 0 ? 5 : (loud === 2 ? -6 : -26));
    if (bottom && sameFamily(bottom.color, layer.color)) v -= layer.kind === 'denim_jacket' ? 22 : 12;
    return v;
  }
  function layerCandidates(look, state, ownLeft, hasOwned) {
    const base = baseOf(look), rule = ruleOf(look.activityKey), group = planOf(look.activityKey).group, who = state.who === 'men' || (state.who === 'neutral' && state.modelChoice === 'men') ? 'men' : 'women';
    const p = look.profile, t = p.maxC;
    if (!base || look.sameAs || (p.needsRainJacket && base !== 'set') || ['swimming', 'snow', 'hiking', 'sports'].includes(look.activityKey)) return [];
    if (['snow_or_cold', 'cool'].includes(p.band) && base !== 'set') return []; // a coat is on already
    const place = rule === 'dinner' ? 'dinner' : (rule === 'work' ? 'work' : (rule === 'temple' ? 'temple' : (rule === 'wedding' ? 'festive' : (rule === 'party' ? 'party' : (group === 'beach' ? 'beach' : 'daytime')))));
    const ok = (kind, min, max) => {
      const k = LAYER_KINDS[kind];
      return k && k.over.includes(base) && k.groups.includes(place) && t <= Math.min(k.max, max || 99) && t >= Math.max(k.min, min || -99);
    };
    const quietWith = (i) => !isItemColorAvoided(i, state.colorsAvoid) && !(look.accessories || []).some(a => a.subCategory === 'dupatta' && i.kind === 'ethnic_jacket');
    const own = ownLeft.map(i => Object.assign({}, i, { kind: layerKindOf(i) })).filter(i => ok(i.kind) && quietWith(i) && !(t >= 30 && i.warmth >= 3));
    if (own.length) return own.map(i => Object.assign(i, { name: i.kind === 'open_shirt' && !/worn open/.test(i.name) ? `${i.name}, worn open` : i.name }));
    const ideas = [];
    LAYER_IDEAS.forEach(l => {
      const k = LAYER_KINDS[l.kind];
      if ((k.who && k.who !== who) || !ok(l.kind, l.min, l.max)) return;
      l.colors.forEach((c, r) => ideas.push({ id: `${l.id}__${c}`, baseId: l.id, kind: l.kind, subCategory: l.kind, category: 'layer', name: l.name, material: l.material, warmth: l.warmth, color: c, colorRank: r, isUserOwned: false, isSuggestion: hasOwned || undefined, acts: [], styles: [] }));
    });
    return ideas.filter(quietWith).filter(i => i.kind !== 'shawl' || base === 'set' || (look.fullOutfit && look.fullOutfit.dressy)); // a shawl belongs to dressy clothes
  }
  function rankLayers(list, look, state, used) {
    const loved = (state.colorsLove || []).map(c => String(c).toLowerCase());
    const kinds = new Set([...used.values()].map(u => u.id));
    return list.map(l => {
      const u = used.get(l.id), times = u ? u.times : 0;
      let v = layerHarmony(l, look) - (l.colorRank || 0) * 1.5 - times * 7;
      if (loved.includes(l.color)) v += 9;
      [...used.values()].forEach(o => { if (o.kind === l.kind) v -= 8 * o.times; }); // another kind of layer each time
      if (kinds.size >= 3) v += u ? 30 : 0; // three layers are enough for one bag
      if (look.profile.maxC <= 20 && ['denim_jacket', 'cardigan', 'blazer'].includes(l.kind)) v += 12;
      return { l, v };
    }).sort((a, b) => b.v - a.v).map(x => x.l);
  }
  function layerWords(look) {
    if (!look.layer) return '';
    const base = look.fullOutfit || look.top, k = LAYER_KINDS[look.layer.kind];
    return k ? k.how(String(base.name).toLowerCase().replace(/^(soft|breathable|light|fitted|crisp) (cotton |linen )?/, '').replace('t-shirt', 'T-shirt').replace(/ (with trousers|pajama)$/, '')) : '';
  }
  // The last look in the mirror: closed shoes with warm clothes, tights under a skirt, and one colour that comes back twice
  const BARE_LEGS = (look) => Boolean((look.fullOutfit && look.fullOutfit.subCategory === 'dress') || (look.bottom && look.bottom.subCategory === 'skirt'));
  function finishLook(look, state, hasOwned, keepShoes) {
    const p = look.profile, full = look.fullOutfit, set = full && COMPLETE_SETS.has(full.subCategory), who = state.who === 'men' || (state.who === 'neutral' && state.modelChoice === 'men') ? 'men' : 'women';
    const group = planOf(look.activityKey).group, tips = [], over = look.outerwear || look.layer, avoid = (c) => colorIn(c, state.colorsAvoid);
    look.accessories = (look.accessories || []).filter(a => !/^x_/.test(a.id));
    look.finishTip = '';
    if (['active', 'beach'].includes(group) || (!full && !look.top)) { look.accessory = look.accessories[0] || null; return look; }
    const add = (id, name, subCategory, color) => look.accessories.push({ id, name, subCategory, color, category: 'accessory', material: 'cotton', warmth: 2, isUserOwned: false, isSuggestion: hasOwned || undefined, acts: [], styles: [] });
    // 1. Open shoes do not go with a blazer, a cardigan or cool air
    const shoe = look.footwear, open = shoe && ['heels', 'sandals'].includes(shoe.subCategory), indian = isIndianLook(look);
    const warmTop = /sweater|hoodie|cardigan/.test((look.top || {}).subCategory || '') || (over && ['blazer', 'cardigan', 'coat', 'jacket', 'denim_jacket'].includes(over.subCategory));
    const sporty = shoe && over && over.subCategory === 'blazer' && ['sneakers', 'shoes'].includes(shoe.subCategory) && ['work', 'dressy', 'party', 'festive'].includes(group);
    if (shoe && !shoe.isUserOwned && !keepShoes && !indian && (sporty || (open && (p.maxC <= 19 || (warmTop && p.maxC <= 24))))) {
      const closed = buildIdeaCatalogForUser(state).filter(i => i.category === 'footwear' && !i.rainProof && ['loafers', 'boots'].includes(i.subCategory) && !getDisqualificationReason(i, p, {}))
        .sort((a, b) => scoreItemSuitability(b, p, look.activityKey, state) - scoreItemSuitability(a, p, look.activityKey, state))[0];
      if (closed) look.footwear = Object.assign({}, closed, { isSuggestion: hasOwned || undefined });
    }
    // 2. Warm legs under a skirt or dress
    const closedNow = look.footwear && !['heels', 'sandals'].includes(look.footwear.subCategory);
    if (who === 'women' && BARE_LEGS(look) && closedNow && p.maxC <= 17) {
      add('x_tights', p.maxC <= 8 ? 'Warm thick tights' : 'Tights', 'tights', avoid('black') ? 'grey' : 'black');
      tips.push('Tights keep your legs warm.');
    }
    // 3. A shirt under the sweater, so its collar, cuffs and hem show
    const neat = ['elegant', 'classic', 'minimal', 'work', 'formal', 'preppy', 'cute'].some(s => styleKeys(state).includes(s));
    if (wantsLayers(state) && look.top && !look.top.isUserOwned && look.top.subCategory === 'sweater' && !/roll-neck|cardigan/i.test(look.top.name) && neat && p.maxC <= 17) {
      const c = ['white', 'sky_blue', 'cream'].find(x => !avoid(x) && x !== look.top.color);
      if (c) { add('x_undershirt', `${c === 'sky_blue' ? 'Light blue' : upper(c)} cotton shirt, worn underneath`, 'undershirt', c); tips.push('The shirt collar and cuffs show from under the sweater.'); }
    }
    // 4. A beret instead of the knitted cap when it is cool but not freezing
    const hairUp = /pony|bun|tied|braid/.test(String(state.hairStyle || '')), covered = /hijab|turban|cap|hat|beanie/.test(String(state.extras || ''));
    if (who === 'women' && !hasOwned && !covered && !hairUp && !indian && p.maxC <= 14 && p.minC >= 0 && !p.rainLikely && !p.snowLikely && ['daytime', 'photo'].includes(group) && ['elegant', 'classic', 'vintage', 'cute', 'feminine', 'trendy', 'preppy'].some(s => (state.styles || []).includes(s))) {
      look.accessories = look.accessories.filter(a => a.subCategory !== 'beanie');
      add('x_beret', 'Wool beret', 'beret', 'black');
    }
    // 5. One colour comes back in a second place
    const base = full || look.top, topC = look.outerwear ? look.outerwear.color : base.color;
    const again = [look.outerwear ? base.color : null, look.bottom && look.bottom.color, look.footwear && look.footwear.color].find(c => c && c !== topC && !avoid(c) && !['white'].includes(c));
    const near = look.accessories.filter(a => !a.isUserOwned && ['scarf', 'beanie', 'beret'].includes(a.subCategory));
    if (again && near.length) {
      near.forEach(a => { a.color = again; });
      const same = again === base.color && look.outerwear ? (full ? full.subCategory : 'top') : (look.bottom && look.bottom.color === again ? look.bottom.subCategory : 'shoes');
      const names = near.map(a => a.subCategory === 'beanie' ? 'cap' : a.subCategory);
      tips.push(`The ${names.join(' and ')} ${names.length > 1 ? 'repeat' : 'repeats'} the colour of the ${same}.`);
    }
    const bag = look.accessories.find(a => a.subCategory === 'bag' && !a.isUserOwned);
    if (bag && !indian && look.footwear && ['black', 'brown', 'beige', 'tan', 'navy', 'grey'].includes(look.footwear.color) && bag.color !== look.footwear.color) bag.color = look.footwear.color; // bag and shoes speak to each other
    look.accessory = look.accessories[0] || null;
    look.finishTip = tips.slice(0, 2).join(' ');
    return look;
  }

  // After all days are planned: shirts and jackets that are not worn on their own become layers
  function addLayers(days, state, ownedItems, hasOwned) {
    const looks = days.flatMap(d => d.looks), used = new Map();
    const worn = new Set(looks.flatMap(l => [l.top, l.fullOutfit].filter(Boolean).map(i => i.id)));
    const left = ownedItems.filter(i => layerKindOf(i) && !worn.has(i.id));
    let ideasGiven = 0, hotTurn = 0;
    looks.forEach(look => {
      if (look.outerwear && look.top && look.outerwear.subCategory === 'blazer' && /cardigan|hoodie/i.test(look.top.name) && look.profile.band === 'mild') look.outerwear = null; // two bulky open fronts do not sit well
      if (look.sameAs) { const first = looks.find(l => l.dayNumber === look.dayNumber && !l.sameAs && l.activityLabel === look.sameAs); look.layer = first ? first.layer : null; return; }
      const list = layerCandidates(look, state, left, hasOwned);
      if (!list.length) return;
      if (look.profile.maxC >= 30 && baseOf(look) !== 'kurta' && hotTurn++ % 2) return; // in real heat, not every day
      if (baseOf(look) === 'kurta' && !['wedding', 'dinner'].includes(ruleOf(look.activityKey)) && look.profile.maxC >= 30) return;
      const pick = rankLayers(list, look, state, used)[0];
      if (!pick.isUserOwned && hasOwned && ideasGiven++ >= 2) return;
      if (look.outerwear) { // one thing on top is enough; a real layer beats a plain idea jacket
        if (look.outerwear.isUserOwned || look.profile.band !== 'mild') return;
        look.outerwear = null;
      }
      const u = used.get(pick.id) || { id: pick.id, kind: pick.kind, times: 0 };
      u.times++; used.set(pick.id, u);
      look.layer = pick;
    });
    looks.forEach(l => { l.layerTip = layerWords(l); });
  }
  function swapLayer(plan, dayNumber, lookIndex) {
    const state = window.PlannerState || {}, day = plan.days.find(d => d.dayNumber === dayNumber), look = day && day.looks[lookIndex];
    if (!look) return plan;
    const own = normalizeUserItems(state), worn = new Set(plan.days.flatMap(d => d.looks).flatMap(l => [l.top, l.fullOutfit].filter(Boolean).map(i => i.id)));
    const left = own.filter(i => layerKindOf(i) && !worn.has(i.id));
    let list = layerCandidates(look, state, left, plan.hasOwnedClothes);
    if (plan.hasOwnedClothes) list = list.concat(layerCandidates(look, state, [], true).filter(i => !list.some(o => o.id === i.id)));
    const seen = look.seen.layer = look.seen.layer || [];
    if (look.layer) seen.push(look.layer.id);
    let fresh = list.filter(i => !seen.includes(i.id));
    if (!fresh.length) { look.seen.layer = look.layer ? [look.layer.id] : []; fresh = list.filter(i => !look.layer || i.id !== look.layer.id); }
    if (!fresh.length) return { unchangedReason: 'No other layer goes with this outfit in this weather.' };
    // Another kind of layer first, then another colour
    const ranked = rankLayers(fresh, look, state, new Map());
    look.layer = ranked.find(i => i.isUserOwned) || ranked.find(i => !look.layer || i.kind !== look.layer.kind) || ranked[0];
    look.layerTip = layerWords(look);
    finishLook(look, state, plan.hasOwnedClothes, look.ownShoeChoice); matchJewellery(look, state);
    plan.packingList = buildPackingList(plan.days, state, own, plan.autoWash);
    plan.leaveAtHome = buildLeaveAtHomeList(own, plan.days);
    return plan;
  }

  function getDayWeatherProfile(forecast, fallbackWeather, part) {
    const f = forecast || {};
    const dayMax = f.maxTempC != null ? Number(f.maxTempC) : (fallbackWeather && fallbackWeather.highRangeC != null ? Number(fallbackWeather.highRangeC) : 20);
    const dayMin = f.minTempC != null ? Number(f.minTempC) : (fallbackWeather && fallbackWeather.lowRangeC != null ? Number(fallbackWeather.lowRangeC) : 14);
    let maxC = dayMax, minC = dayMin;
    if (part) { // clothes for this part of the day, not for the whole day
      const guess = { morning: dayMin + (dayMax - dayMin) * 0.55, day: dayMax, evening: dayMin + (dayMax - dayMin) * 0.5 };
      maxC = Math.round(f.parts && f.parts[part] != null ? f.parts[part] : guess[part]);
      minC = Math.max(dayMin, maxC - 3);
    }
    const rainLikely = f.rainLevel ? Boolean(f.rainLikely) : Boolean(f.rainLikely || (f.rainProb != null && f.rainProb >= 45) || (f.precipMm != null && f.precipMm >= 1.5));
    const rainLevel = rainLikely ? (['light', 'rain', 'heavy'].includes(f.rainLevel) ? f.rainLevel : 'rain') : 'none';
    // A rain jacket is for cool or heavy rain. In warm rain it only makes you sweat, so an umbrella is right.
    const needsRainJacket = rainLikely && (maxC < 23 || (rainLevel === 'heavy' && maxC < 27));
    const snowLikely = Boolean(f.snowLikely || (f.snowfallCm != null && f.snowfallCm > 0.2));

    let band = 'mild'; // 15..22
    if (snowLikely || minC < 5 || maxC < 5) band = 'snow_or_cold';
    else if (maxC <= 14) band = 'cool';
    else if (maxC <= 22) band = 'mild';
    else if (maxC <= 29) band = 'warm';
    else band = 'hot';

    return { country: f.country || '', maxC, minC, rainLikely, rainLevel, needsRainJacket, warmRain: rainLikely && !needsRainJacket, snowLikely, band, part: part || null };
  }

  // Colours are compared by how they look, so avoiding "emerald" also avoids a green just like it
  function colorIn(color, list) {
    if (!list || !list.length || !color) return false;
    const c = String(color).toLowerCase();
    if (list.some(x => String(x).toLowerCase() === c)) return true;
    return window.ColorKit ? window.ColorKit.matches(c, null, list) : false;
  }
  function isItemColorAvoided(item, avoidedColors) { return colorIn(item.color, avoidedColors); }

  // Ideas must suit the plan, not only the weather: no blazer on a hike, no jeans at the gym, no T-shirt at a wedding
  function wrongForPlan(i, actKey) {
    if (i.isUserOwned) return false;
    const rule = ruleOf(actKey), group = planOf(actKey).group, s = i.subCategory, n = i.name.toLowerCase(), c = i.category;
    if (i.only && i.only !== group) return true;
    if (s === 'blazer') return !(i.acts || []).includes(rule);
    if (s === 'trench') return ['active', 'beach'].includes(group);
    if (actKey === 'sports') return (c === 'top' && !/t-shirt|tank|hoodie/.test(s)) || (c === 'bottom' && !/legging|track|shorts/.test(s)) || c === 'full' || (c === 'footwear' && !i.rainProof && s !== 'sneakers');
    if (group === 'active') return /heel|loafer|sandal|skirt|palazzo|blouse|off_shoulder|blazer/.test(s) || (s === 'boots' && !i.rainProof) || c === 'full' || /linen trousers|tailored|suit/.test(n);
    if (group === 'beach') return /heel|boots|loafer|jeans|legging/.test(s) && !i.rainProof;
    const bare = /tank|crop|off_shoulder|shorts/.test(s);
    if (rule === 'work') return bare || /hoodie|sandals/.test(s) || /cargo|baggy|sleeveless/.test(n);
    if (rule === 'wedding') return bare || /jeans|hoodie|t-shirt|sneakers|legging|track|waterproof_jacket/.test(s) || s === 'jacket' || s === 'shoes' || /cargo|baggy|corduroy|fleece|thermal|long-sleeve top|cotton midi|short sleeveless/.test(n);
    if (['dinner', 'party', 'date'].includes(rule) || actKey === 'date') return /shorts|hoodie|track|legging/.test(s) || /cargo|fleece/.test(n) || (i.id[0] === 'm' && s === 'tank') || (rule !== 'party' && /baggy/.test(n));
    return false;
  }
  // Keeps the strict list as long as something in it can be worn
  function fittingIdeas(pool, actKey, can) {
    return ['top', 'bottom', 'full', 'outerwear', 'footwear', 'accessory'].flatMap(c => {
      const all = pool.filter(i => i.category === c), good = all.filter(i => !wrongForPlan(i, actKey));
      return c === 'full' || good.some(can) || !all.some(can) ? good : all;
    });
  }

  function getDisqualificationReason(item, profile, options = {}) {
    const name = String(item.name || '').toLowerCase();
    const type = String(item.subCategory || item.category || '').toLowerCase();
    const mat = String(item.material || '').toLowerCase();
    const col = String(item.color || '').toLowerCase();

    const isSandals = type === 'sandals' || name.includes('sandal') || name.includes('flip') || name.includes('slide') || name.includes('heel');
    const isSuede = mat.includes('suede') || name.includes('suede');
    const isWhiteSneaker = Boolean(item.isWhiteSneaker) || (col === 'white' && (type === 'sneakers' || type === 'shoes' || name.includes('sneaker')));
    const isLinen = mat.includes('linen') || name.includes('linen');
    const isWool = mat.includes('wool') || mat.includes('cashmere') || name.includes('wool');
    const isShorts = type === 'shorts' || name.includes('short');
    const isSleeveless = Boolean(item.sleeveless) || type === 'crop_top' || name.includes('sleeveless') || name.includes('tank') || name.includes('camisole');
    const isBlazer = type === 'blazer' || name.includes('blazer');
    const isHeavyCoat = type === 'coat' || name.includes('overcoat') || name.includes('parka') || (item.category === 'outerwear' && item.warmth >= 5);
    const isThickWarm = type === 'sweater' || type === 'hoodie' || isHeavyCoat || item.warmth >= 4;

    // An idea has to fit the place as well as the weather. Their own clothes are always theirs to wear.
    const st = window.PlannerState || {};
    if (!item.isUserOwned && INDIAN_WEAR.test(type) && isAbroad(profile, st) && !lovesTradition(st)) return 'Not what people usually wear there';
    if (!item.isUserOwned && options.rule === 'wedding' && item.category === 'full' && !INDIAN_WEAR.test(type) && ['white', 'cream', 'beige'].includes(col)) return 'White is for the bride';

    // 1. Rain Likely — strict "Never" checks
    if (profile.rainLikely) {
      if (isSuede) return 'Suede gets damaged in rain';
      if (isWhiteSneaker) return 'White sneakers get stained in rain';
      if (isSandals && !profile.warmRain) return 'Sandals are unsuitable for rain';
      if (name.includes('heel') && profile.rainLevel !== 'light') return 'Heels are unsafe on wet streets';
      if (['saree', 'lehenga', 'sherwani'].includes(type) && profile.rainLevel !== 'light') return 'It is hard to keep clean and dry in the rain';
      if (mat.includes('silk') || name.includes('silk')) return 'Silk spots in rain';
      if (isLinen && !profile.warmRain) return 'Linen soaks quickly and stays damp in rain';
      if (options.asOnlyOuter && isBlazer) return 'A blazer alone is not enough in rain';
    }

    // 2. Snow or below 5°C — strict "Never" checks
    if (profile.band === 'snow_or_cold') {
      if (isLinen) return 'Linen is too thin for freezing cold or snow';
      if (isSleeveless) return 'Sleeveless clothes are too cold below 5°C';
      if (isShorts) return 'Shorts are too cold below 5°C';
      if (isSandals) return 'Sandals leave feet exposed in cold or snow';
      if (type === 'saree' || type === 'lehenga') return 'Too exposed for cold and rainy conditions';
    }

    if (profile.band === 'snow_or_cold' && !item.isUserOwned && (item.category === 'top' || item.category === 'bottom') && (item.warmth || 0) < 3) {
      return 'Too light for cold weather';
    }

    // 3. 5 to 14°C
    if (profile.band === 'cool') {
      if (isLinen) return 'Linen is too light for 5 to 14°C';
      if (isShorts) return 'Shorts are too cool for 5 to 14°C';
      if (isSleeveless) return 'Sleeveless tops are too cool for 5 to 14°C';
      if (isSandals) return 'Sandals are too cool for this week';
      if (type === 'saree' || type === 'lehenga') return 'Not warm enough for 5 to 14°C';
      if (type === 't-shirt' && item.warmth <= 1 && !item.isUserOwned) return 'Short-sleeve T-shirts are too light for 5 to 14°C';
    }

    // Idea catalog temperature envelope guard
    if (!item.isUserOwned && item.minTemp != null && profile.maxC < item.minTemp && !(options.act === 'sports' && type === 'sneakers' && !profile.snowLikely)) { // a gym is warm inside
      return 'Too light for this temperature';
    }
    if (!item.isUserOwned && item.maxTemp != null && profile.maxC > item.maxTemp) {
      return 'Too warm for this temperature';
    }

    // 4. 15 to 22°C
    if (profile.band === 'mild') {
      if (isHeavyCoat) return 'Heavy coats are too warm for 15 to 22°C';
    }

    // 5. 23 to 29°C
    if (profile.band === 'warm') {
      if (isWool) return 'Wool is too warm for 23 to 29°C';
      if (isHeavyCoat) return 'Heavy coats are too warm for 23 to 29°C';
      if (isThickWarm) return 'Too thick and warm for 23 to 29°C';
    }

    // 6. 30°C and above
    if (profile.band === 'hot') {
      if (isWool) return 'Wool is too hot at 30°C and above';
      if (type === 'waterproof_jacket' || type === 'jacket') return 'A jacket is too hot at 30°C and above';
      if (isThickWarm) return 'Thick warm layers are too hot at 30°C and above';
    }

    if (options.rule === 'beach' && ['leggings', 'jeans', 'track_pants'].includes(type)) return 'It gets heavy and hot on a wet beach';

    // 7. Temple / religious visit modesty checks
    if (options.templeModesty) {
      if (isSleeveless) return 'Shoulders need to stay covered for temple visits';
      if (type === 'off_shoulder' || /off.?shoulder/.test(name)) return 'Shoulders need to stay covered for temple visits';
      if (isShorts || (type === 'skirt' && item.kneeCovered === false)) {
        return 'Knees need to stay covered for temple visits';
      }
    }

    return null;
  }

  function matchesGenderRule(item, who) {
    if (item.isUserOwned) return true; // whatever the user owns and confirmed is theirs to wear
    const type = String(item.subCategory || item.category || '').toLowerCase();
    if (who === 'men') {
      if (WOMEN_ONLY_TYPES.has(type)) return false;
      if (item.name && /\b(blouse|dress|skirt|culottes|saree|lehenga|kurti|heels)\b/i.test(item.name)) return false;
    } else if (who === 'women') {
      if (MEN_ONLY_TYPES.has(type)) return false;
    }
    return true;
  }

  // The fit chosen in step 3 decides between two pieces that suit the day equally well
  const FIT_WORDS = {
    fitted: [/straight|slim|tapered|fitted|blouse|polo|crisp|roll-neck|leggings/, /baggy|wide|loose|palazzo|oversized|cargo/],
    regular: [/^$/, /baggy|oversized/],
    relaxed: [/loose|linen|relaxed|soft|wide|hoodie/, /slim|fitted|leggings/],
    oversized: [/baggy|oversized|loose|wide|hoodie|cargo/, /slim|fitted|tapered|leggings/],
    flowing: [/palazzo|skirt|dress|kurta|kurti|saree|flow|wide|draped|midi/, /slim|tapered|cargo|jeans|leggings/]
  };
  function fitScore(item, fit) {
    const words = FIT_WORDS[fit];
    if (!words || !['top', 'bottom', 'full'].includes(item.category)) return 0;
    const n = `${item.name || ''} ${item.subCategory || ''}`.toLowerCase();
    return (words[0].test(n) ? 11 : 0) - (words[1].test(n) ? 11 : 0);
  }

  function scoreItemSuitability(item, dayProfile, actKey, state, propRuleNotes) {
    let score = 0;
    if ((item.rainProof || item.subCategory === 'waterproof_shoes') && ['footwear', 'outerwear'].includes(item.category) && !dayProfile.rainLikely && !dayProfile.snowLikely && dayProfile.band !== 'snow_or_cold') score -= 30; // rain boots are not for a dry day

    // Activity fit
    const acts = item.acts || item.activitySuitability || [];
    const rule = ruleOf(actKey);
    if (acts.includes(rule) || acts.includes(actKey)) score += 25;
    if (item.southAsian || (item.subCategory === 'kurta' && !item.isUserOwned)) {
      const home = !isAbroad(dayProfile, state), loves = lovesTradition(state);
      if (rule === 'wedding' && COMPLETE_SETS.has(item.subCategory) && (home || loves)) score += 40; // the dressiest thing belongs at the wedding
      else if (home && ['temple', 'wedding'].includes(rule)) score += 14;
      else if (!home && !loves) score -= 30;
    }
    if (dayProfile.maxC >= 28 && !item.isUserOwned && ['top', 'bottom', 'full'].includes(item.category)) {
      if (['black', 'navy', 'maroon', 'brown'].includes(item.color)) score -= rule === 'party' || rule === 'concert' ? 0 : 9; // dark cloth soaks up the sun
      if (item.warmth <= 1) score += 8;
    }

    // Style fit
    const userStyles = styleKeys(state);
    const itemStyles = item.styles || [];
    userStyles.forEach(s => {
      if (itemStyles.includes(s)) score += 10;
    });

    if (userStyles.includes('modest') && (item.kneeCovered === false || item.sleeveless)) score -= 60;
    if (item.colorRank) score -= item.colorRank * 2;

    // Color preference (+ loved, - avoided user item only as last resort)
    if (colorIn(item.color, state.colorsLove)) score += 20;
    if (colorIn(item.color, state.colorsAvoid)) score -= 500;

    // Waterproof preference in rain
    if (dayProfile.rainLikely && !dayProfile.warmRain && (item.rainProof || item.subCategory === 'waterproof_jacket' || item.subCategory === 'waterproof_shoes' || item.subCategory === 'boots')) {
      score += 45;
    }

    // Cold warmth match
    if (dayProfile.band === 'snow_or_cold' && (item.warmth || 2) >= 3) {
      score += 30;
    }

    // Gentle proportion notes (only applied if user did not pick "not_sure")
    const prop = state.bodyProportions;
    const type = String(item.subCategory || item.category || '').toLowerCase();
    if (prop && prop !== 'not_sure') {
      if (prop === 'broader_shoulders' && item.category === 'bottom' && (type === 'palazzo' || type === 'trousers' || type === 'skirt')) {
        score += 6;
      }
      if (prop === 'fuller_hips' && item.category === 'top') {
        score += 6;
      }
      if (prop === 'fuller_middle' && item.category === 'outerwear') {
        score += 5;
      }
    }
    score += fitScore(item, state.fitPreference);
    // Without layering the outfit stands on its own: sleeveless pieces come forward when it is warm
    if (state.layering === 'off' && item.sleeveless && ['top', 'full'].includes(item.category) && dayProfile.maxC >= 24 && !(state.styles || []).includes('modest')) score += 20;
    else if (state.layering !== 'off' && item.sleeveless && !item.isUserOwned && item.subCategory === 'dress') score -= 6;

    return score;
  }

  /* ========================================================================
     2. Normalize User's Owned Items into Planner Catalog
     ======================================================================== */
  // What each kind of garment is good for, so the user's own clothes match the plan too
  const OWN_ACTS = {
    't-shirt': ['sightseeing', 'shopping', 'relaxing', 'hiking', 'beach', 'concert'], saree_blouse: [], shirt: ['work', 'dinner', 'sightseeing', 'shopping', 'temple'],
    blouse: ['dinner', 'work', 'temple', 'party', 'shopping'], crop_top: ['party', 'concert', 'shopping', 'beach'], 'off-shoulder_top': ['dinner', 'concert', 'party', 'sightseeing', 'shopping', 'beach'],
    sweater: ['sightseeing', 'work', 'dinner', 'shopping', 'relaxing'], hoodie: ['sightseeing', 'relaxing', 'hiking', 'concert', 'shopping'],
    jeans: ['sightseeing', 'shopping', 'concert', 'relaxing', 'party'], trousers: ['work', 'dinner', 'sightseeing', 'temple', 'shopping'], track_pants: ['hiking', 'relaxing'],
    palazzo: ['temple', 'relaxing', 'sightseeing', 'dinner', 'beach'], leggings: ['hiking', 'relaxing'], shorts: ['beach', 'relaxing', 'hiking'], skirt: ['dinner', 'party', 'shopping', 'temple'], salwar: ['temple', 'wedding'],
    dress: ['dinner', 'party', 'beach', 'shopping'], jumpsuit: ['dinner', 'party', 'shopping'], saree: ['wedding', 'temple'], lehenga: ['wedding'], sherwani: ['wedding'], kurta: ['temple', 'wedding', 'relaxing'], kurti: ['temple', 'sightseeing', 'shopping', 'work'],
    shoes: ['sightseeing', 'hiking', 'shopping', 'work', 'concert', 'relaxing'], sneakers: ['sightseeing', 'hiking', 'shopping', 'concert', 'relaxing'], boots: ['hiking', 'sightseeing'], heels: ['dinner', 'party', 'wedding'], sandals: ['temple', 'beach', 'relaxing', 'shopping', 'wedding'],
    blazer: ['work', 'dinner', 'wedding'], jacket: ['sightseeing', 'shopping', 'concert'], coat: ['sightseeing', 'work', 'dinner']
  };

  const KURTA_BOTTOMS = new Set(['leggings', 'palazzo', 'salwar', 'trousers', 'jeans']);
  const isTunic = (i) => i && ['kurta', 'kurti'].includes(i.subCategory);

  function normalizeUserItems(state) {
    const raw = (state.wardrobeItems || []).filter(it => it && it.confirmed !== false);
    const kindOf = (it) => String(it.subCategory || it.name || '').toLowerCase().replace(/\s+/g, '_');
    // A kurti or kurta goes with the person's own leggings, palazzo or trousers when they have some
    const hasEthnicBottom = raw.some(it => KURTA_BOTTOMS.has(kindOf(it)));
    return raw.map(it => {
      const sub = String(it.subCategory || it.name || '').toLowerCase().replace(/\s+/g, '_');
      let cat = it.category || 'top';
      if (['kurta', 'kurti'].includes(sub) && hasEthnicBottom) cat = 'top';
      else if (FULL_OUTFIT_TYPES.has(sub)) cat = 'full';
      else if (OUTERWEAR_TYPES.has(sub)) cat = 'outerwear';
      else if (FOOTWEAR_TYPES.has(sub)) cat = 'footwear';
      else if (ACCESSORY_TYPES.has(sub)) cat = 'accessory';
      else if (['jeans', 'trousers', 'track_pants', 'palazzo', 'leggings', 'shorts', 'skirt', 'salwar', 'bottom'].includes(sub)) cat = 'bottom';
      else cat = 'top';

      const warmthMap = { 1: 1, 2: 2, 3: 4, light: 1, medium: 2, warm: 4 };
      const warmth = typeof it.warmth === 'number' ? it.warmth : (warmthMap[String(it.warmth).toLowerCase()] || 2);

      return {
        id: it.id,
        name: it.name,
        category: cat,
        subCategory: sub,
        color: String(it.color || 'beige').toLowerCase().replace(/\s+/g, '_'),
        material: ['hoodie', 'boots', 'lehenga'].includes(sub) ? 'cotton' : String(it.material || (sub === 'sweater' || sub === 'coat' ? 'wool' : 'cotton')).toLowerCase(),
        color2: it.color2 || null,
        setPhotos: it.setPhotos || null,
        pattern: it.pattern || null,
        warmth,
        rainProof: sub.includes('waterproof') || String(it.name || '').toLowerCase().includes('waterproof') || String(it.name || '').toLowerCase().includes('rain'),
        isWhiteSneaker: String(it.color || '').toLowerCase() === 'white' && (sub === 'shoes' || sub === 'sneakers'),
        sleeveless: ['crop_top', 'off_shoulder', 'off-shoulder_top'].includes(sub) || String(it.name || '').toLowerCase().includes('sleeveless'),
        kneeCovered: sub !== 'shorts',
        photoUrl: it.photoUrl || null,
        cut: it.cut === 'baggy' ? 'baggy' : 'fits',
        rgb: it.rgb || null,
        isUserOwned: true,
        acts: it.activitySuitability || OWN_ACTS[sub] || OWN_ACTS[cat] || ['sightseeing', 'dinner', 'work', 'shopping', 'relaxing'],
        styles: it.style || []
      };
    });
  }

  function pickIdeaColor(item, state) {
    const avoided = { has: (c) => colorIn(c, state.colorsAvoid) };
    const loved = (state.colorsLove || []).map(c => c.toLowerCase());
    const defaults = item.defaultColors || ['beige', 'navy', 'white'];

    for (const c of defaults) {
      if (loved.includes(c) && !avoided.has(c)) return c;
    }
    for (const c of defaults) {
      if (!avoided.has(c)) return c;
    }
    for (const l of loved) {
      if (!avoided.has(l)) return l;
    }
    const safeFallbacks = ['beige', 'navy', 'grey', 'olive', 'black', 'white', 'brown'];
    for (const f of safeFallbacks) {
      if (!avoided.has(f)) return f;
    }
    return 'beige';
  }

  function buildIdeaCatalogForUser(state) {
    const who = state.who === 'men' || (state.who === 'neutral' && state.modelChoice === 'men') ? 'men' : 'women';
    const base = state.who === 'neutral'
      ? [...WOMEN_IDEA_ITEMS.filter(i => !WOMEN_ONLY_TYPES.has(i.subCategory)), ...MEN_IDEA_ITEMS.filter(i => !MEN_ONLY_TYPES.has(i.subCategory))]
      : (who === 'men' ? MEN_IDEA_ITEMS : WOMEN_IDEA_ITEMS);

    const avoided = { has: (c) => colorIn(c, state.colorsAvoid) };
    const loved = (state.colorsLove || []).map(c => String(c).toLowerCase());
    const BOTTOM_COLORS = ['black', 'navy', 'grey', 'brown', 'beige', 'olive', 'white', 'maroon', 'green'];
    const JEAN_COLORS = ['navy', 'blue', 'black', 'grey'];
    const TOP_COLORS = ['white', 'beige', 'navy', 'grey', 'olive', 'maroon', 'sky_blue', 'black', 'brown', 'green', 'pink', 'lavender', 'blue', 'yellow', 'terracotta'];

    const out = [];
    base.forEach(item => {
      if (!['top', 'bottom', 'full'].includes(item.category)) {
        out.push(Object.assign({}, item, { color: pickIdeaColor(item, state), isUserOwned: false }));
        return;
      }
      const extra = item.subCategory === 'jeans' ? JEAN_COLORS : (item.category === 'bottom' ? BOTTOM_COLORS : TOP_COLORS);
      const usableLoved = item.subCategory === 'jeans' ? loved.filter(c => colorIn(c, extra)) : (item.category === 'bottom' ? loved.filter(c => extra.includes(c)) : loved);
      const colors = [...new Set([...usableLoved, ...(item.defaultColors || []), ...extra])].filter(c => !avoided.has(c));
      (colors.length ? colors : [pickIdeaColor(item, state)]).forEach((color, rank) => {
        out.push(Object.assign({}, item, { id: `${item.id}__${color}`, baseId: item.id, color, colorRank: rank, isUserOwned: false }));
      });
    });
    return out;
  }

  /* ========================================================================
     3. Plan the trip: every plan the user picked gets its own outfit
     ======================================================================== */
  // Shares the plans out over the days. Returns one list of plans for each day.
  function schedulePlans(state, totalDays, forecasts) {
    const picked = (state.activities && state.activities.length) ? state.activities.slice() : ['sightseeing'];
    const sign = `${picked.slice().sort().join(',')}|${totalDays}|${state.startDate || ''}`;
    const saved = state.planSchedule;
    if (saved && saved.sign === sign && Array.isArray(saved.days) && saved.days.length === totalDays) return saved.days.map(d => d.slice());

    const days = Array.from({ length: totalDays }, () => []);
    if (picked.length <= totalDays) {
      picked.forEach((act, d) => days[d].push(act));
      const again = picked.filter(a => !ONE_TIME.has(a)); // a wedding or a temple visit is not repeated by itself
      for (let d = picked.length, k = 0; d < totalDays; d++, k++) {
        const list = again.length > 1 ? again : (again.length ? [again[0], 'free'] : ['free']);
        days[d].push(list[k % list.length]);
      }
    } else {
      const wet = (d) => { const f = forecasts[d]; return f && f.rainLikely ? (f.rainLevel === 'light' ? 1 : 2) : 0; };
      // Outdoor plans choose first, so they get the drier day
      picked.sort((a, b) => (planOf(b).outdoor ? 1 : 0) - (planOf(a).outdoor ? 1 : 0)).forEach(act => {
        let best = 0, bestCost = Infinity;
        days.forEach((list, d) => {
          const clash = list.filter(o => planOf(o).time === planOf(act).time).length;
          const cost = list.length * 10 + clash * 6 + (planOf(act).outdoor ? wet(d) * 7 : 0) + d * 0.1;
          if (cost < bestCost) { bestCost = cost; best = d; }
        });
        days[best].push(act);
      });
    }
    days.forEach(list => list.sort((a, b) => TIME_ORDER[planOf(a).time] - TIME_ORDER[planOf(b).time]));
    state.planSchedule = { sign, days: days.map(d => d.slice()) };
    return days;
  }

  // Moves one plan to another day. A day never becomes empty: the two days swap if needed.
  function movePlan(state, fromDay, lookIndex, toDay) {
    const s = state.planSchedule;
    if (!s || !s.days[fromDay - 1] || !s.days[toDay - 1] || fromDay === toDay) return false;
    const [act] = s.days[fromDay - 1].splice(lookIndex, 1);
    if (!act) return false;
    if (!s.days[fromDay - 1].length) s.days[fromDay - 1].push(s.days[toDay - 1].shift());
    s.days[toDay - 1].push(act);
    s.days.forEach(list => list.sort((a, b) => TIME_ORDER[planOf(a).time] - TIME_ORDER[planOf(b).time]));
    return true;
  }

  const LOOK_FIELDS = ['activityKey', 'activityLabel', 'isFullOutfit', 'fullOutfit', 'top', 'bottom', 'outerwear', 'layer', 'footwear', 'accessory', 'accessories', 'jewellery',
    'missingTop', 'missingBottom', 'missingWeatherWarning', 'avoidedColorNote', 'reason', 'proportionTip'];
  const wearIds = (l) => [l.fullOutfit, l.top, l.bottom].filter(Boolean).map(i => i.id).join('|');

  function generateTripItinerary(state) {
    const totalDays = Math.max(1, Number(state.durationDays) || 1);
    const weather = state.weather || {};
    const dailyForecasts = Array.isArray(weather.dailyForecasts) ? weather.dailyForecasts : [];
    const washDays = new Set(Array.isArray(state.washDays) ? state.washDays : []);

    const ownedItems = normalizeUserItems(state);
    const hasOwnedClothes = ownedItems.length > 0;
    const waitingCount = (state.wardrobeItems || []).filter(i => i && i.confirmed === false).length;
    const pool = hasOwnedClothes ? ownedItems : buildIdeaCatalogForUser(state);
    const schedule = schedulePlans(state, totalDays, dailyForecasts);
    const unit = state.tempUnit || 'C';

    // On a long trip clothes are washed once a week and worn again, instead of packing thirty outfits
    const autoWash = totalDays > 9 ? 7 : 0;
    const packedKinds = new Set();
    const usedWearables = new Set(); // tops, bottoms and full outfits worn since the last wash day
    const missingWarningsSet = new Set();
    let shortTopsCount = 0;
    let shortBottomsCount = 0;
    const days = [];
    let previousDay = null;

    for (let d = 1; d <= totalDays; d++) {
      if (washDays.has(d) || (autoWash && d > 1 && (d - 1) % autoWash === 0)) usedWearables.clear();
      const forecast = dailyForecasts[d - 1] || null;
      const acts = schedule[d - 1];
      const looks = [];

      acts.forEach((actKey, idx) => {
        const plan = planOf(actKey);
        // With one plan the clothes are for the whole day, otherwise for that part of the day
        const profile = getDayWeatherProfile(forecast, weather, acts.length > 1 ? plan.time : null);
        const templeModesty = ruleOf(actKey) === 'temple';
        const fits = (i) => !getDisqualificationReason(i, profile, { templeModesty, rule: ruleOf(actKey) });

        // On a busy day, plans of the same kind share an outfit: nobody changes six times
        const twin = acts.length > 3 ? looks.find(l => !l.sameAs && planOf(l.activityKey).group === plan.group && l.profile.needsRainJacket === profile.needsRainJacket &&
          [l.fullOutfit, l.top, l.bottom, l.footwear].filter(Boolean).every(fits)) : null;

        const outfit = twin ? {
          fullOutfit: twin.fullOutfit, top: twin.top, bottom: twin.bottom, outerwear: twin.outerwear, footwear: twin.footwear, accessories: twin.accessories,
          missingWeatherWarning: '', avoidedColorNote: ''
        } : selectDayOutfit(pool, profile, actKey, state, usedWearables, { hasOwnedClothes, templeModesty, previousDay, looksToday: looks, dayNumber: d, packedKinds: autoWash && d > autoWash ? packedKinds : null, allBefore: days.flatMap(x => x.looks).concat(looks) });

        if (outfit.shortTop) shortTopsCount++;
        if (outfit.shortBottom) shortBottomsCount++;
        if (outfit.missingWeatherWarning) missingWarningsSet.add(outfit.missingWeatherWarning);

        const look = {
          dayNumber: d, lookIndex: idx, forecast, profile,
          timeLabel: acts.length > 1 ? TIME_LABEL[plan.time] : '',
          activityKey: actKey, activityLabel: plan.label,
          isFullOutfit: Boolean(outfit.fullOutfit),
          fullOutfit: outfit.fullOutfit, top: outfit.top, bottom: outfit.bottom,
          outerwear: outfit.outerwear, footwear: outfit.footwear, accessories: outfit.accessories || [], accessory: (outfit.accessories || [])[0] || null,
          missingTop: outfit.shortTop, missingBottom: outfit.shortBottom,
          missingWeatherWarning: outfit.missingWeatherWarning, avoidedColorNote: outfit.avoidedColorNote,
          proportionTip: outfit.top && outfit.bottom ? getGentleProportionTip(state) : '', seen: {}
        };
        const same = wearIds(look) && looks.find(l => !l.sameAs && wearIds(l) === wearIds(look));
        look.sameAs = same ? same.activityLabel : '';
        matchJewellery(look, state);
        look.reason = buildTrueDayReason(look, profile, templeModesty, state, looks);
        looks.push(look);
        if (['active', 'beach'].includes(plan.group)) [look.fullOutfit, look.top, look.bottom].forEach(it => { if (it) usedWearables.add(it.id); });
      });

      looks.forEach(l => [l.fullOutfit, l.top, l.bottom].forEach(it => { if (it) { usedWearables.add(it.id); packedKinds.add(it.id); } }));
      previousDay = looks[looks.length - 1];

      const day = { dayNumber: d, isWashDay: washDays.has(d), forecast, profile: getDayWeatherProfile(forecast, weather), looks };
      LOOK_FIELDS.forEach(k => Object.defineProperty(day, k, { enumerable: true, get: () => looks[0][k], set: (v) => { looks[0][k] = v; } }));
      days.push(day);
    }

    if (wantsLayers(state)) addLayers(days, state, ownedItems, hasOwnedClothes);
    days.forEach(d => d.looks.forEach((l, i) => {
      l.accessories = (l.accessories || []).map(a => Object.assign({}, a)); // shared outfits get their own copy
      finishLook(l, state, hasOwnedClothes);
      matchJewellery(l, state);
      l.reason = buildTrueDayReason(l, l.profile, ruleOf(l.activityKey) === 'temple', state, d.looks.slice(0, i));
    }));

    const shortfallMessages = [];
    if (shortTopsCount > 0) {
      shortfallMessages.push(`You need ${shortTopsCount} more ${shortTopsCount === 1 ? 'top' : 'tops'}. Add them, or plan a wash day.`);
    }
    if (shortBottomsCount > 0) {
      shortfallMessages.push(`You need ${shortBottomsCount} more ${shortBottomsCount === 1 ? 'bottom' : 'bottoms'}. Add them, or plan a wash day.`);
    }

    const placeName = (state.selectedPlace && state.selectedPlace.name) || state.destination || 'this trip';
    const noClothesMessage = hasOwnedClothes ? ''
      : (waitingCount ? `You added ${waitingCount} ${waitingCount === 1 ? 'piece' : 'pieces'} of clothing but have not confirmed them yet, so these are only ideas for ${placeName}.`
        : `You haven't added clothes, so here are ideas for your trip.`);

    return {
      hasOwnedClothes,
      waitingCount,
      noClothesMessage,
      shortfallMessages,
      missingWeatherWarnings: Array.from(missingWarningsSet),
      unit,
      days,
      autoWash,
      packingList: buildPackingList(days, state, ownedItems, autoWash),
      leaveAtHome: buildLeaveAtHomeList(ownedItems, days),
      niceToAdd: buildNiceToAddList(days, ownedItems, state)
    };
  }

  function selectDayOutfit(pool, profile, actKey, state, usedWearables, opts) {
    const who = state.who === 'men' || (state.who === 'neutral' && state.modelChoice === 'men') ? 'men' : 'women';
    const eligible = (item, extraOpts = {}) => {
      if (!matchesGenderRule(item, state.who === 'neutral' ? 'neutral' : who)) return false;
      return !getDisqualificationReason(item, profile, Object.assign({ templeModesty: opts.templeModesty, rule: ruleOf(actKey), act: actKey }, extraOpts));
    };
    pool = fittingIdeas(pool, actKey, eligible);
    const ideasFor = () => fittingIdeas(buildIdeaCatalogForUser(state), actKey, eligible);

    let avoidedColorUsed = [];

    // 1. Outerwear (Strict rule checks)
    const needsOuter = profile.needsRainJacket || profile.band === 'snow_or_cold' || profile.band === 'cool';
    const outerPool = pool.filter(i => i.category === 'outerwear');
    let chosenOuter = null;
    if (needsOuter || profile.band === 'mild') {
      const validOuters = outerPool
        .filter(i => eligible(i, { asOnlyOuter: profile.needsRainJacket }))
        .sort((a, b) => scoreItemSuitability(b, profile, actKey, state) - scoreItemSuitability(a, profile, actKey, state));
      if (profile.needsRainJacket) {
        chosenOuter = validOuters.find(o => o.rainProof || o.subCategory === 'waterproof_jacket') || null;
      } else if (profile.band === 'snow_or_cold') {
        chosenOuter = validOuters.find(o => o.warmth >= 4 || o.subCategory === 'coat') || validOuters[0] || null;
      } else if (profile.band === 'cool') {
        chosenOuter = validOuters[0] || null;
      } else if (profile.band === 'mild' && validOuters.length && wantsLayers(state)) {
        // Optional light layer in 15..22C
        chosenOuter = validOuters.find(o => !o.rainProof || profile.rainLikely) || null; // no rain coat on a dry day
      }
    }

    if (!chosenOuter && opts.hasOwnedClothes && (profile.needsRainJacket || profile.band === 'snow_or_cold')) {
      const coat = ideasFor().filter(i => i.category === 'outerwear' && eligible(i) && (profile.needsRainJacket ? i.rainProof : i.warmth >= 4))[0];
      if (coat) chosenOuter = Object.assign({}, coat, { isSuggestion: true });
    }

    // 2. Footwear (Strict rule checks)
    const shoePool = pool.filter(i => i.category === 'footwear');
    const validShoes = shoePool
      .filter(i => eligible(i))
      .sort((a, b) => scoreItemSuitability(b, profile, actKey, state) - scoreItemSuitability(a, profile, actKey, state));
    let chosenShoe = null;
    if (profile.needsRainJacket) {
      chosenShoe = validShoes.find(s => s.rainProof || s.subCategory === 'waterproof_shoes' || (s.subCategory === 'boots' && (s.isUserOwned || (profile.rainLevel !== 'heavy' && !profile.snowLikely && (profile.rainLevel === 'light' || ['dressy', 'party', 'festive', 'photo'].includes(planOf(actKey).group)))))) || validShoes[0] || null;
    } else if (profile.band === 'snow_or_cold') {
      chosenShoe = (profile.snowLikely && validShoes.find(s => s.rainProof || s.subCategory === 'waterproof_shoes')) || validShoes.find(s => s.subCategory === 'boots' || s.subCategory === 'waterproof_shoes') || validShoes[0] || null;
    } else {
      chosenShoe = validShoes[0] || null;
    }
    if (actKey === 'sports' && !profile.snowLikely) chosenShoe = validShoes.find(s => s.subCategory === 'sneakers') || chosenShoe;
    // No shoes of their own yet: show which kind would go, clearly marked as an idea
    if (!chosenShoe && opts.hasOwnedClothes) {
      chosenShoe = ideasFor().filter(i => i.category === 'footwear' && eligible(i))
        .sort((a, b) => scoreItemSuitability(b, profile, actKey, state) - scoreItemSuitability(a, profile, actKey, state))[0] || null;
      if (chosenShoe) chosenShoe = Object.assign({}, chosenShoe, { isSuggestion: true });
    }

    // 3. Accessory (hat/sun protection at 30C+, scarf in cold, weather-safe)
    const rule = ruleOf(actKey);
    // 4. Full outfit OR Top + Bottom (never silently repeat user-owned wearables!)
    // Clothes from a hike, the gym or the beach are not worn again the same day
    const today = (opts.looksToday || []).filter(l => !['active', 'beach'].includes(planOf(l.activityKey).group));
    const wornToday = new Set(today.flatMap(l => [l.fullOutfit, l.top, l.bottom].filter(Boolean).map(i => i.id)));
    const unusedFilter = (item) => wornToday.has(item.id) || !usedWearables.has(item.id);
    const suits = (item) => (item.acts || []).includes(rule) || (item.acts || []).includes(actKey);
    const traditional = styleKeys(state).includes('traditional');
    const accent = accentFor(state, opts.dayNumber || 1, (opts.looksToday || []).length);
    const pairWorn = (top, bottom) => today.some(l => l.top && l.bottom && l.top.id === top.id && l.bottom.id === bottom.id);
    const prev = opts.previousDay || {};
    const kindCount = new Map();
    usedWearables.forEach(id => {
      const kind = String(id).split('__')[0];
      kindCount.set(kind, (kindCount.get(kind) || 0) + 1);
    });
    const rank = (item, partner) => {
      let s = scoreItemSuitability(item, profile, actKey, state);
      // Mix and match: the same top again today, styled with a different bottom
      if (item.category === 'top' && wornToday.has(item.id) && suits(item)) s += 45;
      if (item.category === 'bottom') {
        if (partner && pairWorn(partner, item)) s -= 90;
        else if (today.some(l => l.bottom && (l.bottom.id === item.id || (item.baseId && l.bottom.baseId === item.baseId)))) s -= 14;
      }
      if (item.baseId) s -= 16 * (kindCount.get(item.baseId) || 0); // use every suitable kind before repeating one
      [prev.fullOutfit, prev.top, prev.bottom].forEach(p => {
        if (!p || p.category !== item.category) return;
        if (item.baseId && p.baseId === item.baseId) s -= 22; // vary the kind of garment
        if (p.color === item.color) s -= 14;                  // and the colour
      });
      if (item.category === 'top' && (opts.dayNumber || 1) % 2 === 1 && wantsLayers(state) && profile.maxC < 35 && !profile.needsRainJacket && /^(t-shirt|tshirt|crop_top)$/.test(item.subCategory) && ['daytime', 'party'].includes(planOf(actKey).group)) s += 13 + ((opts.dayNumber || 1) % 4 === 1 && !item.isUserOwned ? (item.color === 'white' ? 22 : (item.color === accent ? -17 : 0)) : 0); // a base to layer on: first quiet, then coloured
      if (partner && sameFamily(partner.color, item.color)) s -= 34;   // top and bottom should not be one block
      if (partner && isTunic(partner)) s += KURTA_BOTTOMS.has(item.subCategory) ? { leggings: 60, salwar: 60, palazzo: 45, trousers: 20, jeans: 10 }[item.subCategory] || 0 : -300;
      else if (partner && item.subCategory === 'leggings') s -= ['hiking', 'relaxing'].includes(rule) ? 0 : 60;
      else if (partner && item.subCategory === 'salwar') s -= 120;
      if (!item.isUserOwned && item.category !== 'bottom' && accent && item.color === accent) s += 17; // a little colour every day
      if (opts.packedKinds && opts.packedKinds.has(item.id)) s += 70;                                  // after a wash, wear what is already in the bag
      if (traditional && ['kurta', 'kurti'].includes(item.subCategory)) s += 26;
      if (item.category === 'full' && (opts.allBefore || []).some(l => l.fullOutfit && l.fullOutfit.id === item.id && planOf(l.activityKey).group !== planOf(actKey).group)) s -= 60; // the temple kurta is not the wedding outfit
      if (rule === 'temple' && item.subCategory === 'lehenga') s -= 40;
      return s;
    };
    const byRank = (partner) => (a, b) => rank(b, partner) - rank(a, partner);

    const fullPool = pool
      .filter(i => i.category === 'full' && unusedFilter(i) && eligible(i) && setSuits(i, rule))
      .sort(byRank());

    // Only pick full outfit when appropriate (special events or user only has full outfits left)
    let chosenFull = null;
    // Ideas may come back on a very long trip. The user's own clothes never repeat silently.
    const pick = (category, order) => {
      const all = pool.filter(i => i.category === category && eligible(i)), fresh = all.filter(unusedFilter);
      return (fresh.length || opts.hasOwnedClothes ? fresh : all).sort(order);
    };
    const validTops = pick('top', byRank());

    const validBottoms = pick('bottom', byRank(validTops[0]));
    // A complete set never goes to a plan it was not made for. A clearly marked idea fills the gap instead.

    // Someone who added only lehengas and sarees came to wear them, so every calm plan gets one
    const onlySets = opts.hasOwnedClothes && !pool.some(i => ['top', 'bottom'].includes(i.category) || (i.category === 'full' && !COMPLETE_SETS.has(i.subCategory)));
    if (!fullPool.length && onlySets && !['active', 'beach'].includes(planOf(actKey).group) && actKey !== 'travel_day') {
      fullPool.push(...pool.filter(i => i.category === 'full' && unusedFilter(i) && eligible(i)).sort(byRank()));
    }
    if (fullPool[0] && COMPLETE_SETS.has(fullPool[0].subCategory) && onlySets && chosenShoe && !chosenShoe.isUserOwned) {
      const flat = ideasFor().filter(i => i.category === 'footwear' && eligible(i) && ['sandals', 'heels', 'loafers'].includes(i.subCategory))[0];
      if (flat) chosenShoe = Object.assign({}, flat, { isSuggestion: true });
    }

    let chosenTop = null;
    let chosenBottom = null;
    let shortTop = false;
    let shortBottom = false;

    // Kurta or saree for temples and functions, a dress for a party unless today's top already works for it
    const canMix = validTops[0] && wornToday.has(validTops[0].id) && suits(validTops[0]);
    const tunicDay = traditional && fullPool[0] && isTunic(fullPool[0]) && (opts.dayNumber || 1) % 2 === 1;
    const preferFullForAct = suits(fullPool[0] || {}) && (['wedding', 'temple'].includes(rule) || tunicDay || (['party', 'dinner'].includes(rule) && !canMix && (rule === 'party' || rank(fullPool[0]) > rank(validTops[0] || fullPool[0]) + 6)));
    if (fullPool.length && (preferFullForAct || validTops.length === 0 || validBottoms.length === 0)) {
      chosenFull = fullPool[0];
    } else {
      chosenTop = validTops[0] || null;
      chosenBottom = validBottoms[0] || null;
      // With their own clothes, the best pair wins, not the best top with whatever is left
      if (opts.hasOwnedClothes && chosenTop && chosenBottom) {
        let best = -Infinity;
        validTops.slice(0, 8).forEach(t => validBottoms.slice(0, 8).forEach(bt => {
          const v = rank(t) + rank(bt, t);
          if (v > best) { best = v; chosenTop = t; chosenBottom = bt; }
        }));
        const dress = fullPool.find(f => suits(f) && !COMPLETE_SETS.has(f.subCategory));
        const dull = sameFamily(chosenTop.color, chosenBottom.color) || (chosenBottom.subCategory === 'leggings' && !isTunic(chosenTop));
        if (dress && dull) { chosenFull = dress; chosenTop = null; chosenBottom = null; }
      }

      if (!chosenTop && fullPool.length) {
        chosenFull = fullPool[0];
        chosenBottom = null;
      } else {
        if (!chosenFull && !chosenTop && opts.hasOwnedClothes) shortTop = true;
        if (!chosenFull && !chosenBottom && opts.hasOwnedClothes) shortBottom = true;
      }
    }

    if (opts.hasOwnedClothes && !chosenFull && (!chosenTop || !chosenBottom)) {
      const ideas = ideasFor().filter(i => eligible(i) && !usedWearables.has(i.id));
      const idea = (category, partner) => {
        const hit = ideas.filter(i => i.category === category && !isTunic(i)).sort(byRank(partner))[0];
        return hit ? Object.assign({}, hit, { isSuggestion: true }) : null;
      };
      if (!chosenTop) chosenTop = idea('top');
      if (!chosenBottom) chosenBottom = idea('bottom', chosenTop);
    }

    // A blazer, rain jacket or denim never goes over a lehenga, saree or sherwani. A shawl does that job.
    const wholeSet = chosenFull && COMPLETE_SETS.has(chosenFull.subCategory);
    if (wholeSet || (isTunic(chosenFull) && profile.band === 'mild' && !profile.needsRainJacket && chosenOuter && !chosenOuter.isUserOwned)) chosenOuter = null;
    if (wholeSet && chosenShoe && !chosenShoe.isUserOwned && !['heels', 'sandals', 'loafers'].includes(chosenShoe.subCategory)) {
      const fine = buildIdeaCatalogForUser(state).find(i => i.subCategory === (who === 'men' ? 'loafers' : 'heels'));
      if (fine) chosenShoe = Object.assign({}, fine, { isSuggestion: opts.hasOwnedClothes || undefined });
    }
    // A suit is a jacket and trousers of one cloth
    const suit = who === 'men' && !chosenFull && chosenBottom && !chosenBottom.isUserOwned && chosenBottom.dressy && profile.maxC <= 27 && !profile.needsRainJacket && profile.band !== 'snow_or_cold';
    if (suit && ((chosenOuter && chosenOuter.subCategory === 'blazer' && !chosenOuter.isUserOwned) || (!chosenOuter && rule === 'wedding'))) {
      chosenOuter = Object.assign({}, MEN_IDEA_ITEMS.find(i => i.id === 'm_out_blazer'), { name: 'Suit jacket', color: chosenBottom.color, isUserOwned: false, isSuggestion: opts.hasOwnedClothes || undefined });
    }

    // Flag if avoided color had to be used (user owns item in avoided color and nothing else worked)
    [chosenFull, chosenTop, chosenBottom, chosenOuter, chosenShoe].forEach(it => {
      if (it && it.isUserOwned && isItemColorAvoided(it, state.colorsAvoid)) {
        avoidedColorUsed.push(`${it.color} ${it.name}`);
      }
    });

    // Missing essential weather warnings when user added their own clothes
    let missingWeatherWarning = '';
    if (opts.hasOwnedClothes) {
      if (wholeSet) {
        missingWeatherWarning = '';
      } else if (profile.needsRainJacket && (!chosenOuter || chosenOuter.isSuggestion)) {
        missingWeatherWarning = "It will rain. You don't have a waterproof jacket.";
      } else if (profile.band === 'snow_or_cold' && (!chosenOuter || chosenOuter.isSuggestion)) {
        missingWeatherWarning = "Cold weather expected. You don't have a warm coat or jacket.";
      } else if (profile.needsRainJacket && (!chosenShoe || chosenShoe.isSuggestion)) {
        missingWeatherWarning = "It will rain. You don't have closed rain-ready shoes.";
      } else if (profile.band === 'snow_or_cold' && (!chosenShoe || chosenShoe.isSuggestion)) {
        missingWeatherWarning = "Cold weather expected. You don't have warm closed shoes or boots.";
      }
    }

    return {
      fullOutfit: chosenFull,
      top: chosenTop,
      bottom: chosenBottom,
      outerwear: chosenOuter,
      footwear: chosenShoe,
      accessories: pickExtras(pool, profile, actKey, state, { full: chosenFull, top: chosenTop, bottom: chosenBottom }, opts, eligible),
      shortTop,
      shortBottom,
      missingWeatherWarning,
      avoidedColorNote: avoidedColorUsed.length
        ? `Using your ${avoidedColorUsed.join(', ')} because no other suitable item fits this day.`
        : ''
    };
  }

  /* ========================================================================
     4. Swap Individual Garments on Final Page (Obeys Weather Rules Strictly)
     ======================================================================== */
  const FAMILY = { green: 'green', olive: 'green', blue: 'blue', navy: 'blue', sky_blue: 'blue', beige: 'sand', cream: 'sand', tan: 'sand', brown: 'sand', maroon: 'red', red: 'red', pink: 'pink', lavender: 'purple', purple: 'purple' };
  const sameFamily = (a, b) => a === b || Boolean(FAMILY[a] && FAMILY[a] === FAMILY[b] && FAMILY[a] !== 'sand');

  // One colour of the day, so a week of ideas is not all white and beige
  function accentFor(state, day, look) {
    if ((state.colorsLove || []).length || styleKeys(state).includes('minimal')) return null;
    const list = ['sky_blue', 'pink', 'green', 'yellow', 'lavender', 'terracotta', 'blue', 'maroon', 'olive'].filter(c => !colorIn(c, state.colorsAvoid));
    return list.length ? list[(day * 2 + look * 3 - 2) % list.length] : null;
  }

  // Hat, sunglasses, bag, jewellery, scarf: at most three, chosen by weather and plan
  function pickExtras(pool, profile, actKey, state, wear, opts, eligible) {
    const plan = planOf(actKey), rule = ruleOf(actKey), who = state.who === 'men' || (state.who === 'neutral' && state.modelChoice === 'men') ? 'men' : 'women';
    const outdoorDay = plan.time !== 'evening' && (plan.outdoor || ['sightseeing', 'beach', 'hiking', 'relaxing', 'shopping'].includes(rule));
    const sunny = outdoorDay && ['warm', 'hot'].includes(profile.band) && !profile.needsRainJacket;
    const worn = String(state.extras || '').split(',');
    const covered = worn.some(e => ['hijab', 'turban'].includes(e));
    const cold = profile.band === 'snow_or_cold', cool = profile.band === 'cool';
    const festive = plan.group === 'festive', evening = plan.time === 'evening' || ['dressy', 'party', 'photo'].includes(plan.group);
    const set = wear.full && COMPLETE_SETS.has(wear.full.subCategory);
    if (opts.hasOwnedClothes) {
      const mine = pool.filter(i => i.category === 'accessory' && eligible(i)).filter(i => {
        if (i.subCategory === 'dupatta') return !set && (isTunic(wear.full) || isTunic(wear.top) || (wear.bottom && wear.bottom.subCategory === 'salwar')); // never with jeans or a T-shirt
        if (i.subCategory === 'hat') return !covered && sunny;
        if (i.subCategory === 'sunglasses') return outdoorDay && ['mild', 'warm', 'hot'].includes(profile.band) && !profile.rainLikely;
        if (i.subCategory === 'scarf') return cold || cool;
        if (i.subCategory === 'bag') return !['active'].includes(plan.group);
        return !set;
      }).sort((a, b) => scoreItemSuitability(b, profile, actKey, state) - scoreItemSuitability(a, profile, actKey, state));
      const kinds = new Set();
      return mine.filter(i => !kinds.has(i.subCategory) && kinds.add(i.subCategory)).slice(0, 3);
    }
    const want = (x) => {
      if (x.use === 'sun') return sunny && !(covered && ['hat', 'cap'].includes(x.subCategory)) && !(x.subCategory === 'sunglasses' && worn.includes('glasses')) && !(profile.rainLikely && x.subCategory === 'sunglasses');
      if (x.use === 'cold') return (cold || (cool && x.subCategory === 'scarf')) && !(covered && x.subCategory === 'beanie');
      if (x.use === 'freezing') return cold;
      if (x.use === 'festive') return festive;
      if (x.use === 'evening') return evening && !(festive && ['jewellery', 'watch'].includes(x.subCategory));
      return !evening && !['active', 'beach', 'temple'].includes(plan.group) && !festive;
    };
    return (who === 'men' ? MEN_EXTRAS : WOMEN_EXTRAS).filter(want).slice(0, 4)
      .map(x => Object.assign({ category: 'accessory', material: 'cotton', warmth: 1, isUserOwned: false, acts: [], styles: [] }, x, { color: pickIdeaColor(x, state) }));
  }

  function swapDayGarment(plan, dayNumber, slot, lookIndex = 0) {
    if (!plan || !Array.isArray(plan.days)) return plan;
    const state = window.PlannerState || {};
    const day = plan.days.find(d => d.dayNumber === dayNumber);
    const look = day && day.looks[lookIndex];
    if (!look) return plan;

    const ownedItems = normalizeUserItems(state);
    let pool = plan.hasOwnedClothes ? ownedItems : buildIdeaCatalogForUser(state);
    const templeModesty = ruleOf(look.activityKey) === 'temple';
    const who = state.who === 'men' || (state.who === 'neutral' && state.modelChoice === 'men') ? 'men' : 'women';
    const rule = ruleOf(look.activityKey);
    const category = slot === 'outfit' ? 'full' : slot;
    const field = slot === 'outfit' ? 'fullOutfit' : slot;
    const current = look[field];
    const refresh = () => {
      look.isFullOutfit = Boolean(look.fullOutfit);
      if (look.layer) { // the layer has to go with the new clothes too
        const k = LAYER_KINDS[look.layer.kind];
        if (!k || !k.over.includes(baseOf(look)) || layerHarmony(look.layer, look) < -20 || [look.top, look.fullOutfit].some(i => i && i.id === look.layer.id)) { look.layer = null; swapLayer(plan, dayNumber, lookIndex); }
        look.layerTip = layerWords(look);
      }
      const same = day.looks.find(l => l !== look && l.lookIndex < look.lookIndex && !l.sameAs && wearIds(l) === wearIds(look));
      look.sameAs = same ? same.activityLabel : '';
      look.proportionTip = look.top && look.bottom ? getGentleProportionTip(state) : '';
      if (look.fullOutfit && COMPLETE_SETS.has(look.fullOutfit.subCategory)) look.outerwear = null;
      if (slot === 'footwear') look.ownShoeChoice = true;
      finishLook(look, state, plan.hasOwnedClothes, look.ownShoeChoice);
      matchJewellery(look, state);
      look.reason = buildTrueDayReason(look, look.profile, templeModesty, state, day.looks.slice(0, lookIndex));
      plan.packingList = buildPackingList(plan.days, state, ownedItems, plan.autoWash);
      plan.leaveAtHome = buildLeaveAtHomeList(ownedItems, plan.days);
      plan.niceToAdd = buildNiceToAddList(plan.days, ownedItems, state);
      return plan;
    };

    // Nothing already planned for another day may be offered here
    const usedElsewhere = new Set();
    plan.days.forEach(d => { if (d.dayNumber !== dayNumber) d.looks.forEach(l => [l.fullOutfit, l.top, l.bottom].forEach(it => { if (it) usedElsewhere.add(it.id); })); });

    const find = () => pool.filter(i => i.category === category && !usedElsewhere.has(i.id) && !(current && i.id === current.id) &&
      matchesGenderRule(i, state.who === 'neutral' ? 'neutral' : who) && !isItemColorAvoided(i, state.colorsAvoid) &&
      !wrongForPlan(i, look.activityKey) && setSuits(i, rule) && !(slot === 'bottom' && isTunic(look.top) && !KURTA_BOTTOMS.has(i.subCategory)) && !(slot === 'bottom' && !isTunic(look.top) && i.subCategory === 'salwar') &&
      !(slot === 'top' && i.subCategory === 'saree_blouse') &&
      !getDisqualificationReason(i, look.profile, { templeModesty, rule }));
    let candidates = find(), fromIdeas = false;
    // A whole outfit can also be changed for a matching top and bottom
    const seenFull = look.seen.fullOutfit || [];
    const leftFull = candidates.filter(c => !seenFull.some(s => s.id === c.id) && !(current && c.id === current.id));
    if (slot === 'outfit' && !leftFull.length) {
      const free = (cat) => pool.filter(i => i.category === cat && !usedElsewhere.has(i.id) && matchesGenderRule(i, state.who === 'neutral' ? 'neutral' : who) && i.subCategory !== 'saree_blouse' && !isItemColorAvoided(i, state.colorsAvoid) && !getDisqualificationReason(i, look.profile, { templeModesty, rule }))
        .sort((a, b) => scoreItemSuitability(b, look.profile, look.activityKey, state) - scoreItemSuitability(a, look.profile, look.activityKey, state));
      const top = free('top').filter(t => !isTunic(t))[0], bottom = top && free('bottom').filter(b => !sameFamily(b.color, top.color) && b.subCategory !== 'salwar' && b.subCategory !== 'leggings')[0];
      if (top && bottom) { look.fullOutfit = null; look.top = top; look.bottom = bottom; return refresh(); }
    }
    // Nothing else of their own fits, or this piece was an idea already: offer another idea, clearly marked
    if (plan.hasOwnedClothes && (!candidates.length || (current && current.isSuggestion))) {
      const own = candidates;
      pool = buildIdeaCatalogForUser(state).map(i => Object.assign({}, i, { isSuggestion: true }));
      candidates = own.concat(find());
      fromIdeas = !own.length;
    }
    if (!candidates.length) {
      const what = { outfit: 'complete outfit', footwear: 'pair of shoes', outerwear: 'jacket or coat' }[slot] || slot;
      return { unchangedReason: `You have no other ${what} that suits this plan and weather and is free on this day.` };
    }

    // Each tap shows a different kind of garment in a different colour. Nothing comes back until all were seen.
    const seen = look.seen[field] = look.seen[field] || [];
    if (current) seen.push({ id: current.id, kind: current.baseId || current.subCategory, color: current.color });
    let fresh = candidates.filter(c => !seen.some(s => s.id === c.id));
    if (!fresh.length) { look.seen[field] = current ? [seen[seen.length - 1]] : []; fresh = candidates; }
    const partner = slot === 'top' ? look.bottom : (slot === 'bottom' ? look.top : null);
    const recent = seen.slice(-6);
    const value = (c) => {
      const kind = c.baseId || c.subCategory;
      let v = scoreItemSuitability(c, look.profile, look.activityKey, state);
      v -= 26 * seen.filter(s => s.kind === kind).length;
      recent.forEach((s, i) => { if (s.color === c.color) v -= 6 + i * 3; });
      if (partner && sameFamily(partner.color, c.color)) v -= 18;
      return v;
    };
    look[field] = fresh.sort((a, b) => value(b) - value(a))[0];
    plan.lastSwapWasIdea = Boolean(fromIdeas && current && current.isUserOwned);
    return refresh();
  }

  /* ========================================================================
     5. Truthful Day Reasons, Packing List, Leave at Home, Nice to Add
     ======================================================================== */
  function buildTrueDayReason(dayOutfit, profile, templeModesty, state, looksBefore) {
    const parts = [];
    if (profile.needsRainJacket && dayOutfit.outerwear) {
      parts.push(`Rain is likely, so your ${dayOutfit.outerwear.name.toLowerCase()} is on top.`);
    } else if (profile.needsRainJacket) {
      parts.push('Rain is likely, so delicate fabrics and sandals are left out.');
    } else if (profile.warmRain) {
      if ((looksBefore || []).length) parts.push('Showers are still likely, so keep the umbrella with you.');
      else parts.push(`${profile.rainLevel === 'light' ? 'Light showers' : 'Rain'} likely, so carry the umbrella. These clothes are light and dry fast. A rain jacket would be too hot.`);
    } else if (profile.band === 'snow_or_cold') {
      parts.push('Temperatures drop below 5°C, so warm layers and closed shoes are paired.');
    } else if (profile.band === 'cool') {
      parts.push('Cool weather (5 to 14°C), so long sleeves and an outer layer keep you comfortable.');
    } else if (profile.band === 'mild') {
      parts.push('Mild temperatures suit light layers you can adjust through the day.');
    } else if (dayOutfit.fullOutfit && COMPLETE_SETS.has(dayOutfit.fullOutfit.subCategory)) {
      if (['lehenga', 'sherwani'].includes(dayOutfit.fullOutfit.subCategory)) parts.push(`${profile.band === 'hot' ? 'It is hot, and a' : 'A'} ${dayOutfit.fullOutfit.subCategory} feels warm to wear. Stay in the shade and drink water.`);
      else parts.push(`Worn as the complete set, with its own blouse.`);
      if (dayOutfit.fullOutfit.subCategory === 'lehenga') parts.push('Worn as the complete set, with its own blouse and dupatta.');
    } else if (profile.band === 'warm') {
      parts.push('Warm weather suits light, breathable fabrics.');
    } else {
      parts.push('Hot weather, so the clothes are light and let air through.');
    }

    if (templeModesty) {
      const kind = dayOutfit.fullOutfit && dayOutfit.fullOutfit.subCategory;
      parts.push(kind === 'lehenga' ? 'For the temple, drape the dupatta across your waist and shoulders.' : (kind === 'saree' ? 'For the temple, pin the saree so your waist stays covered.' : 'Shoulders and knees are covered for the temple.'));
    }
    const before = (looksBefore || []).find(l => l.top && dayOutfit.top && l.top.id === dayOutfit.top.id);
    if (before && dayOutfit.sameAs !== before.activityLabel && dayOutfit.bottom) {
      parts.push(`Same top as ${before.activityLabel.toLowerCase()}, new look with the ${dayOutfit.bottom.name.toLowerCase()}.`);
    }

    if (dayOutfit.finishTip) parts.push(dayOutfit.finishTip);
    if (dayOutfit.jewellery) parts.push(dayOutfit.jewellery.text);

    return parts.join(' ');
  }

  function getGentleProportionTip(state) {
    const p = state.bodyProportions;
    if (p === 'broader_shoulders') return 'Simple tops with wider bottoms balance proportions cleanly.';
    if (p === 'fuller_hips') return 'Top details paired with straight or wide trousers balance cleanly.';
    if (p === 'fuller_middle') return 'Open layers and straight cuts drape comfortably.';
    return '';
  }

  function buildPackingList(days, state, ownedItems, autoWash) {
    const takeMap = new Map();
    const addTakeItem = (item, role) => {
      if (!item) return;
      if (item.isSuggestion) return; // an idea, not something in their wardrobe
      const key = item.isUserOwned ? item.id : `${item.name.toLowerCase()}|${(item.color || '').toLowerCase()}`;
      if (takeMap.has(key)) takeMap.get(key).wears++;
      else {
        takeMap.set(key, {
          name: item.name,
          color: item.color,
          color2: item.color2 || null,
          role,
          photoUrl: item.photoUrl || null,
          count: 1,
          wears: 1
        });
      }
    };

    days.flatMap(d => d.looks).forEach(d => {
      if (d.fullOutfit) addTakeItem(d.fullOutfit, 'Full outfit');
      if (d.top) addTakeItem(d.top, 'Top');
      if (d.bottom) addTakeItem(d.bottom, 'Bottom');
      if (d.layer) addTakeItem(d.layer, 'Layer');
      if (d.outerwear) addTakeItem(d.outerwear, 'Jacket / Coat');
      if (d.footwear) addTakeItem(d.footwear, 'Shoes');
      (d.accessories || []).forEach(a => addTakeItem(a, 'Accessory'));
    });

    // Just in case items strictly from Step 4 + exact umbrella / extra socks / medical kit rules
    // A woman's list never shows men's things and the other way round, even after switching the model
    const notFor = state.who === 'women' ? ['spare_vest', 'extra_sweat_shirt', 'shaving_kit', 'handkerchief']
      : (state.who === 'men' ? ['period_care', 'spare_bra', 'safety_pins', 'hair_ties'] : []);
    const ticked = new Set((state.backups || []).filter(b => !notFor.includes(b)));
    const labels = {
      period_care: 'Period clothes and pads',
      spare_bra: 'Spare bra',
      safety_pins: 'Safety pins',
      hair_ties: 'Hair ties',
      spare_vest: 'Spare vest',
      extra_sweat_shirt: 'Extra shirt for sweaty days',
      shaving_kit: 'Shaving kit',
      handkerchief: 'Handkerchief',
      extra_underwear: 'Spare underwear',
      extra_socks: 'Extra socks',
      rain_backup: 'Rain clothes',
      extra_outfit: 'One extra outfit'
    };

    const beachDay = days.flatMap(d => d.looks).some(d => d.activityKey === 'beach' && d.profile && ['warm', 'hot'].includes(d.profile.band));

    const justInCase = [];
    Object.keys(labels).forEach(k => {
      if (ticked.has(k)) justInCase.push(labels[k]);
    });

    // Umbrella ONLY if rain is expected
    const weather = state.weather || {};
    const anyRain = days.some(d => d.profile && d.profile.rainLikely) || (weather.rainyDaysCount > 0) || days.some(d => d.forecast && d.forecast.rainLevel === 'chance' && d.forecast.rainProb >= 35);
    // Two of the same thing are one line
    const take = [];
    takeMap.forEach(it => {
      const twin = take.find(o => o.name === it.name && o.color === it.color && !o.photoUrl && !it.photoUrl && o.role === it.role);
      if (twin) { twin.count++; twin.wears += it.wears; } else take.push(it);
    });
    if (anyRain) take.push({ name: 'Compact umbrella', color: 'black', role: 'Rain', photoUrl: null, count: 1, wears: 1 });
    if (beachDay || days.flatMap(d => d.looks).some(l => l.activityKey === 'swimming')) take.push({ name: 'Swimwear and a towel', color: 'navy', role: 'Beach', photoUrl: null, count: 1, wears: 1 });

    // Small medical kit is always suggested
    justInCase.push('Small medical kit (plasters and basic pain relief)');

    // The things everybody needs and forgets
    const n = days.length, sets = Math.min(n, autoWash || 7) + 1;
    const bands = days.map(d => d.profile.band), basics = [`Underwear, ${sets} sets`];
    const socks = Math.min(autoWash || 7, days.filter(d => d.looks.some(l => l.footwear && !['sandals', 'heels', 'slippers'].includes(l.footwear.subCategory))).length);
    if (socks) basics.push(`Socks, ${socks + 1} pairs`);
    if (n > 1) basics.push('Nightwear');
    basics.push('Toothbrush, soap and skincare', 'Phone charger', 'Tickets, ID and some cash', 'Your own medicines');
    if (bands.some(b => b === 'warm' || b === 'hot')) basics.push('Sunscreen and a water bottle');
    if (bands.some(b => b === 'cool' || b === 'snow_or_cold')) basics.push('Moisturiser and lip balm');
    if (bands.includes('snow_or_cold')) basics.push('Thermal inner wear');
    if (n > 7) basics.push('A small pack of washing soap');

    return {
      take,
      basics,
      washNote: autoWash ? `This list is for one week. Wash your clothes after every ${autoWash} days and wear them again.` : '',
      justInCase
    };
  }

  function buildLeaveAtHomeList(ownedItems, days) {
    if (!ownedItems || !ownedItems.length) return [];
    const packedIds = new Set();
    days.flatMap(d => d.looks).forEach(d => {
      [d.fullOutfit, d.top, d.bottom, d.layer, d.outerwear, d.footwear].concat(d.accessories || []).forEach(it => { if (it) packedIds.add(it.id); });
    });

    // Every item the user added is either packed or explained here. Nothing disappears.
    return ownedItems.filter(item => !packedIds.has(item.id)).map(item => {
      const reasons = days.flatMap(d => d.looks).map(d => getDisqualificationReason(item, d.profile, {
        asOnlyOuter: d.profile.needsRainJacket && item.subCategory === 'blazer',
        templeModesty: ruleOf(d.activityKey) === 'temple'
      }));
      const unsuitable = reasons.length && reasons.every(Boolean);
      const setOnly = COMPLETE_SETS.has(item.subCategory) && !days.flatMap(d => d.looks).some(l => setSuits(item, ruleOf(l.activityKey)));
      return {
        name: item.name,
        color: item.color,
        photoUrl: item.photoUrl || null,
        reason: unsuitable ? reasons[0] : setOnly ? 'It is for weddings and festivals, and none of your plans is one.' : item.subCategory === 'saree_blouse' ? 'It only goes with its own saree.' : item.subCategory === 'dupatta' ? 'It only goes with a kurta or kurti.' : 'You already have an outfit for every plan without it.'
      };
    });
  }

  function buildNiceToAddList(days, ownedItems, state) {
    const who = state.who === 'men' || (state.who === 'neutral' && state.modelChoice === 'men') ? 'men' : 'women';
    const ctx = {
      hasRain: days.some(d => d.profile.needsRainJacket),
      hasSnowOrFreezing: days.some(d => d.profile.band === 'snow_or_cold'),
      hasCold: days.some(d => d.profile.band === 'cool' || d.profile.band === 'snow_or_cold'),
      hasCool: days.some(d => d.profile.band === 'cool'),
      hasWarm: days.some(d => d.profile.band === 'warm' || d.profile.band === 'hot'),
      hasHot: days.some(d => d.profile.band === 'hot')
    };

    // Without the user's own clothes there is nothing to match, so nothing is suggested.
    if (!ownedItems || !ownedItems.length) return [];

    const packed = [];
    days.flatMap(d => d.looks).forEach(d => [d.fullOutfit, d.top, d.bottom, d.outerwear, d.footwear].concat(d.accessories || []).forEach(it => { if (it) packed.push(it); }));
    const all = packed.concat(ownedItems);
    const has = (test) => all.some(test);
    const alreadyCovered = {
      add_rain_shell: has(i => i.subCategory === 'waterproof_jacket' || (i.category === 'outerwear' && i.rainProof)),
      add_warm_coat: has(i => i.subCategory === 'coat'),
      add_wp_boots: has(i => i.category === 'footwear' && (i.rainProof || i.subCategory === 'boots')),
      add_palazzo: has(i => i.subCategory === 'palazzo'),
      add_linen_shirt: has(i => /linen/i.test(`${i.name} ${i.material || ''}`)),
      add_straw_hat: has(i => i.subCategory === 'hat')
    };
    const say = (i) => `your ${String(i.color || '').replace(/_/g, ' ')} ${String(i.name).toLowerCase()}`;
    const partnerFor = (id) => {
      const want = id === 'add_linen_shirt' || id === 'add_wp_boots' ? 'bottom' : 'top';
      const hit = ownedItems.find(i => i.category === want && i.subCategory !== 'saree_blouse'); // never a lehenga or saree: those are complete already
      return hit ? say(hit) : '';
    };

    const ownedNames = new Set((ownedItems || []).map(i => i.name.toLowerCase()));
    const suggestions = [];

    for (const item of NICE_TO_ADD_LIBRARY) {
      if (suggestions.length >= 3) break;
      if (item.gender !== 'both' && item.gender !== who && state.who !== 'neutral') continue;
      if (item.forbidCold && (ctx.hasSnowOrFreezing || ctx.hasCold)) continue;
      if (!item.suitableWhen(ctx)) continue;
      if (ownedNames.has(item.name.toLowerCase()) || alreadyCovered[item.id]) continue;
      const partner = partnerFor(item.id);
      if (!partner && ['add_palazzo', 'add_linen_shirt'].includes(item.id)) continue;

      suggestions.push({
        id: item.id,
        name: item.name,
        meaning: item.meaning,
        matchesHint: partner ? `Would look good with ${partner}.` : item.matchesHint,
        img: item.img,
        piece: item.piece,
        pieceColor: item.pieceColor
      });
    }

    return suggestions;
  }

  function formatActivityLabel(key) { return planOf(key).label; }

  window.RecommendationEngine = {
    generateTripItinerary,
    swapDayGarment,
    swapLayer,
    formatActivityLabel,
    movePlan
  };
})();
