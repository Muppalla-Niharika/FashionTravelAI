/* ==========================================================================
   FashionTravelAI Landing Interactions
   Hero Slideshow, Place Weather & Outfit Modal, Five Arches, Example Calendar
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initHeroSlideshow();
  initPlannerLaunchers();
  initArchesLookbook();
  initPlacesAndPieceReasons();
  initHomeCalendarPreview();
});

function initHeroSlideshow() {
  const stage = document.getElementById('wx-stage');
  const people = document.getElementById('wx-people');
  if (!stage || !people || !window.LookStage) return;
  const LOOKS = [
    { key: 'sunny', word: 'Sunny', text: 'Linen shirt, loose trousers and a sun hat', alt: 'Woman in a white linen shirt, cream trousers and a straw hat' },
    { key: 'breezy', word: 'Breezy', text: 'A light sweater over a shirt, with smart trousers', alt: 'Man in a green sweater and dark trousers' },
    { key: 'festive', word: 'Festive', text: 'A soft handloom saree and flat sandals', alt: 'Woman in a rust saree with a woven bag' },
    { key: 'chilly', word: 'Chilly', text: 'A long wool coat over a warm roll-neck', alt: 'Woman in a camel coat and cream roll-neck' },
    { key: 'temple', word: 'Temple', text: 'A cotton kurta that keeps you covered and cool', alt: 'Man in a white cotton kurta and cream trousers' },
    { key: 'evening', word: 'Evening', text: 'A satin dress and easy heels for dinner', alt: 'Woman in a long rust satin dress' }
  ];
  const word = document.getElementById('wx-word'), title = document.getElementById('wx-title'), text = document.getElementById('wx-text');
  const SIZE = {sunny: [240, 860], breezy: [258, 860], festive: [308, 860], chilly: [279, 860], temple: [267, 860], evening: [321, 860]};
  // The first person is already in the page. The others wait for her, so she is never held up.
  const first = people.querySelector('img');
  people.textContent = '';
  const here = (img) => img && img.complete && img.naturalWidth > 0;
  const mark = (img) => { if (here(img)) img.classList.add('is-here'); else img.addEventListener('load', () => img.classList.add('is-here'), { once: true }); };
  let others = false;
  const fetchOthers = () => { others = true; people.querySelectorAll('img[data-src]').forEach(img => { img.src = img.dataset.src; img.removeAttribute('data-src'); }); };
  const show = window.LookStage.create(people, {
    loop: true,
    keep: true,
    fill: (i, f) => {
      if (f.firstChild) return;
      if (i === 0 && first) { f.appendChild(first); mark(first); return; }
      const l = LOOKS[i];
      f.innerHTML = `<img class="soft-${l.key}" ${others ? 'src' : 'data-src'}="assets/stage/${l.key}.webp?v=87" width="${SIZE[l.key][0]}" height="${SIZE[l.key][1]}" alt="${l.alt}" decoding="async" draggable="false">`;
      mark(f.firstChild);
    },
    onChange: (i) => {
      const l = LOOKS[i];
      stage.dataset.look = l.key;
      title.textContent = l.word;
      text.textContent = l.text;
      word.classList.remove('is-in');
      void word.offsetWidth;
      word.textContent = l.word;
      word.classList.add('is-in');
    }
  });
  show.set(LOOKS.length, 0);
  word.classList.add('is-in');
  if (!first || here(first)) fetchOthers();
  else ['load', 'error'].forEach(e => first.addEventListener(e, fetchOthers, { once: true }));

  // Nobody walks to the front before their picture is there
  const nextIsHere = () => here(people.querySelector('.stage-fig[data-pos="r1"] img'));
  let resting = false, timer = null;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = () => { clearInterval(timer); if (!calm) timer = setInterval(() => { if (!resting && !document.hidden && nextIsHere()) show.next(); }, 4200); };
  ['mouseenter', 'focusin'].forEach(e => stage.addEventListener(e, () => { resting = true; }));
  ['mouseleave', 'focusout'].forEach(e => stage.addEventListener(e, () => { resting = false; }));
  stage.addEventListener('pointerup', run);
  document.getElementById('wx-prev').addEventListener('click', () => { show.prev(); run(); });
  document.getElementById('wx-next').addEventListener('click', () => { show.next(); run(); });
  run();
}


function getFocusableIn(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null || el === document.activeElement);
}

function initNavigation() {
  const navbar = document.getElementById('navbar');
  const mobileToggle = document.querySelector('.mobile-toggle');
  const mobileDrawer = document.querySelector('.mobile-drawer');
  const drawerBackdrop = document.querySelector('.drawer-backdrop');
  const drawerClose = document.querySelector('.drawer-close');
  const drawerItems = document.querySelectorAll('.drawer-link, .drawer-cta');
  let lastTrigger = null;

  const updateScrollState = () => {
    if (!navbar) return;
    navbar.classList.toggle('scrolled', window.scrollY > 24);
  };

  window.addEventListener('scroll', updateScrollState, { passive: true });
  updateScrollState();

  const setDrawerOpen = (open, fromPopState = false) => {
    if (!mobileDrawer) return;
    const wasOpen = mobileDrawer.classList.contains('open');
    mobileDrawer.classList.toggle('open', open);
    if (drawerBackdrop) drawerBackdrop.classList.toggle('open', open);
    if (mobileToggle) mobileToggle.setAttribute('aria-expanded', String(open));

    if (open && !wasOpen) {
      lastTrigger = document.activeElement;
      if (drawerClose) drawerClose.focus();
      if (!fromPopState && window.history && typeof window.history.pushState === 'function') {
        window.history.pushState({ fashionTravelMobileMenu: true }, '');
      }
    } else if (!open && wasOpen) {
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    }
  };

  if (mobileToggle && mobileDrawer) {
    mobileToggle.setAttribute('aria-expanded', 'false');
    mobileToggle.addEventListener('click', () => {
      setDrawerOpen(!mobileDrawer.classList.contains('open'));
    });

    if (drawerClose) {
      drawerClose.addEventListener('click', () => setDrawerOpen(false));
    }
    if (drawerBackdrop) {
      drawerBackdrop.addEventListener('click', () => setDrawerOpen(false));
    }

    drawerItems.forEach((item) => {
      item.addEventListener('click', () => setDrawerOpen(false));
    });

    mobileDrawer.addEventListener('keydown', (e) => {
      if (!mobileDrawer.classList.contains('open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setDrawerOpen(false);
      } else if (e.key === 'Tab') {
        const focusables = getFocusableIn(mobileDrawer);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    window.addEventListener('popstate', () => {
      if (mobileDrawer.classList.contains('open')) {
        setDrawerOpen(false, true);
      }
    });
  }
}

function initPlannerLaunchers() {
  // The Start Planning buttons are wired in planner.js
  const exampleTripBtn = document.getElementById('hero-example-trip-btn');
  if (exampleTripBtn) {
    exampleTripBtn.addEventListener('click', () => {
      if (exampleTripBtn.disabled) return;
      exampleTripBtn.disabled = true;
      setTimeout(() => { exampleTripBtn.disabled = false; }, 1200);
      if (window.PlannerEngine && typeof window.PlannerEngine.openExampleTrip === 'function') {
        window.PlannerEngine.openExampleTrip();
      }
    });
  }
}

/* ==========================================================================
   Five Arches Editorial Lookbook (Includes 2 men, diverse skin & body types,
   and Indian outfits: handloom cotton kurta)
   ========================================================================== */
