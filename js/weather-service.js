/* ==========================================================================
   Real Weather & Place Search Service - FashionTravelAI
   - Place Search: Photon (OSM) primary + Open-Meteo geocoding fallback
   - Weather: Open-Meteo 16-day Daily Forecast + 10-Year Historical Archive
   - Zero invented weather, zero silent fallbacks, exact local calendar dates
   ========================================================================== */

(function () {
  'use strict';

  const PHOTON_API_URL = 'https://photon.komoot.io/api/';
  const OPEN_METEO_GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
  const FORECAST_API_URL = 'https://api.open-meteo.com/v1/forecast';
  const BACKUP_FORECAST_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/complete'; // MET Norway, used only when Open-Meteo does not answer
  const ARCHIVE_API_URL = 'https://archive-api.open-meteo.com/v1/archive';
  const REVERSE_GEO_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

  const geocodeCache = new Map();
  const weatherCache = new Map();

  // Travel-relevant place values from OSM / Photon
  const ALLOWED_OSM_VALUES = new Set([
    'city', 'town', 'village', 'hamlet', 'suburb', 'borough',
    'island', 'islet', 'archipelago', 'state', 'province',
    'region', 'county', 'district', 'locality', 'municipality',
    'administrative', 'peninsula', 'coast', 'resort'
  ]);

  const DISALLOWED_OSM_KEYS = new Set([
    'highway', 'shop', 'amenity', 'office', 'aeroway',
    'railway', 'building', 'craft', 'industrial', 'landuse'
  ]);

  const REGION_VALUES = new Set([
    'state', 'province', 'region', 'county', 'district', 'administrative'
  ]);

  /* ========================================================================
     Local Calendar Date Helpers (Avoid UTC timezone off-by-one bugs)
     ======================================================================== */
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatLocalYMD(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function getLocalTodayYMD() {
    return formatLocalYMD(new Date());
  }

  function parseYMD(ymd) {
    if (!ymd || typeof ymd !== 'string') return null;
    const parts = ymd.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    const d = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    if (d.getFullYear() !== parts[0] || d.getMonth() !== parts[1] - 1 || d.getDate() !== parts[2]) {
      return null;
    }
    return d;
  }

  function addDaysYMD(ymd, deltaDays) {
    const d = parseYMD(ymd);
    if (!d) return '';
    d.setDate(d.getDate() + deltaDays);
    return formatLocalYMD(d);
  }

  function countInclusiveDays(startYMD, endYMD) {
    const s = parseYMD(startYMD);
    const e = parseYMD(endYMD);
    if (!s || !e) return 0;
    const diff = Math.round((e.getTime() - s.getTime()) / 86400000);
    return diff + 1;
  }

  function formatShortDate(ymd) {
    const d = parseYMD(ymd);
    if (!d) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  function enumerateTripDates(startYMD, endYMD) {
    const total = countInclusiveDays(startYMD, endYMD);
    if (total < 1 || total > 30) return [];
    const list = [];
    for (let i = 0; i < total; i++) {
      list.push(addDaysYMD(startYMD, i));
    }
    return list;
  }

  /* ========================================================================
     Temperature Unit Formatting (°C / °F)
     ======================================================================== */
  function convertTemp(tempC, unit) {
    if (tempC === null || tempC === undefined || isNaN(tempC)) return null;
    if (unit === 'F') {
      return Math.round((tempC * 9) / 5 + 32);
    }
    return Math.round(tempC);
  }

  function formatTempValue(tempC, unit) {
    const v = convertTemp(tempC, unit);
    if (v === null) return 'Not available';
    return `${v}°${unit === 'F' ? 'F' : 'C'}`;
  }

  function formatTempShort(tempC, unit) {
    const v = convertTemp(tempC, unit);
    if (v === null) return 'n/a';
    return `${v}°`;
  }

  function formatTempRange(lowC, highC, unit) {
    const lo = convertTemp(lowC, unit);
    const hi = convertTemp(highC, unit);
    const sym = unit === 'F' ? '°F' : '°C';
    if (lo === null && hi === null) return 'Not available';
    if (lo === null) return `Up to ${hi}${sym}`;
    if (hi === null) return `From ${lo}${sym}`;
    if (lo === hi) return `${hi}${sym}`;
    return `${lo} to ${hi}${sym}`;
  }

  /* ========================================================================
     Destination Search (Photon Primary + Open-Meteo Fallback)
     ======================================================================== */
  // A slow service must not keep people waiting without an answer. The answer is read within the time limit,
  // and a broken connection gets one more try.
  async function fetchWithin(url, ms, tries = 1) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
    try {
      const res = await fetch(url, { signal: stop.signal });
      const data = res.ok ? await res.json() : null;
      if (!res.ok && res.status >= 500 && tries > 1) throw new Error(`HTTP ${res.status}`);
      return { ok: res.ok, status: res.status, json: async () => data };
    } catch (err) {
      if (tries > 1 && !stop.signal.aborted) return fetchWithin(url, ms, tries - 1);
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  // Places that many people still call by another name
  const OTHER_NAMES = {
    ooty: 'udhagamandalam', bangalore: 'bengaluru', bombay: 'mumbai', madras: 'chennai', calcutta: 'kolkata', mysore: 'mysuru', mangalore: 'mangaluru',
    pondicherry: 'puducherry', vizag: 'visakhapatnam', cochin: 'kochi', trivandrum: 'thiruvananthapuram', calicut: 'kozhikode', trichy: 'tiruchirappalli',
    tanjore: 'thanjavur', tuticorin: 'thoothukudi', alleppey: 'alappuzha', coorg: 'kodagu', banaras: 'varanasi', benares: 'varanasi', allahabad: 'prayagraj',
    baroda: 'vadodara', poona: 'pune', simla: 'shimla', gurgaon: 'gurugram'
  };
  function withKnownName(place, query) {
    const typed = query.trim().toLowerCase();
    if (!OTHER_NAMES[typed] || OTHER_NAMES[typed] !== String(place.name || '').toLowerCase()) return place;
    const said = typed.charAt(0).toUpperCase() + typed.slice(1);
    return Object.assign({}, place, { name: said, displayName: [said, place.state, place.country].filter(Boolean).join(', '), alsoCalled: place.name });
  }

  /* A whole country has no single weather, and a small town can share its name (Germany is also a town in Georgia, USA).
     So typing a country offers its well-known cities instead. */
  const COUNTRY_CITIES = {
    DE: [['Berlin', 52.52, 13.405], ['Munich', 48.137, 11.575], ['Hamburg', 53.551, 9.994], ['Frankfurt', 50.11, 8.682], ['Cologne', 50.938, 6.96]],
    FR: [['Paris', 48.857, 2.352], ['Nice', 43.71, 7.262], ['Lyon', 45.764, 4.836], ['Strasbourg', 48.573, 7.752]],
    IT: [['Rome', 41.903, 12.496], ['Venice', 45.44, 12.316], ['Florence', 43.77, 11.256], ['Milan', 45.464, 9.19]],
    ES: [['Barcelona', 41.385, 2.173], ['Madrid', 40.417, -3.704], ['Seville', 37.389, -5.984]],
    GB: [['London', 51.507, -0.128], ['Edinburgh', 55.953, -3.188], ['Manchester', 53.481, -2.242]],
    CH: [['Zurich', 47.377, 8.542], ['Interlaken', 46.686, 7.863], ['Geneva', 46.204, 6.143], ['Lucerne', 47.05, 8.309]],
    AT: [['Vienna', 48.208, 16.374], ['Salzburg', 47.81, 13.055], ['Innsbruck', 47.269, 11.404]],
    NL: [['Amsterdam', 52.368, 4.904], ['Rotterdam', 51.924, 4.478]],
    GR: [['Athens', 37.984, 23.728], ['Santorini', 36.393, 25.461], ['Mykonos', 37.447, 25.329]],
    PT: [['Lisbon', 38.722, -9.139], ['Porto', 41.158, -8.629]],
    TR: [['Istanbul', 41.008, 28.978], ['Goreme', 38.643, 34.829], ['Antalya', 36.897, 30.713]],
    US: [['New York', 40.713, -74.006], ['Los Angeles', 34.052, -118.244], ['San Francisco', 37.775, -122.419], ['Las Vegas', 36.17, -115.14]],
    CA: [['Toronto', 43.653, -79.383], ['Vancouver', 49.283, -123.121], ['Banff', 51.178, -115.571]],
    AU: [['Sydney', -33.869, 151.209], ['Melbourne', -37.814, 144.963], ['Gold Coast', -28.017, 153.4]],
    NZ: [['Auckland', -36.851, 174.763], ['Queenstown', -45.031, 168.663]],
    JP: [['Tokyo', 35.676, 139.65], ['Kyoto', 35.012, 135.768], ['Osaka', 34.694, 135.502]],
    KR: [['Seoul', 37.567, 126.978], ['Busan', 35.18, 129.076], ['Jeju City', 33.5, 126.531]],
    CN: [['Beijing', 39.904, 116.407], ['Shanghai', 31.23, 121.474]],
    TH: [['Bangkok', 13.756, 100.502], ['Phuket', 7.88, 98.392], ['Chiang Mai', 18.788, 98.985]],
    VN: [['Hanoi', 21.028, 105.854], ['Da Nang', 16.054, 108.202], ['Ho Chi Minh City', 10.823, 106.63]],
    ID: [['Ubud', -8.507, 115.263], ['Jakarta', -6.209, 106.846]],
    MY: [['Kuala Lumpur', 3.139, 101.687], ['Langkawi', 6.35, 99.8]],
    LK: [['Colombo', 6.927, 79.861], ['Kandy', 7.291, 80.634], ['Ella', 6.867, 81.047]],
    NP: [['Kathmandu', 27.717, 85.324], ['Pokhara', 28.21, 83.986]],
    AE: [['Dubai', 25.205, 55.271], ['Abu Dhabi', 24.454, 54.377]],
    EG: [['Cairo', 30.044, 31.236], ['Luxor', 25.687, 32.64]],
    IN: [['Delhi', 28.614, 77.209], ['Mumbai', 19.076, 72.878], ['Jaipur', 26.912, 75.787], ['Chennai', 13.083, 80.27], ['Kochi', 9.931, 76.267]]
  };
  const TOO_SMALL = ['SG', 'MC', 'VA', 'HK', 'MO', 'SM', 'MT', 'MV', 'LU', 'LI', 'AD', 'BH', 'BN', 'BB', 'MU', 'SC', 'BM', 'GI', 'GE']; // one place, one weather (and Georgia is also a US state)
  let countryNames = null;
  function countryOf(query) {
    if (!countryNames) {
      countryNames = new Map([['usa', 'US'], ['us', 'US'], ['america', 'US'], ['uk', 'GB'], ['england', 'GB'], ['britain', 'GB'], ['uae', 'AE'], ['holland', 'NL'], ['turkey', 'TR'], ['korea', 'KR'], ['bharat', 'IN']]);
      try {
        const names = new Intl.DisplayNames(['en'], { type: 'region' }), AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        for (const a of AZ) for (const b of AZ) { const n = names.of(a + b); if (n && n !== a + b && !countryNames.has(n.toLowerCase())) countryNames.set(n.toLowerCase(), new Intl.Locale('und-' + a + b).region); } // old codes, like DD, become today's
      } catch (e) { /* an old browser knows only the short list above */ }
    }
    const code = countryNames.get(String(query || '').trim().toLowerCase());
    return code && !TOO_SMALL.includes(code) ? code : null;
  }
  function countryName(code) { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code); } catch (e) { return code; } }

  async function searchDestinations(query) {
    const code = countryOf(query);
    if (code) {
      const country = countryName(code), typed = query.trim().toLowerCase();
      const known = (COUNTRY_CITIES[code] || []).map(([name, latitude, longitude]) => ({ id: `${code}-${name}`, name, state: '', country, countryCode: code, type: 'city', isRegion: false, latitude, longitude, displayName: `${name}, ${country}`, shortName: `${name}, ${country}` }));
      if (known.length) return { status: 'ok', source: null, attribution: `${country} is a whole country. Choose a city, or type another one.`, results: known, country };
      const near = await findDestinations(query);
      const inside = near.results.filter(p => String(p.countryCode).toUpperCase() === code && p.name.toLowerCase() !== typed);
      return Object.assign({}, near, { status: near.status === 'error' ? 'error' : inside.length ? 'ok' : 'country', results: inside, country });
    }
    let out = await findDestinations(query);
    const other = OTHER_NAMES[(query || '').trim().toLowerCase()];
    if (!out.results.length && other) out = await findDestinations(other);
    return Object.assign({}, out, { results: out.results.map(p => withKnownName(p, query)) });
  }

  async function findDestinations(query) {
    const trimmed = (query || '').trim();
    if (trimmed.length < 3) {
      return { status: 'too_short', source: null, results: [] };
    }

    const cacheKey = trimmed.toLowerCase();
    if (geocodeCache.has(cacheKey)) {
      return geocodeCache.get(cacheKey);
    }

    try {
      const photonRes = await searchPhoton(trimmed);
      if (photonRes.length > 0) {
        const out = { status: 'ok', source: 'photon', attribution: '© OpenStreetMap contributors', results: photonRes };
        geocodeCache.set(cacheKey, out);
        return out;
      }

      // Photon returned 0 matching travel places — confirm with Open-Meteo or return empty
      const omRes = await searchOpenMeteoGeo(trimmed).catch(() => null);
      if (omRes && omRes.length > 0) {
        const out = { status: 'ok', source: 'open-meteo', attribution: 'Places from Open-Meteo', results: omRes };
        geocodeCache.set(cacheKey, out);
        return out;
      }

      const emptyOut = { status: 'empty', source: 'photon', attribution: '© OpenStreetMap contributors', results: [] };
      geocodeCache.set(cacheKey, emptyOut);
      return emptyOut;
    } catch (photonErr) {
      try {
        const omRes = await searchOpenMeteoGeo(trimmed);
        if (omRes.length > 0) {
          const out = { status: 'ok', source: 'open-meteo', attribution: 'Places from Open-Meteo', results: omRes };
          geocodeCache.set(cacheKey, out);
          return out;
        }
        return { status: 'empty', source: 'open-meteo', attribution: 'Places from Open-Meteo', results: [] };
      } catch (omErr) {
        return { status: 'error', source: null, attribution: '', results: [] };
      }
    }
  }

  async function searchPhoton(query) {
    const url = `${PHOTON_API_URL}?q=${encodeURIComponent(query)}&limit=10&lang=en`;
    const response = await fetchWithin(url, 6000);
    if (!response.ok) {
      throw new Error(`Photon HTTP ${response.status}`);
    }
    const data = await response.json();
    const features = Array.isArray(data.features) ? data.features : [];
    const qLower = query.toLowerCase();

    const mapped = [];
    for (const feat of features) {
      const props = feat.properties || {};
      const coords = feat.geometry && Array.isArray(feat.geometry.coordinates) ? feat.geometry.coordinates : null;
      if (!coords || coords.length < 2) continue;

      const osmKey = String(props.osm_key || '').toLowerCase();
      const osmVal = String(props.osm_value || props.type || '').toLowerCase();

      if (DISALLOWED_OSM_KEYS.has(osmKey)) continue;

      const isAllowedKey = osmKey === 'place' || osmKey === 'boundary' || osmKey === 'natural' || osmKey === 'tourism';
      const isAllowedValue = ALLOWED_OSM_VALUES.has(osmVal);
      if (!isAllowedKey && !isAllowedValue) continue;
      if (osmKey === 'tourism' && !isAllowedValue) continue;
      if (osmKey === 'natural' && !['island', 'islet', 'archipelago', 'peninsula', 'coast', 'bay'].includes(osmVal)) continue;

      const name = (props.name || '').trim();
      if (!name) continue;

      const state = (props.state || props.county || '').trim();
      const country = (props.country || '').trim();
      const parts = [name];
      if (state && state.toLowerCase() !== name.toLowerCase()) parts.push(state);
      if (country && country.toLowerCase() !== name.toLowerCase() && country.toLowerCase() !== state.toLowerCase()) {
        parts.push(country);
      }

      const nameLower = name.toLowerCase();
      let rankScore = 0;
      if (nameLower === qLower) rankScore += 300;
      else if (nameLower.startsWith(qLower)) rankScore += 120;
      else if (nameLower.includes(qLower)) rankScore += 40;

      if (osmVal === 'city') rankScore += 90;
      else if (osmVal === 'state' || osmVal === 'region' || osmVal === 'province') rankScore += 85;
      else if (osmVal === 'island' || osmVal === 'archipelago') rankScore += 75;
      else if (osmVal === 'town') rankScore += 70;
      else if (osmVal === 'administrative') rankScore += 60;
      else if (osmVal === 'county' || osmVal === 'district') rankScore += 40;
      else if (osmVal === 'village') rankScore += 25;

      const isRegion = REGION_VALUES.has(osmVal) ||
        nameLower.includes('coast') ||
        nameLower.includes('region') ||
        (state && state.toLowerCase() === nameLower && !props.city);

      mapped.push({
        id: props.osm_id || `${coords[1].toFixed(3)},${coords[0].toFixed(3)}`,
        name,
        state,
        country,
        countryCode: props.countrycode || '',
        type: osmVal || 'place',
        isRegion: Boolean(isRegion),
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
        displayName: parts.join(', '),
        shortName: country ? `${name}, ${country}` : name,
        source: '© OpenStreetMap contributors',
        _score: rankScore
      });
    }

    mapped.sort((a, b) => b._score - a._score);
    return deduplicatePlaces(mapped).slice(0, 8);
  }

  async function searchOpenMeteoGeo(query) {
    const url = `${OPEN_METEO_GEO_URL}?name=${encodeURIComponent(query)}&count=10&language=en&format=json`;
    const response = await fetchWithin(url, 8000);
    if (!response.ok) {
      throw new Error(`Open-Meteo Geo HTTP ${response.status}`);
    }
    const data = await response.json();
    const rows = Array.isArray(data.results) ? data.results : [];
    const qLower = query.toLowerCase();

    const mapped = rows
      .filter(item => {
        const fc = String(item.feature_code || '');
        // Hide airports (AIRP), stations, etc., allow populated places (PPL*), regions (ADM*) and islands (ISL)
        return !fc || fc.startsWith('PPL') || fc.startsWith('ADM') || fc.startsWith('ISL') || fc.startsWith('RGN');
      })
      .map(item => {
        const name = (item.name || '').trim();
        const state = (item.admin1 || '').trim();
        const country = (item.country || '').trim();
        const parts = [name];
        if (state && state.toLowerCase() !== name.toLowerCase()) parts.push(state);
        if (country && country.toLowerCase() !== name.toLowerCase()) parts.push(country);

        const fc = String(item.feature_code || '');
        const isRegion = fc.startsWith('ADM') || fc.startsWith('RGN');
        const popBoost = item.population ? Math.min(80, Math.log10(Math.max(10, item.population)) * 12) : 10;
        const exactBoost = name.toLowerCase() === qLower ? 250 : (name.toLowerCase().startsWith(qLower) ? 100 : 20);

        return {
          id: item.id,
          name,
          state,
          country,
          countryCode: item.country_code || '',
          type: isRegion ? 'region' : 'city',
          isRegion,
          latitude: Number(item.latitude),
          longitude: Number(item.longitude),
          displayName: parts.join(', '),
          shortName: country ? `${name}, ${country}` : name,
          source: 'Places from Open-Meteo',
          _score: exactBoost + popBoost
        };
      })
      .sort((a, b) => b._score - a._score);

    return deduplicatePlaces(mapped).slice(0, 8);
  }

  function deduplicatePlaces(places) {
    const seen = new Set();
    const out = [];
    for (const p of places) {
      const key = `${p.name.toLowerCase()}|${(p.state || '').toLowerCase()}|${(p.country || '').toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(p);
    }
    return out;
  }

  /* ========================================================================
     Reverse Geocoding ("Use my current location")
     ======================================================================== */
  async function reverseGeocode(lat, lon) {
    try {
      const url = `${REVERSE_GEO_URL}?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
      const response = await fetchWithin(url, 8000);
      if (response.ok) {
        const data = await response.json();
        const city = data.city || data.locality || data.principalSubdivision || 'Your location';
        const state = data.principalSubdivision && data.principalSubdivision !== city ? data.principalSubdivision : '';
        const country = data.countryName || '';
        const parts = [city];
        if (state) parts.push(state);
        if (country) parts.push(country);

        return {
          name: city,
          state,
          country,
          isRegion: false,
          displayName: parts.join(', '),
          latitude: lat,
          longitude: lon
        };
      }
    } catch (err) {
    }

    return {
      name: 'Your current area',
      state: '',
      country: '',
      isRegion: false,
      displayName: 'Your current area',
      latitude: lat,
      longitude: lon
    };
  }

  /* ========================================================================
     Today's Real Weather (for Front Page 3 Places)
     ======================================================================== */
  // One forecast can be wrong about rain, so five weather centres are compared.
  const FORECAST_MODELS = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless', 'gem_seamless', 'ukmo_seamless'];
  const median = (list) => {
    const s = list.slice().sort((a, b) => a - b), m = s.length >> 1;
    return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null;
  };

  async function fetchModelAgreement(lat, lon, days) {
    const out = new Map();
    try {
      const url = `${FORECAST_API_URL}?latitude=${lat}&longitude=${lon}&forecast_days=${days}` +
        '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum' +
        `&models=${FORECAST_MODELS.join(',')}&timezone=auto`;
      const res = await fetchWithin(url, 7000);
      if (!res.ok) return out;
      const d = (await res.json()).daily || {};
      (d.time || []).forEach((day, i) => {
        const read = (name) => FORECAST_MODELS.map(m => validNumOrNull(d[`${name}_${m}`] && d[`${name}_${m}`][i])).filter(v => v !== null);
        const prob = read('precipitation_probability_max'), mm = read('precipitation_sum');
        const hi = read('temperature_2m_max'), lo = read('temperature_2m_min');
        out.set(day, {
          rainProb: prob.length >= 2 ? computeAverage(prob) : null,
          precipMm: mm.length >= 2 ? median(mm) : null,
          maxTempC: hi.length >= 3 ? median(hi) : null,
          minTempC: lo.length >= 3 ? median(lo) : null,
          sources: Math.max(prob.length, mm.length)
        });
      });
    } catch (e) {
    }
    return out;
  }

  // How wet the day really is: the chance and the amount together
  function rainLevel(prob, mm) {
    if (prob === null && mm === null) return 'none';
    const p = prob === null ? (mm >= 1 ? 60 : 0) : prob;
    const amount = mm === null ? (p >= 60 ? 3 : 0.5) : mm;
    if (amount >= 12 && p >= 40) return 'heavy';
    if (amount >= 5 && p >= 40) return 'rain';
    if ((p >= 45 && amount >= 0.6) || (amount >= 2.5 && p >= 35)) return 'light';
    return p >= 25 ? 'chance' : 'none';
  }
  const RAIN_WORDS = { heavy: 'Heavy rain', rain: 'Rain', light: 'Light showers', chance: 'Small chance of a shower', none: 'Dry' };

  // The backup answer is turned into the same shape as the main one. It gives the amount of rain, not the chance of it.
  const BACKUP_CODES = [[/thunder/, 95], [/heavysnow/, 75], [/snow|sleet/, 73], [/heavyrain/, 65], [/lightrain/, 61], [/rain/, 63], [/fog/, 45], [/^cloudy/, 3], [/partlycloudy/, 2], [/fair/, 1]];
  const codeFor = (symbol) => { const hit = BACKUP_CODES.find(c => c[0].test(symbol)); return hit ? hit[1] : 0; };
  async function fetchBackupForecast(lat, lon) {
    const res = await fetchWithin(`${BACKUP_FORECAST_URL}?lat=${Number(lat).toFixed(2)}&lon=${Number(lon).toFixed(2)}`, 12000, 2);
    if (!res.ok) throw new Error(`Backup forecast HTTP ${res.status}`);
    const series = (await res.json()).properties.timeseries;
    const shift = Math.round(lon / 7.5) * 1800000; // local time from the position, close enough to split the days
    const byDay = new Map(), hourly = { time: [], temperature_2m: [], relativehumidity_2m: [] };
    let countedUntil = 0;
    series.forEach(p => {
      const now = p.data.instant.details, start = Date.parse(p.time), local = new Date(start + shift).toISOString(), day = local.slice(0, 10);
      if (!byDay.has(day)) byDay.set(day, { temps: [], wind: [], mm: 0, snow: 0, codes: [], last: 0 });
      const d = byDay.get(day), next = p.data.next_1_hours || p.data.next_6_hours;
      d.temps.push(now.air_temperature); d.wind.push(now.wind_speed * 3.6); d.last = Number(local.slice(11, 13));
      hourly.time.push(local.slice(0, 16)); hourly.temperature_2m.push(now.air_temperature); hourly.relativehumidity_2m.push(now.relative_humidity);
      if (!next || start < countedUntil) return;
      countedUntil = start + (p.data.next_1_hours ? 1 : 6) * 3600000;
      const symbol = next.summary.symbol_code, mm = next.details.precipitation_amount || 0;
      if (!p.data.next_1_hours) d.temps.push(...[next.details.air_temperature_max, next.details.air_temperature_min].filter(Number.isFinite)); // the warmest and coldest between two readings
      d.mm += mm; if (/snow/.test(symbol)) d.snow += mm;
      d.codes.push(codeFor(symbol));
    });
    const days = Array.from(byDay.entries()).filter(([, d]) => d.last >= 17); // a day that stops at noon has no real high and low
    const column = (f) => days.map(([, d]) => f(d));
    const first = series[0].data;
    return {
      backup: true,
      current_weather: { temperature: first.instant.details.air_temperature, weathercode: codeFor((first.next_1_hours || first.next_6_hours).summary.symbol_code) },
      hourly,
      daily: {
        time: days.map(([day]) => day),
        temperature_2m_max: column(d => Math.max(...d.temps)),
        temperature_2m_min: column(d => Math.min(...d.temps)),
        precipitation_sum: column(d => Math.round(d.mm * 10) / 10),
        snowfall_sum: column(d => Math.round(d.snow * 10) / 10),
        windspeed_10m_max: column(d => Math.max(...d.wind)),
        weathercode: column(d => (d.mm >= 1 ? Math.max(...d.codes) : findMostFrequent(d.codes.filter(c => c < 50)) || 0))
      }
    };
  }

  // No forecast reaches this far. The last days of the forecast are the closest guess, and each such day says that it is one.
  function estimateLateDays(list, forecastMap) {
    const known = Array.from(forecastMap.entries()).filter(([, r]) => r.maxTempC !== null && r.minTempC !== null).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    if (!known.length) return;
    const lastDay = known[known.length - 1][0], near = known.slice(-3).map(k => k[1]);
    const mean = (key) => { const v = near.map(r => r[key]).filter(n => typeof n === 'number'); return v.length ? computeAverage(v) : null; };
    list.forEach((d, i) => {
      if (d.sourceType !== 'forecast' || d.date <= lastDay || d.maxTempC !== null) return;
      list[i] = Object.assign(buildForecastDayEntry(d.date, d.dayNumber, {
        maxTempC: mean('maxTempC'), minTempC: mean('minTempC'), feelsMaxC: null, rainProb: mean('rainProb'), precipMm: mean('precipMm'), snowfallCm: mean('snowfallCm'),
        windKmh: mean('windKmh'), wmoCode: findMostFrequent(near.map(r => r.wmoCode)), parts: null, humidity: null
      }), { sourceLabel: 'Estimate', estimated: true });
    });
  }

  // When no service answers, people can say what weather they expect and still get a plan
  const EXPECTED = {
    hot: { max: 34, min: 26, code: 0, mm: 0, prob: 5 }, warm: { max: 28, min: 20, code: 1, mm: 0, prob: 10 }, cool: { max: 19, min: 11, code: 2, mm: 0, prob: 10 },
    cold: { max: 7, min: 0, code: 3, mm: 0, prob: 10 }, rainy: { max: 27, min: 21, code: 63, mm: 8, prob: 80 }
  };
  function weatherFromChoice(kind, startDate, endDate) {
    const e = EXPECTED[kind];
    const list = enumerateTripDates(startDate, endDate).map((day, i) => Object.assign(buildForecastDayEntry(day, i + 1, {
      maxTempC: e.max, minTempC: e.min, feelsMaxC: null, rainProb: e.prob, precipMm: e.mm, snowfallCm: 0, windKmh: null, wmoCode: e.code, parts: null, humidity: null
    }), { sourceLabel: 'Your choice' }));
    return Object.assign(buildUnifiedWeatherPayload(list, true, false), {
      statusLabel: 'Your choice', updatedText: '', sourceNote: `You chose ${kind} weather. Check the forecast before you travel.`, source: null
    });
  }

  async function fetchCurrentPlaceWeather(lat, lon) {
    const todayYMD = getLocalTodayYMD();
    const cacheKey = `now:${lat.toFixed(3)},${lon.toFixed(3)},${todayYMD}`;
    if (weatherCache.has(cacheKey)) {
      return weatherCache.get(cacheKey);
    }

    const url = `${FORECAST_API_URL}?latitude=${lat}&longitude=${lon}` +
      `&current_weather=true&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=2&timezone=auto`;

    let data;
    try {
      const response = await fetchWithin(url, 12000, 2);
      if (!response.ok) throw new Error(`Current weather failed: ${response.status}`);
      data = await response.json();
    } catch (e) {
      data = await fetchBackupForecast(lat, lon);
    }
    const current = data.current_weather || {};
    const daily = data.daily || {};

    const tempC = typeof current.temperature === 'number'
      ? Math.round(current.temperature)
      : (Array.isArray(daily.temperature_2m_max) && typeof daily.temperature_2m_max[0] === 'number' ? Math.round(daily.temperature_2m_max[0]) : null);

    const code = typeof current.weathercode === 'number'
      ? current.weathercode
      : (Array.isArray(daily.weathercode) ? daily.weathercode[0] : null);

    const cond = wmoToCondition(code);
    const rainProb = Array.isArray(daily.precipitation_probability_max) && typeof daily.precipitation_probability_max[0] === 'number'
      ? daily.precipitation_probability_max[0]
      : null;

    const payload = {
      tempC,
      highC: Array.isArray(daily.temperature_2m_max) && typeof daily.temperature_2m_max[0] === 'number' ? Math.round(daily.temperature_2m_max[0]) : null,
      lowC: Array.isArray(daily.temperature_2m_min) && typeof daily.temperature_2m_min[0] === 'number' ? Math.round(daily.temperature_2m_min[0]) : null,
      rainProb,
      wmoCode: code,
      condition: cond.text,
      iconSvg: cond.iconSvg
    };

    weatherCache.set(cacheKey, payload);
    return payload;
  }

  /* ========================================================================
     Unified Trip Weather (16-day Forecast + 10-Year Historical Archive)
     ======================================================================== */
  async function fetchTripWeather(lat, lon, startDate, endDate, options) {
    if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) {
      return { error: true, message: "We couldn't get the weather. Try again." };
    }

    const tripDates = enumerateTripDates(startDate, endDate);
    if (!tripDates.length) {
      return { error: true, message: 'Please choose valid start and end dates.' };
    }

    const bypassCache = Boolean(options && options.forceRefresh);
    const cacheKey = `trip:${Number(lat).toFixed(3)},${Number(lon).toFixed(3)},${startDate},${endDate}`;
    if (!bypassCache && weatherCache.has(cacheKey)) {
      return weatherCache.get(cacheKey);
    }

    const localToday = getLocalTodayYMD();
    const forecastMaxYMD = addDaysYMD(localToday, 15);

    const forecastDates = tripDates.filter(d => d <= forecastMaxYMD);
    const archiveDates = tripDates.filter(d => d > forecastMaxYMD);

    try {
      const requests = [];
      let forecastData = null;
      let archiveData = null;
      let agreement = new Map();

      if (forecastDates.length > 0) {
        const forecastUrl = `${FORECAST_API_URL}?latitude=${lat}&longitude=${lon}` +
          `&forecast_days=16` +
          `&daily=weathercode,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,precipitation_sum,snowfall_sum,windspeed_10m_max` +
          `&hourly=relativehumidity_2m,temperature_2m` +
          `&timezone=auto`;
        requests.push(fetchModelAgreement(lat, lon, 16).then(m => { agreement = m; }));
        requests.push(
          fetchWithin(forecastUrl, 15000, 2).then(async res => {
            if (!res.ok) throw new Error(`Forecast HTTP ${res.status}`);
            forecastData = await res.json();
          }).catch(async () => { forecastData = await fetchBackupForecast(lat, lon); })
        );
      }

      if (archiveDates.length > 0) {
        const archiveEnd = addDaysYMD(localToday, -5);
        const archiveStartDateObj = parseYMD(archiveEnd);
        archiveStartDateObj.setFullYear(archiveStartDateObj.getFullYear() - 10);
        archiveStartDateObj.setDate(archiveStartDateObj.getDate() - 3);
        const archiveStart = formatLocalYMD(archiveStartDateObj);

        const archiveUrl = `${ARCHIVE_API_URL}?latitude=${lat}&longitude=${lon}` +
          `&start_date=${archiveStart}&end_date=${archiveEnd}` +
          `&daily=weathercode,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,snowfall_sum,windspeed_10m_max` +
          `&timezone=auto`;
        requests.push(
          fetchWithin(archiveUrl, 25000, 2).then(async res => {
            if (!res.ok) throw new Error(`Archive HTTP ${res.status}`);
            archiveData = await res.json();
          })
        );
      }

      await Promise.all(requests);

      const forecastMap = buildForecastDayMap(forecastData);
      forecastMap.forEach((rec, day) => {
        const a = agreement.get(day);
        if (!a) return;
        ['rainProb', 'precipMm', 'maxTempC', 'minTempC'].forEach(k => { if (a[k] !== null) rec[k] = a[k]; });
        rec.sources = a.sources;
      });
      const archiveByMonthDay = buildArchiveMonthDayMap(archiveData);

      const dailyForecasts = tripDates.map((ymd, index) => {
        if (ymd <= forecastMaxYMD) {
          return buildForecastDayEntry(ymd, index + 1, forecastMap.get(ymd));
        }
        return buildHistoricalDayEntry(ymd, index + 1, archiveByMonthDay);
      });

      const fromBackup = Boolean(forecastData && forecastData.backup);
      estimateLateDays(dailyForecasts, forecastMap);
      if (dailyForecasts.every(d => d.maxTempC === null && d.minTempC === null)) {
        return { error: true, message: "We couldn't get the weather. Try again." };
      }

      const unified = buildUnifiedWeatherPayload(dailyForecasts, forecastDates.length > 0, archiveDates.length > 0, fromBackup);
      weatherCache.set(cacheKey, unified);
      return unified;
    } catch (err) {
      return { error: true, message: "We couldn't get the weather. Try again." };
    }
  }

  function buildForecastDayMap(data) {
    const map = new Map();
    if (!data || !data.daily || !Array.isArray(data.daily.time)) return map;

    const d = data.daily;
    const hourly = data.hourly || {};
    const hourlyTimes = Array.isArray(hourly.time) ? hourly.time : [];
    const hourlyHum = Array.isArray(hourly.relativehumidity_2m) ? hourly.relativehumidity_2m : [];

    // Group hourly humidity by YYYY-MM-DD
    const humByDate = new Map();
    for (let h = 0; h < hourlyTimes.length; h++) {
      const val = hourlyHum[h];
      if (typeof val !== 'number' || isNaN(val)) continue;
      const dayKey = String(hourlyTimes[h]).slice(0, 10);
      if (!humByDate.has(dayKey)) humByDate.set(dayKey, []);
      humByDate.get(dayKey).push(val);
    }

    // Temperature in the morning, through the day and in the evening
    const hourlyTemp = Array.isArray(hourly.temperature_2m) ? hourly.temperature_2m : [];
    const partsByDate = new Map();
    for (let h = 0; h < hourlyTimes.length; h++) {
      if (typeof hourlyTemp[h] !== 'number') continue;
      const day = String(hourlyTimes[h]).slice(0, 10), hr = Number(String(hourlyTimes[h]).slice(11, 13));
      const part = hr >= 6 && hr < 11 ? 'morning' : (hr >= 11 && hr < 18 ? 'day' : (hr >= 18 && hr <= 23 ? 'evening' : null));
      if (!part) continue;
      if (!partsByDate.has(day)) partsByDate.set(day, { morning: [], day: [], evening: [] });
      partsByDate.get(day)[part].push(hourlyTemp[h]);
    }

    for (let i = 0; i < d.time.length; i++) {
      const dateStr = d.time[i];
      const pt = partsByDate.get(dateStr);
      const humList = humByDate.get(dateStr) || [];
      const humAvg = humList.length ? Math.round(computeAverage(humList)) : null;

      map.set(dateStr, {
        maxTempC: validNumOrNull(d.temperature_2m_max && d.temperature_2m_max[i]),
        minTempC: validNumOrNull(d.temperature_2m_min && d.temperature_2m_min[i]),
        feelsMaxC: validNumOrNull(d.apparent_temperature_max && d.apparent_temperature_max[i]),
        rainProb: validNumOrNull(d.precipitation_probability_max && d.precipitation_probability_max[i]),
        precipMm: validNumOrNull(d.precipitation_sum && d.precipitation_sum[i]),
        snowfallCm: validNumOrNull(d.snowfall_sum && d.snowfall_sum[i]),
        windKmh: validNumOrNull(d.windspeed_10m_max && d.windspeed_10m_max[i]),
        wmoCode: validNumOrNull(d.weathercode && d.weathercode[i]),
        parts: pt && pt.day.length ? {
          morning: Math.round(computeAverage(pt.morning.length ? pt.morning : pt.day)),
          day: Math.round(Math.max(...pt.day)),
          evening: Math.round(computeAverage(pt.evening.length ? pt.evening : pt.day))
        } : null,
        humidity: humAvg
      });
    }
    return map;
  }

  function buildForecastDayEntry(ymd, dayNumber, rec) {
    const dateObj = parseYMD(ymd);
    const dayName = dateObj ? dateObj.toLocaleDateString('en-US', { weekday: 'short' }) : '';
    const monthDay = dateObj ? dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ymd;

    if (!rec) {
      return {
        dayNumber,
        date: ymd,
        dayName,
        monthDay,
        sourceType: 'forecast',
        sourceLabel: 'Forecast',
        maxTempC: null,
        minTempC: null,
        feelsLikeC: null,
        rainProb: null,
        snowProb: null,
        snowfallCm: null,
        precipMm: null,
        windKmh: null,
        humidity: null,
        wmoCode: null,
        condition: 'Not available',
        summaryPhrase: 'Not available',
        rainLikely: false,
        snowLikely: false,
        iconSvg: getCloudIcon()
      };
    }

    const snowLikely = (rec.snowfallCm !== null && rec.snowfallCm > 0.2) ||
      [71, 73, 75, 77, 85, 86].includes(rec.wmoCode);
    const level = snowLikely ? 'none' : rainLevel(rec.rainProb, rec.precipMm);
    const rainLikely = ['light', 'rain', 'heavy'].includes(level);
    const cond = snowLikely ? wmoToCondition(rec.wmoCode)
      : (rainLikely ? { text: RAIN_WORDS[level], iconSvg: getRainIcon() }
        : (rec.wmoCode > 50 ? { text: level === 'chance' ? RAIN_WORDS.chance : 'Partly cloudy', iconSvg: getCloudSunIcon() } : wmoToCondition(rec.wmoCode)));

    const feels = rec.feelsMaxC !== null ? Math.round(rec.feelsMaxC) : (rec.maxTempC !== null ? Math.round(rec.maxTempC) : null);

    return {
      dayNumber,
      date: ymd,
      dayName,
      monthDay,
      sourceType: 'forecast',
      sourceLabel: 'Forecast',
      maxTempC: rec.maxTempC !== null ? Math.round(rec.maxTempC) : null,
      minTempC: rec.minTempC !== null ? Math.round(rec.minTempC) : null,
      maxTemp: rec.maxTempC !== null ? Math.round(rec.maxTempC) : null,
      minTemp: rec.minTempC !== null ? Math.round(rec.minTempC) : null,
      feelsLikeC: feels,
      rainProb: rec.rainProb !== null ? Math.round(rec.rainProb) : null,
      snowProb: snowLikely ? (rec.rainProb !== null ? Math.round(rec.rainProb) : 60) : 0,
      snowfallCm: rec.snowfallCm,
      precipMm: rec.precipMm,
      windKmh: rec.windKmh !== null ? Math.round(rec.windKmh) : null,
      humidity: rec.humidity,
      wmoCode: rec.wmoCode,
      condition: cond.text,
      summaryPhrase: cond.text,
      rainLikely,
      rainLevel: level,
      sources: rec.sources || 1,
      rainWords: snowLikely ? 'Snow' : RAIN_WORDS[level],
      parts: rec.parts || null,
      snowLikely,
      iconSvg: cond.iconSvg
    };
  }

  function buildArchiveMonthDayMap(data) {
    const map = new Map();
    if (!data || !data.daily || !Array.isArray(data.daily.time)) return map;

    const d = data.daily;
    for (let i = 0; i < d.time.length; i++) {
      const mmdd = String(d.time[i]).slice(5);
      if (!map.has(mmdd)) map.set(mmdd, []);
      map.get(mmdd).push({
        maxTempC: validNumOrNull(d.temperature_2m_max && d.temperature_2m_max[i]),
        minTempC: validNumOrNull(d.temperature_2m_min && d.temperature_2m_min[i]),
        feelsMaxC: validNumOrNull(d.apparent_temperature_max && d.apparent_temperature_max[i]),
        precipMm: validNumOrNull(d.precipitation_sum && d.precipitation_sum[i]),
        snowfallCm: validNumOrNull(d.snowfall_sum && d.snowfall_sum[i]),
        windKmh: validNumOrNull(d.windspeed_10m_max && d.windspeed_10m_max[i]),
        wmoCode: validNumOrNull(d.weathercode && d.weathercode[i])
      });
    }
    return map;
  }

  function buildHistoricalDayEntry(ymd, dayNumber, archiveMap) {
    const dateObj = parseYMD(ymd);
    const dayName = dateObj ? dateObj.toLocaleDateString('en-US', { weekday: 'short' }) : '';
    const monthDay = dateObj ? dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ymd;
    const mmdd = ymd.slice(5);

    let samples = archiveMap.get(mmdd) || [];
    if (mmdd === '02-29' && samples.length < 2) {
      samples = [...samples, ...(archiveMap.get('02-28') || []), ...(archiveMap.get('03-01') || [])];
    }

    if (!samples.length) {
      return buildForecastDayEntry(ymd, dayNumber, null);
    }

    const maxList = samples.map(s => s.maxTempC).filter(v => v !== null);
    const minList = samples.map(s => s.minTempC).filter(v => v !== null);
    const feelsList = samples.map(s => s.feelsMaxC).filter(v => v !== null);
    const windList = samples.map(s => s.windKmh).filter(v => v !== null);
    const precipList = samples.map(s => s.precipMm).filter(v => v !== null);
    const snowList = samples.map(s => s.snowfallCm).filter(v => v !== null);
    const codesList = samples.map(s => s.wmoCode).filter(v => v !== null);

    const avgMaxC = maxList.length ? Math.round(computeAverage(maxList)) : null;
    const avgMinC = minList.length ? Math.round(computeAverage(minList)) : null;
    const avgFeelsC = feelsList.length ? Math.round(computeAverage(feelsList)) : avgMaxC;
    const avgWindKmh = windList.length ? Math.round(computeAverage(windList)) : null;

    const rainCount = precipList.filter(mm => mm >= 1.0).length;
    const rainRate = precipList.length ? Math.round((rainCount / precipList.length) * 100) : null;

    const snowCount = snowList.filter(cm => cm > 0.2).length;
    const snowRate = snowList.length ? Math.round((snowCount / snowList.length) * 100) : null;

    const snowLikely = snowRate !== null && snowRate >= 35;
    const rainLikely = !snowLikely && rainRate !== null && rainRate >= 45;
    const wetDays = precipList.filter(mm => mm >= 1);
    const usualMm = wetDays.length ? computeAverage(wetDays) : 0;
    const level = !rainLikely ? (rainRate !== null && rainRate >= 25 ? 'chance' : 'none') : (usualMm >= 12 ? 'heavy' : (usualMm >= 5 ? 'rain' : 'light'));

    let phrase = 'Usually dry';
    if (snowLikely) {
      phrase = 'Snow is likely';
    } else if (rainRate !== null && rainRate >= 50) {
      phrase = 'Most likely to rain';
    } else if (rainRate !== null && rainRate >= 25) {
      phrase = 'Rain is possible';
    } else if (avgMaxC !== null && avgMaxC >= 32) {
      phrase = 'Usually very hot';
    } else if (avgMaxC !== null && avgMaxC <= 5) {
      phrase = 'Usually very cold';
    }

    let dominantCode = findMostFrequent(codesList);
    if (snowLikely) dominantCode = 73;
    else if (rainLikely) dominantCode = 61;
    const cond = wmoToCondition(dominantCode);

    return {
      dayNumber,
      date: ymd,
      dayName,
      monthDay,
      sourceType: 'historical',
      sourceLabel: "What it's usually like",
      maxTempC: avgMaxC,
      minTempC: avgMinC,
      maxTemp: avgMaxC,
      minTemp: avgMinC,
      feelsLikeC: avgFeelsC,
      rainProb: rainRate,
      snowProb: snowRate,
      snowfallCm: snowCount > 0 ? Math.round(computeAverage(snowList) * 10) / 10 : 0,
      precipMm: precipList.length ? Math.round(computeAverage(precipList) * 10) / 10 : null,
      windKmh: avgWindKmh,
      humidity: null, // Not in daily archive payload
      wmoCode: dominantCode,
      condition: phrase,
      summaryPhrase: phrase,
      rainLikely,
      rainLevel: level,
      parts: null,
      snowLikely,
      iconSvg: snowLikely ? getSnowIcon() : (rainLikely ? getRainIcon() : cond.iconSvg)
    };
  }

  function buildUnifiedWeatherPayload(dailyForecasts, hasForecast, hasHistorical, fromBackup) {
    const validHighs = dailyForecasts.map(d => d.maxTempC).filter(v => v !== null);
    const validLows = dailyForecasts.map(d => d.minTempC).filter(v => v !== null);
    const validFeels = dailyForecasts.map(d => d.feelsLikeC).filter(v => v !== null);
    const validWinds = dailyForecasts.map(d => d.windKmh).filter(v => v !== null);
    const validHums = dailyForecasts.map(d => d.humidity).filter(v => v !== null);

    const lowRangeC = validLows.length ? Math.min(...validLows) : (validHighs.length ? Math.min(...validHighs) : null);
    const highRangeC = validHighs.length ? Math.max(...validHighs) : (validLows.length ? Math.max(...validLows) : null);
    const avgFeelsC = validFeels.length ? Math.round(computeAverage(validFeels)) : highRangeC;
    const maxWindKmh = validWinds.length ? Math.max(...validWinds) : null;
    const avgHumidity = validHums.length ? Math.round(computeAverage(validHums)) : null;

    const totalDays = dailyForecasts.length;
    const rainyDays = dailyForecasts.filter(d => d.rainLikely).length;
    const snowDays = dailyForecasts.filter(d => d.snowLikely).length;
    const possibleRainDays = dailyForecasts.filter(d => d.rainProb !== null && d.rainProb >= 25).length;

    const wet = dailyForecasts.filter(d => d.rainLikely);
    let rainSummary = 'Usually dry';
    if (snowDays > 0) {
      rainSummary = rainyDays > 0
        ? `snow on ${snowDays} and rain on ${rainyDays} of ${totalDays} ${totalDays === 1 ? 'day' : 'days'}`
        : `snow expected on ${snowDays} of ${totalDays} ${totalDays === 1 ? 'day' : 'days'}`;
    } else if (rainyDays > 0) {
      rainSummary = `${wet.every(d => d.rainLevel === 'light') ? 'light showers' : 'rain'} likely on ${rainyDays} of ${totalDays} ${totalDays === 1 ? 'day' : 'days'}`;
    } else if (possibleRainDays > 0) {
      rainSummary = `light rain possible on ${possibleRainDays} of ${totalDays} ${totalDays === 1 ? 'day' : 'days'}`;
    } else {
      rainSummary = 'mostly dry';
    }

    const needJacket = wet.some(d => d.maxTempC !== null && (d.maxTempC < 23 || (d.rainLevel === 'heavy' && d.maxTempC < 27)));

    let prepLine = 'Pack balanced layers for changing day and evening temperatures.';
    if (snowDays > 0 || (lowRangeC !== null && lowRangeC < 5)) {
      prepLine = rainyDays > 0
        ? 'Bring a warm waterproof coat, warm base layers, and waterproof boots.'
        : 'Bring a warm coat, warm sweaters, and closed cold-weather shoes.';
    } else if (rainyDays > 0 && needJacket) {
      prepLine = 'Bring a waterproof jacket and closed shoes that can handle wet streets.';
    } else if (rainyDays > 0) {
      prepLine = 'Carry an umbrella and wear light cotton that dries fast. It is too warm for a rain jacket.';
    } else if (highRangeC !== null && highRangeC >= 30) {
      prepLine = 'Bring loose, breathable cotton or linen clothes and sun protection.';
    } else if (lowRangeC !== null && lowRangeC <= 14) {
      prepLine = 'Bring long sleeves, a warm middle layer, and a light jacket.';
    }

    const dominantCond = dailyForecasts.find(d => d.snowLikely) ||
      dailyForecasts.find(d => d.rainLikely) ||
      dailyForecasts[0];

    const now = new Date();
    const updatedTimeStr = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    let statusLabel = dailyForecasts.some(d => d.estimated) ? 'Forecast + Estimate' : 'Forecast';
    if (hasForecast && hasHistorical) {
      statusLabel = 'Forecast + Usual weather';
    } else if (hasHistorical) {
      statusLabel = "What it's usually like";
    }

    const sourceNote = hasHistorical
      ? "The last 10 years. We'll have the real forecast 16 days before your trip."
      : `${dailyForecasts.some(d => d.sources > 2) ? 'Several weather centres compared' : 'Forecast'} · Updated today at ${updatedTimeStr}`;

    return {
      error: false,
      hasForecast,
      hasHistorical,
      statusLabel,
      estimatedFrom: (dailyForecasts.find(d => d.estimated) || {}).date || '',
      updatedText: hasForecast ? `Updated today at ${updatedTimeStr}` : '',
      sourceNote,
      source: fromBackup ? { name: 'MET Norway', url: 'https://www.met.no/en' } : { name: 'Open-Meteo', url: 'https://open-meteo.com/' },
      lowRangeC,
      highRangeC,
      feelsLikeC: avgFeelsC,
      maxWindKmh,
      avgHumidity,
      rainyDaysCount: rainyDays,
      possibleRainDaysCount: possibleRainDays,
      snowDaysCount: snowDays,
      totalDays,
      rainSummary,
      prepLine,
      condition: dominantCond ? dominantCond.summaryPhrase : 'Clear',
      iconSvg: dominantCond ? dominantCond.iconSvg : getSunIcon(),
      dailyForecasts
    };
  }

  function validNumOrNull(val) {
    return typeof val === 'number' && !isNaN(val) ? val : null;
  }

  function wmoToCondition(code) {
    switch (code) {
      case 0:
        return { text: 'Clear sky', iconSvg: getSunIcon() };
      case 1:
        return { text: 'Mainly clear', iconSvg: getSunIcon() };
      case 2:
        return { text: 'Partly cloudy', iconSvg: getCloudSunIcon() };
      case 3:
        return { text: 'Overcast', iconSvg: getCloudIcon() };
      case 45:
      case 48:
        return { text: 'Foggy', iconSvg: getMistIcon() };
      case 51:
      case 53:
      case 55:
        return { text: 'Light drizzle', iconSvg: getRainIcon() };
      case 61:
      case 63:
      case 65:
        return { text: 'Rainy', iconSvg: getRainIcon() };
      case 71:
      case 73:
      case 75:
      case 77:
        return { text: 'Snow', iconSvg: getSnowIcon() };
      case 80:
      case 81:
      case 82:
        return { text: 'Rain showers', iconSvg: getRainIcon() };
      case 85:
      case 86:
        return { text: 'Snow showers', iconSvg: getSnowIcon() };
      case 95:
      case 96:
      case 99:
        return { text: 'Thunderstorms', iconSvg: getStormIcon() };
      default:
        return { text: 'Clear to mild', iconSvg: getSunIcon() };
    }
  }

  // --- SVG Weather Icon Helpers ---
  function getSunIcon() {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`;
  }

  function getCloudSunIcon() {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v2"></path><path d="M4.93 4.93l1.41 1.41"></path><path d="M20 12h2"></path><path d="M19.07 4.93l-1.41 1.41"></path><path d="M15.95 10.05a4 4 0 0 0-5.9 0"></path><path d="M17.5 19H9a5 5 0 0 1-5-5c0-2.5 1.8-4.5 4.3-4.9A6 6 0 0 1 19.8 13c1.9.4 3.2 2 3.2 4a4 4 0 0 1-4 4z"></path></svg>`;
  }

  function getCloudIcon() {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path></svg>`;
  }

  function getMistIcon() {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="8" x2="20" y2="8"></line><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="16" x2="20" y2="16"></line></svg>`;
  }

  function getRainIcon() {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="16" y1="13" x2="16" y2="21"></line><line x1="8" y1="13" x2="8" y2="21"></line><line x1="12" y1="15" x2="12" y2="23"></line><path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"></path></svg>`;
  }

  function getSnowIcon() {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="22"></line><line x1="2" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"></line></svg>`;
  }

  function getStormIcon() {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`;
  }

  function computeAverage(nums) {
    if (!nums || !nums.length) return 0;
    const valid = nums.filter(n => typeof n === 'number' && !isNaN(n));
    if (!valid.length) return 0;
    return valid.reduce((a, b) => a + b, 0) / valid.length;
  }

  function findMostFrequent(arr) {
    if (!arr || !arr.length) return null;
    const counts = {};
    let maxItem = arr[0];
    let maxCount = 0;
    for (const item of arr) {
      if (item === null || item === undefined) continue;
      counts[item] = (counts[item] || 0) + 1;
      if (counts[item] > maxCount) {
        maxCount = counts[item];
        maxItem = item;
      }
    }
    return maxItem;
  }

  window.WeatherService = {
    getLocalTodayYMD,
    formatLocalYMD,
    parseYMD,
    addDaysYMD,
    countInclusiveDays,
    formatShortDate,
    enumerateTripDates,
    formatTempValue,
    formatTempShort,
    formatTempRange,
    searchDestinations,
    reverseGeocode,
    fetchCurrentPlaceWeather,
    weatherFromChoice,
    fetchTripWeather,
    buildUnifiedWeatherPayload
  };

})();
