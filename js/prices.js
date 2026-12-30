/* ==========================================================================
   About what things cost in India, and what a budget can really buy.
   Ranges were read from public price lists (Flipkart, Nykaa Fashion, Myntra and
   Amazon listings) in December 2026: the first number is a usual low price,
   the second is a usual middle price. They are guides, not offers.
   ========================================================================== */
(function () {
  const CHECKED = 'December 2026', RUPEES_IN_A_DOLLAR = 92;

  // First match wins, so the special ones stand before the plain ones. [words, women, men]
  const TABLE = [
    [/lehenga/, [800, 2500]],
    [/saree(?! blouse)/, [300, 900]],
    [/sherwani/, [1300, 2700]],
    [/nehru/, [750, 1300]],
    [/ethnic jacket/, [500, 1200]],
    [/kurta (with|pajama|set)|kurta_set|salwar suit/, [500, 1000], [450, 1000]],
    [/kurti|kurta/, [300, 700], [280, 500]],
    [/jumpsuit/, [500, 1000]],
    [/dress/, [300, 750]],
    [/dupatta/, [150, 400]],
    [/rain ?coat|waterproof (shell )?jacket|hooded waterproof/, [270, 750]],
    [/waterproof.*(boot|shoe)|rain ?boot/, [900, 2500]],
    [/overcoat|winter coat|long.*coat|\bcoat\b/, [1500, 3000], [1700, 3300]],
    [/blazer/, [900, 2000], [1250, 2500]],
    [/denim jacket/, [800, 1500]],
    [/jacket|overshirt/, [400, 1200], [550, 1600]],
    [/cardigan/, [450, 1000]],
    [/hoodie|pullover|sweatshirt/, [400, 900]],
    [/sweater|roll-neck|turtleneck|knit(?!ted cap)(?!.*(cap|scarf|glove))/, [400, 900]],
    [/linen shirt|linen.*worn open/, [800, 1600]],
    [/off-shoulder|blouse/, [300, 700]],
    [/crop|tank|sleeveless/, [200, 500], [200, 450]],
    [/t-shirt|\btee\b/, [300, 700], [250, 500]],
    [/long-sleeve top/, [300, 700]],
    [/shirt/, [400, 800], [400, 800]],
    [/jean/, [420, 900], [400, 800]],
    [/palazzo/, [250, 500]],
    [/legging/, [200, 450]],
    [/track/, [300, 700]],
    [/short/, [250, 500]],
    [/skirt/, [250, 650]],
    [/fleece-lined|corduroy|wool trouser|warm trouser/, [500, 1200], [600, 1400]],
    [/trouser|chino|salwar|pant/, [300, 700], [400, 800]],
    [/heel/, [360, 800]],
    [/loafer/, [450, 1200]],
    [/sandal/, [380, 800], [400, 900]],
    [/boot/, [700, 1800], [900, 2200]],
    [/sneaker|shoe/, [450, 1250], [500, 1300]],
    [/evening bag|clutch/, [300, 700]],
    [/bag/, [300, 800]],
    [/sun ?hat|wide.*hat/, [200, 450]],
    [/beanie|knitted cap|cap\b|hat/, [150, 350]],
    [/sunglass/, [200, 700]],
    [/watch/, [300, 900]],
    [/earring|jhumk|bangle|necklace|jewel/, [100, 350]],
    [/glove/, [150, 400]],
    [/scarf|shawl/, [200, 500]],
    [/umbrella/, [250, 500]],
    [/belt/, [200, 450]]
  ];

  function rangeOf(item, men) {
    const words = `${item.name || ''} ${String(item.subCategory || '').replace(/_/g, ' ')}`.toLowerCase();
    const row = TABLE.find(r => r[0].test(words));
    if (!row) return null;
    const [low, usual] = (men && row[2]) || row[1];
    return { low, usual };
  }

  const inRupees = (amount, currency) => (currency === 'USD' ? amount * RUPEES_IN_A_DOLLAR : amount);
  function money(rupees, currency) {
    if (currency === 'USD') return `$${Math.max(1, Math.round(rupees / RUPEES_IN_A_DOLLAR)).toLocaleString('en-US')}`;
    return `₹${Math.round(rupees).toLocaleString('en-IN')}`;
  }
  const words = (r, currency) => `${money(r.low, currency)} to ${money(r.usual, currency)}`;

  // Live prices: Google Shopping for the same piece, at the price the person can pay
  function shopLink(item, colour, men, most) {
    const plain = String(item.name || '').replace(/,? worn open/i, '').replace(/^(soft|crisp|breathable|light|everyday|relaxed|fitted|low|closed)\s+/i, '');
    const find = `${men ? 'men' : 'women'} ${colour || ''} ${plain}${most ? ` under ${Math.round(most)} rupees` : ''}`.replace(/\s+/g, ' ').trim();
    return `https://www.google.com/search?udm=28&gl=in&hl=en&q=${encodeURIComponent(find)}`;
  }

  /* What can this money really buy? Whole outfits first (the cheapest one to finish, again and again,
     because a piece already bought helps the next outfit too), then the small things that are left.
     things: [{ key, low, looks: Set of outfit numbers, main: true for clothes and shoes }] */
  function choose(things, rupees) {
    const bought = new Set(), byKey = new Map(things.map(t => [t.key, t]));
    let left = rupees;
    const outfits = new Map();
    things.filter(t => t.main).forEach(t => t.looks.forEach(n => { if (!outfits.has(n)) outfits.set(n, []); outfits.get(n).push(t.key); }));
    const open = new Set(outfits.keys()), done = [];
    while (open.size) {
      let best = null;
      open.forEach(n => {
        const need = outfits.get(n).filter(k => !bought.has(k)), cost = need.reduce((s, k) => s + byKey.get(k).low, 0);
        if (cost <= left && (!best || cost < best.cost || (cost === best.cost && n < best.n))) best = { n, need, cost };
      });
      if (!best) break;
      best.need.forEach(k => bought.add(k));
      left -= best.cost;
      open.delete(best.n);
      done.push(best.n);
    }
    things.filter(t => !bought.has(t.key)).sort((a, b) => b.looks.size / b.low - a.looks.size / a.low).forEach(t => {
      if (t.low <= left) { bought.add(t.key); left -= t.low; }
    });
    return { bought, left, done, spent: rupees - left };
  }

  window.Prices = { CHECKED, rangeOf, inRupees, money, words, shopLink, choose };
})();