const ARCH_SETS = [
  [
    {
      day: 'Day 1 · Around town',
      shortLabel: 'Spring Peach',
      img: 'assets/images/lookbook-spring-peach.webp',
      alt: 'Woman walking around town in soft peach linen shirt and wide cream trousers',
      clothes: 'Soft peach button-down shirt, cream relaxed tailored trousers, and light tan flat sandals.'
    },
    {
      day: 'Day 2 · Work meeting',
      shortLabel: 'Sage Linen Blazer',
      img: 'assets/images/lookbook-men-tailoring.webp',
      alt: 'Man in an olive-sage unstructured linen blazer over ivory polo and warm beige trousers',
      clothes: 'Olive-sage unstructured linen blazer, ivory knit polo, pleated warm beige trousers, and suede loafers.'
    },
    {
      day: 'Day 3 · Dinner out',
      shortLabel: 'Terracotta Evening',
      img: 'assets/images/lookbook-terracotta-evening.webp',
      alt: 'Woman in a long terracotta satin evening dress on a terrace above an old town',
      clothes: 'Long terracotta satin dress with a soft neckline, strappy sandals, and small gold earrings.'
    },
    {
      day: 'Day 4 · Sunny walk',
      shortLabel: 'Handloom Kurta',
      img: 'assets/images/lookbook-men-kurta.webp',
      alt: 'Indian man wearing an off-white cotton handloom kurta and relaxed cream tapered trousers',
      clothes: 'Off-white handloom cotton kurta, cream tapered trousers, sunglasses, and tan leather loafers.'
    },
    {
      day: 'Day 5 · Festival',
      shortLabel: 'Linen Saree',
      img: 'assets/images/lookbook-saree-close.webp',
      alt: 'Indian woman with open wavy hair in a terracotta linen saree beside a lake',
      clothes: 'Terracotta linen saree with a woven cream border, matching short-sleeve blouse, and small gold hoops.'
    }
  ],
  [
    {
      day: 'Day 1 · Casual weekend',
      shortLabel: 'Casual Weekend',
      img: 'assets/images/flatlay-casual-weekend.webp',
      alt: 'Casual weekend flat-lay outfit',
      clothes: 'Relaxed light outerwear, soft cotton knit top, comfortable everyday trousers, and walking sneakers.'
    },
    {
      day: 'Day 2 · Work tailored',
      shortLabel: 'Tailored Work',
      img: 'assets/images/flatlay-work-tailored.webp',
      alt: 'Tailored workwear flat-lay outfit',
      clothes: 'Tailored neutral blazer, crisp button shirt, pressed trousers, structured leather bag, and loafers.'
    },
    {
      day: 'Day 3 · Dinner midi',
      shortLabel: 'Dinner Midi',
      img: 'assets/images/flatlay-dinner-midi.webp',
      alt: 'Dinner midi dress flat-lay outfit',
      clothes: 'Sleeveless slip midi dress paired with evening sandals, compact shoulder clutch, and gold jewelry.'
    },
    {
      day: 'Day 4 · City walk',
      shortLabel: 'City Walk',
      img: 'assets/images/flatlay-capsule-city.webp',
      alt: 'City trench and knitwear flat-lay outfit',
      clothes: 'Belted beige trench coat, charcoal crewneck knit, taupe wool trousers, loafers, and crossbody bag.'
    },
    {
      day: 'Day 5 · Coastal resort',
      shortLabel: 'Coastal Resort',
      img: 'assets/images/flatlay-capsule-resort.webp',
      alt: 'Coastal resort linen flat-lay outfit',
      clothes: 'Oatmeal linen blazer, champagne silk slip dress, white linen trousers, straw tote, and leather slides.'
    }
  ]
];

