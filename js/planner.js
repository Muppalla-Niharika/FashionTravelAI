/* ==========================================================================
   Interactive Trip Planner Logic - FashionTravelAI
   ========================================================================== */

(function () {
  'use strict';

  const PALETTE_18 = [
    { key: 'red', label: 'Red', hex: '#C92A2A', rgb: [201, 42, 42] },
    { key: 'maroon', label: 'Maroon', hex: '#6B1D2F', rgb: [107, 29, 47] },
    { key: 'pink', label: 'Pink', hex: '#E38FA3', rgb: [227, 143, 163] },
    { key: 'orange', label: 'Orange', hex: '#D96B27', rgb: [217, 107, 39] },
    { key: 'yellow', label: 'Yellow', hex: '#E3B341', rgb: [227, 179, 65] },
    { key: 'green', label: 'Green', hex: '#2F6B48', rgb: [47, 107, 72] },
    { key: 'olive', label: 'Olive', hex: '#556B45', rgb: [85, 107, 69] },
    { key: 'blue', label: 'Blue', hex: '#2B6CB0', rgb: [43, 108, 176] },
    { key: 'navy', label: 'Navy', hex: '#1E2D4A', rgb: [30, 45, 74] },
    { key: 'sky_blue', label: 'Sky blue', hex: '#7CC0E8', rgb: [124, 192, 232] },
    { key: 'purple', label: 'Purple', hex: '#6E468E', rgb: [110, 70, 142] },
    { key: 'lavender', label: 'Lavender', hex: '#B9A7DA', rgb: [185, 167, 218] },
    { key: 'brown', label: 'Brown', hex: '#6F4A30', rgb: [111, 74, 48] },
    { key: 'beige', label: 'Beige', hex: '#DFCFB8', rgb: [223, 207, 184] },
    { key: 'white', label: 'White', hex: '#FFFFFF', rgb: [255, 255, 255] },
    { key: 'black', label: 'Black', hex: '#1E2024', rgb: [30, 32, 36] },
    { key: 'grey', label: 'Grey', hex: '#828890', rgb: [130, 136, 144] },
    { key: 'gold', label: 'Gold', hex: '#C8A24A', rgb: [200, 162, 74] }
  ];


  // --- Central Planner State (Zero preselected required choices) ---
  const PlannerState = {
    currentStep: 1,
    plannerOpen: false,
    returnToReviewAfterEdit: false,
    // Step 1: Model & Body
    who: '', // 'women' | 'men' | 'neutral' (required)
    modelChoice: 'women', // 'women' | 'men' (chosen model when who === 'neutral')
    stops: [],          // more places on the same trip: { place, from }
    tripId: '',
    packedTicks: [],
    readerVersion: 0,
    layering: 'on',
    face: 'indian',
    faceSetSkin: false, // true while the skin tone only follows the chosen face
    skinToneIndex: -1,
    skinTone: 'medium',
    height: { value: '', unit: 'cm', ft: '', inches: '' },
    heightNotSpecified: false,
    clothingSize: '',
    bodyProportions: '',
    hairType: 'straight',
    hairLength: 'medium',
    hairStyle: 'open',
    hairColor: 'dark_brown',
    beard: 'none',
    extras: 'none',
    // Step 2: Trip
    destination: '',
    selectedPlace: null,
    coordinates: null,
    isWeatherLoading: false,
    tempUnit: 'C',
    startDate: '',
    endDate: '',
    durationDays: 0,
    durationNights: 0,
    weather: null,
    // Step 3: Plans & Style
    activities: [],
    styles: [],
    fitPreference: '',
    colorsLove: [],
    colorsAvoid: [],
    colorSamplePhoto: null,
    // Step 4: Just in case (Optional)
    backups: [],
    // Step 5: Clothes (Optional)
    wardrobeItems: [],
    uploadedFingerprints: [],
    wardrobeCategories: {},
    budgetCurrency: 'INR',
    budgetFrom: '',
    budgetTo: ''
  };

  // Shared with the other files (model, outfits)
  window.PlannerState = PlannerState;


  // Quick-Pick Destination Data with Real Coordinates
  const QUICK_DESTINATIONS = [
    { name: 'Goa, India', shortName: 'Goa', state: 'Goa', country: 'India', isRegion: true, lat: 15.2993, lon: 74.1240 },
    { name: 'Kerala, India', shortName: 'Kerala', state: 'Kerala', country: 'India', isRegion: true, lat: 10.8505, lon: 76.2711 },
    { name: 'Paris, France', shortName: 'Paris', state: 'Île-de-France', country: 'France', isRegion: false, lat: 48.8566, lon: 2.3522 },
    { name: 'Tokyo, Japan', shortName: 'Tokyo', state: 'Tokyo', country: 'Japan', isRegion: false, lat: 35.6762, lon: 139.6503 },
    { name: 'Amalfi Coast, Italy', shortName: 'Amalfi Coast', state: 'Campania', country: 'Italy', isRegion: true, lat: 40.6340, lon: 14.6027 },
    { name: 'Bali, Indonesia', shortName: 'Bali', state: 'Bali', country: 'Indonesia', isRegion: true, lat: -8.4095, lon: 115.1889 }
  ];

  async function initApp() {
    initCustomTripCalendar();
    initWeatherUnitToggle();
    initEventListeners();
    initPersonalizationControls();
    initStep3PlansAndStyle();
    initStep4JustInCase();
    initDestinationSearch();

    // Load saved trip & photos from device storage
    if (window.StorageService && typeof window.StorageService.loadState === 'function') {
      const saved = await window.StorageService.loadState();
      if (saved) {
        applySavedState(saved);
      }
    } else {
      renderStepView(1, { skipHistoryPush: true });
    }

    updateLiveProfileAvatar();
    updateSavedTripBanner();
    updateContinueButtonState();
  }

  function persistPlannerState() {
    if (PlannerState.isExampleTrip) return; // looking at the example never touches your own trip
    if (window.StorageService && typeof window.StorageService.saveState === 'function') {
      window.StorageService.saveState(PlannerState);
    }
    updateSavedTripBanner();
  }

  /* ---------- My trips: the trip changes, the model and the clothes stay ---------- */
  const TRIP_KEYS = ['destination', 'selectedPlace', 'coordinates', 'stops', 'startDate', 'endDate', 'durationDays', 'durationNights', 'weather', 'activities', 'planSchedule', 'washDays', 'backups', 'packedTicks', 'tripId'];
  // Kept with a trip too, and used only on a new device where nothing is chosen yet
  const LOOK_KEYS = ['who', 'modelChoice', 'face', 'skinToneIndex', 'hairType', 'hairLength', 'hairStyle', 'hairColor', 'beard', 'extras', 'clothingSize', 'bodyProportions', 'styles', 'fitPreference', 'colorsLove', 'colorsAvoid', 'layering'];
  const TRIPS_KEY = 'ftai_my_trips_v1';
  function myTrips() {
    try { return JSON.parse(localStorage.getItem(TRIPS_KEY) || '[]'); } catch (e) { return []; }
  }
  function writeTrips(list, quiet, removed) {
    try { localStorage.setItem(TRIPS_KEY, JSON.stringify(list.slice(0, 50))); } catch (e) { /* private window */ }
    if (!quiet) window.dispatchEvent(new CustomEvent('ftai:trips', { detail: { removed } }));
  }
  function removeTrips(ids) {
    writeTrips(myTrips().filter(t => !ids.includes(t.id)), false, ids);
    if (ids.includes(PlannerState.tripId)) { clearTrip(); PlannerState.currentStep = 1; syncUIFromState(); persistPlannerState(); }
    renderMyTrips();
  }
  // The history window (js/account.js) works on the same list
  window.TripHistory = { list: myTrips, open: openTrip, remove: removeTrips, replace: (list) => { writeTrips(list, true); renderMyTrips(); } };
  function keepTrip() {
    if (PlannerState.isExampleTrip || !PlannerState.selectedPlace || !PlannerState.startDate || !PlannerState.endDate) return;
    if (!PlannerState.tripId) PlannerState.tripId = `trip_${Date.now()}`;
    const data = {};
    TRIP_KEYS.concat(LOOK_KEYS).forEach(k => { data[k] = PlannerState[k]; });
    const list = myTrips().filter(t => t.id !== PlannerState.tripId);
    list.unshift({ id: PlannerState.tripId, name: tripPlacesText(), from: PlannerState.startDate, to: PlannerState.endDate, at: Date.now(), data: JSON.parse(JSON.stringify(data)) });
    writeTrips(list);
  }
  function clearTrip() {
    const empty = { stops: [], activities: [], planSchedule: null, washDays: [], backups: [], packedTicks: [], durationDays: 0, durationNights: 0, selectedPlace: null, coordinates: null, weather: null };
    TRIP_KEYS.forEach(k => { PlannerState[k] = k in empty ? empty[k] : ''; });
    activeTripPlan = null;
    window.activeTripPlan = null;
  }
  function newTrip() {
    if (PlannerState.isExampleTrip) return;
    keepTrip();
    clearTrip();
    PlannerState.currentStep = PlannerState.who ? 2 : 1; // the model is already made, so go straight to the place
    syncUIFromState();
    persistPlannerState();
    openPlannerAtStep(PlannerState.currentStep, {});
  }
  function openTrip(id) {
    const trip = myTrips().find(t => t.id === id);
    if (!trip) return;
    if (PlannerState.tripId !== id) keepTrip();
    clearTrip();
    const fresh = !(PlannerState.styles || []).length;
    TRIP_KEYS.concat(fresh ? LOOK_KEYS : []).forEach(k => { if (trip.data[k] !== undefined) PlannerState[k] = trip.data[k]; });
    const past = trip.to < window.WeatherService.getLocalTodayYMD();
    syncUIFromState();
    openPlannerAtStep(trip.data.activities && trip.data.activities.length ? 7 : 3, {});
    if (past) showToast('This trip is over. You can still see the plan.');
  }
  function renderMyTrips() {
    const box = document.getElementById('my-trips');
    if (!box) return;
    const trips = myTrips(), WS = window.WeatherService;
    box.hidden = !trips.length;
    if (!trips.length) return;
    const row = (t) => `<li><button type="button" class="trip-open" data-trip="${escapeHtml(t.id)}"><strong>${escapeHtml(t.name)}</strong><span>${escapeHtml(WS.formatShortDate(t.from))} to ${escapeHtml(WS.formatShortDate(t.to))}</span></button><button type="button" class="trip-x" data-trip="${escapeHtml(t.id)}" aria-label="Remove ${escapeHtml(t.name)}">×</button></li>`;
    box.innerHTML = `<h2>Your trip history</h2><ul>${trips.map(row).join('')}</ul>`;
    box.querySelectorAll('.trip-open').forEach(b => b.addEventListener('click', () => openTrip(b.dataset.trip)));
    box.querySelectorAll('.trip-x').forEach(b => b.addEventListener('click', () => {
      if (!window.confirm('Delete this trip from your history?')) return;
      removeTrips([b.dataset.trip]);
    }));
  }

  function updateSavedTripBanner() {
    renderMyTrips();
    const banner = document.getElementById('savedTripBanner');
    const continueBtn = document.getElementById('continueSavedTripBtn');
    if (!banner || !continueBtn) return;

    const hasProgress = Boolean(
      PlannerState.destination ||
      PlannerState.who ||
      PlannerState.startDate ||
      (PlannerState.wardrobeItems && PlannerState.wardrobeItems.length > 0) ||
      PlannerState.currentStep > 1
    );

    if (!hasProgress) {
      banner.style.display = 'none';
      return;
    }

    const placeName = (PlannerState.selectedPlace && PlannerState.selectedPlace.name) || PlannerState.destination;
    continueBtn.textContent = placeName
      ? `Continue your trip to ${placeName}`
      : 'Continue your saved trip';
    banner.style.display = 'flex';
  }

  const FACES = [
    { id: 'indian', label: 'Indian', tone: 3 }, { id: 'african', label: 'African', tone: 5 }, { id: 'eastasian', label: 'East Asian', tone: 1 },
    { id: 'european', label: 'European', tone: 0 }, { id: 'mideast', label: 'Middle Eastern', tone: 2 }, { id: 'latina', label: 'Latin American', tone: 3 }
  ];
  function paintFaces() {
    const row = document.getElementById('face-picker');
    if (!row) return;
    const role = PlannerState.who === 'men' || (PlannerState.who === 'neutral' && PlannerState.modelChoice === 'men') ? 'man' : 'woman';
    const key = `${role}|${PlannerState.face}`;
    if (row.dataset.key === key) return;
    row.dataset.key = key;
    row.innerHTML = FACES.map(f => `<button type="button" class="face-btn${f.id === PlannerState.face ? ' selected' : ''}" data-face="${f.id}" role="radio" aria-checked="${f.id === PlannerState.face}"><img src="assets/models/${role}/faces/${f.id}.webp?v=87" alt="" loading="lazy" draggable="false"><span>${f.label}</span></button>`).join('');
  }

  function applySavedState(saved) {
    const allowedKeys = [
      'currentStep', 'plannerOpen', 'stops', 'tripId', 'packedTicks', 'washDays', 'readerVersion', 'layering', 'who', 'modelChoice', 'face', 'faceSetSkin', 'skinToneIndex', 'skinTone',
      'height', 'heightNotSpecified', 'clothingSize', 'bodyProportions',
      'hairTouched', 'hairType', 'hairLength', 'hairStyle', 'hairColor', 'beard', 'extras',
      'destination', 'selectedPlace', 'coordinates', 'tempUnit', 'startDate', 'endDate',
      'durationDays', 'durationNights', 'weather', 'activities', 'styles', 'fitPreference',
      'colorsLove', 'colorsAvoid', 'customColors', 'planSchedule', 'colorSamplePhoto', 'backups', 'wardrobeItems', 'uploadedFingerprints',
      'budgetCurrency', 'budgetFrom', 'budgetTo'
    ];
    allowedKeys.forEach(k => {
      if (saved[k] !== undefined) PlannerState[k] = saved[k];
    });
    if (window.ColorKit) window.ColorKit.importCustom(PlannerState.customColors);

    // Re-validate saved dates against current local date
    const WS = window.WeatherService;
    if (WS && PlannerState.startDate && PlannerState.endDate) {
      const localToday = WS.getLocalTodayYMD();
      const total = WS.countInclusiveDays(PlannerState.startDate, PlannerState.endDate);
      if (PlannerState.startDate < localToday || total < 1 || total > 30) {
        PlannerState.startDate = '';
        PlannerState.endDate = '';
        PlannerState.durationDays = 0;
        PlannerState.durationNights = 0;
        PlannerState.weather = null;
        if (PlannerState.currentStep > 2) PlannerState.currentStep = 2;
      }
    }

    syncUIFromState();

    // Reopen exact saved step if user refreshed inside planner BEFORE background weather refresh
    const savedStep = Number(PlannerState.currentStep) || 1;
    if (PlannerState.plannerOpen) {
      openPlannerAtStep(savedStep, { fromRestore: true });
    } else {
      renderStepView(1, { skipHistoryPush: true });
    }

    // Refresh real weather when restoring saved place + dates
    if (PlannerState.selectedPlace && PlannerState.coordinates && PlannerState.startDate && PlannerState.endDate) {
      maybeFetchTripWeather(true, { keepExistingWhileRefreshing: Boolean(PlannerState.weather) });
    }
  }

  function syncUIFromState() {
    // Step 1 sync
    document.querySelectorAll('.who-pill-btn').forEach(btn => {
      const active = btn.getAttribute('data-who') === PlannerState.who;
      btn.classList.toggle('selected', active);
      btn.setAttribute('aria-checked', String(active));
    });
    const neutralToggle = document.getElementById('neutral-model-toggle');
    if (neutralToggle) neutralToggle.style.display = PlannerState.who === 'neutral' ? 'inline-flex' : 'none';
    document.querySelectorAll('.mini-toggle-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-model-choice') === PlannerState.modelChoice);
    });
    updateGenderSpecificModelOptions();
    paintFaces();

    document.querySelectorAll('.skin-circle-btn').forEach(btn => {
      const active = Number(btn.getAttribute('data-skin-idx')) === Number(PlannerState.skinToneIndex);
      btn.classList.toggle('selected', active);
      btn.setAttribute('aria-checked', String(active));
    });

    const cmInput = document.getElementById('user-height-val');
    const ftInWrap = document.getElementById('height-ft-in-inputs');
    const ftInput = document.getElementById('user-height-ft');
    const inInput = document.getElementById('user-height-in');
    const cmBtn = document.getElementById('height-unit-cm');
    const ftBtn = document.getElementById('height-unit-ft');
    const heightPrefBtn = document.getElementById('height-prefer-not-btn');

    const unit = (PlannerState.height && PlannerState.height.unit) || 'cm';
    if (cmBtn) cmBtn.classList.toggle('active', unit === 'cm');
    if (ftBtn) ftBtn.classList.toggle('active', unit === 'ft');
    if (cmInput) {
      cmInput.style.display = unit === 'cm' ? 'inline-block' : 'none';
      cmInput.value = PlannerState.height && PlannerState.height.value ? PlannerState.height.value : '';
      cmInput.disabled = false; // always ready to type in
    }
    if (ftInWrap) ftInWrap.style.display = unit === 'ft' ? 'inline-flex' : 'none';
    if (ftInput) {
      ftInput.value = PlannerState.height && PlannerState.height.ft ? PlannerState.height.ft : '';
      ftInput.disabled = false;
    }
    if (inInput) {
      inInput.value = PlannerState.height && PlannerState.height.inches !== '' ? PlannerState.height.inches : '';
      inInput.disabled = false;
    }
    if (heightPrefBtn) heightPrefBtn.classList.toggle('selected', Boolean(PlannerState.heightNotSpecified));

    document.querySelectorAll('#size-chips-container .size-chip').forEach(c => {
      c.classList.toggle('selected', c.getAttribute('data-size') === PlannerState.clothingSize);
    });
    document.querySelectorAll('#body-prop-grid .prop-outline-btn').forEach(b => {
      b.classList.toggle('selected', b.getAttribute('data-prop') === PlannerState.bodyProportions);
    });
    document.querySelectorAll('#hair-type-grid .compact-pill-btn').forEach(b => {
      b.classList.toggle('selected', b.getAttribute('data-hair-type') === PlannerState.hairType);
    });
    document.querySelectorAll('#hair-length-grid .compact-pill-btn').forEach(b => {
      b.classList.toggle('selected', b.getAttribute('data-hair-len') === PlannerState.hairLength);
    });
    document.querySelectorAll('#hair-style-grid .compact-pill-btn').forEach(b => {
      b.classList.toggle('selected', b.getAttribute('data-hair-style') === PlannerState.hairStyle);
    });
    document.querySelectorAll('#hair-color-grid .compact-pill-btn').forEach(b => {
      b.classList.toggle('selected', b.getAttribute('data-hair-color') === PlannerState.hairColor);
    });
    document.querySelectorAll('#beard-grid .compact-pill-btn').forEach(b => {
      b.classList.toggle('selected', b.getAttribute('data-beard') === PlannerState.beard);
    });
    syncExtrasButtons();

    // Step 2 sync
    const destInput = document.getElementById('destination-input');
    if (destInput) destInput.value = PlannerState.destination || '';
    const clearX = document.getElementById('destination-clear-btn');
    if (clearX) clearX.classList.toggle('visible', Boolean(PlannerState.destination));
    updateSelectedLocationBadge(PlannerState.selectedPlace ? PlannerState.selectedPlace.displayName : '');
    showRegionNotice(PlannerState.selectedPlace);
    document.querySelectorAll('.temp-unit-btn').forEach(b => {
      const act = b.getAttribute('data-unit') === (PlannerState.tempUnit || 'C');
      b.classList.toggle('active', act);
      b.setAttribute('aria-pressed', String(act));
    });
    calculateDuration();
    renderCustomTripCalendar();
    if (PlannerState.weather && !PlannerState.weather.error) {
      renderUnifiedWeather(PlannerState.weather);
    }

    // Step 3 sync
    syncPickTiles();
    syncLayering();
    renderStep3ColorSwatches();

    // Step 4 sync
    updateJustInCaseVisibility();
    document.querySelectorAll('.backup-card').forEach(btn => {
      const checked = (PlannerState.backups || []).includes(btn.getAttribute('data-backup'));
      btn.classList.toggle('selected', checked);
      btn.setAttribute('aria-checked', String(checked));
    });

    // Step 5 sync
    const budCurr = document.getElementById('budget-currency');
    const budFrom = document.getElementById('budget-from');
    const budTo = document.getElementById('budget-to');
    if (budCurr) budCurr.value = PlannerState.budgetCurrency || 'INR';
    if (budFrom) budFrom.value = PlannerState.budgetFrom || '';
    if (budTo) budTo.value = PlannerState.budgetTo || '';
    syncWardrobeState();
  }

  if (document.readyState === 'complete') initApp();
  else document.addEventListener('DOMContentLoaded', initApp); // after every script is ready

  // Expose global methods for testing & navigation
  window.initApp = initApp;
  window.initEventListeners = initEventListeners;
  window.handleWardrobeFiles = handleWardrobeFiles;
  window.syncWardrobeState = syncWardrobeState;
  window.renderStepView = renderStepView;
  window.generateSmartPackingPlan = generateSmartPackingPlan;

  /* ========================================================================
     Custom Local Trip Calendar (No Past Dates, Max 30 Days Inclusive)
     ======================================================================== */
  let calendarViewYear = new Date().getFullYear();
  let calendarViewMonth = new Date().getMonth();

  function initCustomTripCalendar() {
    const today = new Date();
    calendarViewYear = today.getFullYear();
    calendarViewMonth = today.getMonth();

    const prevBtn = document.getElementById('trip-cal-prev');
    const nextBtn = document.getElementById('trip-cal-next');
    const resetBtn = document.getElementById('trip-cal-reset-btn');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        const minMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const target = new Date(calendarViewYear, calendarViewMonth - 1, 1);
        if (target >= minMonth) {
          calendarViewYear = target.getFullYear();
          calendarViewMonth = target.getMonth();
          renderCustomTripCalendar();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const target = new Date(calendarViewYear, calendarViewMonth + 1, 1);
        calendarViewYear = target.getFullYear();
        calendarViewMonth = target.getMonth();
        renderCustomTripCalendar();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        PlannerState.startDate = '';
        PlannerState.endDate = '';
        PlannerState.durationDays = 0;
        PlannerState.durationNights = 0;
        PlannerState.weather = null;
        showDatesValidation('');
        calculateDuration();
        renderCustomTripCalendar();
        hideWeatherSection();
      });
    }

    renderCustomTripCalendar();
  }

  function showDatesValidation(msg) {
    const el = document.getElementById('dates-validation-msg');
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.style.display = 'block';
    } else {
      el.textContent = '';
      el.style.display = 'none';
    }
  }

  function renderCustomTripCalendar() {
    const grid = document.getElementById('trip-cal-grid');
    const monthLabel = document.getElementById('trip-cal-month-label');
    const prevBtn = document.getElementById('trip-cal-prev');
    const resetBtn = document.getElementById('trip-cal-reset-btn');
    const instrEl = document.getElementById('trip-cal-instruction');
    if (!grid || !monthLabel || !window.WeatherService) return;

    const WS = window.WeatherService;
    const localTodayYMD = WS.getLocalTodayYMD();
    const todayDate = WS.parseYMD(localTodayYMD);

    const viewDate = new Date(calendarViewYear, calendarViewMonth, 1);
    monthLabel.textContent = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    if (prevBtn) {
      const currentMonthStart = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
      prevBtn.disabled = viewDate <= currentMonthStart;
    }

    if (resetBtn) {
      resetBtn.style.display = PlannerState.startDate ? 'inline-flex' : 'none';
    }

    if (instrEl) {
      if (!PlannerState.startDate) {
        instrEl.textContent = 'Tap your departure day, then your return day (up to 30 days).';
      } else if (!PlannerState.endDate) {
        instrEl.textContent = `Departure: ${WS.formatShortDate(PlannerState.startDate)}. Now tap your return day (up to 30 days).`;
      } else {
        instrEl.textContent = `${WS.formatShortDate(PlannerState.startDate)} to ${WS.formatShortDate(PlannerState.endDate)} selected.`;
      }
    }

    const firstWeekday = viewDate.getDay();
    const daysInMonth = new Date(calendarViewYear, calendarViewMonth + 1, 0).getDate();
    grid.innerHTML = '';

    for (let s = 0; s < firstWeekday; s++) {
      const spacer = document.createElement('div');
      spacer.className = 'trip-cal-spacer';
      spacer.setAttribute('aria-hidden', 'true');
      grid.appendChild(spacer);
    }

    const pickingEnd = Boolean(PlannerState.startDate && !PlannerState.endDate);
    let maxAllowedEndYMD = '';
    if (pickingEnd) {
      maxAllowedEndYMD = WS.addDaysYMD(PlannerState.startDate, 29);
    }

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const ymd = WS.formatLocalYMD(new Date(calendarViewYear, calendarViewMonth, dayNum));
      const isPast = ymd < localTodayYMD;
      const beyondLimit = pickingEnd && ymd > maxAllowedEndYMD;
      const disabled = isPast || beyondLimit; // days before the departure stay clickable: they move the departure

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = String(dayNum);

      const classes = ['trip-cal-day'];
      if (isPast || beyondLimit) classes.push('is-past');
      if (PlannerState.startDate && ymd === PlannerState.startDate) classes.push('is-start');
      if (PlannerState.endDate && ymd === PlannerState.endDate) classes.push('is-end');
      if (
        PlannerState.startDate &&
        PlannerState.endDate &&
        ymd >= PlannerState.startDate &&
        ymd <= PlannerState.endDate
      ) {
        classes.push('is-in-range');
      }

      btn.className = classes.join(' ');
      if (disabled) {
        btn.disabled = true;
        btn.setAttribute('aria-disabled', 'true');
        btn.tabIndex = -1;
        if (beyondLimit) {
          btn.title = 'Trips can be up to 30 days.';
        }
      }

      const fullLabel = WS.parseYMD(ymd).toLocaleDateString('en-US', {
        weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
      });
      btn.setAttribute('aria-label', beyondLimit ? `${fullLabel} (beyond 30-day limit)` : fullLabel);

      if (!disabled) {
        btn.addEventListener('click', () => handleCalendarDayClick(ymd));
      }

      grid.appendChild(btn);
    }

  }

  function handleCalendarDayClick(ymd) {
    const WS = window.WeatherService;
    if (!WS) return;
    const localTodayYMD = WS.getLocalTodayYMD();
    if (ymd < localTodayYMD) return;

    // First click, a new trip after a finished one, or an earlier day than the departure: this day is the departure
    if (!PlannerState.startDate || PlannerState.endDate || ymd < PlannerState.startDate) {
      PlannerState.startDate = ymd;
      PlannerState.endDate = '';
      PlannerState.durationDays = 0;
      PlannerState.durationNights = 0;
      PlannerState.weather = null;
      showDatesValidation('');
      calculateDuration();
      renderCustomTripCalendar();
      hideWeatherSection();
      persistPlannerState();
      updateContinueButtonState();
      return;
    }

    const totalDays = WS.countInclusiveDays(PlannerState.startDate, ymd);
    if (totalDays > 30) {
      showDatesValidation('Trips can be up to 30 days.');
      return;
    }

    PlannerState.endDate = ymd;
    showDatesValidation('');
    calculateDuration();
    renderCustomTripCalendar();
    persistPlannerState();
    updateContinueButtonState();
    maybeFetchTripWeather();
  }

  /**
   * Calculate inclusive duration in days & nights from local dates
   */
  function calculateDuration() {
    renderStops();
    const WS = window.WeatherService;
    const durationDisplay = document.getElementById('duration-calc-display');
    if (!WS || !PlannerState.startDate || !PlannerState.endDate) {
      PlannerState.durationDays = 0;
      PlannerState.durationNights = 0;
      if (durationDisplay) {
        durationDisplay.textContent = PlannerState.startDate
          ? `${WS ? WS.formatShortDate(PlannerState.startDate) : PlannerState.startDate}, pick your return day`
          : 'Pick start and end dates';
      }
      return;
    }

    const totalDays = WS.countInclusiveDays(PlannerState.startDate, PlannerState.endDate);
    if (totalDays < 1 || totalDays > 30) {
      PlannerState.durationDays = 0;
      PlannerState.durationNights = 0;
      if (durationDisplay) durationDisplay.textContent = 'Invalid dates (1 to 30 days allowed)';
      return;
    }

    PlannerState.durationDays = totalDays;
    PlannerState.durationNights = totalDays - 1;

    if (durationDisplay) {
      const startShort = WS.formatShortDate(PlannerState.startDate);
      const endShort = WS.formatShortDate(PlannerState.endDate);
      const dayWord = totalDays === 1 ? 'day' : 'days';
      const nightWord = PlannerState.durationNights === 1 ? 'night' : 'nights';
      durationDisplay.textContent = totalDays === 1 ? `${startShort}, there and back in one day` : `${startShort} to ${endShort}, ${totalDays} ${dayWord} and ${PlannerState.durationNights} ${nightWord}`;
    }
  }

  /**
   * Step 01 — Make It Yours Personalization Controls
   */
  function showFieldError(elId, msg) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.style.display = el.classList.contains('inline') ? 'inline-block' : 'block';
    } else {
      el.textContent = '';
      el.style.display = 'none';
    }
  }

  function getActiveModelGender() {
    if (PlannerState.who === 'men') return 'men';
    if (PlannerState.who === 'women') return 'women';
    return PlannerState.modelChoice === 'men' ? 'men' : 'women';
  }

  function updateGenderSpecificModelOptions() {
    const activeGender = getActiveModelGender();
    const isMan = activeGender === 'men';
    document.querySelectorAll('.woman-only-opt').forEach(el => {
      el.style.display = isMan ? 'none' : '';
    });
    document.querySelectorAll('.man-only-opt').forEach(el => {
      el.style.display = isMan ? '' : 'none';
    });
    // Until the user picks a length, each model starts with its own everyday hair
    if (!PlannerState.hairTouched) {
      PlannerState.hairLength = isMan ? 'short' : 'medium';
      document.querySelectorAll('#hair-length-grid .compact-pill-btn').forEach(b => {
        b.classList.toggle('selected', b.getAttribute('data-hair-len') === PlannerState.hairLength);
      });
    }
    if (isMan && ['medium', 'long'].includes(PlannerState.hairLength)) {
      PlannerState.hairLength = 'short';
      document.querySelectorAll('#hair-length-grid .compact-pill-btn').forEach(b => b.classList.toggle('selected', b.getAttribute('data-hair-len') === 'short'));
    }
    // Styles only exist for hair that is long enough to be styled
    const styleGroup = document.getElementById('hair-style-group');
    if (styleGroup) {
      const styled = !isMan && PlannerState.hairLength !== 'short';
      styleGroup.style.display = styled ? '' : 'none';
    }
    const allowed = isMan ? ['open'] : ['open', 'ponytail', 'bun', 'braid'];
    if (!allowed.includes(PlannerState.hairStyle)) PlannerState.hairStyle = 'open';
    if (!isMan && ['bald', 'very_short'].includes(PlannerState.hairLength)) PlannerState.hairLength = 'short';
    if (PlannerState.extras) {
      const wrong = isMan ? ['hijab', 'sunhat', 'bangles'] : ['turban', 'cap'];
      PlannerState.extras = getExtras().filter(k => !wrong.includes(k)).join(',') || 'none';
      syncExtrasButtons();
    }
    if (isMan && PlannerState.bodyProportions === 'fuller_hips') {
      PlannerState.bodyProportions = '';
    }
    syncHairChoices();
  }

  function getHeightCmFromState() {
    if (PlannerState.heightNotSpecified) return null;
    const h = PlannerState.height || {};
    if (h.unit === 'ft') {
      const ft = parseFloat(h.ft);
      const inches = h.inches === '' ? 0 : parseFloat(h.inches);
      if (isNaN(ft) || isNaN(inches) || inches < 0 || inches >= 12) return NaN;
      return Math.round(((ft * 12) + inches) * 2.54);
    }
    const cm = parseFloat(h.value);
    return isNaN(cm) ? NaN : cm;
  }

  function isHeightValid() {
    if (PlannerState.heightNotSpecified) return true;
    const cm = getHeightCmFromState();
    return !isNaN(cm) && cm >= 90 && cm <= 230;
  }

  function heightIsEmpty() {
    const h = PlannerState.height || {};
    return h.unit === 'ft' ? !String(h.ft || '').trim() : !String(h.value || '').trim();
  }

  function isStepValid(stepIndex, showMessages = false) {
    if (stepIndex === 1) {
      // The model is the user's own choice, so step 1 never blocks.
      showFieldError('who-validation-msg', '');
      return true;
    }

    if (stepIndex === 2) {
      let ok = true;
      if (!PlannerState.selectedPlace || !PlannerState.coordinates) {
        ok = false;
        if (showMessages) showPlaceValidation('Please choose a real place from the list.');
      }
      const WS = window.WeatherService;
      const localToday = WS.getLocalTodayYMD();
      const totalDays = WS.countInclusiveDays(PlannerState.startDate, PlannerState.endDate);
      if (!PlannerState.startDate || !PlannerState.endDate || PlannerState.startDate < localToday || totalDays < 1 || totalDays > 30) {
        ok = false;
        if (showMessages) showDatesValidation('Please pick valid travel dates (today or later, up to 30 days).');
      }
      if (!PlannerState.weather || PlannerState.weather.error || PlannerState.isWeatherLoading) {
        ok = false;
        if (showMessages && !PlannerState.isWeatherLoading && PlannerState.selectedPlace && PlannerState.startDate && PlannerState.endDate) {
          showDatesValidation('Please load real weather before continuing.');
        }
      }
      return ok;
    }

    if (stepIndex === 3) {
      let ok = true;
      if (!PlannerState.activities || PlannerState.activities.length === 0) {
        ok = false;
        if (showMessages) showFieldError('activities-validation-msg', 'Please choose at least one activity.');
      } else {
        showFieldError('activities-validation-msg', '');
      }
      if (!PlannerState.styles || PlannerState.styles.length === 0) {
        ok = false;
        if (showMessages) showFieldError('style-validation-msg', 'Please choose at least one style.');
      } else {
        showFieldError('style-validation-msg', '');
      }
      return ok;
    }

    return true;
  }

  // Says what is missing right beside Continue, and moves to it
  function showWhatIsMissing(stepIndex) {
    const view = document.getElementById(`step-view-${String(stepIndex).padStart(2, '0')}`);
    const note = document.getElementById('planner-footer-note');
    if (!view || !note) return;
    const msgs = Array.from(view.querySelectorAll('[id$="-validation-msg"]')).filter(m => m.style.display !== 'none' && m.textContent.trim());
    note.textContent = msgs.map(m => m.textContent.trim()).join(' ');
    if (msgs[0]) msgs[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function updateContinueButtonState() {
    const nextBtn = document.getElementById('planner-next-btn');
    if (!nextBtn) return;
    const step = PlannerState.currentStep || 1;
    const valid = isStepValid(step, false);
    nextBtn.classList.toggle('is-inactive', !valid);
    nextBtn.setAttribute('aria-disabled', String(!valid));
    const note = document.getElementById('planner-footer-note');
    if (note) note.textContent = '';
    syncSkip();
  }

  // Skip is only there while there is something to skip
  function syncSkip() {
    const skip = document.getElementById('planner-skip-btn'), step = PlannerState.currentStep;
    if (skip) skip.style.display = (step === 4 && !(PlannerState.backups || []).length) || (step === 5 && !(PlannerState.wardrobeItems || []).length) ? 'inline-flex' : 'none';
  }

  /**
   * Step 1 — Create Your Model Controls (Tabs: Body, Hair, Extras)
   */
  function initPersonalizationControls() {
    // Who choice (Women / Men / Prefer not to say)
    const whoBtns = document.querySelectorAll('#who-buttons-row .who-pill-btn');
    const neutralToggle = document.getElementById('neutral-model-toggle');
    whoBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        whoBtns.forEach(b => {
          b.classList.remove('selected');
          b.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('selected');
        btn.setAttribute('aria-checked', 'true');
        PlannerState.who = btn.getAttribute('data-who') || '';
        if (neutralToggle) neutralToggle.style.display = PlannerState.who === 'neutral' ? 'inline-flex' : 'none';
        if (PlannerState.who !== 'neutral') PlannerState.modelChoice = PlannerState.who;
        showFieldError('who-validation-msg', '');
        updateGenderSpecificModelOptions();
        paintFaces();
        updateJustInCaseVisibility();
        updateLiveProfileAvatar();
        persistPlannerState();
        updateContinueButtonState();
      });
    });

    document.querySelectorAll('#neutral-model-toggle .mini-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#neutral-model-toggle .mini-toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        PlannerState.modelChoice = btn.getAttribute('data-model-choice') === 'men' ? 'men' : 'women';
        updateGenderSpecificModelOptions();
        paintFaces();
        updateLiveProfileAvatar();
        persistPlannerState();
      });
    });

    // 3 Tabs: Body, Hair, Extras
    const tabBtns = document.querySelectorAll('.model-tab-btn');
    const tabPanels = document.querySelectorAll('.model-tab-panel');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-model-tab');
        tabBtns.forEach(b => {
          const act = b === btn;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        tabPanels.forEach(panel => {
          const show = panel.id === `tab-panel-${target}`;
          panel.style.display = show ? 'block' : 'none';
          panel.classList.toggle('active', show);
        });
      });
    });

    // Faces: any face goes with any skin tone, hair and clothes
    paintFaces();
    const faceRow = document.getElementById('face-picker');
    if (faceRow) faceRow.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-face]');
      if (!btn) return;
      const f = FACES.find(x => x.id === btn.dataset.face);
      PlannerState.face = f.id;
      if (Number(PlannerState.skinToneIndex) < 0 || PlannerState.faceSetSkin) { // the person has not picked a tone yet
        PlannerState.skinToneIndex = f.tone;
        PlannerState.skinTone = document.querySelector(`#skin-tone-picker [data-skin-idx="${f.tone}"]`).dataset.skin;
        PlannerState.faceSetSkin = true;
        document.querySelectorAll('#skin-tone-picker .skin-circle-btn').forEach(b => {
          const on = Number(b.dataset.skinIdx) === f.tone;
          b.classList.toggle('selected', on);
          b.setAttribute('aria-checked', String(on));
        });
      }
      paintFaces();
      updateLiveProfileAvatar();
      persistPlannerState();
    });

    // 8 Skin tone circles
    const skinBtns = document.querySelectorAll('#skin-tone-picker .skin-circle-btn');
    skinBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        skinBtns.forEach(b => {
          b.classList.remove('selected');
          b.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('selected');
        btn.setAttribute('aria-checked', 'true');
        PlannerState.skinToneIndex = parseInt(btn.getAttribute('data-skin-idx'), 10) || 0;
        PlannerState.faceSetSkin = false;
        PlannerState.skinTone = btn.getAttribute('data-skin') || 'medium';
        updateLiveProfileAvatar();
        persistPlannerState();
      });
    });

    // Height cm / ft+in / Prefer not to say
    const cmInput = document.getElementById('user-height-val');
    const ftInGroup = document.getElementById('height-ft-in-inputs');
    const ftInput = document.getElementById('user-height-ft');
    const inInput = document.getElementById('user-height-in');
    const cmBtn = document.getElementById('height-unit-cm');
    const ftBtn = document.getElementById('height-unit-ft');
    const prefNotBtn = document.getElementById('height-prefer-not-btn');

    const handleHeightChange = () => {
      if (PlannerState.heightNotSpecified) return;
      if (isHeightValid()) {
        showFieldError('height-validation-msg', '');
      } else if ((cmInput && cmInput.value !== '') || (ftInput && ftInput.value !== '')) {
        showFieldError('height-validation-msg', 'Please check your height');
      }
      updateLiveProfileAvatar();
      persistPlannerState();
      updateContinueButtonState();
    };

    if (cmInput) {
      cmInput.addEventListener('input', (e) => {
        PlannerState.heightNotSpecified = false;
        if (prefNotBtn) prefNotBtn.classList.remove('selected');
        PlannerState.height.unit = 'cm';
        PlannerState.height.value = e.target.value;
        handleHeightChange();
      });
    }

    const syncFtIn = () => {
      PlannerState.heightNotSpecified = false;
      if (prefNotBtn) prefNotBtn.classList.remove('selected');
      PlannerState.height.unit = 'ft';
      PlannerState.height.ft = ftInput ? ftInput.value : '';
      PlannerState.height.inches = inInput ? inInput.value : '';
      const totalCm = getHeightCmFromState();
      PlannerState.height.value = isNaN(totalCm) ? '' : String(totalCm);
      handleHeightChange();
    };
    if (ftInput) ftInput.addEventListener('input', syncFtIn);
    if (inInput) inInput.addEventListener('input', syncFtIn);

    if (cmBtn && ftBtn) {
      cmBtn.addEventListener('click', () => {
        if (PlannerState.height.unit === 'cm') return;
        const curCm = getHeightCmFromState();
        PlannerState.height.unit = 'cm';
        if (!isNaN(curCm) && curCm > 0) PlannerState.height.value = String(curCm);
        cmBtn.classList.add('active');
        ftBtn.classList.remove('active');
        if (cmInput) {
          cmInput.style.display = 'inline-block';
          cmInput.value = PlannerState.height.value || '';
        }
        if (ftInGroup) ftInGroup.style.display = 'none';
        handleHeightChange();
      });

      ftBtn.addEventListener('click', () => {
        if (PlannerState.height.unit === 'ft') return;
        const curCm = parseFloat(PlannerState.height.value);
        PlannerState.height.unit = 'ft';
        if (!isNaN(curCm) && curCm > 0) {
          const totalIn = Math.round(curCm / 2.54);
          PlannerState.height.ft = String(Math.floor(totalIn / 12));
          PlannerState.height.inches = String(totalIn % 12);
        }
        ftBtn.classList.add('active');
        cmBtn.classList.remove('active');
        if (cmInput) cmInput.style.display = 'none';
        if (ftInGroup) ftInGroup.style.display = 'inline-flex';
        if (ftInput) ftInput.value = PlannerState.height.ft || '';
        if (inInput) inInput.value = PlannerState.height.inches !== undefined ? PlannerState.height.inches : '';
        handleHeightChange();
      });
    }

    if (prefNotBtn) {
      prefNotBtn.addEventListener('click', () => {
        const nextVal = !PlannerState.heightNotSpecified;
        PlannerState.heightNotSpecified = nextVal;
        prefNotBtn.classList.toggle('selected', nextVal);
        if (nextVal) {
          PlannerState.height.value = '';
          PlannerState.height.ft = '';
          PlannerState.height.inches = '';
          [cmInput, ftInput, inInput].forEach(el => { if (el) el.value = ''; });
          showFieldError('height-validation-msg', '');
        }
        updateLiveProfileAvatar();
        persistPlannerState();
        updateContinueButtonState();
      });
    }

    // Clothing size chips (none preselected)
    document.querySelectorAll('#size-chips-container .size-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#size-chips-container .size-chip').forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        PlannerState.clothingSize = chip.getAttribute('data-size') || '';
        showFieldError('size-validation-msg', '');
        updateLiveProfileAvatar();
        persistPlannerState();
        updateContinueButtonState();
      });
    });

    // Body size, proportions, legs, hair, beard, extras
    const bindSingleGroup = (selector, attr, stateKey, onUpdate) => {
      const items = document.querySelectorAll(selector);
      items.forEach(item => {
        item.addEventListener('click', () => {
          items.forEach(i => i.classList.remove('selected'));
          item.classList.add('selected');
          PlannerState[stateKey] = item.getAttribute(attr);
          if (onUpdate) onUpdate();
          updateLiveProfileAvatar();
          persistPlannerState();
        });
      });
    };

    bindSingleGroup('#body-prop-grid .prop-outline-btn', 'data-prop', 'bodyProportions');
    bindSingleGroup('#hair-type-grid .compact-pill-btn', 'data-hair-type', 'hairType');
    bindSingleGroup('#hair-length-grid .compact-pill-btn', 'data-hair-len', 'hairLength', () => { PlannerState.hairTouched = true; updateGenderSpecificModelOptions(); });
    bindSingleGroup('#hair-style-grid .compact-pill-btn', 'data-hair-style', 'hairStyle');
    bindSingleGroup('#hair-color-grid .compact-pill-btn', 'data-hair-color', 'hairColor');
    bindSingleGroup('#beard-grid .compact-pill-btn', 'data-beard', 'beard', () => syncHairChoices());

    // Glasses can be worn together with a hijab, turban or cap
    document.querySelectorAll('#extras-grid .compact-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-extra');
        let on = getExtras();
        if (key === 'none') on = [];
        else if (on.includes(key)) on = on.filter(k => k !== key);
        else {
          const only = [['glasses', 'sunglasses'], ['sunhat', 'hijab', 'turban', 'cap']].find(g => g.includes(key)) || []; // one thing for the eyes and one for the head
          on = on.filter(k => !only.includes(k)).concat(key);
        }
        PlannerState.extras = on.join(',') || 'none';
        syncExtrasButtons();
        syncHairChoices();
        updateLiveProfileAvatar();
        persistPlannerState();
      });
    });
  }

  // Hair that cannot be seen is not asked about
  function syncHairChoices() {
    const covered = getExtras().find(k => ['hijab', 'turban'].includes(k)), bald = PlannerState.hairLength === 'bald' && PlannerState.who === 'men';
    const show = (id, on) => { const g = document.getElementById(id); const box = g && g.closest('.compact-control-group'); if (box) box.classList.toggle('is-off', !on); };
    show('hair-type-grid', !covered && !bald);
    show('hair-length-grid', !covered);
    show('hair-style-grid', !covered && !bald);
    show('hair-color-grid', !covered && !bald || (PlannerState.beard && PlannerState.beard !== 'none'));
    const note = document.getElementById('hair-hidden-note');
    if (note) { note.hidden = !covered; note.textContent = covered ? `Your ${covered} covers your hair, so there is nothing to choose here.` : ''; }
  }

  function getExtras() {
    return String(PlannerState.extras || '').split(',').filter(k => k && k !== 'none');
  }

  function syncExtrasButtons() {
    const on = getExtras();
    document.querySelectorAll('#extras-grid .compact-pill-btn').forEach(b => {
      const key = b.getAttribute('data-extra');
      const sel = key === 'none' ? !on.length : on.includes(key);
      b.classList.toggle('selected', sel);
      b.setAttribute('aria-pressed', String(sel));
    });
  }

  function updateLiveProfileAvatar() {
    if (window.AvatarPreview && window.AvatarPreview.renderProfileAvatar) {
      window.AvatarPreview.renderProfileAvatar(PlannerState);
    }
  }

  /**
   * Step 3 — Your Plans & Style (Activities, Styles, Fit, 18 Colours + Photo Spot Picker)
   */
  let colourMode = 'love';
  const Kit = () => window.ColorKit;
  const colourLabel = (key) => (Kit() ? Kit().labelOf(String(key || '').replace(/_\d+$/, '')) : String(key || '').replace(/_/g, ' '));

  function renderStep3ColorSwatches() {
    const dots = document.getElementById('colour-dots');
    const chosen = document.getElementById('colour-chosen');
    const suggestionsList = document.getElementById('color-name-suggestions');
    if (suggestionsList && !suggestionsList.children.length && Kit()) {
      suggestionsList.innerHTML = Kit().names().map(n => `<option value="${escapeHtml(Kit().labelOf(n))}">`).join('');
    }
    document.querySelectorAll('#colour-mode button').forEach(b => {
      const on = b.getAttribute('data-mode') === colourMode;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const love = PlannerState.colorsLove || [], avoid = PlannerState.colorsAvoid || [];
    if (dots) {
      if (!dots.children.length) {
        dots.innerHTML = PALETTE_18.map(c => `<button type="button" class="s3-dot" data-color="${c.key}" title="${c.label}" aria-label="${c.label}" style="--c: ${c.hex};"></button>`).join('');
        dots.querySelectorAll('.s3-dot').forEach(b => b.addEventListener('click', () => togglePaletteColor(b.getAttribute('data-color'), colourMode)));
      }
      dots.querySelectorAll('.s3-dot').forEach(b => {
        const k = b.getAttribute('data-color');
        b.classList.toggle('is-love', love.includes(k));
        b.classList.toggle('is-avoid', avoid.includes(k));
        b.setAttribute('aria-pressed', String(love.includes(k) || avoid.includes(k)));
      });
    }
    if (chosen) {
      const row = (word, list, type) => (list.length ? `
        <div class="s3-chosen-row"><span class="s3-label">${word}</span>${list.map(k => `
          <button type="button" class="s3-chip is-${type}" data-drop="${escapeHtml(k)}" data-type="${type}" aria-label="Remove ${escapeHtml(colourLabel(k))}">
            <i style="background: ${getSwatchHex(k)};"></i>${escapeHtml(colourLabel(k))}<b aria-hidden="true">×</b>
          </button>`).join('')}</div>` : '');
      chosen.innerHTML = row('I love', love, 'love') + row('I avoid', avoid, 'avoid');
      chosen.querySelectorAll('[data-drop]').forEach(b => b.addEventListener('click', () => togglePaletteColor(b.getAttribute('data-drop'), b.getAttribute('data-type'))));
    }
  }

  function togglePaletteColor(colorKey, listType, forceAdd = false) {
    if (!colorKey) return;
    const mine = listType === 'love' ? 'colorsLove' : 'colorsAvoid', other = listType === 'love' ? 'colorsAvoid' : 'colorsLove';
    const exists = PlannerState[mine].includes(colorKey);
    if (exists && !forceAdd) PlannerState[mine] = PlannerState[mine].filter(c => c !== colorKey);
    else {
      if (!exists) PlannerState[mine].push(colorKey);
      PlannerState[other] = PlannerState[other].filter(c => c !== colorKey);
    }
    if (Kit()) PlannerState.customColors = Kit().exportCustom();
    renderStep3ColorSwatches();
    persistPlannerState();
  }

  // Picked choices stay in view even when "More" is closed
  function syncPickTiles() {
    const pair = [['#activities-grid .activity-card', 'data-activity', PlannerState.activities], ['#style-tags-grid .style-chip', 'data-style', PlannerState.styles]];
    pair.forEach(([sel, attr, list]) => document.querySelectorAll(sel).forEach(b => {
      const on = (list || []).includes(b.getAttribute(attr));
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', String(on));
    }));
    document.querySelectorAll('#fit-preference-grid .fit-card').forEach(b => {
      const on = b.getAttribute('data-fit') === PlannerState.fitPreference;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const templeNote = document.getElementById('temple-modesty-note');
    if (templeNote) templeNote.style.display = (PlannerState.activities || []).includes('temple') ? 'block' : 'none';
  }

  function initStep3PlansAndStyle() {
    const bindMany = (sel, attr, key, msg) => document.querySelectorAll(sel).forEach(btn => btn.addEventListener('click', () => {
      const v = btn.getAttribute(attr);
      PlannerState[key] = PlannerState[key].includes(v) ? PlannerState[key].filter(a => a !== v) : PlannerState[key].concat(v);
      if (PlannerState[key].length) showFieldError(msg, '');
      syncPickTiles();
      persistPlannerState();
      updateContinueButtonState();
    }));
    bindMany('#activities-grid .activity-card', 'data-activity', 'activities', 'activities-validation-msg');
    bindMany('#style-tags-grid .style-chip', 'data-style', 'styles', 'style-validation-msg');

    document.querySelectorAll('#fit-preference-grid .fit-card').forEach(btn => btn.addEventListener('click', () => {
      const f = btn.getAttribute('data-fit');
      PlannerState.fitPreference = PlannerState.fitPreference === f ? '' : f;
      syncPickTiles();
      persistPlannerState();
    }));

    document.querySelectorAll('#step-view-03 .s3-more').forEach(btn => btn.addEventListener('click', () => {
      const open = document.getElementById(btn.getAttribute('data-more')).classList.toggle('show-all');
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = `${open ? 'Fewer' : 'More'} ${btn.getAttribute('data-word')}`;
    }));

    document.querySelectorAll('#colour-mode button').forEach(b => b.addEventListener('click', () => {
      colourMode = b.getAttribute('data-mode');
      renderStep3ColorSwatches();
    }));
    renderStep3ColorSwatches();

    // Any colour can be typed: names, "light mustard", codes, small spelling mistakes
    const input = document.getElementById('color-type-input');
    const preview = document.getElementById('typed-colour-preview');
    const note = document.getElementById('typed-colour-note');
    const say = (msg) => { if (note) { note.textContent = msg; note.hidden = !msg; } };
    const readTyped = () => (input && input.value.trim() && Kit() ? Kit().parse(input.value) : null);
    const addTyped = () => {
      if (!input || !input.value.trim()) return;
      const hit = readTyped();
      if (!hit) { say(`We don't know a colour called "${input.value.trim()}". Try another word, or pick it from a photo.`); return; }
      togglePaletteColor(hit.key, colourMode, true);
      input.value = '';
      preview.style.background = '';
      preview.classList.remove('on');
      say('');
    };
    if (input) {
      input.addEventListener('input', () => {
        const hit = readTyped();
        preview.classList.toggle('on', Boolean(hit));
        preview.style.background = hit ? Kit().toHex(hit.rgb) : '';
        say('');
      });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addTyped(); } });
    }
    const addBtn = document.getElementById('add-typed-color-btn');
    if (addBtn) addBtn.addEventListener('click', addTyped);

    initPhotoColourPicker();
  }

  /* Pick the exact shade from a photo. A magnifier shows the pixels under the finger. */
  function initPhotoColourPicker() {
    const pickBtn = document.getElementById('pick-color-photo-btn');
    const photoInput = document.getElementById('photo-color-input');
    const dialog = document.getElementById('photo-spot-picker');
    const canvas = document.getElementById('color-sample-canvas');
    const loupe = document.getElementById('spot-loupe');
    const dot = document.getElementById('sampled-color-dot');
    const nameEl = document.getElementById('sampled-color-name');
    const loveBtn = document.getElementById('confirm-sampled-love');
    const avoidBtn = document.getElementById('confirm-sampled-avoid');
    if (!pickBtn || !photoInput || !dialog || !canvas) return;
    let picked = null, spot = null;

    const reset = () => {
      picked = null; spot = null;
      loupe.hidden = true;
      dot.style.background = '';
      nameEl.textContent = 'No colour picked yet';
      loveBtn.disabled = avoidBtn.disabled = true;
    };
    pickBtn.addEventListener('click', () => { photoInput.value = ''; photoInput.click(); });
    photoInput.addEventListener('change', () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const s = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)); // enough real pixels to tap on
        canvas.width = Math.round(img.naturalWidth * s);
        canvas.height = Math.round(img.naturalHeight * s);
        canvas.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        reset();
        dialog.showModal();
      };
      img.onerror = () => { URL.revokeObjectURL(url); showToast('We could not open this photo.'); };
      img.src = url;
    });

    const readSpot = (x, y) => {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const x0 = Math.max(0, Math.min(canvas.width - 5, x - 2)), y0 = Math.max(0, Math.min(canvas.height - 5, y - 2));
      const d = ctx.getImageData(x0, y0, 5, 5).data;
      const mid = (k) => { const v = []; for (let i = k; i < 100; i += 4) v.push(d[i]); return v.sort((a, b) => a - b)[12]; }; // middle value: one odd pixel changes nothing
      return [mid(0), mid(1), mid(2)];
    };
    const look = (e) => {
      const box = canvas.getBoundingClientRect();
      const x = Math.max(0, Math.min(canvas.width - 1, Math.floor((e.clientX - box.left) * canvas.width / box.width)));
      const y = Math.max(0, Math.min(canvas.height - 1, Math.floor((e.clientY - box.top) * canvas.height / box.height)));
      const rgb = readSpot(x, y), g = loupe.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.fillStyle = '#fff'; g.fillRect(0, 0, 132, 132);
      g.drawImage(canvas, x - 5, y - 5, 11, 11, 0, 0, 132, 132);
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(60, 60, 12, 12);
      g.strokeStyle = '#1E241E'; g.lineWidth = 1; g.strokeRect(58.500, 58.500, 15, 15);
      loupe.hidden = false;
      const stage = canvas.parentElement.getBoundingClientRect();
      const lx = e.clientX - stage.left, ly = e.clientY - stage.top;
      loupe.style.left = `${Math.max(0, Math.min(stage.width - 100, lx - 50))}px`;
      loupe.style.top = `${ly > 120 ? ly - 118 : ly + 26}px`;
      return { rgb };
    };
    const show = (rgb) => {
      const near = Kit().nearestName(rgb);
      dot.style.background = Kit().toHex(rgb);
      nameEl.textContent = `${near.distance < 0.02 ? '' : 'Closest name: '}${Kit().labelOf(near.name)} · ${Kit().toHex(rgb)}`;
    };
    let down = false;
    canvas.addEventListener('pointerdown', (e) => { down = true; canvas.setPointerCapture(e.pointerId); spot = look(e); show(spot.rgb); });
    canvas.addEventListener('pointermove', (e) => { if (down || e.pointerType === 'mouse') { const s = look(e); if (down) { spot = s; show(s.rgb); } } });
    canvas.addEventListener('pointerup', () => {
      down = false;
      if (!spot) return;
      picked = spot.rgb;
      loveBtn.disabled = avoidBtn.disabled = false;
    });
    canvas.addEventListener('pointerleave', () => { if (!down) loupe.hidden = true; });
    const keep = (type) => {
      if (!picked) return;
      const key = Kit().register(picked);
      togglePaletteColor(key, type, true);
      dialog.close();
      showToast(`${colourLabel(key)} added to the colours you ${type}.`);
      const old = document.getElementById('typed-colour-note');
      if (old) old.textContent = '';
    };
    loveBtn.addEventListener('click', () => keep('love'));
    avoidBtn.addEventListener('click', () => keep('avoid'));
    document.getElementById('spot-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  }

  /**
   * Step 4 — Just in case (Optional checkboxes, nothing preselected)
   */
  function updateJustInCaseVisibility() {
    const womenGroup = document.getElementById('just-in-case-women');
    const menGroup = document.getElementById('just-in-case-men');
    const showWomen = PlannerState.who === 'women' || PlannerState.who === 'neutral' || !PlannerState.who;
    const showMen = PlannerState.who === 'men' || PlannerState.who === 'neutral' || !PlannerState.who;
    if (womenGroup) womenGroup.style.display = showWomen ? 'flex' : 'none';
    if (menGroup) menGroup.style.display = showMen ? 'flex' : 'none';
  }

  // One switch in two places: with or without layering
  function syncLayering() {
    const off = PlannerState.layering === 'off';
    document.querySelectorAll('[data-layering]').forEach(b => {
      const on = (b.getAttribute('data-layering') === 'off') === off;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function setLayering(value) {
    if ((PlannerState.layering || 'on') === value) return;
    PlannerState.layering = value;
    syncLayering();
    persistPlannerState();
    if (PlannerState.currentStep === 7 && activeTripPlan) {
      generateSmartPackingPlan({ skipHistoryPush: true, keepPlace: true });
      showToast(value === 'off' ? 'Outfits without layering. A coat stays only where the weather needs it.' : 'Outfits with layering.');
    }
  }

  function initStep4JustInCase() {
    document.querySelectorAll('[data-layering]').forEach(b => b.addEventListener('click', () => setLayering(b.getAttribute('data-layering'))));
    updateJustInCaseVisibility();
    document.querySelectorAll('.backup-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-backup');
        const idx = PlannerState.backups.indexOf(key);
        const nowChecked = idx === -1;
        if (nowChecked) {
          PlannerState.backups.push(key);
        } else {
          PlannerState.backups.splice(idx, 1);
        }
        btn.classList.toggle('selected', nowChecked);
        btn.setAttribute('aria-checked', String(nowChecked));
        syncSkip();
        persistPlannerState();
      });
    });
  }

  /**
   * Main Event Listeners
   */
  function initEventListeners() {
    const triggers = document.querySelectorAll('.trigger-start-planning');
    triggers.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (btn.closest('#your-model')) openPlannerAtStep(1, {});
        else if (PlannerState.currentStep === 7) newTrip(); // the finished trip stays in My trips
        else openPlanner();
      });
    });

    const continueSavedBtn = document.getElementById('continueSavedTripBtn');
    const deleteSavedBtn = document.getElementById('deleteSavedDataBtn');
    if (continueSavedBtn) {
      continueSavedBtn.addEventListener('click', () => {
        openPlannerAtStep(PlannerState.currentStep || 1, { fromContinueBanner: true });
      });
    }
    const newTripBtn = document.getElementById('newTripBtn'), newTripAfter = document.getElementById('results-new-trip');
    [newTripBtn, newTripAfter].forEach(b => { if (b) b.addEventListener('click', newTrip); });
    if (deleteSavedBtn) {
      deleteSavedBtn.addEventListener('click', async () => {
        if (!window.confirm('Delete everything you saved here: your model, your clothes and your trips?')) return;
        if (window.StorageService) await window.StorageService.clearAll();
        if (window.Account) window.Account.forget();
        if (window.TripGroup) window.TripGroup.forget();
        writeTrips([]);
        resetPlannerStateToFresh();
        updateSavedTripBanner();
        showToast('Your saved data has been deleted.');
      });
    }

    const closeBtns = document.querySelectorAll('.planner-close-trigger');
    closeBtns.forEach(btn => btn.addEventListener('click', () => closePlanner()));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const pModal = document.getElementById('place-preview-modal');
        if (pModal && pModal.classList.contains('open')) {
          if (typeof window.closePlacePreviewModal === 'function') window.closePlacePreviewModal();
          return;
        }
        const wModal = document.getElementById('wardrobe-item-modal');
        if (wModal && wModal.style.display !== 'none') {
          closeWardrobeModal();
          return;
        }
        const overlay = document.getElementById('planner-overlay');
        if (overlay && overlay.classList.contains('active')) {
          closePlanner();
        }
      } else if (e.key === 'Tab') {
        const wModal = document.getElementById('wardrobe-item-modal');
        if (wModal && wModal.style.display !== 'none') {
          trapModalTab(wModal, e);
        } else {
          const pOverlay = document.getElementById('planner-overlay');
          if (pOverlay && pOverlay.classList.contains('active')) trapModalTab(pOverlay, e);
        }
      }
    });

    const wModalOverlay = document.getElementById('wardrobe-item-modal');
    if (wModalOverlay) {
      wModalOverlay.addEventListener('click', (e) => {
        if (e.target === wModalOverlay) closeWardrobeModal();
      });
    }

    const nextBtn = document.getElementById('planner-next-btn');
    const skipBtn = document.getElementById('planner-skip-btn');
    const backBtn = document.getElementById('planner-back-btn');

    if (nextBtn) nextBtn.addEventListener('click', nextStep);
    const closerBtn = document.getElementById('model-closer-btn');
    if (closerBtn) closerBtn.addEventListener('click', () => window.ModelViewer.open(null, PlannerState, closerBtn));
    if (backBtn) backBtn.addEventListener('click', prevStep);
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        if (PlannerState.returnToReviewAfterEdit) {
          PlannerState.returnToReviewAfterEdit = false;
          renderStepView(6);
        } else if (PlannerState.currentStep < 5) {
          renderStepView(PlannerState.currentStep + 1);
        } else {
          renderStepView(6);
        }
      });
    }

    // Step 5 optional budget inputs
    const budCurr = document.getElementById('budget-currency');
    const pieceForm = document.getElementById('wardrobe-item-form');
    if (pieceForm) pieceForm.addEventListener('submit', (e) => e.preventDefault());
    const money = (e) => { const v = Number(e.target.value); if (v < 0 || v > 10000000) e.target.value = v < 0 ? '' : '10000000'; return e.target.value; };
    const budFrom = document.getElementById('budget-from');
    const budTo = document.getElementById('budget-to');
    if (budCurr) budCurr.addEventListener('change', (e) => { PlannerState.budgetCurrency = e.target.value; persistPlannerState(); });
    if (budFrom) budFrom.addEventListener('input', (e) => { PlannerState.budgetFrom = money(e); persistPlannerState(); });
    if (budTo) budTo.addEventListener('input', (e) => { PlannerState.budgetTo = money(e); persistPlannerState(); });

    const keepAll = document.getElementById('keep-all-clothes');
    if (keepAll) keepAll.addEventListener('click', () => {
      const asked = document.getElementById('wardrobe-bulk').classList.contains('needs-answer');
      keepAllClothes();
      if (asked) nextStep(); else showToast('All your clothes are added.');
    });
    const goWithout = document.getElementById('go-without-clothes');
    if (goWithout) goWithout.addEventListener('click', () => nextStep());

    // Wardrobe Modal & Dropzone
    const btnAddManual = document.getElementById('btn-add-wardrobe-manual');
    const modalCloseBtn = document.getElementById('modal-wardrobe-close');
    const modalCancelBtn = document.getElementById('modal-wardrobe-cancel');
    const modalSaveBtn = document.getElementById('modal-wardrobe-save');

    if (btnAddManual) btnAddManual.addEventListener('click', () => openWardrobeModal(null));
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', () => closeWardrobeModal());
    if (modalCancelBtn) modalCancelBtn.addEventListener('click', () => closeWardrobeModal());
    if (modalSaveBtn) modalSaveBtn.addEventListener('click', () => saveWardrobeItem());

    const dropzone = document.getElementById('wardrobe-dropzone');
    const fileInput = document.getElementById('wardrobe-file-input');
    const browseBtn = dropzone ? dropzone.querySelector('.dropzone-browse-btn') : null;

    if (dropzone && fileInput) {
      fileInput.addEventListener('click', (e) => e.stopPropagation());
      dropzone.addEventListener('click', (e) => {
        if (e.target !== fileInput) fileInput.click();
      });
      dropzone.setAttribute('tabindex', '0');
      dropzone.setAttribute('role', 'button');
      dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          fileInput.click();
        }
      });
      if (browseBtn) {
        browseBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          fileInput.click();
        });
      }
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add('dragover');
      });
      dropzone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('dragover');
      });
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          handleWardrobeFiles(e.dataTransfer.files);
        }
      });
      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length) {
          handleWardrobeFiles(e.target.files);
          e.target.value = '';
        }
      });
    }

    const generateBtn = document.getElementById('generate-plan-btn');
    if (generateBtn) generateBtn.addEventListener('click', startSynthesisLoadingSequence);

    const modifyBtn = document.getElementById('modify-plan-btn');
    const printBtn = document.getElementById('print-plan-btn');
    if (modifyBtn) modifyBtn.addEventListener('click', () => goToStep(6));
    if (printBtn) printBtn.addEventListener('click', () => prepareAndPrintPlan());
  }

  function resetPlannerStateToFresh() {
    PlannerState.currentStep = 1;
    PlannerState.plannerOpen = false;
    PlannerState.returnToReviewAfterEdit = false;
    PlannerState.who = '';
    PlannerState.modelChoice = 'women';
    PlannerState.face = 'indian';
    PlannerState.faceSetSkin = false;
    PlannerState.skinToneIndex = -1;
    PlannerState.skinTone = 'medium';
    PlannerState.height = { value: '', unit: 'cm', ft: '', inches: '' };
    PlannerState.heightNotSpecified = false;
    PlannerState.clothingSize = '';
    PlannerState.bodyProportions = '';
    PlannerState.hairType = 'straight';
    PlannerState.hairTouched = false;
    PlannerState.hairLength = 'medium';
    PlannerState.hairStyle = 'open';
    PlannerState.hairColor = 'dark_brown';
    PlannerState.beard = 'none';
    PlannerState.extras = 'none';
    PlannerState.destination = '';
    PlannerState.selectedPlace = null;
    PlannerState.coordinates = null;
    PlannerState.tempUnit = 'C';
    PlannerState.startDate = '';
    PlannerState.endDate = '';
    PlannerState.durationDays = 0;
    PlannerState.durationNights = 0;
    PlannerState.weather = null;
    PlannerState.activities = [];
    PlannerState.styles = [];
    PlannerState.fitPreference = '';
    PlannerState.layering = 'on';
    PlannerState.colorsLove = [];
    PlannerState.colorsAvoid = [];
    PlannerState.customColors = {};
    PlannerState.planSchedule = null;
    PlannerState.washDays = [];
    PlannerState.colorSamplePhoto = null;
    PlannerState.backups = [];
    PlannerState.wardrobeItems = [];
    PlannerState.uploadedFingerprints = [];
    PlannerState.stops = [];
    PlannerState.tripId = '';
    PlannerState.packedTicks = [];
    PlannerState.wardrobeCategories = {};
    PlannerState.budgetCurrency = 'INR';
    PlannerState.budgetFrom = '';
    PlannerState.budgetTo = '';
    syncUIFromState();
    hideWeatherSection();
    updateContinueButtonState();
  }

  let autocompleteDebounceTimer = null;
  let activeAutocompleteIndex = -1;
  let lastSearchResults = [];
  let lastSearchAttribution = '© OpenStreetMap contributors';

  function showPlaceValidation(msg) {
    const el = document.getElementById('place-validation-msg');
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.style.display = 'block';
    } else {
      el.textContent = '';
      el.style.display = 'none';
    }
  }

  function showRegionNotice(place) {
    const el = document.getElementById('place-region-notice');
    if (!el) return;
    if (place && place.isRegion && place.name) {
      el.textContent = `Weather for central ${place.name}. Choose a town for a closer result.`;
      el.style.display = 'block';
    } else {
      el.textContent = '';
      el.style.display = 'none';
    }
  }

  function initDestinationSearch() {
    const destInput = document.getElementById('destination-input');
    const destClearBtn = document.getElementById('destination-clear-btn');
    const autocompleteDropdown = document.getElementById('destination-autocomplete');
    const gpsBtn = document.getElementById('gps-location-btn');
    const quickPickChips = document.querySelectorAll('.quick-pick-chip');
    document.querySelectorAll('[data-expect]').forEach(b => b.addEventListener('click', () => maybeFetchTripWeather(false, { expected: b.dataset.expect })));
    const retryBtn = document.getElementById('s2-weather-retry-btn');

    if (retryBtn) {
      retryBtn.addEventListener('click', () => maybeFetchTripWeather(true));
    }

    if (!destInput) return;

    destInput.value = PlannerState.selectedPlace ? PlannerState.selectedPlace.displayName : (PlannerState.destination || '');
    updateSelectedLocationBadge(PlannerState.selectedPlace ? PlannerState.selectedPlace.displayName : '');
    showRegionNotice(PlannerState.selectedPlace);

    destInput.addEventListener('focus', () => destInput.select()); // typing replaces the old place
    // Live debounced input listener (min 3 chars, 400ms wait)
    destInput.addEventListener('input', (e) => {
      const query = e.target.value;
      PlannerState.destination = query;

      // Clear previously selected place whenever user edits text
      if (!PlannerState.selectedPlace || query.trim() !== PlannerState.selectedPlace.displayName) {
        PlannerState.selectedPlace = null;
        PlannerState.coordinates = null;
        PlannerState.weather = null;
        updateSelectedLocationBadge('');
        showRegionNotice(null);
        hideWeatherSection();
        quickPickChips.forEach(c => c.classList.remove('active'));
      }

      showPlaceValidation('');

      if (destClearBtn) {
        destClearBtn.classList.toggle('visible', query.trim().length > 0);
      }

      clearTimeout(autocompleteDebounceTimer);
      if (query.trim().length < 3) {
        hideAutocomplete();
        return;
      }

      showAutocompleteLoading();

      const targetQuery = query.trim();
      autocompleteDebounceTimer = setTimeout(async () => {
        if (window.WeatherService) {
          const response = await window.WeatherService.searchDestinations(targetQuery);
          if (destInput.value.trim() === targetQuery) {
            renderAutocompleteResponse(response);
          }
        }
      }, 400);
    });

    // Keyboard navigation in autocomplete (Enter NEVER selects unhighlighted/fallback places)
    destInput.addEventListener('keydown', (e) => {
      const dropdownOpen = autocompleteDropdown && autocompleteDropdown.style.display !== 'none';
      const items = dropdownOpen ? autocompleteDropdown.querySelectorAll('.autocomplete-item') : [];

      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault();
        activeAutocompleteIndex = (activeAutocompleteIndex + 1) % items.length;
        highlightAutocompleteItem(items);
      } else if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault();
        activeAutocompleteIndex = (activeAutocompleteIndex - 1 + items.length) % items.length;
        highlightAutocompleteItem(items);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (dropdownOpen && activeAutocompleteIndex >= 0 && lastSearchResults[activeAutocompleteIndex]) {
          const selected = lastSearchResults[activeAutocompleteIndex];
          selectDestination(selected);
          hideAutocomplete();
        } else {
          showPlaceValidation('Please choose a place from the list.');
        }
      } else if (e.key === 'Escape') {
        hideAutocomplete();
      }
    });

    // Clear button
    if (destClearBtn) {
      destClearBtn.addEventListener('click', () => {
        destInput.value = '';
        PlannerState.destination = '';
        PlannerState.selectedPlace = null;
        PlannerState.coordinates = null;
        PlannerState.weather = null;
        destClearBtn.classList.remove('visible');
        updateSelectedLocationBadge('');
        showRegionNotice(null);
        showPlaceValidation('');
        hideAutocomplete();
        hideWeatherSection();
        renderStops();
        updateContinueButtonState();
        persistPlannerState();
        quickPickChips.forEach(c => c.classList.remove('active'));
        destInput.focus();
      });
    }

    // Quick pick chips (never preselected at load; clicking sets exact verified place)
    quickPickChips.forEach(chip => {
      chip.addEventListener('click', () => {
        quickPickChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const destName = chip.getAttribute('data-dest');
        const match = QUICK_DESTINATIONS.find(q => q.name === destName);
        if (match) {
          selectDestination({
            name: match.shortName,
            state: match.state,
            country: match.country,
            isRegion: match.isRegion,
            latitude: match.lat,
            longitude: match.lon,
            displayName: match.name
          });
        }
      });
    });

    if (gpsBtn) {
      gpsBtn.addEventListener('click', handleCurrentLocation);
    }

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.destination-box-wrap')) {
        const typed = destInput.value.trim().toLowerCase(), listOpen = autocompleteDropdown && autocompleteDropdown.style.display !== 'none';
        const exact = !PlannerState.selectedPlace && listOpen && lastSearchResults.find(p => String(p.name).toLowerCase() === typed);
        if (exact) selectDestination(exact); // typed in full, so the first place with that name is meant
        else if (typed && !PlannerState.selectedPlace && listOpen) showPlaceValidation('Tap your place in the list to choose it.');
        hideAutocomplete();
      }
    });
  }

  function showAutocompleteLoading() {
    const dropdown = document.getElementById('destination-autocomplete');
    if (!dropdown) return;
    activeAutocompleteIndex = -1;
    dropdown.innerHTML = `
      <div class="autocomplete-message">
        <svg class="spin-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle>
          <path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round"></path>
        </svg>
        Searching places...
      </div>
    `;
    dropdown.style.display = 'block';
  }

  function renderAutocompleteResponse(response) {
    const dropdown = document.getElementById('destination-autocomplete');
    if (!dropdown) return;

    const status = response && response.status ? response.status : 'empty';
    const results = (response && response.results) || [];
    lastSearchResults = results;
    lastSearchAttribution = (response && response.attribution) || '© OpenStreetMap contributors';
    activeAutocompleteIndex = -1;

    if (status === 'error') {
      dropdown.innerHTML = `
        <div class="autocomplete-message">
          We can't reach the place search. Check your internet, then try again.
        </div>
      `;
      dropdown.style.display = 'block';
      return;
    }

    if (!results.length) {
      dropdown.innerHTML = `
        <div class="autocomplete-message">
          ${status === 'country' ? `${escapeHtml(response.country)} is a whole country. Type a city in it, so the weather is right.` : "We couldn't find this place. Check the spelling or pick a nearby city."}
        </div>
      `;
      dropdown.style.display = 'block';
      return;
    }

    let html = '';
    results.forEach((item, idx) => {
      const region = [item.state, item.country].filter(Boolean).join(', ');
      html += `
        <button type="button" class="autocomplete-item" data-index="${idx}" role="option">
          <div class="autocomplete-main">
            <span class="autocomplete-city">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
              ${escapeHtml(item.name)}
            </span>
            <span class="autocomplete-region">${escapeHtml((item.alsoCalled ? `Also called ${item.alsoCalled} · ` : '') + (region || item.type || ''))}</span>
          </div>
        </button>
      `;
    });

    html += `<div class="autocomplete-credit-footer"><span>${escapeHtml(lastSearchAttribution)}</span></div>`;
    dropdown.innerHTML = html;
    dropdown.style.display = 'block';

    dropdown.querySelectorAll('.autocomplete-item').forEach(itemEl => {
      itemEl.addEventListener('click', () => {
        const idx = parseInt(itemEl.getAttribute('data-index'), 10);
        const item = lastSearchResults[idx];
        if (item) {
          selectDestination(item);
          hideAutocomplete();
        }
      });
    });
  }

  function highlightAutocompleteItem(items) {
    items.forEach((item, idx) => {
      const isSelected = idx === activeAutocompleteIndex;
      item.classList.toggle('active-item', isSelected);
      item.setAttribute('aria-selected', String(isSelected));
      if (isSelected) item.scrollIntoView({ block: 'nearest' });
    });
  }

  function hideAutocomplete() {
    const dropdown = document.getElementById('destination-autocomplete');
    if (dropdown) {
      dropdown.style.display = 'none';
      dropdown.innerHTML = '';
    }
    activeAutocompleteIndex = -1;
  }

  function selectDestination(placeObj) {
    if (!placeObj || placeObj.latitude == null || placeObj.longitude == null) return;

    PlannerState.selectedPlace = {
      name: placeObj.name || placeObj.displayName,
      state: placeObj.state || '',
      country: placeObj.country || '',
      isRegion: Boolean(placeObj.isRegion),
      displayName: placeObj.displayName || placeObj.name,
      latitude: Number(placeObj.latitude),
      longitude: Number(placeObj.longitude)
    };
    PlannerState.destination = PlannerState.selectedPlace.displayName;
    PlannerState.coordinates = {
      lat: PlannerState.selectedPlace.latitude,
      lon: PlannerState.selectedPlace.longitude
    };

    const destInput = document.getElementById('destination-input');
    const destClearBtn = document.getElementById('destination-clear-btn');
    if (destInput) destInput.value = PlannerState.destination;
    if (destClearBtn) destClearBtn.classList.add('visible');

    showPlaceValidation('');
    updateSelectedLocationBadge(PlannerState.destination);
    showRegionNotice(PlannerState.selectedPlace);
    persistPlannerState();
    updateContinueButtonState();
    maybeFetchTripWeather(false);
  }

  function updateSelectedLocationBadge(destName) {
    const badge = document.getElementById('selected-location-badge');
    if (!badge) return;
    if (destName && destName.trim().length > 0) {
      badge.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
          <circle cx="12" cy="10" r="3"></circle>
        </svg>
        ${escapeHtml(destName)}
      `;
      badge.classList.add('visible');
    } else {
      badge.classList.remove('visible');
    }
  }

  async function handleCurrentLocation() {
    const gpsBtn = document.getElementById('gps-location-btn');
    const originalText = gpsBtn ? gpsBtn.innerHTML : '';
    if (gpsBtn) {
      gpsBtn.innerHTML = 'Detecting location...';
      gpsBtn.disabled = true;
    }

    if (!navigator.geolocation) {
      showPlaceValidation('Geolocation is not supported by your browser.');
      if (gpsBtn) {
        gpsBtn.innerHTML = originalText;
        gpsBtn.disabled = false;
      }
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          if (window.WeatherService) {
            const rev = await window.WeatherService.reverseGeocode(lat, lon);
            selectDestination(rev);
            showToast(`Location detected: ${rev.displayName}`);
          }
        } catch (err) {
          showPlaceValidation('We found you, but could not name the place. Please type it instead.');
        } finally {
          if (gpsBtn) {
            gpsBtn.innerHTML = originalText;
            gpsBtn.disabled = false;
          }
        }
      },
      () => {
        showPlaceValidation('Could not detect your location. Please search and pick a place.');
        if (gpsBtn) {
          gpsBtn.innerHTML = originalText;
          gpsBtn.disabled = false;
        }
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  }

  function initWeatherUnitToggle() {
    const buttons = document.querySelectorAll('.temp-unit-btn');
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const unit = btn.getAttribute('data-unit') === 'F' ? 'F' : 'C';
        PlannerState.tempUnit = unit;
        buttons.forEach(b => {
          const active = b.getAttribute('data-unit') === unit;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        if (PlannerState.weather && !PlannerState.weather.error) {
          renderUnifiedWeather(PlannerState.weather);
        }
      });
    });
  }

  function hideWeatherSection() {
    const section = document.getElementById('trip-weather-section');
    if (section) section.style.display = 'none';
  }

  /* ---------- Up to three places in one trip ---------- */
  function liveStops() {
    return (PlannerState.stops || []).filter(s => s && s.place && s.from && s.from > PlannerState.startDate && s.from <= PlannerState.endDate).sort((a, b) => (a.from < b.from ? -1 : 1));
  }

  async function weatherForAllPlaces(forceRefresh) {
    const WS = window.WeatherService, main = await WS.fetchTripWeather(PlannerState.coordinates.lat, PlannerState.coordinates.lon, PlannerState.startDate, PlannerState.endDate, { forceRefresh });
    const stops = liveStops();
    if (!stops.length || !main || main.error) return main;
    const firstName = PlannerState.selectedPlace.name;
    const days = main.dailyForecasts.map(d => Object.assign({}, d, { placeName: firstName, country: PlannerState.selectedPlace.country }));
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i], end = stops[i + 1] ? WS.addDaysYMD(stops[i + 1].from, -1) : PlannerState.endDate;
      const w = await WS.fetchTripWeather(s.place.latitude, s.place.longitude, s.from, end, { forceRefresh });
      if (!w || w.error) return { error: true, message: `We couldn't get the weather for ${s.place.name}. Try again.` };
      w.dailyForecasts.forEach(f => {
        const at = days.findIndex(d => d.date === f.date);
        if (at >= 0) days[at] = Object.assign({}, f, { dayNumber: at + 1, placeName: s.place.name, country: s.place.country });
      });
    }
    const all = WS.buildUnifiedWeatherPayload(days, days.some(d => d.sourceType === 'forecast'), days.some(d => d.sourceType === 'historical'));
    return Object.assign({}, main, all, { sourceNote: main.sourceNote, updatedText: main.updatedText, source: main.source });
  }

  function tripPlacesText() {
    return [PlannerState.destination].concat(liveStops().map(s => s.place.name)).filter(Boolean).join(', then ');
  }

  function renderStops() {
    const box = document.getElementById('trip-stops');
    if (!box) return;
    const ready = PlannerState.selectedPlace && PlannerState.startDate && PlannerState.endDate && PlannerState.startDate !== PlannerState.endDate;
    box.hidden = !ready;
    if (!ready) return;
    const WS = window.WeatherService, stops = PlannerState.stops = (PlannerState.stops || []);
    const dates = WS.enumerateTripDates(PlannerState.startDate, PlannerState.endDate).slice(1);
    stops.forEach(s => { if (!dates.includes(s.from)) s.from = s.from < dates[0] ? dates[0] : dates[dates.length - 1]; }); // the trip dates moved
    box.innerHTML = stops.map((s, i) => `
      <div class="stop-row" data-stop="${i}">
        <div class="stop-search">
          <input type="text" class="stop-input" value="${escapeHtml(s.place ? s.place.name : '')}" placeholder="Next place" autocomplete="off" aria-label="Place ${i + 2}">
          <div class="stop-results" hidden></div>
        </div>
        <label>from <select class="stop-from" aria-label="Day you reach place ${i + 2}">${dates.map(d => `<option value="${d}"${d === s.from ? ' selected' : ''}>${escapeHtml(WS.formatShortDate(d))}</option>`).join('')}</select></label>
        <button type="button" class="stop-x" aria-label="Remove this place">×</button>
      </div>`).join('') + (stops.length < 2 ? `<button type="button" class="s3-more" id="add-stop-btn">+ Add another place</button>` : '');
    const add = document.getElementById('add-stop-btn');
    if (add) add.onclick = () => {
      const used = stops.map(s => s.from), free = dates.filter(d => !used.includes(d));
      stops.push({ place: null, from: free[Math.floor(free.length / 2)] || dates[dates.length - 1] });
      renderStops();
      const last = box.querySelectorAll('.stop-input');
      if (last.length) last[last.length - 1].focus();
    };
    box.querySelectorAll('.stop-row').forEach(row => {
      const s = stops[Number(row.dataset.stop)], input = row.querySelector('input'), list = row.querySelector('.stop-results');
      let wait = null;
      const changed = () => { persistPlannerState(); PlannerState.weather = null; updateContinueButtonState(); maybeFetchTripWeather(false); };
      input.addEventListener('input', () => {
        clearTimeout(wait);
        const q = input.value.trim();
        s.place = null;
        if (q.length < 3) { list.hidden = true; return; }
        wait = setTimeout(async () => {
          const res = await WS.searchDestinations(q);
          if (input.value.trim() !== q) return;
          const found = (res && res.results) || [];
          list.innerHTML = found.length ? found.slice(0, 5).map((p, k) => `<button type="button" data-k="${k}">${escapeHtml(p.name)}<small>${escapeHtml([p.state, p.country].filter(Boolean).join(', '))}</small></button>`).join('')
            : `<p>${res && res.status === 'error' ? "We can't reach the place search. Check your internet." : 'No place found. Check the spelling.'}</p>`;
          list.hidden = false;
          list.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
            const p = found[Number(b.dataset.k)];
            s.place = { name: p.name, state: p.state || '', country: p.country || '', latitude: Number(p.latitude), longitude: Number(p.longitude) };
            renderStops();
            changed();
          }));
        }, 400);
      });
      row.querySelector('select').addEventListener('change', (e) => { s.from = e.target.value; if (s.place) changed(); });
      row.querySelector('.stop-x').addEventListener('click', () => { const had = s.place; stops.splice(stops.indexOf(s), 1); renderStops(); if (had) changed(); else persistPlannerState(); });
    });
  }

  async function maybeFetchTripWeather(forceRefresh = false, opts = {}) {
    if (!opts || !opts.fromStops) renderStops();
    const keepExisting = Boolean(opts && opts.keepExistingWhileRefreshing && PlannerState.weather && !PlannerState.weather.error);
    if (!PlannerState.selectedPlace || !PlannerState.coordinates || !PlannerState.startDate || !PlannerState.endDate) {
      hideWeatherSection();
      return;
    }

    const totalDays = window.WeatherService.countInclusiveDays(PlannerState.startDate, PlannerState.endDate);
    if (totalDays < 1 || totalDays > 30) {
      hideWeatherSection();
      return;
    }

    const section = document.getElementById('trip-weather-section');
    const card = document.getElementById('step2-weather-card');
    const errorBox = document.getElementById('s2-weather-error');
    const bodyBox = document.getElementById('s2-weather-body');

    if (section) section.style.display = 'block';
    if (!keepExisting) {
      if (card) card.classList.add('weather-loading-shimmer');
      if (errorBox) errorBox.style.display = 'none';
      if (bodyBox) bodyBox.style.display = 'none';
      PlannerState.isWeatherLoading = true;
    }

    const weatherData = opts.expected ? window.WeatherService.weatherFromChoice(opts.expected, PlannerState.startDate, PlannerState.endDate) : await weatherForAllPlaces(forceRefresh);
    PlannerState.isWeatherLoading = false;
    if (card) card.classList.remove('weather-loading-shimmer');

    if (!weatherData || weatherData.error) {
      PlannerState.weather = null;
      persistPlannerState();
      updateContinueButtonState();
      if (bodyBox) bodyBox.style.display = 'none';
      if (errorBox) {
        const msgEl = document.getElementById('s2-weather-error-text');
        if (msgEl) msgEl.textContent = (weatherData && weatherData.message) || "We couldn't get the weather. Try again.";
        errorBox.style.display = 'flex';
        if (PlannerState.currentStep === 2) errorBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      return;
    }

    PlannerState.weather = weatherData;
    persistPlannerState();
    updateContinueButtonState();
    renderUnifiedWeather(weatherData);
  }

  // One-piece clothes look alike in a photo, so these are asked about more widely
  const WHOLE_NAMES = ['Dress', 'Jumpsuit', 'Kurta', 'Kurti', 'Lehenga', 'Saree', 'Sherwani', 'Coat'];

  // What the weather is based on, with one link to who made it
  function sourceHtml(w) {
    const s = w.source === undefined ? { name: 'Open-Meteo', url: 'https://open-meteo.com/' } : w.source; // trips saved before there was a backup
    return escapeHtml(String(w.sourceNote || '').replace(/^Source: Open-Meteo, /, '')) + (s ? ` · From <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="weather-source-link">${escapeHtml(s.name)}</a>` : '');
  }

  // What a forecast can and cannot promise, in plain words
  function cautionHtml(w) {
    if (w.source === null) return ''; // they chose this weather themselves
    const name = escapeHtml((w.source || { name: 'Open-Meteo' }).name), day = w.estimatedFrom ? escapeHtml(window.WeatherService.formatShortDate(w.estimatedFrom)) : '';
    const reach = day ? `<p><strong>No forecast is available from ${day}.</strong> Forecasts do not reach that far yet, so those days show an estimate based on the last days of the forecast. Check again closer to your trip.</p>` : '';
    const what = w.hasForecast ? `This is an approximate forecast from ${name}, not a guarantee.` : `This is the usual weather of past years from ${name}, not a forecast.`;
    return `${reach}<p><strong>Please note:</strong> ${what} Weather can change, so a day marked rainy may stay dry and a dry day may turn wet. Check the latest forecast before you leave. FashionTravelAI does not make the forecast and is not responsible if the weather is different.</p>`;
  }

  function renderUnifiedWeather(weatherData) {
    const WS = window.WeatherService;
    if (!WS || !weatherData || weatherData.error) return;

    const unit = PlannerState.tempUnit || 'C';
    const section = document.getElementById('trip-weather-section');
    const errorBox = document.getElementById('s2-weather-error');
    const bodyBox = document.getElementById('s2-weather-body');

    if (section) {
      const firstLook = section.style.display === 'none';
      section.style.display = 'block';
      // The weather sits below the calendar, so bring it into view once it arrives
      if (firstLook && PlannerState.currentStep === 2) setTimeout(() => section.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
    }
    if (errorBox) errorBox.style.display = 'none';
    if (bodyBox) bodyBox.style.display = 'block';

    const nameEl = document.getElementById('s2-weather-dest-name');
    const datesEl = document.getElementById('s2-weather-dates');
    const badgeEl = document.getElementById('s2-weather-status-badge');
    const iconEl = document.getElementById('s2-weather-icon');
    const summaryEl = document.getElementById('s2-weather-summary');
    const prepEl = document.getElementById('s2-weather-prep');
    const feelsEl = document.getElementById('s2-weather-feels');
    const humEl = document.getElementById('s2-weather-humidity');
    const windEl = document.getElementById('s2-weather-wind');
    const rainCountEl = document.getElementById('s2-weather-rain-count');
    const dailyRowEl = document.getElementById('s2-weather-daily-row');
    const sourceTextEl = document.getElementById('s2-weather-source-text');

    if (nameEl) nameEl.textContent = tripPlacesText();
    if (datesEl) {
      datesEl.textContent = `${WS.formatShortDate(PlannerState.startDate)} to ${WS.formatShortDate(PlannerState.endDate)} (${weatherData.totalDays} ${weatherData.totalDays === 1 ? 'day' : 'days'})`;
    }
    if (badgeEl) {
      badgeEl.className = `weather-status-badge ${weatherData.hasForecast && !weatherData.hasHistorical ? 'live' : 'estimate'}`;
      badgeEl.textContent = weatherData.statusLabel;
    }
    if (iconEl) iconEl.innerHTML = weatherData.iconSvg || '';

    const rangeText = WS.formatTempRange(weatherData.lowRangeC, weatherData.highRangeC, unit);
    if (summaryEl) summaryEl.textContent = `${rangeText}, ${weatherData.rainSummary}`;
    if (prepEl) prepEl.textContent = weatherData.prepLine || '';
    if (feelsEl) feelsEl.textContent = WS.formatTempValue(weatherData.feelsLikeC, unit);
    if (humEl) humEl.textContent = weatherData.avgHumidity !== null ? `${weatherData.avgHumidity}%` : 'Not available';
    if (windEl) windEl.textContent = weatherData.maxWindKmh !== null ? `${weatherData.maxWindKmh} km/h` : 'Not available';
    if (rainCountEl) {
      if (weatherData.snowDaysCount > 0) {
        rainCountEl.textContent = weatherData.totalDays === 1 ? 'Snow likely' : `Snow on ${weatherData.snowDaysCount} of ${weatherData.totalDays} days`;
      } else if (weatherData.rainyDaysCount > 0) {
        rainCountEl.textContent = weatherData.totalDays === 1 ? 'Rain likely' : `Rain on ${weatherData.rainyDaysCount} of ${weatherData.totalDays} days`;
      } else if (weatherData.possibleRainDaysCount > 0) {
        rainCountEl.textContent = weatherData.totalDays === 1 ? 'Rain possible' : `Rain possible on ${weatherData.possibleRainDaysCount} of ${weatherData.totalDays} days`;
      } else {
        rainCountEl.textContent = 'Mostly dry';
      }
    }

    if (dailyRowEl) {
      dailyRowEl.innerHTML = weatherData.dailyForecasts.map(day => {
        const hi = WS.formatTempShort(day.maxTempC, unit);
        const lo = WS.formatTempShort(day.minTempC, unit);
        const rainText = day.sourceType === 'forecast'
          ? (day.rainProb !== null ? `${day.rainProb}% rain${day.rainLikely ? `, ${String(day.rainWords || '').toLowerCase()}` : ''}` : (day.rainWords || 'Not available'))
          : day.summaryPhrase;
        return `
          <div class="mini-day-card">
            <span class="mini-day-name">${escapeHtml(day.dayName)}</span>
            <span class="mini-day-date">${escapeHtml(day.monthDay)}</span>
            ${day.placeName ? `<span class="mini-day-place">${escapeHtml(day.placeName)}</span>` : ''}
            <div class="mini-day-icon">${day.iconSvg}</div>
            <div class="mini-day-temp">${hi}<span class="mini-day-min">${lo}</span></div>
            <div class="mini-day-rain">${escapeHtml(rainText)}</div>
            <div class="mini-day-source">${escapeHtml(day.sourceLabel)}</div>
          </div>
        `;
      }).join('');
    }

    if (sourceTextEl) {
      sourceTextEl.innerHTML = sourceHtml(weatherData);
      document.getElementById('s2-weather-caution').innerHTML = cautionHtml(weatherData);
    }
  }

  /**
   * Guess attributes from garment filename
   */
  const NAME_GROUPS = [
    ['Tops', ['T-shirt', 'Shirt', 'Blouse', 'Crop top', 'Off-shoulder top', 'Sweater', 'Hoodie', 'Saree blouse']],
    ['Bottoms', ['Jeans', 'Trousers', 'Track pants', 'Palazzo', 'Leggings', 'Shorts', 'Skirt', 'Salwar']],
    ['Full outfits', ['Dress', 'Jumpsuit', 'Saree', 'Kurta', 'Kurti', 'Lehenga', 'Sherwani']],
    ['Jackets and coats', ['Jacket', 'Waterproof jacket', 'Blazer', 'Coat']],
    ['Shoes', ['Shoes', 'Waterproof shoes', 'Boots', 'Sandals', 'Heels']],
    ['Extras', ['Bag', 'Scarf', 'Hat', 'Sunglasses', 'Dupatta', 'Other']]
  ];
  const WOMEN_NAMES = new Set(['Blouse', 'Crop top', 'Off-shoulder top', 'Saree blouse', 'Palazzo', 'Leggings', 'Skirt', 'Salwar', 'Dress', 'Jumpsuit', 'Saree', 'Kurti', 'Lehenga', 'Heels', 'Dupatta']);
  const MEN_NAMES = new Set(['Sherwani']);

  function garmentNameAllowed(name) {
    if (PlannerState.who === 'men') return !WOMEN_NAMES.has(name);
    if (PlannerState.who === 'women') return !MEN_NAMES.has(name);
    return true;
  }

  function buildNameOptions(selected) {
    const known = new Set((window.WardrobeVision && window.WardrobeVision.GARMENT_NAMES) || []);
    return NAME_GROUPS.map(([label, names]) => {
      const opts = names.filter(n => (known.has(n) && garmentNameAllowed(n)) || n === selected)
        .map(n => `<option value="${escapeHtml(n)}"${n === selected ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('');
      return opts ? `<optgroup label="${label}">${opts}</optgroup>` : '';
    }).join('');
  }

  // Colours for a garment: the everyday list, plus the one it already has
  function colourOptions(selected) {
    const Kit = window.ColorKit;
    const names = Kit ? Kit.clothesNames().map(n => Kit.slug(n)) : PALETTE_18.map(c => c.key);
    if (selected && !names.includes(selected)) names.unshift(selected);
    return names.map(k => `<option value="${escapeHtml(k)}"${k === selected ? ' selected' : ''}>${escapeHtml(colourLabel(k))}</option>`).join('');
  }

  function populateWardrobeModalSelects() {
    const WV = window.WardrobeVision;
    if (!WV) return;
    const nameSel = document.getElementById('modal-item-name');
    const colorSel = document.getElementById('modal-item-color');

    if (nameSel) nameSel.innerHTML = buildNameOptions(nameSel.value || '');
    if (nameSel && !nameSel.dataset.bound) {
      nameSel.dataset.bound = '1';
      nameSel.addEventListener('change', () => {
        const customInput = document.getElementById('modal-item-custom-name');
        if (customInput) customInput.style.display = nameSel.value === 'Other' ? 'block' : 'none';
      });
    }
    if (colorSel) colorSel.innerHTML = colourOptions('');
    drawModalColours();
  }

  // Colours as circles to tap. The full list opens with "More colours".
  function drawModalColours() {
    const box = document.getElementById('modal-colour-dots'), sel = document.getElementById('modal-item-color');
    if (!box || !sel) return;
    const main = PALETTE_18.map(c => c.key), now = sel.value;
    const keys = main.includes(now) ? main : [now].concat(main);
    box.innerHTML = keys.map(k => `<button type="button" class="s3-dot${k === now ? ' is-love' : ''}" data-key="${escapeHtml(k)}" style="--c: ${getSwatchHex(k)}" aria-label="${escapeHtml(colourLabel(k))}" title="${escapeHtml(colourLabel(k))}"></button>`).join('');
    box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { sel.value = b.getAttribute('data-key'); drawModalColours(); }));
    const say = document.getElementById('modal-colour-name');
    if (say) say.textContent = colourLabel(now);
    if (!sel.dataset.dots) { sel.dataset.dots = '1'; sel.addEventListener('change', drawModalColours); }
    document.querySelectorAll('#modal-pattern-pills .compact-pill-btn').forEach(b => { b.onclick = () => { document.querySelectorAll('#modal-pattern-pills .compact-pill-btn').forEach(o => o.classList.toggle('selected', o === b)); }; });
  }

  function setModalWarmth(warmthWord) {
    const val = ['light', 'medium', 'warm'].includes(warmthWord) ? warmthWord : 'medium';
    document.querySelectorAll('#modal-warmth-pills .compact-pill-btn').forEach(btn => {
      btn.classList.toggle('selected', btn.getAttribute('data-warmth') === val);
    });
  }

  function getModalWarmth() {
    const sel = document.querySelector('#modal-warmth-pills .compact-pill-btn.selected');
    return sel ? sel.getAttribute('data-warmth') : 'medium';
  }

  let modalLastFocus = null;

  function trapModalTab(container, e) {
    const focusables = Array.from(container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.offsetParent !== null);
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

  function openWardrobeModal(item) {
    const modal = document.getElementById('wardrobe-item-modal');
    if (!modal) return;
    modalLastFocus = document.activeElement;
    populateWardrobeModalSelects();

    // Ensure modal warmth pill listeners are bound cleanly
    document.querySelectorAll('#modal-warmth-pills .compact-pill-btn').forEach(btn => {
      btn.onclick = () => setModalWarmth(btn.getAttribute('data-warmth'));
    });

    const idInput = document.getElementById('modal-item-id');
    const photoInput = document.getElementById('modal-photo-url');
    const nameSel = document.getElementById('modal-item-name');
    const customInput = document.getElementById('modal-item-custom-name');
    const colorSel = document.getElementById('modal-item-color');
    const titleEl = document.getElementById('modal-wardrobe-title');

    if (item) {
      if (titleEl) titleEl.textContent = 'Edit item';
      if (idInput) idInput.value = item.id || '';
      if (photoInput) photoInput.value = item.photoUrl || '';
      const WV = window.WardrobeVision;
      const inList = WV && WV.GARMENT_NAMES.includes(item.name);
      if (nameSel) nameSel.value = inList ? item.name : 'Other';
      if (customInput) {
        customInput.value = inList ? '' : (item.name || '');
        customInput.style.display = inList ? 'none' : 'block';
      }
      if (colorSel) { colorSel.innerHTML = colourOptions(item.color || 'beige'); colorSel.value = item.color || 'beige'; }
      setModalWarmth(item.warmthWord || (item.warmth >= 4 ? 'warm' : (item.warmth === 1 ? 'light' : 'medium')));
    } else {
      if (titleEl) titleEl.textContent = 'Add without a photo';
      if (idInput) idInput.value = '';
      if (photoInput) photoInput.value = '';
      if (nameSel) nameSel.value = 'T-shirt';
      if (customInput) { customInput.value = ''; customInput.style.display = 'none'; }
      if (colorSel) { const c = 'white'; colorSel.innerHTML = colourOptions(c); colorSel.value = c; }
      setModalWarmth('medium');
    }

    const wantPattern = (item && item.pattern) || 'plain';
    document.querySelectorAll('#modal-pattern-pills .compact-pill-btn').forEach(b => b.classList.toggle('selected', b.getAttribute('data-pattern') === wantPattern));
    drawModalColours();
    modal.style.display = 'flex';
    if (window.history && typeof window.history.pushState === 'function') {
      window.history.pushState({ fashionTravelPlanner: true, step: PlannerState.currentStep || 5, modal: 'wardrobe' }, '');
    }
    const closeFocusBtn = document.getElementById('modal-wardrobe-close') || nameSel;
    if (closeFocusBtn) closeFocusBtn.focus();
  }

  function closeWardrobeModal(fromPopState = false) {
    const modal = document.getElementById('wardrobe-item-modal');
    if (!modal || modal.style.display === 'none') return;
    modal.style.display = 'none';
    if (modalLastFocus && typeof modalLastFocus.focus === 'function') {
      modalLastFocus.focus();
    }
    if (!fromPopState && window.history && window.history.state && window.history.state.modal === 'wardrobe') {
      window.history.back();
    }
  }

  // Stripes, checks, flowers and dots drawn on a small garment shape, so the model wears the pattern too
  function patternPicture(kind, colour, isBottom) {
    const c = document.createElement('canvas'); c.width = 300; c.height = 360;
    const x = c.getContext('2d');
    x.beginPath();
    if (isBottom) { x.moveTo(80, 15); x.lineTo(220, 15); x.lineTo(250, 345); x.lineTo(165, 345); x.lineTo(150, 130); x.lineTo(135, 345); x.lineTo(50, 345); }
    else { x.moveTo(95, 20); x.lineTo(205, 20); x.lineTo(285, 95); x.lineTo(240, 135); x.lineTo(228, 120); x.lineTo(228, 340); x.lineTo(72, 340); x.lineTo(72, 120); x.lineTo(60, 135); x.lineTo(15, 95); }
    x.closePath(); x.clip();
    x.fillStyle = colour; x.fillRect(0, 0, 300, 360);
    const rgb = colour.replace('#', '').match(/../g).map(v => parseInt(v, 16)), light = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 > 150;
    const ink = light ? '#38445E' : '#FBF6EC';
    x.fillStyle = ink; x.strokeStyle = ink;
    if (kind === 'stripes') for (let y = 8; y < 360; y += 30) x.fillRect(0, y, 300, 11);
    if (kind === 'checks') { x.globalAlpha = 0.55; for (let y = 6; y < 360; y += 34) x.fillRect(0, y, 300, 13); for (let k = 6; k < 300; k += 34) x.fillRect(k, 0, 13, 360); }
    if (kind === 'dots') for (let y = 12; y < 360; y += 28) for (let k = (y / 28 | 0) % 2 ? 12 : 26; k < 300; k += 28) { x.beginPath(); x.arc(k, y, 6, 0, 7); x.fill(); }
    if (kind === 'floral') for (let y = 22, r = 0; y < 360; y += 46, r++) for (let k = r % 2 ? 24 : 48; k < 300; k += 50) {
      x.fillStyle = light ? '#C4486A' : '#F3B7C4';
      for (let a = 0; a < 5; a++) { x.beginPath(); x.arc(k + Math.cos(a * 1.257) * 8, y + Math.sin(a * 1.257) * 8, 7, 0, 7); x.fill(); }
      x.fillStyle = '#E9B94A'; x.beginPath(); x.arc(k, y, 5, 0, 7); x.fill();
      x.fillStyle = light ? '#5E8A5A' : '#A9CFA0'; x.beginPath(); x.ellipse(k + 17, y + 15, 9, 4, 0.8, 0, 7); x.fill();
    }
    return c.toDataURL('image/png');
  }

  function saveWardrobeItem() {
    const WV = window.WardrobeVision;
    const nameSel = document.getElementById('modal-item-name');
    const customInput = document.getElementById('modal-item-custom-name');
    let chosenName = nameSel ? nameSel.value : 'T-shirt';
    if (chosenName === 'Other' && customInput && customInput.value.trim()) {
      chosenName = customInput.value.trim();
    }

    const idInput = document.getElementById('modal-item-id');
    const photoInput = document.getElementById('modal-photo-url');
    const colorSel = document.getElementById('modal-item-color');
    const warmthWord = getModalWarmth();
    const colorKey = colorSel ? colorSel.value : 'white';
    const patternBtn = document.querySelector('#modal-pattern-pills .selected'), pattern = patternBtn ? patternBtn.getAttribute('data-pattern') : 'plain';

    const attrs = WV ? WV.inferCategoryAndAttributes(chosenName, warmthWord) : {
      name: chosenName, subCategory: chosenName.toLowerCase(), category: 'top', warmth: 2, material: 'cotton'
    };

    const itemId = (idInput && idInput.value) ? idInput.value : ('witem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7));
    const existingIdx = (PlannerState.wardrobeItems || []).findIndex(i => i.id === itemId);
    const existing = existingIdx >= 0 ? PlannerState.wardrobeItems[existingIdx] : null;
    let photoUrl = (photoInput && photoInput.value) ? photoInput.value : (existing ? existing.photoUrl : null);
    if (pattern !== 'plain') photoUrl = patternPicture(pattern, getSwatchHex(colorKey), attrs.category === 'bottom');
    else if (existing && existing.pattern && existing.pattern !== 'plain') photoUrl = null;

    const itemObj = {
      id: itemId,
      name: attrs.name,
      category: attrs.category,
      subCategory: attrs.subCategory,
      color: colorKey,
      warmthWord: warmthWord,
      warmth: attrs.warmth,
      material: attrs.material,
      photoUrl: photoUrl || null,
      pattern,
      reader: 2,
      fps: existing && existing.fps ? existing.fps : [],
      setPhotos: existing && existing.setPhotos && existing.name === attrs.name ? existing.setPhotos : null,
      cut: existing && existing.cut ? existing.cut : 'fits',
      rgb: existing && existing.color === colorKey ? existing.rgb || null : null,
      isUserOwned: true,
      confirmed: true
    };

    if (existingIdx >= 0) {
      PlannerState.wardrobeItems[existingIdx] = itemObj;
    } else {
      PlannerState.wardrobeItems.push(itemObj);
    }

    closeWardrobeModal();
    syncWardrobeState();
    persistPlannerState();
  }

  function deleteWardrobeItem(id) {
    PlannerState.wardrobeItems = (PlannerState.wardrobeItems || []).filter(i => i.id !== id);
    if (window.StorageService && window.StorageService.deletePhotoBlob) {
      window.StorageService.deletePhotoBlob(`wardrobe_${id}`);
    }
    syncWardrobeState();
    persistPlannerState();
  }

  function showUploadMessage(msg, type = 'info') {
    const box = document.getElementById('wardrobe-upload-msg');
    if (!box) return;
    if (!msg) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    box.className = `wardrobe-upload-msg ${type}`;
    box.textContent = msg;
    box.style.display = 'block';
  }

  function setUploadStatus(text) {
    const st = document.getElementById('wardrobe-upload-status');
    if (!st) return;
    if (!text) {
      st.style.display = 'none';
      st.textContent = '';
    } else {
      st.style.display = 'block';
      st.textContent = text;
    }
  }

  const CARDS_AT_ONCE = 12;
  let cardsShown = CARDS_AT_ONCE;
  const itemById = (id) => (PlannerState.wardrobeItems || []).find(x => x.id === id);
  const oneColour = (rgb, key) => (rgb ? `rgb(${rgb.join(',')})` : getSwatchHex(key));
  const itemColour = (it) => (it.color2 ? `linear-gradient(135deg, ${oneColour(it.rgb, it.color)} 50%, ${oneColour(it.rgb2, it.color2)} 50%)` : oneColour(it.rgb, it.color));
  const itemColourName = (it) => (it.color2 ? `${colourLabel(it.color)} and ${colourLabel(it.color2).toLowerCase()}` : colourLabel(it.color));
  const isWaiting = (it) => it.confirmed === false;
  const FITTED = ['top', 'bottom', 'full', 'outerwear'];

  // Lists are filled only when opened: 77 cards used to build thousands of hidden choices
  function wardrobeCardHtml(it) {
    const id = escapeHtml(it.id);
    return `
      <article class="wear-card${isWaiting(it) ? ' is-waiting' : ''}" data-id="${id}">
        <div class="wear-photo">${it.photoUrl
          ? `<img src="${it.photoUrl}" alt="${escapeHtml(it.name)}" loading="lazy" decoding="async">`
          : `<span class="wear-blank" style="background: ${itemColour(it)};"></span>`}
          ${it.setPhotos ? '<span class="wear-set">Complete set</span>' : ''}
          <button type="button" class="wear-x" data-do="delete" aria-label="Remove this ${escapeHtml(it.name)}">×</button>
        </div>
        <div class="wear-info">
          <select class="wear-name" data-pick="name" aria-label="What is it?"><option>${escapeHtml(it.name)}</option></select>
          <label class="wear-colour"><i style="background: ${itemColour(it)};"></i>
            <select data-pick="color" aria-label="Colour"><option value="${escapeHtml(it.color)}">${escapeHtml(itemColourName(it))}</option></select>
          </label>
          ${(it.guesses || []).length && isWaiting(it) ? `<div class="wear-guess"><span>We are not sure about this one. If the name is wrong, tap the right one:</span>${it.guesses.map(g => `<button type="button" data-do="guess" data-name="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}</div>` : ''}
          ${it.hidden ? `<p class="wear-hidden">${HIDDEN_WORDS[it.hidden] || ''}</p>` : ''}
          <div class="wear-foot">
            ${FITTED.includes(it.category) && !['saree', 'lehenga', 'sherwani'].includes(it.subCategory) ? `<button type="button" class="wear-baggy${it.cut === 'baggy' ? ' on' : ''}" data-do="baggy" aria-pressed="${it.cut === 'baggy'}">Baggy</button>` : '<span></span>'}
            ${isWaiting(it) ? '<button type="button" class="wear-keep" data-do="keep">Looks right</button>' : '<span class="wear-kept">✓ Added</span>'}
          </div>
        </div>
      </article>`;
  }

  function redrawCard(id) {
    const grid = document.getElementById('wardrobe-items-grid'), it = itemById(id);
    const card = grid && Array.from(grid.children).find(c => c.getAttribute('data-id') === id);
    if (!card) return;
    if (!it) card.remove(); else card.outerHTML = wardrobeCardHtml(it);
  }

  function renameItem(it, name) {
    const WV = window.WardrobeVision;
    const attrs = WV.inferCategoryAndAttributes(name, WV.usualWarmth(name));
    Object.assign(it, { name: attrs.name, category: attrs.category, subCategory: attrs.subCategory, material: attrs.material, warmth: attrs.warmth, warmthWord: WV.usualWarmth(name), guesses: [] });
    if (!['Lehenga', 'Saree'].includes(attrs.name)) it.setPhotos = null;
  }

  function keepAllClothes() {
    (PlannerState.wardrobeItems || []).forEach(it => { it.confirmed = true; it.guesses = []; });
    syncWardrobeState();
    persistPlannerState();
  }

  function removeClothes(which, words) {
    if (!which.length || !window.confirm(words)) return;
    const ids = new Set(which.map(i => i.id));
    which.forEach(i => { if (window.StorageService) window.StorageService.deletePhotoBlob(`wardrobe_${i.id}`); });
    PlannerState.wardrobeItems = (PlannerState.wardrobeItems || []).filter(i => !ids.has(i.id));
    PlannerState.uploadedFingerprints = [];
    showUploadMessage('');
    syncWardrobeState();
    persistPlannerState();
  }

  function bindWardrobeGrid(grid) {
    if (grid.dataset.bound) return;
    grid.dataset.bound = '1';
    const cardId = (el) => { const c = el.closest('.wear-card'); return c && c.getAttribute('data-id'); };
    const fill = (sel) => {
      if (sel.dataset.full) return;
      const it = itemById(cardId(sel));
      if (!it) return;
      sel.dataset.full = '1';
      sel.innerHTML = sel.getAttribute('data-pick') === 'name' ? buildNameOptions(it.name) : colourOptions(it.color);
    };
    ['pointerdown', 'focusin'].forEach(ev => grid.addEventListener(ev, (e) => { if (e.target.matches && e.target.matches('select[data-pick]')) fill(e.target); }));
    grid.addEventListener('change', (e) => {
      const it = itemById(cardId(e.target)), what = e.target.getAttribute('data-pick');
      if (!it || !what) return;
      if (what === 'name') renameItem(it, e.target.value); else { it.color = e.target.value; it.rgb = null; it.color2 = null; it.rgb2 = null; }
      redrawCard(it.id);
      persistPlannerState();
    });
    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-do]');
      if (!btn) return;
      const id = cardId(btn), it = itemById(id), act = btn.getAttribute('data-do');
      if (!it) return;
      if (act === 'delete') { deleteWardrobeItem(id); return; }
      if (act === 'guess') renameItem(it, btn.getAttribute('data-name'));
      if (act === 'baggy') it.cut = it.cut === 'baggy' ? 'fits' : 'baggy';
      if (act === 'keep') { it.confirmed = true; it.guesses = []; }
      redrawCard(id);
      updateWardrobeSummary();
      persistPlannerState();
    });
  }

  function renderWardrobeItemsGrid() {
    const grid = document.getElementById('wardrobe-items-grid');
    const sec = document.getElementById('wardrobe-catalog-section');
    const more = document.getElementById('wardrobe-more');
    const items = PlannerState.wardrobeItems || [];
    if (!grid || !sec) return;
    bindWardrobeGrid(grid);
    const clear = document.getElementById('remove-all-clothes'), oldBtn = document.getElementById('remove-old-clothes');
    if (clear) clear.onclick = () => removeClothes(PlannerState.wardrobeItems || [], 'Remove all your clothes from this website? Your photos stay safe on your device.');
    if (oldBtn) oldBtn.onclick = () => removeClothes((PlannerState.wardrobeItems || []).filter(i => i.photoUrl && !i.reader), 'Remove the pieces read by the older version?');
    sec.style.display = items.length ? 'block' : 'none';
    const list = items.filter(isWaiting).concat(items.filter(i => !isWaiting(i)));
    grid.innerHTML = list.slice(0, cardsShown).map(wardrobeCardHtml).join('');
    if (more) {
      const left = list.length - cardsShown;
      more.hidden = left <= 0;
      more.textContent = `Show ${Math.min(left, CARDS_AT_ONCE)} more (${left} left)`;
      more.onclick = () => {
        const from = cardsShown;
        cardsShown += CARDS_AT_ONCE;
        grid.insertAdjacentHTML('beforeend', list.slice(from, cardsShown).map(wardrobeCardHtml).join(''));
        const still = list.length - cardsShown;
        more.hidden = still <= 0;
        more.textContent = `Show ${Math.min(still, CARDS_AT_ONCE)} more (${still} left)`;
      };
    }
  }

  function updateWardrobeSummary() {
    const all = PlannerState.wardrobeItems || [], waiting = all.filter(isWaiting).length;
    // Clothes come first once there are some, and the upload box becomes a slim row
    const panel = document.querySelector('.wardrobe-upload-panel'), clear = document.getElementById('remove-all-clothes'), oldNote = document.getElementById('old-reader-note');
    if (panel) panel.classList.toggle('has-clothes', all.length > 0);
    if (clear) clear.hidden = !all.length;
    const old = all.filter(i => i.photoUrl && !i.reader).length;
    if (oldNote) {
      oldNote.hidden = !old;
      const words = oldNote.querySelector('span');
      if (words) words.textContent = `${old} ${old === 1 ? 'piece was' : 'pieces were'} read by the older version, so some names may be wrong. Remove ${old === 1 ? 'it' : 'them'} and add the photos again to have them read fresh.`;
    }
    const pill = document.getElementById('wardrobe-category-summary');
    if (pill) pill.textContent = !all.length ? 'No clothes added yet' : `${all.length - waiting} added${waiting ? ` · ${waiting} to check` : ''}`;
    const bar = document.getElementById('wardrobe-bulk');
    if (!bar) return;
    bar.hidden = !waiting;
    if (waiting) {
      bar.querySelector('.bulk-text').textContent = `${waiting} new ${waiting === 1 ? 'piece' : 'pieces'} found. Fix any name that looks wrong, then add ${waiting === 1 ? 'it' : 'them all'}.`;
      bar.querySelector('#keep-all-clothes').textContent = waiting === 1 ? 'Add it' : `Add all ${waiting}`;
    } else bar.classList.remove('needs-answer');
  }

  function syncWardrobeState() {
    syncSkip();
    updateWardrobeSummary();
    try {
      renderWardrobeItemsGrid();
    } catch (err) {
    }
  }

  let uploadQueue = [], uploadRunning = false, uploadTally = null, repeatedFiles = [];

  async function handleWardrobeFiles(fileList) {
    const WV = window.WardrobeVision;
    if (!WV || !fileList || !fileList.length) return;
    showUploadMessage('');
    if (!uploadRunning) repeatedFiles = [];
    uploadTally = uploadTally || { total: 0, done: 0, found: 0, joined: 0, empty: 0, wrong: 0, broken: 0, again: 0, manual: 0 };
    uploadTally.total += fileList.length;
    uploadQueue.push(...Array.from(fileList));
    if (uploadRunning) return;
    uploadRunning = true;
    while (uploadQueue.length) {
      const file = uploadQueue.shift(), t = uploadTally;
      t.done++;
      if (!WV.isSupportedImageFile(file)) { t.wrong++; continue; }
      if (file.size > 30 * 1024 * 1024) { t.big = (t.big || 0) + 1; continue; }
      const fingerprint = await WV.computeFileFingerprint(file);
      const fromThis = (PlannerState.wardrobeItems || []).filter(i => (i.fps || []).includes(fingerprint));
      if (fromThis.length && !file.readAgain) { t.again++; repeatedFiles.push(file); continue; }
      if (file.readAgain) PlannerState.wardrobeItems = PlannerState.wardrobeItems.filter(i => !fromThis.includes(i));
      await processValidatedClothingFile(file, fingerprint);
    }
    uploadRunning = false;
    setUploadStatus('');
    const t = uploadTally, n = (c, one, many) => `${c} ${c === 1 ? one : many}`, say = [];
    uploadTally = null;
    if (t.found) say.push(`${n(t.found, 'piece', 'pieces')} found.`);
    if (t.joined) say.push(`${n(t.joined, 'piece was', 'pieces were')} in more than one photo, so you see ${t.joined === 1 ? 'it' : 'them'} once.`);
    const covered = PlannerState.wardrobeItems.filter(i => i.hidden && isWaiting(i)).length;
    if (covered) say.push(`${n(covered, 'piece is', 'pieces are')} partly covered or cut off. Look for the orange note below. A new photo will show the full design.`);
    if (t.empty) say.push(`${n(t.empty, 'photo has', 'photos have')} no clothes we could see clearly.`);
    if (t.again) say.push(`${n(t.again, 'photo is', 'photos are')} already in your clothes below, so ${t.again === 1 ? 'it was' : 'they were'} not added twice.`);
    if (t.wrong) say.push(`${n(t.wrong, 'file is', 'files are')} not a JPG, PNG or WebP photo.`);
    if (t.big) say.push(`${n(t.big, 'photo is', 'photos are')} bigger than 30 MB. Please choose a smaller one.`);
    if (t.broken) say.push(`We couldn't open ${n(t.broken, 'photo', 'photos')}.`);
    if (t.manual) say.push(`The clothes reader could not start for ${n(t.manual, 'photo', 'photos')}. Choose what ${t.manual === 1 ? 'it is' : 'they are'} below.`);
    showUploadMessage(say.join(' '), t.found ? 'info' : 'warn');
    if (repeatedFiles.length) {
      const box = document.getElementById('wardrobe-upload-msg'), b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-secondary btn-sm upload-again';
      b.textContent = repeatedFiles.length === 1 ? 'Read it again' : `Read those ${repeatedFiles.length} again`;
      b.addEventListener('click', () => { const files = repeatedFiles.slice(); files.forEach(f => { f.readAgain = true; }); handleWardrobeFiles(files); });
      box.appendChild(b);
    }
  }

  const pieceVectors = new Map(); // how each piece looks, to notice the same garment in two photos

  async function processValidatedClothingFile(file, fingerprint) {
    const WV = window.WardrobeVision, t = uploadTally;
    const where = t.total > 1 ? `Photo ${t.done} of ${t.total}. ` : '';
    setUploadStatus(`${where}Reading photo`);
    let result;
    try {
      result = await WV.analyzeClothingPhoto(file, (msg) => setUploadStatus(where + msg));
    } catch (err) {
      t.broken++;
      return;
    }
    const newId = () => 'witem_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    PlannerState.wardrobeItems = PlannerState.wardrobeItems || [];

    if (result.status === 'model_failed') {
      t.manual++;
      PlannerState.wardrobeItems.push(Object.assign({ id: newId(), color: 'beige', photoUrl: result.fallbackPhotoUrl, fps: [fingerprint], reader: 2, isUserOwned: true, confirmed: false, cut: 'fits' }, WV.inferCategoryAndAttributes('T-shirt', 'light'), { warmthWord: 'light' }));
      syncWardrobeState();
      persistPlannerState();
      return;
    }
    if (result.status === 'no_clothes') { t.empty++; return; }

    result.items.forEach((seg) => {
      let name = seg.guessName, others = seg.others || [];
      if (!garmentNameAllowed(name)) { // a man's kurta is not called a kurti
        const swap = name === 'Kurti' ? 'Kurta' : others.find(garmentNameAllowed);
        if (swap) name = swap;
      }
      const now = { name, rgb: seg.rgb, vector: seg.vector };
      const twin = PlannerState.wardrobeItems.find(o => pieceVectors.has(o.id) && WV.isSameGarment(now, { name: o.name, rgb: o.rgb, vector: pieceVectors.get(o.id).v }));
      if (twin) {
        t.joined++;
        twin.fps = [...new Set((twin.fps || []).concat(fingerprint))];
        const old = pieceVectors.get(twin.id);
        if (seg.size > old.size || (twin.hidden && !seg.hidden)) { twin.hidden = seg.hidden || ''; twin.photoUrl = seg.photoUrl; twin.setPhotos = seg.setPhotos || twin.setPhotos; pieceVectors.set(twin.id, { v: seg.vector, size: seg.size }); } // keep the clearer picture
        return;
      }
      const id = newId();
      t.found++;
      if (seg.vector) pieceVectors.set(id, { v: seg.vector, size: seg.size });
      PlannerState.wardrobeItems.push(Object.assign({}, WV.inferCategoryAndAttributes(name, WV.usualWarmth(name)), {
        id, color: seg.color, rgb: seg.rgb, color2: seg.color2 || null, rgb2: seg.rgb2 || null, setPhotos: seg.setPhotos || null, fps: [fingerprint], reader: 2, warmthWord: WV.usualWarmth(name), photoUrl: seg.photoUrl, cut: seg.cut || 'fits', hidden: seg.hidden || '',
        guesses: seg.sure < 0.03 ? Array.from(new Set(others.concat(WHOLE_NAMES.includes(name) ? ['Kurti', 'Kurta', 'Dress', 'Lehenga', 'Saree'] : []))).filter(o => o !== name && garmentNameAllowed(o)).slice(0, WHOLE_NAMES.includes(name) ? 5 : 3) : [],
        isUserOwned: true, confirmed: false
      }));
    });
    syncWardrobeState();
    persistPlannerState();
  }

  // What was in the way in the photo, in words the person can act on
  const HIDDEN_WORDS = {
    hair: 'Hair is covering part of this. Put your hair back and take the photo again.',
    hand: 'A hand is covering part of this. Keep your arms at your sides and take the photo again.',
    cut: 'Part of this is outside the photo. Stand further back and take the photo again.'
  };

  // Before the first photo: how to stand, because a covered part of the cloth cannot be read
  function syncPhotoRules(open) {
    const box = document.getElementById('photo-rules-modal');
    if (!box) return;
    const man = PlannerState.who === 'men';
    document.querySelectorAll('.photo-rules-row').forEach(r => r.classList.toggle('for-men', man));
    if (!open) return;
    let seen = false;
    try { seen = sessionStorage.getItem('ftai_photo_rules') === '1'; } catch (e) { /* private window */ }
    if (seen || box.dataset.seen) return;
    const close = () => {
      box.style.display = 'none';
      box.dataset.seen = '1';
      document.removeEventListener('keydown', onKey);
      try { sessionStorage.setItem('ftai_photo_rules', '1'); } catch (e) { /* private window */ }
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    box.style.display = 'flex';
    document.addEventListener('keydown', onKey);
    box.onclick = (e) => { if (e.target === box) close(); };
    document.getElementById('photo-rules-ok').onclick = close;
    document.getElementById('photo-rules-ok').focus({ preventScroll: true });
  }

  function renderStepView(stepIndex, options) {
    // Enforce required answers before jumping to Check your trip (6) or Your outfits (7)
    if (stepIndex >= 6 && (!isStepValid(1, false) || !isStepValid(2, false) || !isStepValid(3, false))) {
      const firstInvalid = !isStepValid(1, false) ? 1 : (!isStepValid(2, false) ? 2 : 3);
      isStepValid(firstInvalid, true);
      stepIndex = firstInvalid;
    }

    PlannerState.currentStep = stepIndex;

    document.querySelectorAll('.planner-step-view').forEach(view => view.classList.remove('active'));

    const footerNav = document.getElementById('planner-footer-nav');
    const stepBadge = document.getElementById('planner-step-badge');
    const barFill = document.getElementById('planner-step-bar-fill');
    const backBtn = document.getElementById('planner-back-btn');
    const nextBtn = document.getElementById('planner-next-btn');
    const skipBtn = document.getElementById('planner-skip-btn');

    let targetView;
    if (stepIndex === 6) {
      targetView = document.getElementById('step-view-review');
      if (footerNav) footerNav.style.display = 'none';
      if (stepBadge) stepBadge.innerHTML = 'Check <span>your trip</span>';
      if (barFill) barFill.style.width = '100%';
      compileTripReview();
    } else if (stepIndex === 7) {
      targetView = document.getElementById('step-view-results');
      if (footerNav) footerNav.style.display = 'none';
      if (stepBadge) stepBadge.innerHTML = 'Your <span>outfits</span>';
      if (barFill) barFill.style.width = '100%';
    } else {
      targetView = document.getElementById(`step-view-0${stepIndex}`);
      if (footerNav) footerNav.style.display = 'block';
      if (stepBadge) stepBadge.innerHTML = `Step ${stepIndex} <span>of 5</span>`;
      if (barFill) barFill.style.width = `${(stepIndex / 5) * 100}%`;
    }

    if (targetView) targetView.classList.add('active');
    if (stepIndex === 5) { syncWardrobeState(); syncPhotoRules(true); }

    if (backBtn) {
      backBtn.style.visibility = stepIndex === 1 ? 'hidden' : 'visible';
    }

    if (skipBtn) {
      const showSkip = stepIndex === 4 || stepIndex === 5;
      skipBtn.style.display = showSkip ? 'inline-flex' : 'none';
    }

    if (nextBtn) {
      const label = PlannerState.returnToReviewAfterEdit && stepIndex <= 5
        ? 'Back to summary'
        : (stepIndex === 5 ? 'Check my trip' : 'Continue');
      nextBtn.innerHTML = `${label}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="9 18 15 12 9 6"></polyline>
        </svg>`;
    }

    updateContinueButtonState();

    const overlay = document.getElementById('planner-overlay');
    if (overlay) overlay.scrollTop = 0;

    persistPlannerState();

    const skipHistory = Boolean(options && options.skipHistoryPush);
    if (!skipHistory && overlay && overlay.classList.contains('active') && window.history && typeof window.history.pushState === 'function') {
      const state = window.history.state;
      if (!state || !state.fashionTravelPlanner || state.step !== stepIndex) {
        window.history.pushState({ fashionTravelPlanner: true, step: stepIndex }, '');
      }
    }
  }

  function nextStep() {
    const current = PlannerState.currentStep || 1;
    if (!isStepValid(current, true)) {
      showWhatIsMissing(current);
      return;
    }

    if (current === 1) {
      if (!PlannerState.who) {
        PlannerState.who = 'neutral';
        syncUIFromState();
        showToast('No model chosen, so you will see styles for women and men.');
      }
      if (!heightIsEmpty() && !isHeightValid()) showToast('That height is not possible, so we left it out.');
      if (!isHeightValid()) PlannerState.heightNotSpecified = true;
    }

    if (current === 2) hideAutocomplete();

    if (PlannerState.returnToReviewAfterEdit && current <= 5) {
      PlannerState.returnToReviewAfterEdit = false;
      renderStepView(6);
      return;
    }

    if (current === 5 && uploadRunning) {
      showToast('Still reading your photos. Please wait a moment.');
      return;
    }
    // Clothes still waiting would silently be left out, so ask once
    const bulk = document.getElementById('wardrobe-bulk');
    if (current === 5 && bulk && (PlannerState.wardrobeItems || []).some(isWaiting) && !bulk.classList.contains('needs-answer')) {
      bulk.classList.add('needs-answer');
      bulk.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    if (current < 5) {
      renderStepView(current + 1);
    } else if (current === 5) {
      renderStepView(6); // Check your trip
    }
  }

  function prevStep() {
    if (PlannerState.currentStep > 1) {
      const state = window.history && window.history.state;
      if (state && state.fashionTravelPlanner && state.step === PlannerState.currentStep) {
        window.history.back();
      } else {
        renderStepView(PlannerState.currentStep - 1, { skipHistoryPush: true });
      }
    }
  }

  function goToStep(stepNumber, fromReviewEdit = false) {
    if (stepNumber >= 6 && (!isStepValid(1, false) || !isStepValid(2, false) || !isStepValid(3, false))) {
      const missingStep = !isStepValid(1, false) ? 1 : (!isStepValid(2, false) ? 2 : 3);
      isStepValid(missingStep, true);
      renderStepView(missingStep);
      return;
    }
    PlannerState.returnToReviewAfterEdit = Boolean(fromReviewEdit);
    renderStepView(stepNumber);
  }

  function editFromReview(stepNumber) {
    goToStep(stepNumber, true);
  }
  window.editFromReview = editFromReview;

  function daysAndNights() {
    const d = PlannerState.durationDays, n = PlannerState.durationNights;
    return d === 1 ? 'one day, back the same day' : `${d} days, ${n} ${n === 1 ? 'night' : 'nights'}`;
  }

  function compileTripReview() {
    const summaryList = document.getElementById('trip-summary-rows');
    if (!summaryList) return;

    const WS = window.WeatherService;
    const whoMap = { women: 'Women', men: 'Men', neutral: 'Prefer not to say' };
    const whoLabel = whoMap[PlannerState.who] || 'Not chosen';

    let heightLabel = '';
    if (!PlannerState.heightNotSpecified && isHeightValid()) {
      const cm = getHeightCmFromState();
      heightLabel = PlannerState.height && PlannerState.height.unit === 'ft'
        ? `${PlannerState.height.ft} ft ${PlannerState.height.inches || 0} in (${cm} cm)`
        : `${cm} cm`;
    }
    const sizeLabel = PlannerState.clothingSize && PlannerState.clothingSize !== 'prefer_not' ? `Size ${PlannerState.clothingSize}` : '';
    const says = (sel) => { const b = document.querySelector(sel); return b ? b.textContent.trim() : ''; };
    const faceLabel = (FACES.find(f => f.id === PlannerState.face) || FACES[0]).label;
    const cover = getExtras().filter(k => ['hijab', 'turban'].includes(k))[0];
    const hairText = cover ? '' : [says(`#hair-color-grid [data-hair-color="${PlannerState.hairColor}"]`), says(`#hair-type-grid [data-hair-type="${PlannerState.hairType}"]`).toLowerCase(), PlannerState.hairLength === 'bald' ? '' : says(`#hair-length-grid [data-hair-len="${PlannerState.hairLength}"]`).toLowerCase()].filter(Boolean).join(', ');
    const extraText = getExtras().map(k => says(`#extras-grid [data-extra="${k}"]`)).filter(Boolean).join(' and ');
    const modelText = [whoLabel === 'Prefer not to say' ? 'Styles for women and men' : whoLabel, `${faceLabel} face`, PlannerState.hairLength === 'bald' && PlannerState.who === 'men' ? 'Bald' : (hairText ? `${hairText} hair` : ''), extraText, heightLabel, sizeLabel].filter(Boolean).join(' · ');
    const promiseEl = document.getElementById('review-outfit-promise');
    if (promiseEl) {
      promiseEl.textContent = (PlannerState.wardrobeItems || []).some(i => !isWaiting(i))
        ? 'Every outfit will match the weather for your place and dates, using clothes you own.'
        : 'Every outfit will match the weather for your place and dates. You have not added clothes, so we will show ideas.';
    }

    const datesText = PlannerState.startDate && PlannerState.endDate && WS
      ? `${WS.formatShortDate(PlannerState.startDate)} to ${WS.formatShortDate(PlannerState.endDate)} (${daysAndNights()})`
      : 'Dates not selected';
    const weatherRange = PlannerState.weather && WS
      ? `${WS.formatTempRange(PlannerState.weather.lowRangeC, PlannerState.weather.highRangeC, PlannerState.tempUnit || 'C')}, ${PlannerState.weather.rainSummary}`
      : '';
    const tripText = `${tripPlacesText() || 'No destination'} · ${datesText}${weatherRange ? ' · ' + weatherRange : ''}`;

    const actText = (PlannerState.activities || []).map(a => window.RecommendationEngine.formatActivityLabel(a)).join(', ') || 'None';
    const styleText = (PlannerState.styles || []).map(s => { const b = document.querySelector(`.style-chip[data-style="${s}"]`); return b ? b.textContent.trim() : s; }).join(', ') || 'None';
    const loveLabels = (PlannerState.colorsLove || []).map(colourLabel);
    const avoidLabels = (PlannerState.colorsAvoid || []).map(colourLabel);
    const plansText = `Plans: ${actText} · Style: ${styleText}${PlannerState.fitPreference ? ' · Fit: ' + PlannerState.fitPreference : ''} · ${PlannerState.layering === 'off' ? 'Without layering' : 'With layering'}${loveLabels.length ? ' · Love: ' + loveLabels.join(', ') : ''}${avoidLabels.length ? ' · Avoid: ' + avoidLabels.join(', ') : ''}`;

    const backupMap = {
      period_care: 'Period clothes and pads', spare_bra: 'Spare bra', safety_pins: 'Safety pins', hair_ties: 'Hair ties',
      spare_vest: 'Spare vest', extra_sweat_shirt: 'Extra shirt', shaving_kit: 'Shaving kit', handkerchief: 'Handkerchief',
      extra_underwear: 'Spare underwear', extra_socks: 'Extra socks', rain_backup: 'Rain clothes', extra_outfit: 'One extra outfit'
    };
    const jicText = (PlannerState.backups || []).map(b => backupMap[b] || b).join(', ') || 'None selected';

    const kept = (PlannerState.wardrobeItems || []).filter(i => !isWaiting(i)).length;
    const waitingNow = (PlannerState.wardrobeItems || []).length - kept;
    const budgetText = budgetRange() ? ` · Budget for missing things: ${budgetRange().text}` : '';
    const clothesText = kept ? `${kept} ${kept === 1 ? 'piece' : 'pieces'} of your own${waitingNow ? `, ${waitingNow} not added yet` : ''}`
      : (waitingNow ? `${waitingNow} ${waitingNow === 1 ? 'piece' : 'pieces'} not added yet, so you will see ideas` : 'No clothes added (will show trip outfit ideas)');

    summaryList.onclick = (e) => { const b = e.target.closest('[data-edit-step]'); if (b) window.editFromReview(Number(b.dataset.editStep)); };
    summaryList.innerHTML = `
      <div class="summary-row">
        <div class="summary-row-label">Your model</div>
        <div class="summary-row-value">${escapeHtml(modelText)}</div>
        <button class="summary-edit-btn" data-edit-step="1" type="button">Edit</button>
      </div>
      <div class="summary-row">
        <div class="summary-row-label">Your trip</div>
        <div class="summary-row-value">${escapeHtml(tripText)}</div>
        <button class="summary-edit-btn" data-edit-step="2" type="button">Edit</button>
      </div>
      <div class="summary-row">
        <div class="summary-row-label">Plans and style</div>
        <div class="summary-row-value">${escapeHtml(plansText)}</div>
        <button class="summary-edit-btn" data-edit-step="3" type="button">Edit</button>
      </div>
      <div class="summary-row">
        <div class="summary-row-label">Just in case</div>
        <div class="summary-row-value">${escapeHtml(jicText)}</div>
        <button class="summary-edit-btn" data-edit-step="4" type="button">Edit</button>
      </div>
      <div class="summary-row">
        <div class="summary-row-label">Your clothes</div>
        <div class="summary-row-value">${escapeHtml(clothesText + budgetText)}</div>
        <button class="summary-edit-btn" data-edit-step="5" type="button">Edit</button>
      </div>
    `;
  }

  let activeTripPlan = null;

  function startSynthesisLoadingSequence() {
    if (!isStepValid(1, false) || !isStepValid(2, false) || !isStepValid(3, false)) {
      goToStep(6);
      return;
    }

    const loadingView = document.getElementById('step-view-loading');
    const footerNav = document.getElementById('planner-footer-nav');
    if (footerNav) footerNav.style.display = 'none';

    document.querySelectorAll('.planner-step-view').forEach(view => view.classList.remove('active'));
    if (loadingView) loadingView.classList.add('active');

    const overlay = document.getElementById('planner-overlay');
    if (overlay) overlay.scrollTop = 0;

    const progressBar = document.getElementById('analysis-progress-bar');
    if (progressBar) progressBar.style.width = '65%';

    setTimeout(() => {
      if (progressBar) progressBar.style.width = '100%';
      setTimeout(() => {
        generateSmartPackingPlan();
      }, 150);
    }, 400);
  }

  let activeResultDayNumber = 1;
  let activeLookIndex = 0;

  function generateSmartPackingPlan(opts) {
    if (!opts || !opts.keepPlace) renderStepView(7, opts);

    if (!window.RecommendationEngine) {
      return;
    }

    activeTripPlan = window.RecommendationEngine.generateTripItinerary(PlannerState);
    window.activeTripPlan = activeTripPlan;

    // Bind Plan °C / °F toggles and bottom print/edit buttons
    document.querySelectorAll('[data-plan-unit]').forEach(btn => {
      const unit = btn.getAttribute('data-plan-unit');
      const act = unit === (PlannerState.tempUnit || 'C');
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-pressed', String(act));
      btn.onclick = () => {
        PlannerState.tempUnit = unit;
        document.querySelectorAll('[data-plan-unit], .temp-unit-btn').forEach(b => {
          const u = b.getAttribute('data-plan-unit') || b.getAttribute('data-unit');
          if (!u) return;
          b.classList.toggle('active', u === unit);
          b.setAttribute('aria-pressed', String(u === unit));
        });
        persistPlannerState();
        renderAllPlanSections();
      };
    });

    const editBottom = document.getElementById('results-edit-bottom-btn');
    if (editBottom) editBottom.onclick = () => goToStep(6);
    const printBottom = document.getElementById('results-print-bottom-btn');
    if (printBottom) printBottom.onclick = () => prepareAndPrintPlan();

    if (!opts || !opts.keepPlace) { activeResultDayNumber = 1; activeLookIndex = 0; }
    keepTrip();
    renderAllPlanSections();
    persistPlannerState();
  }

  function renderAllPlanSections() {
    if (!activeTripPlan) return;
    renderPlanTripSection();
    renderPlanNotices();
    renderPlanCalendarAndActiveDay();
    renderPlanPackingSection();
    renderPlanNiceToAddSection();
    renderPrintableDaysList();
  }

  function getUnifiedDayTempText(day) {
    const WS = window.WeatherService;
    const unit = PlannerState.tempUnit || 'C';
    if (!day || !day.forecast || !WS) return 'Weather not available';
    const f = day.forecast;
    const hi = WS.formatTempValue(f.maxTempC, unit);
    const lo = WS.formatTempValue(f.minTempC, unit);
    const rainText = f.sourceType === 'forecast'
      ? (f.rainProb !== null ? (f.rainLikely ? `${f.rainWords} (${f.rainProb}%)` : `${f.rainProb}% chance of ${f.snowLikely ? 'snow or rain' : 'rain'}`) : (f.rainWords || 'Rain chance unavailable'))
      : f.summaryPhrase;
    return `${lo} to ${hi} · ${rainText} · ${f.sourceLabel}`;
  }

  function renderPlanTripSection() {
    const WS = window.WeatherService;
    const unit = PlannerState.tempUnit || 'C';
    const subtitleEl = document.getElementById('results-subtitle');
    const cardEl = document.getElementById('plan-trip-summary-card');
    if (!cardEl || !WS) return;

    const place = tripPlacesText() || 'Your trip';
    const datesText = `${WS.formatShortDate(PlannerState.startDate)} to ${WS.formatShortDate(PlannerState.endDate)}`;
    const daysNights = daysAndNights();
    const w = PlannerState.weather;
    const weatherRange = w ? `${WS.formatTempRange(w.lowRangeC, w.highRangeC, unit)}, ${w.rainSummary}` : 'Weather not available';

    if (subtitleEl) {
      subtitleEl.innerHTML = PlannerState.isExampleTrip
        ? `<span class="badge badge-gold" style="margin-right: 0.45rem;">Example</span> ${escapeHtml(place)} · ${escapeHtml(datesText)} · ${escapeHtml(daysNights)}`
        : `${escapeHtml(place)} · ${escapeHtml(datesText)} · ${escapeHtml(daysNights)}`;
    }

    const paperNote = document.getElementById('pdf-caution');
    if (paperNote) paperNote.innerHTML = w ? cautionHtml(w) || `<p>${escapeHtml(w.sourceNote)}</p>` : '';

    cardEl.innerHTML = `
      <div class="plan-trip-row">
        <div>
          <div class="plan-trip-place">${PlannerState.isExampleTrip ? '<span class="badge badge-gold" style="margin-right: 0.45rem;">Example</span>' : ''}${escapeHtml(place)}</div>
          <div class="plan-trip-dates">${escapeHtml(datesText)} · ${escapeHtml(daysNights)}</div>
        </div>
        <div class="plan-trip-weather-box">
          <div class="plan-trip-weather-main">${escapeHtml(weatherRange)}</div>
          <div class="plan-trip-source">
            ${w ? sourceHtml(w) : ''}${w ? `<div class="weather-caution">${cautionHtml(w)}</div>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderPlanNotices() {
    const noticesEl = document.getElementById('plan-outfit-notices');
    if (!noticesEl || !activeTripPlan) return;

    const alerts = [];
    if (activeTripPlan.noClothesMessage) {
      alerts.push(`<div class="plan-notice-banner info"><span>${escapeHtml(activeTripPlan.noClothesMessage)}</span>${activeTripPlan.waitingCount
        ? '<button type="button" class="btn btn-secondary btn-sm" id="use-waiting-clothes">Use my clothes</button>' : ''}</div>`);
    }
    (activeTripPlan.missingWeatherWarnings || []).forEach(msg => {
      alerts.push(`<div class="plan-notice-banner warn">${escapeHtml(msg)}</div>`);
    });
    (activeTripPlan.shortfallMessages || []).forEach(msg => {
      const slotHint = msg.includes('bottom') ? 'bottom' : 'top';
      alerts.push(`
        <div class="plan-notice-banner warn">
          <span>${escapeHtml(msg)}</span>
          <button type="button" class="btn btn-secondary btn-sm plan-shortfall-wash-btn" data-short-slot="${slotHint}">Plan a wash day</button>
        </div>
      `);
    });

    noticesEl.innerHTML = alerts.join('');
    const useBtn = document.getElementById('use-waiting-clothes');
    if (useBtn) useBtn.addEventListener('click', () => { keepAllClothes(); generateSmartPackingPlan({ skipHistoryPush: true }); showToast('Your own clothes are in the plan now.'); });

    noticesEl.querySelectorAll('.plan-shortfall-wash-btn').forEach(washBtn => {
      washBtn.addEventListener('click', () => {
        const slot = washBtn.getAttribute('data-short-slot');
        PlannerState.washDays = Array.isArray(PlannerState.washDays) ? PlannerState.washDays : [];
        const targetDayObj = activeTripPlan.days.find(d => {
          if (d.dayNumber < 2 || d.isWashDay) return false;
          return slot === 'bottom' ? d.missingBottom : d.missingTop;
        }) || activeTripPlan.days.find(d => d.dayNumber >= 2 && !d.isWashDay);

        if (targetDayObj) {
          PlannerState.washDays.push(targetDayObj.dayNumber);
          generateSmartPackingPlan();
          showToast(`Wash day added on Day ${targetDayObj.dayNumber}. Outfits updated.`);
        }
      });
    });
  }

  function renderPlanCalendarAndActiveDay() {
    const calGrid = document.getElementById('plan-calendar-grid');
    const monthTitle = document.getElementById('plan-cal-month-title');
    const dayCard = document.getElementById('results-active-day-card');
    if (!calGrid || !dayCard || !activeTripPlan) return;

    if (monthTitle && activeTripPlan.days.length && activeTripPlan.days[0].forecast) {
      const fDate = window.WeatherService.parseYMD(activeTripPlan.days[0].forecast.date);
      const lastDay = activeTripPlan.days[activeTripPlan.days.length - 1];
      const lDate = lastDay && lastDay.forecast ? window.WeatherService.parseYMD(lastDay.forecast.date) : null;
      const fmt = (d) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      if (fDate) monthTitle.textContent = lDate && fmt(lDate) !== fmt(fDate) ? `${fmt(fDate)} to ${fmt(lDate)}` : fmt(fDate);
    }

    calGrid.innerHTML = activeTripPlan.days.map(d => {
      const looks = d.looks.filter(l => !l.sameAs);
      const isActive = d.dayNumber === activeResultDayNumber;
      const dateLabel = d.forecast ? d.forecast.monthDay : `Day ${d.dayNumber}`;
      const tempText = d.forecast && window.WeatherService
        ? `${window.WeatherService.formatTempShort(d.forecast.minTempC, PlannerState.tempUnit)}/${window.WeatherService.formatTempShort(d.forecast.maxTempC, PlannerState.tempUnit)}`
        : '';

      return `
        <button type="button" class="plan-cal-cell${isActive ? ' active' : ''}${d.isWashDay ? ' is-wash' : ''}" data-day="${d.dayNumber}" aria-pressed="${isActive}">
          <span class="day-dolls">${looks.slice(0, 3).map(l => `<span data-doll="${d.dayNumber}-${d.looks.indexOf(l)}"></span>`).join('')}</span>
          <span class="plan-cal-daynum">Day ${d.dayNumber} · ${escapeHtml(dateLabel)}</span>
          <span class="plan-cal-title">${escapeHtml(d.looks.map(l => l.activityLabel).join(', '))}</span>
          ${d.forecast && d.forecast.placeName ? `<span class="plan-cal-sub">${escapeHtml(d.forecast.placeName)}</span>` : ''}
          <span class="plan-cal-meta">${escapeHtml(tempText)}${d.isWashDay ? ' · Wash day' : ''}</span>
        </button>
      `;
    }).join('');

    drawDayDolls(calGrid);
    calGrid.querySelectorAll('.plan-cal-cell').forEach(btn => {
      btn.addEventListener('click', () => {
        activeResultDayNumber = parseInt(btn.getAttribute('data-day'), 10) || 1;
        activeLookIndex = 0;
        renderPlanCalendarAndActiveDay();
      });
    });

    const selectedDay = activeTripPlan.days.find(d => d.dayNumber === activeResultDayNumber) || activeTripPlan.days[0];
    if (!selectedDay) return;

    const look = selectedDay.looks[activeLookIndex] || selectedDay.looks[activeLookIndex = 0];
    const pieces = lookPieces(look);
    const dateLabel = selectedDay.forecast ? `${selectedDay.forecast.dayName}, ${selectedDay.forecast.monthDay}` : '';
    const coat = look.outerwear || look.layer, coatWord = look.outerwear ? (/coat/i.test(look.outerwear.name) ? 'coat' : 'jacket') : (coat ? { open_shirt: 'open shirt', cardigan: 'cardigan', blazer: 'blazer' }[coat.kind] || 'jacket' : '');
    const otherDays = activeTripPlan.days.filter(d => d.dayNumber !== selectedDay.dayNumber);
    const flat = allLooks(), here = flat.indexOf(look);

    dayCard.innerHTML = `
      <div class="look-count">Look ${here + 1} of ${flat.length}</div>
      <h4 class="look-title">${escapeHtml(look.activityLabel)}</h4>
      <p class="look-when">Day ${selectedDay.dayNumber}${dateLabel ? `, ${escapeHtml(dateLabel)}` : ''}${look.timeLabel ? ` · ${escapeHtml(look.timeLabel)}, around ${window.WeatherService.formatTempShort(look.profile.maxC, PlannerState.tempUnit)}` : ''}</p>
      <p class="look-when is-weather">${escapeHtml(getUnifiedDayTempText(selectedDay))}</p>

      ${selectedDay.looks.length > 1 ? `
        <div class="look-tabs" role="tablist" aria-label="Plans on day ${selectedDay.dayNumber}">
          ${selectedDay.looks.map((l, i) => `
            <button type="button" role="tab" class="look-tab${l === look ? ' active' : ''}" aria-selected="${l === look}" data-look="${i}">${escapeHtml(l.activityLabel)}</button>`).join('')}
        </div>` : ''}

      ${look.sameAs ? `<div class="plan-inline-note">Stay in the same outfit as ${escapeHtml(look.sameAs.toLowerCase())}. No need to change.</div>` : ''}
      ${look.avoidedColorNote ? `<div class="plan-inline-note">${escapeHtml(look.avoidedColorNote)}</div>` : ''}
      ${look.missingTop ? '<div class="plan-inline-warn">You need another top here, or mark a wash day before it.</div>' : ''}
      ${look.missingBottom ? '<div class="plan-inline-warn">You need another bottom here, or mark a wash day before it.</div>' : ''}

      <div class="look-pieces">
        ${pieces.map((p, i) => `
          <div class="look-piece" data-piece="${i}">
            <span class="look-thumb" data-thumb="${i}" style="background-color: ${getSwatchHex(p.item.color)};"></span>
            <span class="look-piece-text"><strong>${escapeHtml(p.item.name)}</strong><small>${pieceDot(p.item)}${escapeHtml(itemColourName(p.item))}${p.item.isUserOwned ? ', yours' : (p.item.isSuggestion || activeTripPlan.hasOwnedClothes ? ', an idea to buy or borrow' : '')}</small></span>
            ${SWAP_SLOT[p.slot] ? `<button type="button" class="look-change" data-change="${SWAP_SLOT[p.slot]}" aria-label="Change the ${escapeHtml(p.slot.toLowerCase())}">Change</button>` : ''}
          </div>`).join('')}
      </div>

      ${look.layerTip && !look.hideCoat ? `<p class="layer-tip"><strong>How to layer it</strong>${escapeHtml(look.layerTip)}</p>` : ''}
      <p class="plan-day-reason">${escapeHtml(look.reason)}</p>
      ${look.proportionTip ? `<p class="plan-day-prop-tip">${escapeHtml(look.proportionTip)}</p>` : ''}

      <div class="look-foot">
        ${coat ? `<button type="button" class="look-quiet" id="btn-coat">${look.hideCoat ? 'Put' : 'Take off'} the ${coatWord}${look.hideCoat ? ' back on' : ''}</button>` : ''}
        <button type="button" class="look-quiet" id="toggle-this-wash-day">${selectedDay.isWashDay ? 'Remove wash day' : 'Mark as wash day'}</button>
        ${otherDays.length ? `
          <label class="look-move">Move to
            <select id="look-move-day"><option value="">this day</option>${otherDays.map(d => `<option value="${d.dayNumber}">Day ${d.dayNumber}</option>`).join('')}</select>
          </label>` : ''}
      </div>
    `;
    renderLookStage(flat, here);

    dayCard.querySelectorAll('.look-tab').forEach(b => b.addEventListener('click', () => {
      activeLookIndex = Number(b.getAttribute('data-look'));
      renderPlanCalendarAndActiveDay();
    }));
    const activeCell = calGrid.querySelector('.plan-cal-cell.active');
    if (activeCell) calGrid.scrollTo({ left: activeCell.offsetLeft - calGrid.offsetLeft - 60, behavior: 'smooth' });
    const coatBtn = document.getElementById('btn-coat');
    if (coatBtn) coatBtn.addEventListener('click', () => { look.hideCoat = !look.hideCoat; renderPlanCalendarAndActiveDay(); });
    const mover = document.getElementById('look-move-day');
    if (mover) mover.addEventListener('change', () => {
      const to = Number(mover.value);
      if (!to || !window.RecommendationEngine.movePlan(PlannerState, selectedDay.dayNumber, activeLookIndex, to)) return;
      activeResultDayNumber = to;
      activeLookIndex = 0;
      generateSmartPackingPlan({ skipHistoryPush: true, keepPlace: true });
      const at = activeTripPlan.days[to - 1].looks.findIndex(l => l.activityKey === look.activityKey);
      if (at > 0) { activeLookIndex = at; renderPlanCalendarAndActiveDay(); }
      showToast(`${look.activityLabel} is on day ${to} now.`);
    });

    const washToggleBtn = document.getElementById('toggle-this-wash-day');
    if (washToggleBtn) {
      washToggleBtn.addEventListener('click', () => {
        PlannerState.washDays = Array.isArray(PlannerState.washDays) ? PlannerState.washDays : [];
        if (PlannerState.washDays.includes(selectedDay.dayNumber)) {
          PlannerState.washDays = PlannerState.washDays.filter(d => d !== selectedDay.dayNumber);
        } else {
          PlannerState.washDays.push(selectedDay.dayNumber);
        }
        generateSmartPackingPlan({ skipHistoryPush: true, keepPlace: true });
      });
    }

    dayCard.querySelectorAll('[data-change]').forEach(b => b.addEventListener('click', () => changePiece(b.getAttribute('data-change'))));
    dayCard.querySelectorAll('.look-piece').forEach(row => {
      row.addEventListener('mouseenter', () => markPiece(Number(row.getAttribute('data-piece'))));
      row.addEventListener('mouseleave', () => markPiece(-1));
    });
  }

  // Small dolls on the day cards. They are drawn one by one, after the big one.
  let dollRun = 0;
  async function drawDayDolls(grid) {
    const run = ++dollRun;
    const strip = grid.parentElement, prev = document.getElementById('days-prev'), next = document.getElementById('days-next');
    if (prev && next) {
      const paint = () => {
        const over = grid.scrollWidth - grid.clientWidth;
        prev.hidden = next.hidden = over < 8;
        prev.disabled = grid.scrollLeft < 8;
        next.disabled = grid.scrollLeft > over - 8;
      };
      prev.onclick = () => grid.scrollBy({ left: -grid.clientWidth * 0.8, behavior: 'smooth' });
      next.onclick = () => grid.scrollBy({ left: grid.clientWidth * 0.8, behavior: 'smooth' });
      grid.onscroll = paint;
      paint();
      if (strip) strip.classList.toggle('can-scroll', !next.hidden);
    }
    const slots = Array.from(grid.querySelectorAll('[data-doll]'));
    const put = (el, url) => { const img = new Image(); img.src = url; img.alt = ''; img.draggable = false; el.replaceChildren(img); };
    await new Promise(r => setTimeout(r, 60));
    for (const el of slots) {
      if (run !== dollRun) return;
      const [day, at] = el.dataset.doll.split('-').map(Number), l = activeTripPlan.days[day - 1] && activeTripPlan.days[day - 1].looks[at];
      if (!l) continue;
      try { const url = await pictureOf(l); if (el.isConnected) put(el, url); } catch (e) { /* the card still says the plan */ }
    }
  }

  const pieceDot = (item) => `<i style="background: ${itemColour(item)};"></i>`;

  /* ---------- The stage: your model in front, the other looks behind ---------- */
  const SWAP_SLOT = { 'Full outfit': 'outfit', Top: 'top', Bottom: 'bottom', Shoes: 'footwear', Jacket: 'outerwear', Coat: 'outerwear', Layer: 'layer' };
  // Where each piece sits on the model picture, in percent, and how far to zoom for its small picture
  const PIECE_SPOT = { 'Full outfit': [66, 62, 190], Top: [62, 34, 230], Bottom: [40, 66, 230], Jacket: [31, 32, 220], Layer: [31, 30, 220], Coat: [31, 40, 210], Shoes: [37, 95.5, 260] };
  const allLooks = () => (activeTripPlan ? activeTripPlan.days.flatMap(d => d.looks) : []);
  const lookPictures = new Map();
  let lookStage = null, stageLooks = [];

  function pictureKey(l) {
    const s = PlannerState;
    return JSON.stringify([lookPieces(l).map(p => [p.item.id, p.item.color, p.item.color2, p.item.pattern, p.item.cut, (p.item.photoUrl || '').length]), Boolean(l.hideCoat), s.who, s.modelChoice, s.face, s.skinToneIndex, s.hairType, s.hairLength, s.hairStyle, s.hairColor, s.extras, s.beard, s.height, s.heightCm, s.size, s.clothingSize, s.bodyBuild, s.fitPreference]);
  }
  function pictureOf(l) {
    const key = pictureKey(l);
    if (!lookPictures.has(key)) {
      if (lookPictures.size > 160) lookPictures.delete(lookPictures.keys().next().value);
      lookPictures.set(key, window.AvatarPreview.drawLook(shownLook(l), PlannerState));
      lookPictures.get(key).catch(() => lookPictures.delete(key));
    }
    return lookPictures.get(key);
  }

  function shownLook(l) { return (l.outerwear || l.layer) && l.hideCoat ? Object.assign({}, l, { outerwear: null, layer: null }) : l; }

  function renderLookStage(flat, index) {
    const people = document.getElementById('look-people'), box = document.getElementById('look-stage');
    if (!people || !box || !flat.length || !window.LookStage) return;
    stageLooks = flat;
    if (!lookStage) {
      lookStage = window.LookStage.create(people, {
        fill: (i, f) => {
          const l = stageLooks[i], key = pictureKey(l);
          if (f.dataset.key === key) return;
          f.dataset.key = key;
          if (!f.firstChild) f.innerHTML = '<span class="stage-wait">Dressing your model</span>';
          pictureOf(l).then(url => {
            if (f.dataset.key !== key) return;
            const img = new Image();
            img.draggable = false;
            img.alt = `${l.activityLabel} outfit on your model`;
            img.className = 'is-new';
            img.src = url;
            const old = Array.from(f.children);
            f.appendChild(img);
            requestAnimationFrame(() => requestAnimationFrame(() => img.classList.remove('is-new')));
            setTimeout(() => old.forEach(o => o.remove()), 260);
          }).catch(() => { f.innerHTML = '<span class="stage-wait">The model could not be drawn</span>'; });
        },
        onChange: (i) => {
          const l = stageLooks[i];
          activeResultDayNumber = l.dayNumber;
          activeLookIndex = activeTripPlan.days[l.dayNumber - 1].looks.indexOf(l);
          renderPlanCalendarAndActiveDay();
        }
      });
      document.getElementById('look-prev').addEventListener('click', () => lookStage.prev());
      document.getElementById('look-next').addEventListener('click', () => lookStage.next());
      document.getElementById('look-closer-btn').addEventListener('click', (e) => { const l = stageLooks.find(x => x.dayNumber === activeResultDayNumber && x.lookIndex === activeLookIndex) || stageLooks[0]; window.ModelViewer.open(shownLook(l), PlannerState, e.currentTarget); });
      box.addEventListener('keydown', (e) => {
        if (e.target !== box) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); lookStage.next(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); lookStage.prev(); }
      });
    }
    lookStage.set(flat.length, index);
    document.getElementById('look-prev').disabled = index === 0;
    document.getElementById('look-next').disabled = index === flat.length - 1;
    const look = flat[index], ghost = document.getElementById('look-ghost');
    if (ghost.textContent !== look.activityLabel) ghost.textContent = look.activityLabel;
    ghost.style.setProperty('--fit', Math.min(1, 12 / look.activityLabel.length).toFixed(2));

    // Dots on the clothes
    const old = box.querySelector('.look-dots');
    if (old) old.remove();
    const dots = document.createElement('div');
    dots.className = 'look-dots';
    const pieces = lookPieces(look);
    pieces.forEach((p, i) => {
      const spot = PIECE_SPOT[p.slot];
      if (!spot || (look.hideCoat && ['Jacket', 'Coat', 'Layer'].includes(p.slot))) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'look-dot';
      b.dataset.piece = i;
      b.style.left = `${spot[0]}%`;
      b.style.top = `${spot[1]}%`;
      b.setAttribute('aria-label', `${p.slot}: ${p.item.name}`);
      b.addEventListener('click', (e) => { e.stopPropagation(); openPiece(i); });
      dots.appendChild(b);
    });
    box.appendChild(dots);
    const tray = document.getElementById('look-tray'), wasOpen = !tray.hidden && tray.dataset.look === `${look.dayNumber}-${look.lookIndex}` ? Number(tray.dataset.piece) : -1;
    tray.hidden = true;
    if (wasOpen >= 0 && pieces[wasOpen]) openPiece(wasOpen);

    // Small pictures of each piece, taken from the model
    pictureOf(look).then(url => {
      pieces.forEach((p, i) => {
        const el = document.querySelector(`[data-thumb="${i}"]`), spot = PIECE_SPOT[p.slot];
        if (!el || stageLooks[lookStage.index] !== look) return;
        if (!p.item.photoUrl && window.AvatarPreview.pieceThumb) {
          window.AvatarPreview.pieceThumb(p.item, PlannerState).then(u => { if (u) el.style.background = `#F6F1E8 url("${u}") center / contain no-repeat`; }).catch(() => {});
          return;
        }
        if (p.item.photoUrl) { el.style.background = `#F6F1E8 url("${p.item.photoUrl}") center / contain no-repeat`; return; }
        if (spot) { el.style.background = `#F6F1E8 url("${url}") ${spot[0]}% ${p.slot === 'Shoes' ? 100 : spot[1]}% / ${spot[2]}% auto no-repeat`; }
      });
    }).catch(() => {});
  }

  function markPiece(i) {
    document.querySelectorAll('.look-dot').forEach(d => d.classList.toggle('on', Number(d.dataset.piece) === i));
  }

  function openPiece(i) {
    const look = stageLooks[lookStage.index], p = lookPieces(look)[i], tray = document.getElementById('look-tray');
    if (!p || !tray) return;
    if (!tray.hidden && Number(tray.dataset.piece) === i && tray.dataset.look === `${look.dayNumber}-${look.lookIndex}` && tray.dataset.name === p.item.id) { tray.hidden = true; markPiece(-1); return; }
    tray.dataset.piece = i;
    tray.dataset.name = p.item.id;
    tray.dataset.look = `${look.dayNumber}-${look.lookIndex}`;
    tray.innerHTML = `
      ${pieceDot(p.item)}
      <span><strong>${escapeHtml(p.item.name)}</strong><small>${escapeHtml(itemColourName(p.item))}</small></span>
      ${SWAP_SLOT[p.slot] ? '<button type="button" class="look-change">Change</button>' : ''}`;
    const b = tray.querySelector('button');
    if (b) b.addEventListener('click', () => changePiece(SWAP_SLOT[p.slot]));
    tray.hidden = false;
    markPiece(i);
  }

  function changePiece(slot) {
    const day = activeTripPlan.days.find(d => d.dayNumber === activeResultDayNumber), look = day && day.looks[activeLookIndex];
    if (!look) return;
    const res = slot === 'layer' ? window.RecommendationEngine.swapLayer(activeTripPlan, day.dayNumber, activeLookIndex) : window.RecommendationEngine.swapDayGarment(activeTripPlan, day.dayNumber, slot, activeLookIndex);
    if (res && res.unchangedReason) { showToast(res.unchangedReason.replace('footwear', 'pair of shoes')); return; }
    if (activeTripPlan.lastSwapWasIdea) { activeTripPlan.lastSwapWasIdea = false; showToast('Nothing else of yours fits this plan, so this one is an idea.'); }
    if (slot === 'top' && look.outerwear) look.hideCoat = true; // otherwise the coat hides the new top
    renderAllPlanSections();
  }

  function lookPieces(l) {
    const out = [], add = (slot, item) => { if (item) out.push({ slot, item }); };
    add('Full outfit', l.fullOutfit);
    add('Top', l.top);
    add('Bottom', l.bottom);
    add('Layer', l.layer);
    add(l.outerwear && /coat/i.test(l.outerwear.name) ? 'Coat' : 'Jacket', l.outerwear);
    add('Shoes', l.footwear);
    (l.accessories || (l.accessory ? [l.accessory] : [])).forEach(a => add('Accessory', a));
    return out;
  }

  function renderPlanPackingSection() {
    if (!activeTripPlan) return;
    const list = activeTripPlan.packingList || {}, ticks = new Set(PlannerState.packedTicks || []);
    const line = (key, words, picture) => `<li><label class="pack-line"><input type="checkbox" data-pack="${escapeHtml(key)}"${ticks.has(key) ? ' checked' : ''}><b class="pack-box" aria-hidden="true"></b>${picture || ''}<span>${words}</span></label></li>`;
    const put = (id, html, show) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = html;
      const card = el.closest('.packing-col-card');
      if (card) card.hidden = !show;
    };

    const take = list.take || [];
    put('packing-take-list', take.length ? `${list.washNote ? `<p class="pack-note">${escapeHtml(list.washNote)}</p>` : ''}<ul class="packing-simple-list">${take.map(it => {
      const plain = it.role === 'Rain' || it.role === 'Beach';
      const words = `${it.count > 1 ? `${it.count} × ` : ''}${escapeHtml(it.name)}${plain ? '' : ` (${escapeHtml(itemColourName(it).toLowerCase())})`}${it.wears > it.count ? ` <em>wear ${it.wears} times</em>` : ''}`;
      return line(`${it.name}|${it.color}`, words, it.photoUrl ? `<img class="pack-photo" src="${it.photoUrl}" alt="">` : `<span class="color-dot" style="background: ${itemColour(it)};"></span>`);
    }).join('')}</ul>` : '<p class="packing-empty-text">No clothes matched yet.</p>', true);
    const simple = (items) => `<ul class="packing-simple-list">${items.map(t => line(t, escapeHtml(t))).join('')}</ul>`;
    put('packing-basics-list', simple(list.basics || []), (list.basics || []).length > 0);
    put('packing-jic-list', simple(list.justInCase || []), (list.justInCase || []).length > 0);
    const leave = activeTripPlan.leaveAtHome || [];
    put('packing-leave-list', `<ul class="packing-simple-list">${leave.map(it => `<li>${it.photoUrl ? `<img class="pack-photo" src="${it.photoUrl}" alt="">` : ''}<span><strong>${escapeHtml(it.name)}:</strong> ${escapeHtml(it.reason)}</span></li>`).join('')}</ul>`, leave.length > 0);

    const wrap = document.querySelector('#plan-section-packing .packing-three-cols'), say = document.getElementById('pack-count');
    const count = () => {
      const all = wrap.querySelectorAll('[data-pack]').length, done = wrap.querySelectorAll('[data-pack]:checked').length;
      if (say) say.textContent = done === all && all ? 'Everything is packed' : `${done} of ${all} packed`;
    };
    if (wrap) {
      wrap.onchange = (e) => {
        const key = e.target.getAttribute && e.target.getAttribute('data-pack');
        if (!key) return;
        const set = new Set(PlannerState.packedTicks || []);
        if (e.target.checked) set.add(key); else set.delete(key);
        PlannerState.packedTicks = [...set];
        count();
        persistPlannerState();
        keepTrip();
      };
      count();
    }
  }

  // The budget from step 5: shared over what is really missing. We never invent shop prices.
  function budgetRange() {
    const read = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
    const a = read(PlannerState.budgetFrom), b = read(PlannerState.budgetTo);
    if (!a && !b) return null;
    const lo = a && b ? Math.min(a, b) : 0, hi = Math.max(a, b);
    const money = (n) => (PlannerState.budgetCurrency === 'USD' ? `$${Math.round(n).toLocaleString('en-US')}` : `₹${Math.round(n).toLocaleString('en-IN')}`);
    const words = (x, y) => (x && Math.round(x) !== Math.round(y) ? `${money(x)} to ${money(y)}` : `up to ${money(y)}`);
    return { text: words(lo, hi), most: hi };
  }

  // Every piece the plan needs that is not owned: which outfits want it, and which price it usually has
  function missingPieces() {
    const seen = new Map();
    if (!activeTripPlan) return [];
    let n = 0;
    activeTripPlan.days.flatMap(d => d.looks).forEach(l => {
      n++;
      lookPieces(l).forEach(p => {
        if (p.item.isUserOwned) return;
        const key = `${p.item.name}|${p.item.color}`;
        if (!seen.has(key)) seen.set(key, { key, item: p.item, plans: new Set(), looks: new Set(), main: false });
        const m = seen.get(key);
        m.plans.add(l.activityLabel);
        m.looks.add(n);
        if (['Full outfit', 'Top', 'Bottom', 'Shoes'].includes(p.slot)) m.main = true;
      });
    });
    return [...seen.values()];
  }
  function renderMissing() {
    const box = document.getElementById('missing-box'), P = window.Prices;
    if (!box || !activeTripPlan || !P) return false;
    const list = missingPieces(), budget = budgetRange(), owned = activeTripPlan.hasOwnedClothes;
    const show = list.length > 0 && (owned || budget);
    box.hidden = !show;
    if (!show) return false;
    const cur = PlannerState.budgetCurrency === 'USD' ? 'USD' : 'INR';
    const men = PlannerState.who === 'men' || (PlannerState.who === 'neutral' && PlannerState.modelChoice === 'men');
    list.forEach(m => { m.price = P.rangeOf(m.item, men) || { low: 300, usual: 800 }; m.low = m.price.low; });
    const sum = (a) => a.reduce((s, m) => s + m.low, 0);
    const most = budget ? P.inRupees(budget.most, cur) : 0;
    const row = (m) => {
      const i = list.indexOf(m), cap = budget ? Math.min(m.price.usual, Math.max(m.low, most)) : m.price.usual;
      return `<li><span class="look-thumb" data-missing="${i}"></span><span><strong>${escapeHtml(m.item.name)}</strong><small>${escapeHtml(itemColourName(m.item))}, for ${escapeHtml([...m.plans].slice(0, 3).join(', ').toLowerCase())}</small><b class="price">About ${P.words(m.price, cur)}</b> <a class="price-live" href="${escapeHtml(P.shopLink(m.item, itemColourName(m.item), men, cap))}" target="_blank" rel="noopener noreferrer" aria-label="See prices for ${escapeHtml(m.item.name)} on Google, opens a new tab">See on Google</a></span></li>`;
    };
    const rows = (a) => `<ul class="missing-list">${a.map(row).join('')}</ul>`;
    let html = '';
    if (budget) {
      const got = P.choose(list, most), can = list.filter(m => got.bought.has(m.key)), not = list.filter(m => !got.bought.has(m.key));
      const total = [...new Set(list.flatMap(m => [...m.looks]))].length, ready = got.done.length;
      const day = ready ? ` That finishes ${ready} of the ${total} ${total === 1 ? 'outfit' : 'outfits'} that need something new.` : ' It is not enough for a full outfit yet, so wear these with clothes you have.';
      html += can.length
        ? `<p class="missing-budget"><strong>With ${P.money(most, cur)} you can buy ${can.length === 1 ? 'this 1 thing' : `these ${can.length} things`}</strong>, about ${P.money(sum(can), cur)} in total if you pick the lower-priced ones.${day}</p>${rows(can)}`
        : `<p class="missing-budget"><strong>${P.money(most, cur)} is less than anything here usually costs.</strong> The lowest starts at about ${P.money(Math.min(...list.map(m => m.low)), cur)}. Borrow these, or raise the budget.</p>`;
      if (not.length) html += `<h4 class="missing-later">${can.length ? 'Borrow these, or buy them later' : 'Borrow these'}</h4><p class="missing-need">${can.length ? `To buy these too, you need about ${P.money(cur === 'INR' ? Math.max(50, Math.ceil((sum(list) - most) / 50) * 50) : Math.max(92, sum(list) - most), cur)} more.` : `Buying everything starts at about ${P.money(sum(list), cur)}.`}</p>${rows(not)}`;
    } else {
      html = `<p class="missing-budget">Buying everything starts at about <strong>${P.money(sum(list), cur)}</strong>. Add a budget in step 5 to see what fits it.</p>${rows(list)}`;
    }
    box.innerHTML = `${html}<p class="price-note">These are approximate online prices in India, checked in ${P.CHECKED}. Tap "See on Google" for today's price.</p>`;
    list.forEach((m, i) => window.AvatarPreview.pieceThumb(m.item, PlannerState).then(u => { const el = box.querySelector(`[data-missing="${i}"]`); if (u && el) el.style.background = `#F6F1E8 url("${u}") center / contain no-repeat`; }).catch(() => {}));
    return true;
  }

  function renderPlanNiceToAddSection() {
    const missing = renderMissing();
    const grid = document.getElementById('nice-to-add-grid');
    if (!grid || !activeTripPlan) return;
    const list = activeTripPlan.niceToAdd || [];
    const section = document.getElementById('plan-section-add');
    if (section) section.hidden = !list.length && !missing;
    const more = document.getElementById('nice-title');
    if (more) more.hidden = !missing || !list.length;
    grid.innerHTML = list.map((item, i) => `
      <div class="nice-add-card">
        <div class="nice-add-img-wrap is-piece" data-add="${i}"></div>
        <div class="nice-add-body">
          <h4>${escapeHtml(item.name)}</h4>
          <p class="nice-add-meaning">${escapeHtml(item.meaning)}</p>
          <p class="nice-add-match">${escapeHtml(item.matchesHint)}</p>
        </div>
      </div>
    `).join('');
    list.forEach((item, i) => {
      const el = grid.querySelector(`[data-add="${i}"]`);
      const draw = item.piece && window.AvatarPreview.pieceThumb ? window.AvatarPreview.pieceThumb({ name: item.name, subCategory: item.piece, color: item.pieceColor || 'beige' }, PlannerState) : Promise.resolve('');
      draw.then(u => { el.innerHTML = `<img src="${u || item.img}" alt="${escapeHtml(item.name)}">`; }).catch(() => { el.innerHTML = `<img src="${item.img}" alt="${escapeHtml(item.name)}">`; });
    });
  }

  function renderPrintableDaysList() {
    const printBox = document.getElementById('plan-print-all-days');
    if (!printBox || !activeTripPlan) return;

    // One clean row for each outfit. The model pictures are drawn only for the PDF.
    const withModels = printBox.dataset.models === '1';
    printBox.classList.toggle('one-each', activeTripPlan.days.every(d => d.looks.length === 1));
    printBox.innerHTML = activeTripPlan.days.map(d => `
      <section class="pdf-day">
        <h4>Day ${d.dayNumber}${d.forecast ? ` · ${escapeHtml(d.forecast.dayName)}, ${escapeHtml(d.forecast.monthDay)}` : ''}<small>${escapeHtml(getUnifiedDayTempText(d))}</small></h4>
        <div class="pdf-looks">
          ${d.looks.filter(l => !l.sameAs).map(l => {
            const also = d.looks.filter(o => o.sameAs === l.activityLabel).map(o => o.activityLabel);
            return `
            <div class="pdf-look">
              <div class="pdf-model">${withModels ? window.AvatarPreview.renderItineraryAvatar(l, PlannerState) : ''}</div>
              <div class="pdf-text">
                <strong>${escapeHtml([l.activityLabel].concat(also).join(', '))}</strong>
                ${l.timeLabel ? `<small>${escapeHtml(l.timeLabel)}</small>` : ''}
                <ul>${lookPieces(l).map(p => `<li>${pieceDot(p.item)}${escapeHtml(p.item.name)}, ${escapeHtml(itemColourName(p.item).toLowerCase())}${p.item.isSuggestion ? ' (idea)' : ''}</li>`).join('')}</ul>
              </div>
            </div>`;
          }).join('')}
        </div>
      </section>`).join('');
  }

  async function prepareAndPrintPlan() {
    const printBox = document.getElementById('plan-print-all-days');
    showToast('Preparing your PDF');
    printBox.dataset.models = '1';
    renderPrintableDaysList();
    // Wait until every model picture is ready, so none is missing in the PDF.
    const started = Date.now();
    while (Date.now() - started < 60000) {
      const slots = Array.from(document.querySelectorAll('#plan-print-all-days .realistic-model-slot'));
      if (!slots.length || slots.every(s => s.querySelector('img'))) break;
      await new Promise(r => setTimeout(r, 120));
    }
    window.print();
    printBox.dataset.models = '';
  }

  function getSwatchHex(colorKey) {
    const match = PALETTE_18.find(c => c.key === String(colorKey || '').toLowerCase());
    if (match) return match.hex;
    return (window.ColorKit && window.ColorKit.hexOf(colorKey)) || '#828890';
  }

  function openPlanner() {
    openPlannerAtStep(PlannerState.currentStep || 1, {});
  }

  function setBackgroundInert(isInert) {
    ['header#navbar', 'main', 'footer#about', '.mobile-drawer'].forEach(sel => {
      const el = document.querySelector(sel);
      if (el) el.inert = !!isInert;
    });
  }

  let plannerLastFocus = null;

  function openPlannerAtStep(targetStep, options) {
    const overlay = document.getElementById('planner-overlay');
    if (!overlay) return;

    targetStep = Math.max(1, Math.min(7, Number(targetStep) || 1));
    if (targetStep >= 6 && (!isStepValid(1, false) || !isStepValid(2, false) || !isStepValid(3, false))) {
      targetStep = !isStepValid(1, false) ? 1 : (!isStepValid(2, false) ? 2 : 3);
    }

    const wasActive = overlay.classList.contains('active');
    if (!wasActive) plannerLastFocus = document.activeElement;
    overlay.classList.add('active');
    setBackgroundInert(true);
    document.body.style.overflow = 'hidden';
    PlannerState.plannerOpen = true;

    // Seed clean history chain [front -> 1 -> ... -> targetStep] or single entry for Example Trip
    if (!wasActive && window.history && typeof window.history.pushState === 'function') {
      const curState = window.history.state;
      if (options && options.singleHistoryEntry) {
        window.history.pushState({ fashionTravelPlanner: true, step: targetStep, isExample: true }, '');
      } else if (!curState || !curState.fashionTravelPlanner) {
        for (let s = 1; s <= targetStep; s++) {
          window.history.pushState({ fashionTravelPlanner: true, step: s }, '');
        }
      }
    }

    if (targetStep === 7) {
      generateSmartPackingPlan({ skipHistoryPush: true });
    } else {
      renderStepView(targetStep, { skipHistoryPush: true });
    }
    updateLiveProfileAvatar();
    persistPlannerState();
    if (!wasActive) {
      const getVisibleFocusable = () => Array.from(
        overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      ).find(el => !el.disabled && el.offsetParent !== null);
      const initialFocus = getVisibleFocusable();
      if (initialFocus) initialFocus.focus();
      requestAnimationFrame(() => {
        if (overlay.classList.contains('active') && !overlay.contains(document.activeElement)) {
          const f = getVisibleFocusable();
          if (f) f.focus();
        }
      });
    }
  }

  function closePlanner(options) {
    const overlay = document.getElementById('planner-overlay');
    if (overlay) {
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    }
    setBackgroundInert(false);
    PlannerState.plannerOpen = false;
    if (PlannerState.isExampleTrip) backToMyOwn();
    else persistPlannerState();
    if (!(options && options.fromPopState) && window.history && window.history.state && window.history.state.fashionTravelPlanner) {
      window.history.replaceState(null, '');
    }
    if (plannerLastFocus && typeof plannerLastFocus.focus === 'function') {
      plannerLastFocus.focus();
    }
  }

  // After the example, your own model, clothes and trip come back
  async function backToMyOwn() {
    resetPlannerStateToFresh();
    PlannerState.isExampleTrip = false;
    const saved = window.StorageService && await window.StorageService.loadState();
    if (saved) { saved.plannerOpen = false; applySavedState(saved); }
    else syncUIFromState();
    updateSavedTripBanner();
  }

  window.addEventListener('popstate', (event) => {
    // Close open modals first before changing planner step behind them (Part 8 & Bug #18)
    const pModal = document.getElementById('place-preview-modal');
    if (pModal && pModal.classList.contains('open')) {
      if (typeof window.closePlacePreviewModal === 'function') window.closePlacePreviewModal({ fromPopState: true });
      return;
    }
    const wModal = document.getElementById('wardrobe-item-modal');
    if (wModal && wModal.style.display !== 'none') {
      closeWardrobeModal(true);
      return;
    }

    const overlay = document.getElementById('planner-overlay');
    if (!overlay) return;
    if (overlay.classList.contains('active') && PlannerState.isExampleTrip && !(event.state && event.state.isExample)) {
      closePlanner({ fromPopState: true });
      return;
    }
    if (event.state && event.state.fashionTravelPlanner) {
      const targetStep = Number(event.state.step) || 1;
      if (!overlay.classList.contains('active')) {
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
      }
      PlannerState.plannerOpen = true;
      if (targetStep === 7 && window.activeTripPlan) {
        renderStepView(7, { skipHistoryPush: true });
      } else {
        renderStepView(targetStep, { skipHistoryPush: true });
      }
      updateLiveProfileAvatar();
    } else if (overlay.classList.contains('active')) {
      closePlanner({ fromPopState: true });
    }
  });

  function showToast(message) {
    let toast = document.getElementById('planner-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'planner-toast';
      toast.style.cssText = `
        position: fixed;
        bottom: 90px;
        left: 50%;
        transform: translateX(-50%) translateY(20px);
        background: #1E241E;
        color: #FFFDF9;
        padding: 0.75rem 1.5rem;
        border-radius: 9999px;
        font-size: 0.88rem;
        font-weight: 600;
        box-shadow: 0 10px 28px rgba(42, 34, 24, 0.22);
        z-index: 3000;
        opacity: 0;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        pointer-events: none;
      `;
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(-50%) translateY(20px)';
    }, 2800);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function startPlaceTrip(placeInfo) {
    if (!placeInfo) {
      openPlanner();
      return;
    }
    PlannerState.isExampleTrip = false;
    keepTrip();
    clearTrip(); // your model and clothes stay
    PlannerState.selectedPlace = {
      name: placeInfo.name,
      country: placeInfo.country,
      state: '',
      displayLabel: placeInfo.displayLabel || `${placeInfo.name}, ${placeInfo.country}`,
      lat: placeInfo.lat,
      lon: placeInfo.lon,
      isRegion: false
    };
    PlannerState.destination = PlannerState.selectedPlace.displayLabel;
    PlannerState.coordinates = { lat: placeInfo.lat, lon: placeInfo.lon };

    const destInput = document.getElementById('destination-input');
    if (destInput) destInput.value = PlannerState.destination;
    syncUIFromState();
    openPlannerAtStep(PlannerState.who ? 2 : 1, {});
    showToast(`Place selected: ${placeInfo.name}`);
  }

  async function openExampleTrip() {
    const WS = window.WeatherService;
    if (!WS) return;
    showToast('Loading example trip with live Lake Como weather...');
    const todayYMD = WS.getLocalTodayYMD();
    const startYMD = WS.addDaysYMD(todayYMD, 1);
    const endYMD = WS.addDaysYMD(todayYMD, 4);
    const lakeComo = {
      name: 'Como',
      country: 'Italy',
      state: 'Lombardy',
      displayLabel: 'Lake Como, Lombardy, Italy',
      lat: 45.985,
      lon: 9.257,
      isRegion: false
    };

    try {
      const weatherPayload = await WS.fetchTripWeather(lakeComo.lat, lakeComo.lon, startYMD, endYMD, { isRegion: false });
      if (!weatherPayload || weatherPayload.error) {
        showToast("We couldn't get live weather for the example trip right now.");
        return;
      }
      persistPlannerState();
      PlannerState.isExampleTrip = true;
      resetPlannerStateToFresh();
      PlannerState.who = 'women';
      PlannerState.modelChoice = 'women';
      PlannerState.heightNotSpecified = true;
      PlannerState.clothingSize = 'M';
      PlannerState.selectedPlace = lakeComo;
      PlannerState.destination = lakeComo.displayLabel;
      PlannerState.coordinates = { lat: lakeComo.lat, lon: lakeComo.lon };
      PlannerState.startDate = startYMD;
      PlannerState.endDate = endYMD;
      PlannerState.durationDays = 4;
      PlannerState.durationNights = 3;
      PlannerState.weather = weatherPayload;
      PlannerState.activities = ['sightseeing', 'dinner', 'relaxing'];
      PlannerState.styles = ['elegant', 'minimal'];
      PlannerState.fitPreference = 'regular';
      PlannerState.colorsLove = ['beige', 'terracotta', 'olive'];
      syncUIFromState();
      openPlannerAtStep(7, { singleHistoryEntry: true });
    } catch (err) {
      showToast("We couldn't get live weather for the example trip right now.");
    }
  }

  // Expose global interface for deep links and landing page integration
  window.PlannerEngine = {
    open: openPlanner,
    close: closePlanner,
    goToStep: goToStep,
    startPlaceTrip: startPlaceTrip,
    openExampleTrip: openExampleTrip
  };

  window.openPlanner = openPlanner;
  window.closePlanner = closePlanner;

})();