function initArchesLookbook() {
  const archesRow = document.getElementById('archesRow');
  const dayEl = document.getElementById('archDetailDay');
  const clothesEl = document.getElementById('archDetailClothes');
  const swapBtn = document.getElementById('seeMoreLooksBtn');

  if (!archesRow || !dayEl || !clothesEl) return;

  const sizeClasses = [
    'arch-card--outer',
    'arch-card--mid',
    'arch-card--center',
    'arch-card--mid',
    'arch-card--outer'
  ];

  let currentSetIndex = 0;
  let activeArchIndex = 0;

  const renderDetail = (item) => {
    dayEl.textContent = item.day;
    clothesEl.textContent = item.clothes;
  };

  const renderSet = () => {
    const items = ARCH_SETS[currentSetIndex];
    archesRow.innerHTML = '';

    items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `arch-card ${sizeClasses[idx]}${idx === activeArchIndex ? ' active' : ''}`;
      btn.setAttribute('aria-pressed', String(idx === activeArchIndex));
      btn.setAttribute('aria-label', `${item.day}: ${item.shortLabel}`);

      btn.innerHTML = `
        <img src="${item.img}" alt="${item.alt}" loading="lazy" />
        <div class="arch-card-scrim">
          <span class="arch-card-day">${item.day}</span>
          <span class="arch-card-label">${item.shortLabel}</span>
        </div>
      `;

      btn.addEventListener('click', () => {
        activeArchIndex = idx;
        archesRow.querySelectorAll('.arch-card').forEach((card, cardIdx) => {
          const selected = cardIdx === idx;
          card.classList.toggle('active', selected);
          card.setAttribute('aria-pressed', String(selected));
        });
        renderDetail(item);
      });

      archesRow.appendChild(btn);
    });

    renderDetail(items[activeArchIndex] || items[0]);
  };

  if (swapBtn) {
    swapBtn.addEventListener('click', () => {
      currentSetIndex = currentSetIndex === 0 ? 1 : 0;
      swapBtn.textContent = currentSetIndex === 0 ? 'See more looks' : 'Back to first looks';
      renderSet();
    });
  }

  renderSet();
}

/* ==========================================================================
   Three Places + Live Weather Modal + "Every piece has a reason"
   ========================================================================== */
const PLACES_DATA = {
  amalfi: {
    key: 'amalfi',
    name: 'Amalfi Coast',
    country: 'Italy',
    lat: 40.6333,
    lon: 14.6029,
    displayLabel: 'Amalfi Coast, Campania, Italy',
    where: 'On the south-west coast of Italy, south of Naples.',
    photo: 'assets/images/place-amalfi.webp',
    photoAlt: 'Positano hillside buildings along the blue sea of the Amalfi Coast, Italy',
    seasonNote: 'What people usually wear here: breathable linen shirts, wide cotton or palazzo trousers, comfortable walking sandals, and a light blazer for sea breezes.',
    outfitImg: 'assets/images/flatlay-capsule-resort.webp',
    outfitAlt: 'Amalfi Coast linen outfit flat-lay',
    outfitTitle: 'Coastal Linen & Sandals Look',
    outfitItems: 'Oatmeal linen blazer · Ivory wide-leg linen trousers · Woven tote · Tan leather slide sandals'
  },
  tokyo: {
    key: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    lat: 35.6762,
    lon: 139.6503,
    displayLabel: 'Tokyo, Japan',
    where: 'Japan’s capital city on the eastern coast of Honshu beside Tokyo Bay.',
    photo: 'assets/images/place-tokyo.webp',
    photoAlt: 'Tokyo Tower and surrounding skyscrapers across central Tokyo, Japan',
    seasonNote: 'What people usually wear here: clean layered knits, a light trench coat or overshirt, relaxed trousers, and comfortable city walking loafers.',
    outfitImg: 'assets/images/flatlay-capsule-city.webp',
    outfitAlt: 'Tokyo layered city outfit flat-lay',
    outfitTitle: 'City Trench & Knit Look',
    outfitItems: 'Belted beige trench coat · Charcoal crewneck sweater · Taupe trousers · Leather loafers · Crossbody bag'
  },
  stmoritz: {
    key: 'stmoritz',
    name: 'St. Moritz',
    country: 'Switzerland',
    lat: 46.4908,
    lon: 9.8355,
    displayLabel: 'St. Moritz, Graubünden, Switzerland',
    where: 'A high Alpine mountain town in Switzerland’s sunny Engadin valley.',
    photo: 'assets/images/place-stmoritz.webp',
    photoAlt: 'Frozen Lake St. Moritz surrounded by snow-covered Swiss Alps',
    seasonNote: 'What people usually wear here: a warm wool or down coat, thick cable-knit sweaters, thermal trousers, knit beanie, and gripped winter boots.',
    outfitImg: 'assets/images/flatlay-capsule-alpine.webp',
    outfitAlt: 'St. Moritz winter snow outfit flat-lay',
    outfitTitle: 'Warm Snow & Chalet Layers',
    outfitItems: 'Camel shearling-collar coat · Cream cable-knit sweater · Espresso wool trousers · Ribbed beanie · Brown leather boots'
  }
};

const PLACE_WARDROBES = {
  amalfi: {
    placeLabel: 'Amalfi Coast · Summer look',
    image: 'assets/images/flatlay-capsule-resort.webp',
    imageAlt: 'Amalfi Coast resort outfit flat-lay with blazer, slip dress, woven tote, linen trousers, and slides',
    pieces: [
      {
        id: 'oatmeal-blazer',
        name: 'Oatmeal linen blazer',
        photo: 'assets/images/pieces/resort-blazer.webp',
        what: 'A relaxed, single-breasted linen blazer in warm sandy beige.',
        why: 'Keeps coastal dinners comfortable once the sea breeze cools after sunset.',
        goesWith: 'Champagne silk slip dress',
        x: 24,
        y: 38
      },
      {
        id: 'silk-slip',
        name: 'Champagne silk slip dress',
        photo: 'assets/images/pieces/resort-dress.webp',
        what: 'An ankle-grazing sleeveless slip dress in light champagne satin.',
        why: 'Feels airy on sunny afternoons and dresses up quickly for cliffside dinners.',
        goesWith: 'Tan leather slide sandals',
        x: 50,
        y: 50
      },
      {
        id: 'straw-tote',
        name: 'Woven straw beach tote',
        photo: 'assets/images/pieces/resort-tote.webp',
        what: 'A roomy raffia tote with stitched tan leather shoulder handles.',
        why: 'Carries water, sunscreen, and a light layer for full coastal ferry days.',
        goesWith: 'Ivory wide-leg linen trousers',
        x: 76,
        y: 25
      },
      {
        id: 'linen-trousers',
        name: 'Ivory wide-leg linen trousers',
        photo: 'assets/images/pieces/resort-trousers.webp',
        what: 'High-rise breathable linen trousers in crisp warm white.',
        why: 'Stays cool on sunny walks through Positano steps while looking put-together.',
        goesWith: 'Oatmeal linen blazer',
        x: 77,
        y: 64
      },
      {
        id: 'leather-slides',
        name: 'Tan leather slide sandals',
        photo: 'assets/images/pieces/resort-sandals.webp',
        what: 'Flat padded-sole leather sandals in warm caramel.',
        why: 'Easy to slip on for beach paths and town cobblestones without aching feet.',
        goesWith: 'Champagne silk slip dress',
        x: 34,
        y: 80
      }
    ]
  },
  tokyo: {
    placeLabel: 'Tokyo · Spring look',
    image: 'assets/images/flatlay-capsule-city.webp',
    imageAlt: 'Tokyo city outfit flat-lay with trench coat, sweater, trousers, loafers, and crossbody bag',
    pieces: [
      {
        id: 'beige-trench',
        name: 'Beige belted trench coat',
        photo: 'assets/images/pieces/city-trench.webp',
        what: 'A clean water-repellent cotton gabardine trench coat in warm sand.',
        why: 'Shields against breezy rain showers while keeping every outfit polished.',
        goesWith: 'Taupe straight wool trousers',
        x: 30,
        y: 44
      },
      {
        id: 'charcoal-knit',
        name: 'Charcoal crewneck knit sweater',
        photo: 'assets/images/pieces/city-sweater.webp',
        what: 'A soft fine-gauge wool pullover in deep charcoal.',
        why: 'Stays comfortable in warm trains and cool shaded side streets alike.',
        goesWith: 'Beige belted trench coat',
        x: 73,
        y: 35
      },
      {
        id: 'taupe-trousers',
        name: 'Taupe straight wool trousers',
        photo: 'assets/images/pieces/city-trousers.webp',
        what: 'Mid-rise relaxed trousers that drape cleanly without creasing.',
        why: 'Handles all-day museum stops and evening dinners with zero fuss.',
        goesWith: 'Brown leather penny loafers',
        x: 52,
        y: 60
      },
      {
        id: 'leather-loafers',
        name: 'Brown leather penny loafers',
        photo: 'assets/images/pieces/city-loafers.webp',
        what: 'Cushioned slip-on loafers crafted from supple dark brown leather.',
        why: 'Quick to slip on and off, and comfortable enough for long daily walks.',
        goesWith: 'Beige belted trench coat',
        x: 24,
        y: 73
      },
      {
        id: 'crossbody-bag',
        name: 'Dark brown saddle crossbody bag',
        photo: 'assets/images/pieces/city-bag.webp',
        what: 'A structured leather crossbody bag with brass clasp hardware.',
        why: 'Keeps transit cards and essentials hands-free on busy metro lines.',
        goesWith: 'Charcoal crewneck knit sweater',
        x: 77,
        y: 72
      }
    ]
  },
  stmoritz: {
    placeLabel: 'St. Moritz · Winter look',
    image: 'assets/images/flatlay-capsule-alpine.webp',
    imageAlt: 'St. Moritz alpine outfit flat-lay with shearling coat, ribbed beanie, cable knit, wool trousers, and boots',
    pieces: [
      {
        id: 'camel-coat',
        name: 'Camel shearling-collar coat',
        photo: 'assets/images/pieces/alpine-coat.webp',
        what: 'A tailored warm camel wool coat finished with a cozy shearling collar.',
        why: 'Holds warmth against sub-zero mountain winds from morning espresso to dusk.',
        goesWith: 'Cream cable-knit sweater',
        x: 50,
        y: 38
      },
      {
        id: 'ribbed-beanie',
        name: 'Cream ribbed knit beanie',
        photo: 'assets/images/pieces/alpine-beanie.webp',
        what: 'A folded rib-stitch wool beanie in soft off-white.',
        why: 'Protects ears during icy lakeside walks without taking luggage space.',
        goesWith: 'Camel shearling-collar coat',
        x: 18,
        y: 39
      },
      {
        id: 'cable-sweater',
        name: 'Cream cable-knit sweater',
        photo: 'assets/images/pieces/alpine-sweater.webp',
        what: 'A textured heavyweight wool turtleneck sweater in ivory.',
        why: 'Provides warm insulation under outerwear and looks festive by chalet fires.',
        goesWith: 'Espresso wool trousers',
        x: 19,
        y: 63
      },
      {
        id: 'espresso-trousers',
        name: 'Espresso tailored wool trousers',
        photo: 'assets/images/pieces/alpine-trousers.webp',
        what: 'Full-length brushed wool trousers in deep brown.',
        why: 'Warm heavyweight drape pairs easily with snow-ready boots.',
        goesWith: 'Brown leather Chelsea boots',
        x: 81,
        y: 62
      },
      {
        id: 'chelsea-boots',
        name: 'Brown leather Chelsea boots',
        photo: 'assets/images/pieces/alpine-boots.webp',
        what: 'Sturdy ankle boots with elastic side panels and gripped soles.',
        why: 'Keeps footing steady on cold stone and salted alpine sidewalks.',
        goesWith: 'Espresso tailored wool trousers',
        x: 50,
        y: 80
      }
    ]
  }
};

const livePlaceWeatherCache = {};

// The example outfit in a place box always follows today's real temperature there.
const WEATHER_LOOKS = {
  cold: {
    img: 'assets/images/flatlay-capsule-alpine.webp',
    alt: 'Warm coat, cable knit sweater, wool trousers, beanie and boots',
    title: 'Warm winter look',
    items: 'Warm camel coat · Cream cable-knit sweater · Brown wool trousers · Knit beanie · Leather boots',
    note: 'For today: a warm coat, a thick sweater, warm trousers and closed boots.'
  },
  cool: {
    img: 'assets/images/flatlay-capsule-city.webp',
    alt: 'Trench coat, charcoal sweater, taupe trousers, loafers and a small bag',
    title: 'Cool day layers',
    items: 'Beige trench coat · Charcoal sweater · Taupe trousers · Leather loafers · Crossbody bag',
    note: 'For today: a light coat over a sweater, long trousers and closed shoes.'
  },
  warm: {
    img: 'assets/images/flatlay-capsule-resort.webp',
    alt: 'Linen blazer, slip dress, straw bag, white trousers and sandals',
    title: 'Light warm-weather look',
    items: 'Oatmeal linen blazer · Ivory wide-leg trousers · Straw tote · Tan leather sandals',
    note: 'For today: light, breathable clothes and open shoes.'
  }
};

function lookForTemperature(tempC) {
  if (typeof tempC !== 'number') return null;
  if (tempC < 9) return WEATHER_LOOKS.cold;
  if (tempC < 19) return WEATHER_LOOKS.cool;
  return WEATHER_LOOKS.warm;
}

function initPlacesAndPieceReasons() {
  const destButtons = document.querySelectorAll('.dest-btn[data-dest]');
  const hotspotImg = document.getElementById('pieceHotspotImg');
  const hotspotsLayer = document.getElementById('pieceHotspotsLayer');

  // Centered modal elements
  const modal = document.getElementById('place-preview-modal');
  const modalDialog = modal ? modal.querySelector('.place-modal-dialog') : null;
  const closeBtn = document.getElementById('placeModalCloseBtn');
  const mImg = document.getElementById('placeModalImg');
  const mCountry = document.getElementById('placeModalCountry');
  const mTitle = document.getElementById('placeModalTitle');
  const mWhere = document.getElementById('placeModalWhere');
  const mWeather = document.getElementById('placeModalWeather');
  const mSeason = document.getElementById('placeModalSeasonNote');
  const mOutfitImg = document.getElementById('placeModalOutfitImg');
  const mOutfitTitle = document.getElementById('placeModalOutfitTitle');
  const mOutfitItems = document.getElementById('placeModalOutfitItems');
  const mPlanBtn = document.getElementById('placeModalPlanBtn');

  if (!destButtons.length || !hotspotImg || !hotspotsLayer) return;

  let activePlaceKey = 'amalfi';
  let activePieceIndex = 0;
  let lastFocusedCard = null;
  let activeModalPlaceKey = null;

  /* One clothing piece opens in front, in the same style as the three places. */
  const pieceModal = document.getElementById('piece-preview-modal');
  const pieceDialog = pieceModal ? pieceModal.querySelector('.place-modal-dialog') : null;
  const pm = (id) => document.getElementById(id);
  let lastPieceTrigger = null;

  const fillPieceModal = () => {
    const data = PLACE_WARDROBES[activePlaceKey] || PLACE_WARDROBES.amalfi;
    const piece = data.pieces[activePieceIndex];
    if (!piece || !pieceModal) return;
    const photo = pm('pieceModalPhoto');
    photo.style.backgroundImage = `url("${piece.photo}")`;
    photo.setAttribute('aria-label', piece.name);
    pm('pieceModalPlace').textContent = data.placeLabel;
    pm('pieceModalTitle').textContent = piece.name;
    pm('pieceModalWhat').textContent = piece.what;
    pm('pieceModalWhy').textContent = piece.why;
    pm('pieceModalGoes').textContent = piece.goesWith;
    pm('pieceModalCount').textContent = `${activePieceIndex + 1} of ${data.pieces.length}`;
    hotspotsLayer.querySelectorAll('.piece-hotspot-btn').forEach((dot, i) => {
      dot.classList.toggle('active', i === activePieceIndex);
    });
  };

  const closePieceModal = ({ fromPopState = false } = {}) => {
    if (!pieceModal || !pieceModal.classList.contains('open')) return;
    pieceModal.classList.remove('open');
    document.body.style.overflow = '';
    if (lastPieceTrigger) lastPieceTrigger.focus();
    if (!fromPopState && window.history.state && window.history.state.fashionTravelPieceModal) window.history.back();
  };

  const openPieceModal = (idx, trigger) => {
    if (!pieceModal) return;
    activePieceIndex = idx;
    lastPieceTrigger = trigger;
    fillPieceModal();
    pieceModal.classList.add('open');
    document.body.style.overflow = 'hidden';
    window.history.pushState({ fashionTravelPieceModal: true }, '');
    pm('pieceModalClose').focus();
  };

  const stepPiece = (by) => {
    const n = (PLACE_WARDROBES[activePlaceKey] || PLACE_WARDROBES.amalfi).pieces.length;
    activePieceIndex = (activePieceIndex + by + n) % n;
    fillPieceModal();
  };

  if (pieceModal) {
    pm('pieceModalClose').addEventListener('click', () => closePieceModal());
    pm('pieceModalPrev').addEventListener('click', () => stepPiece(-1));
    pm('pieceModalNext').addEventListener('click', () => stepPiece(1));
    pieceModal.addEventListener('click', (e) => { if (e.target === pieceModal) closePieceModal(); });
    document.addEventListener('keydown', (e) => {
      if (!pieceModal.classList.contains('open')) return;
      if (e.key === 'Escape') { e.preventDefault(); closePieceModal(); }
      else if (e.key === 'ArrowRight') stepPiece(1);
      else if (e.key === 'ArrowLeft') stepPiece(-1);
      else if (e.key === 'Tab') {
        const f = getFocusableIn(pieceDialog);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    window.addEventListener('popstate', () => closePieceModal({ fromPopState: true }));
  }

  const renderPlaceWardrobe = (placeKey) => {
    const placeData = PLACE_WARDROBES[placeKey] || PLACE_WARDROBES.amalfi;
    activePlaceKey = placeKey;
    activePieceIndex = 0;

    hotspotImg.src = placeData.image;
    hotspotImg.alt = placeData.imageAlt;
    hotspotsLayer.innerHTML = '';

    placeData.pieces.forEach((piece, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'piece-hotspot-btn';
      btn.style.left = `${piece.x}%`;
      btn.style.top = `${piece.y}%`;
      btn.textContent = String(idx + 1);
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.setAttribute('aria-label', `See the ${piece.name}`);

      btn.addEventListener('click', () => openPieceModal(idx, btn));

      hotspotsLayer.appendChild(btn);
    });

  };

  const fetchWeatherForPlace = async (key) => {
    const info = PLACES_DATA[key];
    if (!info || !window.WeatherService || typeof window.WeatherService.fetchCurrentPlaceWeather !== 'function') {
      return null;
    }
    try {
      const w = await window.WeatherService.fetchCurrentPlaceWeather(info.lat, info.lon);
      livePlaceWeatherCache[key] = w;
      const metaEl = document.getElementById(`placeCardMeta-${key}`);
      if (metaEl && w && typeof w.tempC === 'number') {
        metaEl.innerHTML = `<span>${info.country}</span><span>·</span><span>Today: ${w.tempC}°C · ${w.condition}</span>`;
      }
      return w;
    } catch (err) {
      const metaEl = document.getElementById(`placeCardMeta-${key}`);
      if (metaEl) metaEl.innerHTML = `<span>${info.country}</span>`;
      return null;
    }
  };

  const closePlaceModal = ({ fromPopState = false } = {}) => {
    if (!modal || !modal.classList.contains('open')) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
    activeModalPlaceKey = null;
    if (lastFocusedCard && typeof lastFocusedCard.focus === 'function') {
      lastFocusedCard.focus();
    }
    if (!fromPopState && window.history && window.history.state && window.history.state.fashionTravelPlaceModal) {
      window.history.back();
    }
  };
  window.closePlacePreviewModal = closePlaceModal;

  const openPlaceModal = async (key, triggerEl) => {
    if (!modal) return;
    const info = PLACES_DATA[key];
    if (!info) return;
    lastFocusedCard = triggerEl || document.activeElement;
    activeModalPlaceKey = key;

    if (mImg) { mImg.src = info.photo; mImg.alt = info.photoAlt; }
    if (mCountry) mCountry.textContent = info.country;
    if (mTitle) mTitle.textContent = info.name;
    if (mWhere) mWhere.textContent = info.where;
    const outfitCard = modal.querySelector('.place-modal-outfit-card');
    const showLook = (w) => {
      const look = lookForTemperature(w && w.tempC);
      if (outfitCard) outfitCard.style.display = look ? '' : 'none';
      if (mSeason) mSeason.textContent = look ? look.note : '';
      if (!look) return;
      if (mOutfitImg) { mOutfitImg.src = look.img; mOutfitImg.alt = look.alt; }
      if (mOutfitTitle) mOutfitTitle.textContent = look.title;
      if (mOutfitItems) mOutfitItems.textContent = look.items;
    };
    showLook(livePlaceWeatherCache[key]);

    if (mWeather) {
      const cached = livePlaceWeatherCache[key];
      if (cached && typeof cached.tempC === 'number') {
        mWeather.textContent = `Today’s real weather: ${cached.tempC}°C · ${cached.condition}`;
      } else {
        mWeather.textContent = 'Checking today’s real weather...';
      }
    }

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    if (window.history && typeof window.history.pushState === 'function') {
      window.history.pushState({ fashionTravelPlaceModal: key }, '');
    }
    if (closeBtn) closeBtn.focus();

    if (!livePlaceWeatherCache[key]) {
      const fetched = await fetchWeatherForPlace(key);
      if (activeModalPlaceKey === key && mWeather) {
        showLook(fetched);
        if (fetched && typeof fetched.tempC === 'number') {
          mWeather.textContent = `Today’s real weather: ${fetched.tempC}°C · ${fetched.condition}`;
        } else {
          mWeather.textContent = 'Weather is not available right now.';
        }
      }
    }
  };

  if (closeBtn) {
    closeBtn.addEventListener('click', () => closePlaceModal());
  }
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closePlaceModal();
    });
    modal.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closePlaceModal();
      } else if (e.key === 'Tab' && modalDialog) {
        const focusables = getFocusableIn(modalDialog);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  window.addEventListener('popstate', () => {
    if (modal && modal.classList.contains('open')) {
      closePlaceModal({ fromPopState: true });
    }
  });

  if (mPlanBtn) {
    mPlanBtn.addEventListener('click', () => {
      const info = PLACES_DATA[activeModalPlaceKey || activePlaceKey];
      closePlaceModal({ fromPopState: true });
      if (info && window.PlannerEngine && typeof window.PlannerEngine.startPlaceTrip === 'function') {
        window.PlannerEngine.startPlaceTrip(info);
      } else if (typeof window.openPlanner === 'function') {
        window.openPlanner();
      }
    });
  }

  destButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const selectedKey = btn.getAttribute('data-dest');
      if (!selectedKey) return;

      destButtons.forEach((card) => card.classList.remove('active'));
      btn.classList.add('active');
      if (selectedKey !== activePlaceKey) {
        renderPlaceWardrobe(selectedKey);
      }
      openPlaceModal(selectedKey, btn);
    });
  });

  renderPlaceWardrobe('amalfi');
  Object.keys(PLACES_DATA).forEach((k) => { fetchWeatherForPlace(k); });
}

/* ==========================================================================
   Example Trip Calendar (#calendar-preview)
   Uses next month's dates dynamically + >= 5 outfit variations per cycle
   ========================================================================== */
const CALENDAR_OUTFIT_POOL = [
  { title: 'Coastal linen', occasion: 'Resort', occasionKey: 'resort', items: ['Oatmeal linen blazer', 'Champagne slip dress', 'Straw tote', 'Tan leather slides'], img: 'assets/images/flatlay-capsule-resort.webp' },
  { title: 'Tailored work look', occasion: 'Work', occasionKey: 'work', items: ['Beige blazer', 'Blue shirt', 'Charcoal trousers', 'Tan heels'], img: 'assets/images/flatlay-work-tailored.webp' },
  { title: 'Olive satin dinner', occasion: 'Dinner', occasionKey: 'dinner', items: ['Olive satin midi dress', 'Cream scarf', 'Cream clutch', 'Tan sandals'], img: 'assets/images/flatlay-dinner-midi.webp' },
  { title: 'Rust satin evening', occasion: 'Evening', occasionKey: 'evening', items: ['Rust satin dress', 'Beige blazer', 'Cream shoulder bag', 'Block-heel sandals'], img: 'assets/images/flatlay-capsule-evening.webp' },
  { title: 'Peach and cream', occasion: 'Casual', occasionKey: 'casual', items: ['Peach shirt', 'White knit top', 'Cream trousers', 'White sneakers'], img: 'assets/images/flatlay-casual-weekend.webp' },
  { title: 'Trench and knit', occasion: 'Casual', occasionKey: 'casual', items: ['Beige trench coat', 'Charcoal sweater', 'Taupe trousers', 'Leather loafers'], img: 'assets/images/flatlay-capsule-city.webp' },
  { title: 'Seaside white', occasion: 'Resort', occasionKey: 'resort', items: ['Ivory linen shirt', 'White wide trousers', 'Straw sun hat'], img: 'assets/images/lookbook-coastal-linen.webp' },
  { title: 'Winter camel', occasion: 'Casual', occasionKey: 'casual', items: ['Camel coat', 'Cream cable knit', 'Brown wool trousers', 'Leather boots'], img: 'assets/images/flatlay-capsule-alpine.webp' },
  { title: 'Spring peach', occasion: 'Casual', occasionKey: 'casual', items: ['Peach linen shirt', 'Cream trousers', 'Silk headscarf'], img: 'assets/images/lookbook-spring-peach.webp' },
  { title: 'Ivory suit', occasion: 'Work', occasionKey: 'work', items: ['Ivory double-breasted blazer', 'Matching wide trousers'], img: 'assets/images/lookbook-atelier-tailoring.webp' },
  { title: 'Terracotta evening', occasion: 'Dinner', occasionKey: 'dinner', items: ['Long terracotta satin dress', 'Strappy sandals'], img: 'assets/images/lookbook-terracotta-evening.webp' },
  { title: 'Long camel coat', occasion: 'Evening', occasionKey: 'evening', items: ['Long camel coat', 'Cream roll-neck', 'Cream trousers'], img: 'assets/images/lookbook-alpine-camel.webp' }
];

function initHomeCalendarPreview() {
  const monthTitleEl = document.getElementById('homeCalendarMonthTitle');
  const daysGridEl = document.getElementById('homeCalendarDaysGrid');
  const occasionContainer = document.getElementById('homeCalendarOccasions');
  const spotlightEl = document.getElementById('homeCalendarSpotlight');

  if (!monthTitleEl || !daysGridEl || !spotlightEl) return;

  const now = new Date();
  const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const year = nextMonthDate.getFullYear();
  const monthIndex = nextMonthDate.getMonth();
  const monthName = nextMonthDate.toLocaleString('en-US', { month: 'long' });
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstDayOffset = nextMonthDate.getDay();

  monthTitleEl.textContent = `Example Trip · ${monthName} ${year}`;

  const tripSchedule = [
    { dayNum: 10, dayLabel: `${monthName.slice(0, 3)} 10 · Day 1`, place: 'Ravello Hillside Walk', initialLookIdx: 0 },
    { dayNum: 11, dayLabel: `${monthName.slice(0, 3)} 11 · Day 2`, place: 'Morning Terrace Call', initialLookIdx: 1 },
    { dayNum: 12, dayLabel: `${monthName.slice(0, 3)} 12 · Day 3`, place: 'Cliffside Trattoria', initialLookIdx: 2 },
    { dayNum: 13, dayLabel: `${monthName.slice(0, 3)} 13 · Day 4`, place: 'Capri Evening Boat', initialLookIdx: 3 },
    { dayNum: 14, dayLabel: `${monthName.slice(0, 3)} 14 · Day 5`, place: 'Sorrento Market Stroll', initialLookIdx: 4 },
    { dayNum: 15, dayLabel: `${monthName.slice(0, 3)} 15 · Day 6`, place: 'Positano Beach Club', initialLookIdx: 6 },
    { dayNum: 16, dayLabel: `${monthName.slice(0, 3)} 16 · Day 7`, place: 'Departure Train to Rome', initialLookIdx: 5 }
  ];

  const lookIndexByDay = {};
  tripSchedule.forEach((entry) => {
    lookIndexByDay[entry.dayNum] = entry.initialLookIdx;
  });

  // Looks already shown on each day, so nothing repeats on a day or across days.
  const seenByDay = {};
  tripSchedule.forEach((entry) => { seenByDay[entry.dayNum] = new Set([entry.initialLookIdx]); });

  let selectedDayNum = 10;
  let activeOccasion = 'all';

  const renderSpotlight = () => {
    const dayEntry = tripSchedule.find((d) => d.dayNum === selectedDayNum) || tripSchedule[0];
    const lookIdx = lookIndexByDay[dayEntry.dayNum] ?? 0;
    const look = CALENDAR_OUTFIT_POOL[lookIdx];

    spotlightEl.innerHTML = `
      <div class="spotlight-top-meta">
        <span class="spotlight-day-badge">${dayEntry.dayLabel}</span>
        <span class="spotlight-occasion-badge">${look.occasion}</span>
      </div>
      <div class="spotlight-flatlay-wrap">
        <img src="${look.img}" alt="${look.title} outfit preview" loading="lazy">
      </div>
      <div class="spotlight-info">
        <h3>${look.title}</h3>
        <p class="spotlight-location-text">${dayEntry.place}</p>
        <div class="spotlight-pieces-list">
          ${look.items.map((piece) => `<span class="spotlight-piece-pill">${piece}</span>`).join('')}
        </div>
        <button class="btn btn-primary spotlight-try-btn" id="homeSwapOutfitBtn" type="button">
          Try a different outfit
        </button>
        <p class="spotlight-end-note" id="homeSwapNote" role="status"></p>
      </div>
    `;

    const swapBtn = document.getElementById('homeSwapOutfitBtn');
    if (swapBtn) {
      swapBtn.addEventListener('click', () => {
        const usedOnOtherDays = new Set(tripSchedule.filter((t) => t.dayNum !== selectedDayNum).map((t) => lookIndexByDay[t.dayNum]));
        const seen = seenByDay[selectedDayNum];
        const free = (i) => !usedOnOtherDays.has(i) && i !== lookIndexByDay[selectedDayNum];
        let nextIdx = CALENDAR_OUTFIT_POOL.findIndex((_, i) => free(i) && !seen.has(i));
        if (nextIdx < 0) { // all seen: go round again instead of a button that does nothing
          seen.clear();
          seen.add(lookIndexByDay[selectedDayNum]);
          nextIdx = CALENDAR_OUTFIT_POOL.findIndex((_, i) => free(i));
        }
        seen.add(nextIdx);
        lookIndexByDay[selectedDayNum] = nextIdx;
        renderCalendarGrid();
        renderSpotlight();
      });
    }
  };

  const renderCalendarGrid = () => {
    daysGridEl.innerHTML = '';

    for (let i = 0; i < firstDayOffset; i += 1) {
      const emptyCell = document.createElement('div');
      emptyCell.className = 'home-cal-day empty';
      emptyCell.setAttribute('aria-hidden', 'true');
      daysGridEl.appendChild(emptyCell);
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      const tripDay = tripSchedule.find((item) => item.dayNum === d);

      if (!tripDay) {
        const plainCell = document.createElement('div');
        plainCell.className = 'home-cal-day';
        plainCell.innerHTML = `<span class="home-cal-num">${d}</span>`;
        daysGridEl.appendChild(plainCell);
        continue;
      }

      const look = CALENDAR_OUTFIT_POOL[lookIndexByDay[d] ?? tripDay.initialLookIdx];
      const matchesOccasion = activeOccasion === 'all' || look.occasionKey === activeOccasion;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `home-cal-day trip-day${d === selectedDayNum ? ' active' : ''}${!matchesOccasion ? ' dimmed' : ''}`;
      btn.setAttribute('aria-label', `${monthName} ${d}: ${look.title} (${look.occasion})`);

      btn.innerHTML = `
        <span class="home-cal-num">${d}</span>
        <img class="home-cal-thumb" src="${look.img}" alt="${look.title}" loading="lazy" />
        <span class="home-cal-occ-dot">${look.occasion}</span>
      `;

      btn.addEventListener('click', () => {
        selectedDayNum = d;
        renderCalendarGrid();
        renderSpotlight();
      });

      daysGridEl.appendChild(btn);
    }
  };

  if (occasionContainer) {
    occasionContainer.querySelectorAll('.cal-occasion-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        activeOccasion = pill.getAttribute('data-occ') || 'all';
        occasionContainer.querySelectorAll('.cal-occasion-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');

        if (activeOccasion !== 'all') {
          const matchingDay = tripSchedule.find((entry) => {
            const look = CALENDAR_OUTFIT_POOL[lookIndexByDay[entry.dayNum] ?? entry.initialLookIdx];
            return look.occasionKey === activeOccasion;
          });
          if (matchingDay) {
            selectedDayNum = matchingDay.dayNum;
          }
        }

        renderCalendarGrid();
        renderSpotlight();
      });
    });
  }

  renderCalendarGrid();
  renderSpotlight();
}
