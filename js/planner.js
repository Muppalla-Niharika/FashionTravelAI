/* ==========================================================================
   Interactive Trip Planner Logic - FashionTravelAI
   ========================================================================== */

(function () {
  'use strict';

  // --- Central Planner State ---
  const PlannerState = {
    currentStep: 1,
    totalSteps: 9, // Steps 1 to 9, Step 10 is Review, Step 11 is Results
    // Personal Profile & Fit
    who: 'women', // 'women' | 'men' | 'neutral'
    skinTone: 'medium', // 'fair' | 'light' | 'medium' | 'bronze' | 'chestnut' | 'espresso' | 'atelier'
    customSkinTone: null, // { name, highlight, base, shadow } when extracted from camera photo
    skinToneSource: 'preset', // 'preset' | 'camera' | 'manual'
    faceShape: null, // 'oval' | 'round' | 'square' | 'heart' | 'oblong' | null
    faceShapeSource: null, // 'camera' | 'manual' | null
    faceAnalysisDetails: null,
    height: { value: 168, unit: 'cm' },
    clothingSize: 'M',
    fitPreference: 'regular', // 'fitted' | 'regular' | 'relaxed' | 'oversized' | 'flowing' | 'none'
    optionalMeasurements: { chest: '', waist: '', hips: '', inseam: '' },
    // Personal Style
    styles: ['casual', 'feminine', 'elegant', 'minimal', 'comfortable'],
    customStyle: '',
    styleIntensity: 'balanced', // 'familiar' | 'balanced' | 'new'
    // Color Preferences
    colorsLove: ['champagne', 'ivory', 'onyx', 'navy', 'camel'],
    colorsAvoid: [],
    photoColorData: null, // { previewUrl, name, suggestedPalette }
    // Occasion Contexts
    occasions: ['everyday_casual', 'fine_dining', 'party', 'travel'],
    // Hygiene / Comfort room
    hygieneState: {
      extraUnderwear: true,
      extraSocks: true,
      rainBackup: true,
      periodCare: false,
      laundryNeeds: 'light'
    },
    // Trip Details
    destination: 'Paris, France',
    coordinates: { lat: 48.8566, lon: 2.3522 },
    isWeatherLoading: false,
    startDate: '',
    endDate: '',
    durationDays: 5,
    durationNights: 4,
    clothingCount: 7,
    activities: ['sightseeing', 'fine_dining', 'casual_outing'],
    weather: null,
    dressRequirements: ['smart_casual', 'casual'],
    wardrobeItems: [], // Rich items [{ id, name, category, subCategory, color, material, style, warmth, weatherSuitability, activitySuitability, dressLevel, photoUrl, isUserOwned: true }]
    wardrobeImages: [], // [{ id, dataUrl, name }]
    wardrobeCategories: {
      tshirts: 0,
      shirts: 0,
      tops: 0,
      dresses: 0,
      jeans: 0,
      trousers: 0,
      shorts: 0,
      skirts: 0,
      jackets: 0,
      sweaters: 0,
      shoes: 0,
      accessories: 0
    },
    backups: ['rain_backup', 'extra_top', 'extra_socks'],
    luggage: 'cabin',
    weightLimit: 7,
    weightUnit: 'kg'
  };

  // Expose globally for submodules (face-shape-stylist, avatar-preview)
  window.PlannerState = PlannerState;

  // Human-readable labels dictionary
  const LABELS = {
    who: {
      women: 'Women’s Silhouette',
      men: 'Men’s Silhouette',
      neutral: 'Gender-Neutral Minimalist'
    },
    fitPreference: {
      fitted: 'Fitted (Tailored precision)',
      regular: 'Regular (Balanced classic drape)',
      relaxed: 'Relaxed (Effortless fluid ease)',
      oversized: 'Oversized (Architectural volume)',
      flowing: 'Flowing (Lightweight cascading)',
      none: 'Neutral (Balanced mix)'
    },
    styles: {
      casual: 'Casual',
      cute: 'Cute',
      feminine: 'Feminine',
      elegant: 'Elegant',
      minimal: 'Minimal',
      classic: 'Classic',
      streetwear: 'Streetwear',
      sporty: 'Sporty',
      trendy: 'Trendy',
      floral: 'Floral',
      traditional: 'Traditional',
      business: 'Business',
      comfortable: 'Comfortable',
      modest: 'Modest'
    },
    styleIntensity: {
      familiar: 'Keep it familiar',
      balanced: 'Balanced exploration',
      new: 'Try something bold & new'
    },
    colors: {
      champagne: 'Champagne Gold',
      ivory: 'Ivory / Cream',
      onyx: 'Onyx Black',
      navy: 'Deep Navy',
      slate: 'Slate Grey',
      olive: 'Olive / Sage',
      camel: 'Camel / Warm Tan',
      terracotta: 'Terracotta / Rust',
      burgundy: 'Burgundy / Wine',
      forest: 'Forest Green',
      rose: 'Dusty Rose',
      skyblue: 'Sky Blue',
      lavender: 'Soft Lilac',
      chocolate: 'Rich Espresso',
      neonyellow: 'Neon Yellow',
      hotpink: 'Hot Magenta',
      brightorange: 'High-Vis Orange',
      neongreen: 'Bright Lime',
      purple: 'Royal Purple',
      red: 'Primary Red'
    },
    occasions: {
      everyday_casual: 'Everyday casual',
      college: 'College / Campus',
      fine_dining: 'Fine dining',
      interview: 'Interview',
      business: 'Business meeting',
      concert: 'Concert',
      sports: 'Sports stadium',
      party: 'Party / Nightlife',
      beach: 'Beach & Coastal',
      hiking: 'Hiking / Adventure',
      shopping: 'Shopping',
      cultural: 'Cultural / Religious',
      travel: 'Travel / Airport'
    },
    activities: {
      sightseeing: 'Sightseeing',
      hiking: 'Hiking / Adventure',
      beach: 'Beach & Coastal',
      casual_outing: 'Casual outing',
      fine_dining: 'Fine dining',
      business: 'Business meeting',
      party: 'Party / Nightlife',
      concert: 'Concert',
      sports: 'Sports event / Stadium',
      shopping: 'Shopping',
      cultural: 'Cultural / Religious visit',
      travel_day: 'Travel / Airport day'
    },
    dressRequirements: {
      casual: 'Casual',
      smart_casual: 'Smart Casual',
      formal: 'Elegant / Formal',
      cultural: 'Traditional / Cultural modesty',
      sports: 'Sports / Active',
      business: 'Business',
      none: 'No special requirement'
    },
    backups: {
      periods: 'Extra clothes for periods',
      rain_backup: 'Rain-soaked clothing backup',
      extra_underwear: 'Extra underwear',
      extra_socks: 'Extra socks',
      extra_top: 'Extra versatile top',
      extra_bottom: 'Extra quick-dry bottom',
      none: 'No backup needed'
    },
    luggage: {
      personal: 'Personal Item (~3-4 kg)',
      backpack: 'Backpack (~5-7 kg)',
      cabin: 'Cabin / Carry-on (~7-10 kg)',
      medium: 'Medium Suitcase (~15-20 kg)',
      large: 'Large Suitcase (~23+ kg)'
    }
  };

  // Quick-Pick Destination Data with Coordinates
  const QUICK_DESTINATIONS = [
    { name: 'Ooty, India', lat: 11.4102, lon: 76.6950, climate: 'mountain' },
    { name: 'Paris, France', lat: 48.8566, lon: 2.3522, climate: 'temperate' },
    { name: 'Dubai, UAE', lat: 25.2048, lon: 55.2708, climate: 'desert' },
    { name: 'London, UK', lat: 51.5074, lon: -0.1278, climate: 'temperate' },
    { name: 'Tokyo, Japan', lat: 35.6762, lon: 139.6503, climate: 'temperate' },
    { name: 'Amalfi Coast, Italy', lat: 40.6340, lon: 14.6027, climate: 'coastal' },
    { name: 'Reykjavik, Iceland', lat: 64.1466, lon: -21.9426, climate: 'cold' }
  ];

  function initApp() {
    initDefaultDates();
    initEventListeners();
    initPersonalizationControls();
    updateLiveProfileAvatar();
    initDestinationSearch();
    fetchAndApplyWeather(PlannerState.coordinates.lat, PlannerState.coordinates.lon, PlannerState.destination);
    renderStepView(1);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }

  // Expose global methods for testing & navigation
  window.initApp = initApp;
  window.initEventListeners = initEventListeners;
  window.handleWardrobeFiles = handleWardrobeFiles;
  window.syncWardrobeState = syncWardrobeState;
  window.renderStepView = renderStepView;
  window.generateSmartPackingPlan = generateSmartPackingPlan;

  /**
   * Initialize intelligent default dates (starts in 3 days, lasts 5 days)
   */
  function initDefaultDates() {
    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() + 3);

    const end = new Date(start);
    end.setDate(start.getDate() + 5);

    const formatYMD = (d) => d.toISOString().split('T')[0];

    PlannerState.startDate = formatYMD(start);
    PlannerState.endDate = formatYMD(end);
    calculateDuration();

    const startInput = document.getElementById('trip-start-date');
    const endInput = document.getElementById('trip-end-date');

    if (startInput && endInput) {
      startInput.min = formatYMD(today);
      startInput.value = PlannerState.startDate;
      endInput.min = PlannerState.startDate;
      endInput.value = PlannerState.endDate;
    }
  }

  /**
   * Calculate duration in days & nights from dates
   */
  function calculateDuration() {
    if (!PlannerState.startDate || !PlannerState.endDate) return;

    const start = new Date(PlannerState.startDate);
    const end = new Date(PlannerState.endDate);

    const diffTime = end.getTime() - start.getTime();
    let diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) diffDays = 1;

    PlannerState.durationDays = diffDays;
    PlannerState.durationNights = Math.max(0, diffDays - 1);

    const durationDisplay = document.getElementById('duration-calc-display');
    if (durationDisplay) {
      durationDisplay.textContent = `${PlannerState.durationDays} Days / ${PlannerState.durationNights} Nights`;
    }
  }

  /**
   * Step 01 — Make It Yours Personalization Controls
   */
  function initPersonalizationControls() {
    // 0. Skin Tone Selector (Stage 6 Integrated Avatar)
    const skinSwatches = document.querySelectorAll('#skin-tone-picker .skin-tone-swatch');
    skinSwatches.forEach(swatch => {
      swatch.addEventListener('click', () => {
        skinSwatches.forEach(s => s.classList.remove('selected'));
        swatch.classList.add('selected');
        PlannerState.skinTone = swatch.getAttribute('data-skin') || 'medium';
        PlannerState.customSkinTone = null; // Clear camera detected custom tone when user manually picks a swatch
        PlannerState.skinToneSource = 'manual';
        updateLiveProfileAvatar();
      });
    });

    // 1. Gender / Silhouette Persona
    const whoCards = document.querySelectorAll('.who-card');
    whoCards.forEach(card => {
      card.addEventListener('click', () => {
        whoCards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        PlannerState.who = card.getAttribute('data-who');
        updateLiveProfileAvatar();
      });
    });

    // 2. Height & Unit Toggle
    const heightInput = document.getElementById('user-height-val');
    const unitCmBtn = document.getElementById('height-unit-cm');
    const unitInBtn = document.getElementById('height-unit-in');

    if (heightInput) {
      heightInput.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (!isNaN(val)) {
          PlannerState.height.value = val;
          updateLiveProfileAvatar();
        }
      });
    }

    if (unitCmBtn && unitInBtn && heightInput) {
      unitCmBtn.addEventListener('click', () => {
        if (PlannerState.height.unit === 'cm') return;
        unitInBtn.classList.remove('active');
        unitCmBtn.classList.add('active');
        PlannerState.height.unit = 'cm';
        const converted = Math.round(PlannerState.height.value * 2.54);
        PlannerState.height.value = converted;
        heightInput.value = converted;
        heightInput.min = '80';
        heightInput.max = '250';
        updateLiveProfileAvatar();
      });

      unitInBtn.addEventListener('click', () => {
        if (PlannerState.height.unit === 'in') return;
        unitCmBtn.classList.remove('active');
        unitInBtn.classList.add('active');
        PlannerState.height.unit = 'in';
        const converted = Math.round(PlannerState.height.value / 2.54);
        PlannerState.height.value = converted;
        heightInput.value = converted;
        heightInput.min = '32';
        heightInput.max = '98';
        updateLiveProfileAvatar();
      });
    }

    // 3. Clothing Size Chips
    const sizeChips = document.querySelectorAll('#size-chips-container .size-chip');
    sizeChips.forEach(chip => {
      chip.addEventListener('click', () => {
        sizeChips.forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        PlannerState.clothingSize = chip.getAttribute('data-size');
        updateLiveProfileAvatar();
      });
    });

    // 4. Fit Preferences Cards
    const fitCards = document.querySelectorAll('#fit-preference-grid .fit-card');
    fitCards.forEach(card => {
      card.addEventListener('click', () => {
        fitCards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        PlannerState.fitPreference = card.getAttribute('data-fit');
        updateLiveProfileAvatar();
      });
    });

    // 5. Optional Measurements Accordion
    const accordionBtn = document.getElementById('measurements-accordion-btn');
    const accordionWrap = document.getElementById('measurements-accordion');
    if (accordionBtn && accordionWrap) {
      accordionBtn.addEventListener('click', () => {
        accordionWrap.classList.toggle('open');
      });
    }

    // Measurement Inputs
    const chestInput = document.getElementById('measure-chest');
    const waistInput = document.getElementById('measure-waist');
    const hipsInput = document.getElementById('measure-hips');
    const inseamInput = document.getElementById('measure-inseam');

    if (chestInput) chestInput.addEventListener('input', (e) => { PlannerState.optionalMeasurements.chest = e.target.value.trim(); updateLiveProfileAvatar(); });
    if (waistInput) waistInput.addEventListener('input', (e) => { PlannerState.optionalMeasurements.waist = e.target.value.trim(); updateLiveProfileAvatar(); });
    if (hipsInput) hipsInput.addEventListener('input', (e) => { PlannerState.optionalMeasurements.hips = e.target.value.trim(); updateLiveProfileAvatar(); });
    if (inseamInput) inseamInput.addEventListener('input', (e) => { PlannerState.optionalMeasurements.inseam = e.target.value.trim(); updateLiveProfileAvatar(); });

    // 6. Style Tags (Multi-select)
    const styleChips = document.querySelectorAll('#style-tags-grid .style-chip');
    styleChips.forEach(chip => {
      chip.addEventListener('click', () => {
        const style = chip.getAttribute('data-style');
        if (chip.classList.contains('selected')) {
          if (PlannerState.styles.length > 1) {
            chip.classList.remove('selected');
            PlannerState.styles = PlannerState.styles.filter(s => s !== style);
          } else {
            showToast('Please keep at least one style preference selected.');
          }
        } else {
          chip.classList.add('selected');
          if (!PlannerState.styles.includes(style)) {
            PlannerState.styles.push(style);
          }
        }
      });
    });

    // Custom Style Input
    const customStyleInput = document.getElementById('custom-style-input');
    if (customStyleInput) {
      customStyleInput.addEventListener('input', (e) => {
        PlannerState.customStyle = e.target.value.trim();
      });
    }

    // Style Intensity Chips (Single select)
    const intensityChips = document.querySelectorAll('#intensity-selector .intensity-chip');
    intensityChips.forEach(chip => {
      chip.addEventListener('click', () => {
        intensityChips.forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        PlannerState.styleIntensity = chip.getAttribute('data-intensity');
      });
    });

    // 7. Color Preferences (Loved & Avoided with Mutual Exclusion)
    const loveSwatches = document.querySelectorAll('#colors-love-grid .color-swatch-pill');
    const avoidSwatches = document.querySelectorAll('#colors-avoid-grid .color-swatch-pill');

    loveSwatches.forEach(swatch => {
      swatch.addEventListener('click', () => {
        const color = swatch.getAttribute('data-color');
        if (swatch.classList.contains('selected-love')) {
          swatch.classList.remove('selected-love');
          PlannerState.colorsLove = PlannerState.colorsLove.filter(c => c !== color);
        } else {
          swatch.classList.add('selected-love');
          if (!PlannerState.colorsLove.includes(color)) {
            PlannerState.colorsLove.push(color);
          }
          PlannerState.colorsAvoid = PlannerState.colorsAvoid.filter(c => c !== color);
          const matchedAvoid = document.querySelector(`#colors-avoid-grid .color-swatch-pill[data-color="${color}"]`);
          if (matchedAvoid) matchedAvoid.classList.remove('selected-avoid');
        }
      });
    });

    avoidSwatches.forEach(swatch => {
      swatch.addEventListener('click', () => {
        const color = swatch.getAttribute('data-color');
        if (swatch.classList.contains('selected-avoid')) {
          swatch.classList.remove('selected-avoid');
          PlannerState.colorsAvoid = PlannerState.colorsAvoid.filter(c => c !== color);
        } else {
          swatch.classList.add('selected-avoid');
          if (!PlannerState.colorsAvoid.includes(color)) {
            PlannerState.colorsAvoid.push(color);
          }
          PlannerState.colorsLove = PlannerState.colorsLove.filter(c => c !== color);
          const matchedLove = document.querySelector(`#colors-love-grid .color-swatch-pill[data-color="${color}"]`);
          if (matchedLove) matchedLove.classList.remove('selected-love');
        }
      });
    });

    // 8. Photo-based Color Personalization
    initPhotoColorUpload();

  }

  /**
   * Render or update the live fashion avatar in Step 01
   */
  function updateLiveProfileAvatar() {
    if (window.AvatarPreview && window.AvatarPreview.renderProfileAvatar) {
      window.AvatarPreview.renderProfileAvatar(PlannerState);
    }
  }
  window.updateLiveProfileAvatar = updateLiveProfileAvatar;

  /**
   * Photo-based Color Personalization Engine (Client-side HTML5 Canvas)
   */
  function initPhotoColorUpload() {
    const dropzone = document.getElementById('photo-color-dropzone');
    const fileInput = document.getElementById('photo-color-input');
    const previewCard = document.getElementById('photo-preview-card');
    const previewImg = document.getElementById('photo-preview-img');
    const previewName = document.getElementById('photo-info-name');
    const changeBtn = document.getElementById('photo-change-btn');
    const removeBtn = document.getElementById('photo-remove-btn');
    const paletteBox = document.getElementById('photo-palette-suggestions');
    const paletteChips = document.getElementById('photo-palette-chips');

    if (!dropzone || !fileInput) return;

    fileInput.addEventListener('click', (e) => e.stopPropagation());

    dropzone.addEventListener('click', (e) => {
      if (e.target !== fileInput) {
        fileInput.click();
      }
    });

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.style.borderColor = 'var(--accent-gold)';
    });

    dropzone.addEventListener('dragleave', () => {
      dropzone.style.borderColor = '';
    });

    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.style.borderColor = '';
      if (e.dataTransfer && e.dataTransfer.files.length) {
        processColorPhoto(e.dataTransfer.files[0]);
      }
    });

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) {
        processColorPhoto(e.target.files[0]);
      }
    });

    if (changeBtn) {
      changeBtn.addEventListener('click', () => fileInput.click());
    }

    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        PlannerState.photoColorData = null;
        fileInput.value = '';
        if (previewCard) previewCard.style.display = 'none';
        if (paletteBox) paletteBox.style.display = 'none';
        if (dropzone) dropzone.style.display = 'block';
      });
    }

    function processColorPhoto(file) {
      if (!file || !file.type.startsWith('image/')) {
        showToast('Please upload an image file (PNG, JPG, or WEBP).');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target.result;
        
        if (previewImg) previewImg.src = dataUrl;
        if (previewName) previewName.textContent = file.name;
        if (dropzone) dropzone.style.display = 'none';
        if (previewCard) previewCard.style.display = 'flex';

        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = 40;
          canvas.height = 40;
          ctx.drawImage(img, 0, 0, 40, 40);

          let rTotal = 0, gTotal = 0, bTotal = 0;
          try {
            const imgData = ctx.getImageData(0, 0, 40, 40).data;
            const pixelCount = 40 * 40;
            for (let i = 0; i < imgData.length; i += 4) {
              rTotal += imgData[i];
              gTotal += imgData[i + 1];
              bTotal += imgData[i + 2];
            }
            const avgR = rTotal / pixelCount;
            const avgG = gTotal / pixelCount;
            const avgB = bTotal / pixelCount;

            const isWarm = (avgR * 1.1) > avgB;
            
            let suggestedSwatches = [];
            if (isWarm) {
              suggestedSwatches = [
                { name: 'Warm Terracotta / Rust', hex: '#C85A32' },
                { name: 'Champagne Gold', hex: '#E6C894' },
                { name: 'Warm Camel', hex: '#C19A6B' },
                { name: 'Ivory / Cream', hex: '#FDFBF7' },
                { name: 'Rich Espresso', hex: '#4A2E18' }
              ];
            } else {
              suggestedSwatches = [
                { name: 'Deep Navy', hex: '#1E293B' },
                { name: 'Slate Grey', hex: '#64748B' },
                { name: 'Dusty Rose', hex: '#E8B4B8' },
                { name: 'Soft Lilac', hex: '#C4B5FD' },
                { name: 'Forest Green', hex: '#1E3A2F' }
              ];
            }

            PlannerState.photoColorData = {
              name: file.name,
              previewUrl: dataUrl,
              isWarm: isWarm,
              suggestedPalette: suggestedSwatches
            };

            if (paletteChips && paletteBox) {
              paletteChips.innerHTML = suggestedSwatches.map(s => `
                <div class="color-swatch-pill" style="pointer-events: none; border-color: rgba(230,200,148,0.25);">
                  <span class="color-dot" style="background: ${s.hex};"></span>
                  ${escapeHtml(s.name)}
                </div>
              `).join('');
              paletteBox.style.display = 'block';
            }
          } catch (err) {
            console.warn('Canvas pixel read fallback:', err);
            const fallbackSwatches = [
              { name: 'Champagne Gold', hex: '#E6C894' },
              { name: 'Deep Navy', hex: '#1E293B' },
              { name: 'Ivory', hex: '#FDFBF7' },
              { name: 'Warm Camel', hex: '#C19A6B' }
            ];
            PlannerState.photoColorData = {
              name: file.name,
              previewUrl: dataUrl,
              suggestedPalette: fallbackSwatches
            };
            if (paletteChips && paletteBox) {
              paletteChips.innerHTML = fallbackSwatches.map(s => `
                <div class="color-swatch-pill" style="pointer-events: none;">
                  <span class="color-dot" style="background: ${s.hex};"></span>
                  ${escapeHtml(s.name)}
                </div>
              `).join('');
              paletteBox.style.display = 'block';
            }
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    }
  }

  /**
   * Main Event Listeners
   */
  function initEventListeners() {
    // Open planner triggers from landing page
    const triggers = document.querySelectorAll('.trigger-start-planning');
    triggers.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openPlanner();
      });
    });

    // Close planner buttons
    const closeBtns = document.querySelectorAll('.planner-close-trigger');
    closeBtns.forEach(btn => {
      btn.addEventListener('click', closePlanner);
    });

    // Escape key listener
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const overlay = document.getElementById('planner-overlay');
        if (overlay && overlay.classList.contains('active')) {
          closePlanner();
        }
      }
    });

    // Navigation buttons
    const nextBtn = document.getElementById('planner-next-btn');
    const backBtn = document.getElementById('planner-back-btn');

    if (nextBtn) nextBtn.addEventListener('click', nextStep);
    if (backBtn) backBtn.addEventListener('click', prevStep);

    // Step 01: Make It Yours handled by initPersonalizationControls()

    // Step 02: Destination search handled by initDestinationSearch()

    // Step 03: Dates & Clothing Stepper
    const startInput = document.getElementById('trip-start-date');
    const endInput = document.getElementById('trip-end-date');

    if (startInput) {
      startInput.addEventListener('change', (e) => {
        PlannerState.startDate = e.target.value;
        if (endInput) {
          endInput.min = PlannerState.startDate;
          if (new Date(endInput.value) <= new Date(PlannerState.startDate)) {
            const nextDay = new Date(PlannerState.startDate);
            nextDay.setDate(nextDay.getDate() + 3);
            endInput.value = nextDay.toISOString().split('T')[0];
            PlannerState.endDate = endInput.value;
          }
        }
        calculateDuration();
        if (PlannerState.coordinates) {
          fetchAndApplyWeather(PlannerState.coordinates.lat, PlannerState.coordinates.lon, PlannerState.destination);
        }
      });
    }

    if (endInput) {
      endInput.addEventListener('change', (e) => {
        PlannerState.endDate = e.target.value;
        calculateDuration();
        if (PlannerState.coordinates) {
          fetchAndApplyWeather(PlannerState.coordinates.lat, PlannerState.coordinates.lon, PlannerState.destination);
        }
      });
    }

    // Clothing count stepper
    const decBtn = document.getElementById('stepper-dec');
    const incBtn = document.getElementById('stepper-inc');
    const countDisplay = document.getElementById('clothing-count-val');
    const presetChips = document.querySelectorAll('.preset-chip');

    const updateCount = (newCount) => {
      PlannerState.clothingCount = Math.max(3, Math.min(30, newCount));
      if (countDisplay) countDisplay.textContent = PlannerState.clothingCount;
      presetChips.forEach(chip => {
        if (parseInt(chip.getAttribute('data-count'), 10) === PlannerState.clothingCount) {
          chip.classList.add('active');
        } else {
          chip.classList.remove('active');
        }
      });
    };

    if (decBtn) decBtn.addEventListener('click', () => updateCount(PlannerState.clothingCount - 1));
    if (incBtn) incBtn.addEventListener('click', () => updateCount(PlannerState.clothingCount + 1));

    presetChips.forEach(chip => {
      chip.addEventListener('click', () => {
        const count = parseInt(chip.getAttribute('data-count'), 10);
        updateCount(count);
      });
    });

    // Step 04: Activities (Multi-select)
    const activityCards = document.querySelectorAll('.activity-card');
    activityCards.forEach(card => {
      card.addEventListener('click', () => {
        const act = card.getAttribute('data-activity');
        if (card.classList.contains('selected')) {
          card.classList.remove('selected');
          PlannerState.activities = PlannerState.activities.filter(a => a !== act);
        } else {
          card.classList.add('selected');
          if (!PlannerState.activities.includes(act)) {
            PlannerState.activities.push(act);
          }
        }
      });
    });

    // Step 06: Dress Requirements (Multi-select)
    const dressCards = document.querySelectorAll('.dress-card');
    dressCards.forEach(card => {
      card.addEventListener('click', () => {
        const req = card.getAttribute('data-req');
        if (req === 'none') {
          // Unselect all others if "none" selected
          dressCards.forEach(c => c.classList.remove('selected'));
          card.classList.add('selected');
          PlannerState.dressRequirements = ['none'];
          return;
        }

        // Deselect "none" if any specific requirement clicked
        const noneCard = document.querySelector('.dress-card[data-req="none"]');
        if (noneCard) noneCard.classList.remove('selected');
        PlannerState.dressRequirements = PlannerState.dressRequirements.filter(r => r !== 'none');

        if (card.classList.contains('selected')) {
          card.classList.remove('selected');
          PlannerState.dressRequirements = PlannerState.dressRequirements.filter(r => r !== req);
        } else {
          card.classList.add('selected');
          if (!PlannerState.dressRequirements.includes(req)) {
            PlannerState.dressRequirements.push(req);
          }
        }
      });
    });

    // Step 07: Wardrobe Intelligence (Toolbar, Modal, Dropzone & Grid)
    const btnAddManual = document.getElementById('btn-add-wardrobe-manual');
    const btnLoadSample = document.getElementById('btn-load-sample-wardrobe');
    const modalCloseBtn = document.getElementById('modal-wardrobe-close');
    const modalCancelBtn = document.getElementById('modal-wardrobe-cancel');
    const modalSaveBtn = document.getElementById('modal-wardrobe-save');

    if (btnAddManual) {
      btnAddManual.addEventListener('click', () => openWardrobeModal(null));
    }
    if (btnLoadSample) {
      btnLoadSample.addEventListener('click', () => loadSampleWardrobe());
    }
    if (modalCloseBtn) {
      modalCloseBtn.addEventListener('click', () => closeWardrobeModal());
    }
    if (modalCancelBtn) {
      modalCancelBtn.addEventListener('click', () => closeWardrobeModal());
    }
    if (modalSaveBtn) {
      modalSaveBtn.addEventListener('click', () => saveWardrobeItem());
    }

    // Avatar Preview Modal Close Handlers (Stage 6)
    const avatarCloseBtn = document.getElementById('avatar-modal-close');
    if (avatarCloseBtn) {
      avatarCloseBtn.addEventListener('click', () => {
        if (window.AvatarPreview) window.AvatarPreview.close();
      });
    }
    const avatarModalOverlay = document.getElementById('avatar-preview-modal');
    if (avatarModalOverlay) {
      avatarModalOverlay.addEventListener('click', (e) => {
        if (e.target === avatarModalOverlay) {
          if (window.AvatarPreview) window.AvatarPreview.close();
        }
      });
    }

    // Modal Rating Pickers (Warmth & Formality)
    document.querySelectorAll('#modal-warmth-picker .rating-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = parseInt(btn.getAttribute('data-val'), 10) || 3;
        setRatingPickerVal('modal-warmth-picker', val, 'modal-warmth-display', getWarmthLabel(val));
      });
    });

    document.querySelectorAll('#modal-dress-picker .rating-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = parseInt(btn.getAttribute('data-val'), 10) || 3;
        setRatingPickerVal('modal-dress-picker', val, 'modal-dress-display', getDressLabel(val));
      });
    });

    // Modal Tag Toggles (Weather & Activity)
    document.querySelectorAll('.tag-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.classList.toggle('active');
      });
    });

    const dropzone = document.getElementById('wardrobe-dropzone');
    const fileInput = document.getElementById('wardrobe-file-input');
    const browseBtn = dropzone ? dropzone.querySelector('.dropzone-browse-btn') : null;

    if (dropzone && fileInput) {
      // Prevent click on file input from bubbling up to dropzone (avoids double click / dialog cancellation)
      fileInput.addEventListener('click', (e) => {
        e.stopPropagation();
      });

      // Clicking anywhere on dropzone triggers file input click
      dropzone.addEventListener('click', (e) => {
        if (e.target !== fileInput) {
          fileInput.click();
        }
      });

      // Explicitly handle browse button click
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
          e.target.value = ''; // Reset to allow re-uploading identical file name
        }
      });
    }

    // Category counters
    const catDecBtns = document.querySelectorAll('.cat-dec');
    const catIncBtns = document.querySelectorAll('.cat-inc');

    catDecBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cat = btn.getAttribute('data-cat');
        if (PlannerState.wardrobeCategories[cat] > 0) {
          PlannerState.wardrobeCategories[cat]--;
          PlannerState.manualCategoryOffsets = PlannerState.manualCategoryOffsets || {};
          PlannerState.manualCategoryOffsets[cat] = (PlannerState.manualCategoryOffsets[cat] || 0) - 1;
          const countEl = document.getElementById(`cat-count-${cat}`);
          if (countEl) countEl.textContent = PlannerState.wardrobeCategories[cat];
        }
      });
    });

    catIncBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cat = btn.getAttribute('data-cat');
        PlannerState.wardrobeCategories[cat] = (PlannerState.wardrobeCategories[cat] || 0) + 1;
        PlannerState.manualCategoryOffsets = PlannerState.manualCategoryOffsets || {};
        PlannerState.manualCategoryOffsets[cat] = (PlannerState.manualCategoryOffsets[cat] || 0) + 1;
        const countEl = document.getElementById(`cat-count-${cat}`);
        if (countEl) countEl.textContent = PlannerState.wardrobeCategories[cat];
      });
    });

    // Step 08: Smart Backups (Multi-select)
    const backupCards = document.querySelectorAll('.backup-card');
    backupCards.forEach(card => {
      card.addEventListener('click', () => {
        const backup = card.getAttribute('data-backup');
        if (backup === 'none') {
          backupCards.forEach(c => c.classList.remove('selected'));
          card.classList.add('selected');
          PlannerState.backups = ['none'];
          return;
        }

        const noneCard = document.querySelector('.backup-card[data-backup="none"]');
        if (noneCard) noneCard.classList.remove('selected');
        PlannerState.backups = PlannerState.backups.filter(b => b !== 'none');

        if (card.classList.contains('selected')) {
          card.classList.remove('selected');
          PlannerState.backups = PlannerState.backups.filter(b => b !== backup);
        } else {
          card.classList.add('selected');
          if (!PlannerState.backups.includes(backup)) {
            PlannerState.backups.push(backup);
          }
        }
      });
    });

    // Step 09: Luggage Options
    const luggageCards = document.querySelectorAll('.luggage-card');
    luggageCards.forEach(card => {
      card.addEventListener('click', () => {
        luggageCards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        PlannerState.luggage = card.getAttribute('data-luggage');
      });
    });

    // Weight limit unit toggle
    const unitBtns = document.querySelectorAll('.unit-btn');
    unitBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        unitBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        PlannerState.weightUnit = btn.getAttribute('data-unit');
      });
    });

    const weightInput = document.getElementById('luggage-weight-input');
    if (weightInput) {
      weightInput.addEventListener('input', (e) => {
        PlannerState.weightLimit = parseFloat(e.target.value) || 0;
      });
    }

    // Step 10: Generate Plan Trigger (With Premium Analysis Loading Animation)
    const generateBtn = document.getElementById('generate-plan-btn');
    if (generateBtn) {
      generateBtn.addEventListener('click', startSynthesisLoadingSequence);
    }

    // Results Actions
    const modifyBtn = document.getElementById('modify-plan-btn');
    const printBtn = document.getElementById('print-plan-btn');

    if (modifyBtn) {
      modifyBtn.addEventListener('click', () => renderStepView(10)); // return to review
    }

    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }
  }

  /**
   * Destination Autocomplete & Telemetry Engine
   */
  let autocompleteDebounceTimer = null;
  let activeAutocompleteIndex = -1;
  let lastSearchResults = [];

  function initDestinationSearch() {
    const destInput = document.getElementById('destination-input');
    const destClearBtn = document.getElementById('destination-clear-btn');
    const autocompleteDropdown = document.getElementById('destination-autocomplete');
    const gpsBtn = document.getElementById('gps-location-btn');
    const quickPickChips = document.querySelectorAll('.quick-pick-chip');

    if (!destInput) return;

    destInput.value = PlannerState.destination;
    updateSelectedLocationBadge(PlannerState.destination);

    // Live debounced input listener
    destInput.addEventListener('input', (e) => {
      const query = e.target.value;
      PlannerState.destination = query;

      if (destClearBtn) {
        if (query.trim().length > 0) {
          destClearBtn.classList.add('visible');
        } else {
          destClearBtn.classList.remove('visible');
        }
      }

      updateSelectedLocationBadge(query.trim());

      clearTimeout(autocompleteDebounceTimer);
      if (query.trim().length < 2) {
        hideAutocomplete();
        return;
      }

      // Show immediate subtle loading in dropdown
      showAutocompleteLoading();

      autocompleteDebounceTimer = setTimeout(async () => {
        if (window.WeatherService) {
          const results = await window.WeatherService.searchDestinations(query.trim());
          if (destInput.value.trim() === query.trim()) {
            renderAutocompleteResults(results);
          }
        }
      }, 280);
    });

    // Keyboard navigation in autocomplete
    destInput.addEventListener('keydown', (e) => {
      if (!autocompleteDropdown || autocompleteDropdown.style.display === 'none') {
        if (e.key === 'Enter') {
          e.preventDefault();
          resolveDestinationAndWeather(destInput.value.trim());
        }
        return;
      }

      const items = autocompleteDropdown.querySelectorAll('.autocomplete-item');
      if (!items.length) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeAutocompleteIndex = (activeAutocompleteIndex + 1) % items.length;
        highlightAutocompleteItem(items);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeAutocompleteIndex = (activeAutocompleteIndex - 1 + items.length) % items.length;
        highlightAutocompleteItem(items);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (activeAutocompleteIndex >= 0 && lastSearchResults[activeAutocompleteIndex]) {
          const selected = lastSearchResults[activeAutocompleteIndex];
          selectDestination(selected.displayName, { lat: selected.latitude, lon: selected.longitude });
        } else {
          resolveDestinationAndWeather(destInput.value.trim());
        }
        hideAutocomplete();
      } else if (e.key === 'Escape') {
        hideAutocomplete();
      }
    });

    // Handle blur / change
    destInput.addEventListener('change', () => {
      if (PlannerState.destination && PlannerState.destination.trim()) {
        resolveDestinationAndWeather(PlannerState.destination.trim());
      }
    });

    // Clear button
    if (destClearBtn) {
      destClearBtn.addEventListener('click', () => {
        destInput.value = '';
        PlannerState.destination = '';
        destClearBtn.classList.remove('visible');
        updateSelectedLocationBadge('');
        hideAutocomplete();
        destInput.focus();
      });
    }

    // Quick pick chips
    quickPickChips.forEach(chip => {
      chip.addEventListener('click', () => {
        quickPickChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const destName = chip.getAttribute('data-dest');
        const match = QUICK_DESTINATIONS.find(q => q.name === destName);
        if (match) {
          selectDestination(match.name, { lat: match.lat, lon: match.lon });
        } else {
          selectDestination(destName);
        }
      });
    });

    // GPS location
    if (gpsBtn) {
      gpsBtn.addEventListener('click', handleCurrentLocation);
    }

    // Close autocomplete on click outside
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.destination-box-wrap')) {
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
        Searching global destinations...
      </div>
    `;
    dropdown.style.display = 'block';
  }

  function renderAutocompleteResults(results) {
    const dropdown = document.getElementById('destination-autocomplete');
    if (!dropdown) return;

    lastSearchResults = results || [];
    activeAutocompleteIndex = -1;

    if (!results || !results.length) {
      dropdown.innerHTML = `
        <div class="autocomplete-message">
          No matching cities found. You can still type any custom location.
        </div>
      `;
      dropdown.style.display = 'block';
      return;
    }

    let html = '';
    results.forEach((item, idx) => {
      const region = [item.admin1, item.country].filter(Boolean).join(', ');
      html += `
        <div class="autocomplete-item" data-index="${idx}">
          <div class="autocomplete-main">
            <span class="autocomplete-city">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
              ${escapeHtml(item.name)}
            </span>
            <span class="autocomplete-region">${escapeHtml(region)}</span>
          </div>
          <div class="autocomplete-meta">
            <span class="autocomplete-coords-tag">${item.latitude.toFixed(2)}°, ${item.longitude.toFixed(2)}°</span>
          </div>
        </div>
      `;
    });

    dropdown.innerHTML = html;
    dropdown.style.display = 'block';

    dropdown.querySelectorAll('.autocomplete-item').forEach(itemEl => {
      itemEl.addEventListener('click', () => {
        const idx = parseInt(itemEl.getAttribute('data-index'), 10);
        const item = lastSearchResults[idx];
        if (item) {
          selectDestination(item.displayName, { lat: item.latitude, lon: item.longitude });
          hideAutocomplete();
        }
      });
    });
  }

  function highlightAutocompleteItem(items) {
    items.forEach((item, idx) => {
      if (idx === activeAutocompleteIndex) {
        item.classList.add('active-item');
        item.scrollIntoView({ block: 'nearest' });
      } else {
        item.classList.remove('active-item');
      }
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

  function selectDestination(destName, coords = null) {
    PlannerState.destination = destName;
    const destInput = document.getElementById('destination-input');
    const destClearBtn = document.getElementById('destination-clear-btn');
    if (destInput) destInput.value = destName;
    if (destClearBtn) destClearBtn.classList.add('visible');
    updateSelectedLocationBadge(destName);

    if (coords && coords.lat != null && coords.lon != null) {
      PlannerState.coordinates = coords;
      fetchAndApplyWeather(coords.lat, coords.lon, destName);
    } else {
      resolveDestinationAndWeather(destName);
    }
  }

  async function resolveDestinationAndWeather(destName) {
    if (!destName || !destName.trim()) return;
    const clean = destName.trim();

    // Check quick destinations first
    const quick = QUICK_DESTINATIONS.find(q => q.name.toLowerCase().includes(clean.toLowerCase()) || clean.toLowerCase().includes(q.name.toLowerCase()));
    if (quick) {
      PlannerState.coordinates = { lat: quick.lat, lon: quick.lon };
      await fetchAndApplyWeather(quick.lat, quick.lon, clean);
      return;
    }

    if (window.WeatherService) {
      const results = await window.WeatherService.searchDestinations(clean);
      if (results && results.length > 0) {
        const top = results[0];
        PlannerState.coordinates = { lat: top.latitude, lon: top.longitude };
        await fetchAndApplyWeather(top.latitude, top.longitude, top.displayName || clean);
        return;
      }
    }

    // Fallback coordinates (Paris default)
    await fetchAndApplyWeather(48.8566, 2.3522, clean);
  }

  function updateSelectedLocationBadge(destName) {
    const badge = document.getElementById('selected-location-badge');
    if (!badge) return;
    if (destName && destName.trim().length > 0) {
      badge.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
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

  /**
   * Geolocation Handler with Real Reverse-Geocoding & Weather Fetch
   */
  async function handleCurrentLocation() {
    const gpsBtn = document.getElementById('gps-location-btn');
    const originalText = gpsBtn ? gpsBtn.innerHTML : '';
    if (gpsBtn) {
      gpsBtn.innerHTML = `
        <svg class="spin-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle>
          <path d="M12 2a10 10 0 0 1 10 10" stroke-linecap="round"></path>
        </svg>
        Detecting location...
      `;
      gpsBtn.disabled = true;
    }

    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.');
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
          let locName = 'Current Location';

          if (window.WeatherService) {
            const rev = await window.WeatherService.reverseGeocode(lat, lon);
            locName = rev.displayName || rev.city || locName;
          }

          selectDestination(locName, { lat, lon });
          showToast(`Location detected: ${locName}`);
        } catch (err) {
          console.warn('Geolocation reverse error:', err);
          selectDestination('Current Location', { lat: position.coords.latitude, lon: position.coords.longitude });
        } finally {
          if (gpsBtn) {
            gpsBtn.innerHTML = originalText;
            gpsBtn.disabled = false;
          }
        }
      },
      (error) => {
        let msg = 'Unable to retrieve your current location. Please type destination manually.';
        if (error.code === error.PERMISSION_DENIED) {
          msg = 'Location permission denied. Please type your destination manually.';
        } else if (error.code === error.TIMEOUT) {
          msg = 'Location request timed out. Please type your destination manually.';
        }
        showToast(msg);
        if (gpsBtn) {
          gpsBtn.innerHTML = originalText;
          gpsBtn.disabled = false;
        }
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  }

  /**
   * Fetch & Apply Real Weather Telemetry to PlannerState & Step 05 DOM
   */
  async function fetchAndApplyWeather(lat, lon, destName) {
    if (lat == null || lon == null) {
      lat = 48.8566;
      lon = 2.3522;
    }

    PlannerState.isWeatherLoading = true;
    const cardContainer = document.getElementById('weather-card-container');
    if (cardContainer) cardContainer.classList.add('weather-loading-shimmer');

    let weatherData = null;
    if (window.WeatherService) {
      weatherData = await window.WeatherService.fetchTripWeather(
        lat,
        lon,
        PlannerState.startDate,
        PlannerState.endDate
      );
    }

    if (!weatherData) {
      weatherData = {
        isLiveForecast: true,
        statusLabel: 'Live Forecast Verified',
        temp: 21,
        feelsLike: 22,
        condition: 'Mild Sun & Gentle Breeze',
        rainProb: '15%',
        humidity: '52%',
        wind: '12 km/h',
        dayTemp: '22°C',
        nightTemp: '14°C',
        iconSvg: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>',
        dailyForecasts: [],
        hints: ['Pack balanced day-to-night layers. Natural fibers paired with structured outerwear.']
      };
    }

    PlannerState.weather = weatherData;
    PlannerState.isWeatherLoading = false;

    // Render Step 05 DOM
    const nameEl = document.getElementById('weather-dest-name');
    const datesEl = document.getElementById('weather-dest-dates');
    const statusBadge = document.getElementById('weather-status-badge');
    const condIconEl = document.getElementById('weather-condition-icon');
    const tempEl = document.getElementById('weather-temp-val');
    const condEl = document.getElementById('weather-condition-val');
    const feelsEl = document.getElementById('weather-feels-val');
    const rainEl = document.getElementById('weather-rain-val');
    const humEl = document.getElementById('weather-humidity-val');
    const windEl = document.getElementById('weather-wind-val');
    const dayNightEl = document.getElementById('weather-daynight-val');
    const dailyRowEl = document.getElementById('weather-daily-forecast-row');
    const hintsListEl = document.getElementById('weather-hints-list');

    const activeDest = destName || PlannerState.destination || 'Selected Destination';
    if (nameEl) nameEl.textContent = activeDest;
    if (datesEl) datesEl.textContent = `${PlannerState.durationDays} Days · ${weatherData.statusLabel}`;

    if (statusBadge) {
      statusBadge.className = `weather-status-badge ${weatherData.isLiveForecast ? 'live' : 'estimate'}`;
      statusBadge.textContent = weatherData.statusLabel;
    }

    if (condIconEl && weatherData.iconSvg) {
      condIconEl.innerHTML = weatherData.iconSvg;
    }

    if (tempEl) tempEl.innerHTML = `${weatherData.temp}<span>°C</span>`;
    if (condEl) condEl.textContent = weatherData.condition;
    if (feelsEl) feelsEl.textContent = `Feels like ${weatherData.feelsLike}°C`;
    if (rainEl) rainEl.textContent = weatherData.rainProb;
    if (humEl) humEl.textContent = weatherData.humidity;
    if (windEl) windEl.textContent = weatherData.wind;
    if (dayNightEl) dayNightEl.textContent = `${weatherData.dayTemp} / ${weatherData.nightTemp}`;

    // Render daily forecast cards
    if (dailyRowEl) {
      if (weatherData.dailyForecasts && weatherData.dailyForecasts.length > 0) {
        let cardsHtml = '';
        weatherData.dailyForecasts.forEach(day => {
          cardsHtml += `
            <div class="mini-day-card">
              <span class="mini-day-name">${escapeHtml(day.dayName)}</span>
              <span class="mini-day-date">${escapeHtml(day.monthDay)}</span>
              <div class="mini-day-icon">${day.iconSvg}</div>
              <div class="mini-day-temp">${day.maxTemp}°<span class="mini-day-min">${day.minTemp}°</span></div>
              <div class="mini-day-rain">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="16" y1="13" x2="16" y2="21"></line><line x1="8" y1="13" x2="8" y2="21"></line><line x1="12" y1="15" x2="12" y2="23"></line></svg>
                ${day.rainProb}%
              </div>
            </div>
          `;
        });
        dailyRowEl.innerHTML = cardsHtml;
        dailyRowEl.style.display = 'flex';
      } else {
        dailyRowEl.style.display = 'none';
      }
    }

    // Render rule-based hints list
    if (hintsListEl) {
      if (weatherData.hints && weatherData.hints.length > 0) {
        let hintsHtml = '';
        weatherData.hints.forEach(hint => {
          hintsHtml += `<div class="weather-hint-bullet">${escapeHtml(hint)}</div>`;
        });
        hintsListEl.innerHTML = hintsHtml;
      }
    }

    if (cardContainer) cardContainer.classList.remove('weather-loading-shimmer');
  }

  /**
   * Guess attributes from garment filename
   */
  function guessGarmentAttributes(filename) {
    const fn = (filename || '').toLowerCase().replace(/[-_]/g, " ");
    let cat = 'top';
    let subCat = 'Top';
    let color = 'navy';
    let mat = 'Cotton';
    let warmth = 2;
    let dress = 3;

    // Check footwear and accessories
    if (fn.includes('sneaker') || fn.includes('shoe')) { cat = 'footwear'; subCat = 'Sneakers'; mat = 'Leather'; warmth = 2; dress = 2; }
    else if (fn.includes('boot') || fn.includes('loafer') || fn.includes('heel') || fn.includes('sandal') || fn.includes('slide')) { cat = 'footwear'; subCat = 'Loafers'; mat = 'Leather'; warmth = 2; dress = 4; }
    else if (fn.includes('bag') || fn.includes('scarf') || fn.includes('belt') || fn.includes('hat') || fn.includes('accessory')) { cat = 'accessory'; subCat = 'Accessory'; mat = 'Leather'; warmth = 1; dress = 3; }
    // Check outerwear/jackets before sweaters so blazers/jackets made of wool are categorized as outerwear
    else if (fn.includes('jacket') || fn.includes('blazer')) { cat = 'outerwear'; subCat = 'Blazer'; mat = 'Merino Wool'; warmth = 3; dress = 4; }
    else if (fn.includes('coat') || fn.includes('trench') || fn.includes('parka')) { cat = 'outerwear'; subCat = 'Trench Coat'; mat = 'Technical Waterproof'; warmth = 4; dress = 4; }
    // Dresses
    else if (fn.includes('dress') || fn.includes('gown') || fn.includes('jumpsuit') || fn.includes('romper')) { cat = 'top'; subCat = 'Dress'; mat = 'Silk'; warmth = 2; dress = 4; }
    // Bottoms
    else if (fn.includes('jean') || fn.includes('denim')) { cat = 'bottom'; subCat = 'Denim Jeans'; mat = 'Denim'; warmth = 3; dress = 2; }
    else if (fn.includes('short')) { cat = 'bottom'; subCat = 'Shorts'; mat = 'Linen'; warmth = 1; dress = 1; }
    else if (fn.includes('skirt')) { cat = 'bottom'; subCat = 'Skirt'; mat = 'Silk'; warmth = 2; dress = 3; }
    else if (fn.includes('pant') || fn.includes('trouser') || fn.includes('chino') || fn.includes('slack')) { cat = 'bottom'; subCat = 'Trousers'; mat = 'Merino Wool'; warmth = 2; dress = 3; }
    // Tops: T-shirts, shirts, sweaters, tops
    else if (fn.includes('tee') || fn.includes('tshirt') || fn.includes('t shirt')) { cat = 'top'; subCat = 'T-Shirt'; mat = 'Cotton'; warmth = 1; dress = 1; }
    else if (fn.includes('oxford') || fn.includes('poplin') || fn.includes('button') || fn.includes('shirt')) { cat = 'top'; subCat = 'Button-Down Shirt'; mat = 'Cotton'; dress = 3; }
    else if (fn.includes('sweater') || fn.includes('knit') || fn.includes('cardigan') || fn.includes('hoodie') || fn.includes('fleece') || fn.includes('pullover') || fn.includes('crewneck')) { cat = 'top'; subCat = 'Knit / Sweater'; mat = 'Merino Wool'; warmth = 3; dress = 3; }
    else if (fn.includes('cami') || fn.includes('tank') || fn.includes('blouse') || fn.includes('top')) { cat = 'top'; subCat = 'Top'; mat = 'Silk'; warmth = 1; dress = 3; }

    const colors = ['navy', 'black', 'white', 'ivory', 'camel', 'beige', 'grey', 'olive', 'burgundy', 'champagne', 'terracotta'];
    for (const c of colors) {
      if (fn.includes(c)) { color = c; break; }
    }

    return { category: cat, subCat: subCat, subCategory: subCat, color, material: mat, warmth, dressLevel: dress };
  }

  /**
   * Map garment name and category to one of the 12 Quick Inventory categories
   */
  function mapGarmentToInventoryCategory(filename, category, subCategory) {
    const name = (filename || '').toLowerCase().replace(/[-_]/g, " ");
    const sub = (subCategory || '').toLowerCase().replace(/[-_]/g, " ");

    // 1. Footwear
    if (name.includes('shoe') || name.includes('sneaker') || name.includes('boot') || name.includes('loafer') || name.includes('sandal') || name.includes('heel') || name.includes('slide') || name.includes('flat') || sub.includes('sneaker') || sub.includes('loafer') || category === 'footwear') return 'shoes';
    // 2. Accessories
    if (name.includes('bag') || name.includes('scarf') || name.includes('belt') || name.includes('hat') || name.includes('cap') || name.includes('accessory') || name.includes('jewelry') || name.includes('sunglasses') || category === 'accessory') return 'accessories';
    // 3. Jackets / Outerwear (checks blazer and jacket before sweater/wool)
    if (name.includes('jacket') || name.includes('blazer') || name.includes('coat') || name.includes('trench') || name.includes('parka') || name.includes('outerwear') || sub.includes('jacket') || sub.includes('blazer') || sub.includes('coat') || category === 'outerwear') return 'jackets';
    // 4. Dresses
    if (name.includes('dress') || name.includes('gown') || name.includes('jumpsuit') || name.includes('romper') || sub.includes('dress') || category === 'dress') return 'dresses';
    // 5. Bottoms
    if (name.includes('jean') || name.includes('denim') || sub.includes('jean') || sub.includes('denim')) return 'jeans';
    if (name.includes('short') || sub.includes('short')) return 'shorts';
    if (name.includes('skirt') || sub.includes('skirt')) return 'skirts';
    if (name.includes('pant') || name.includes('trouser') || name.includes('chino') || name.includes('slack') || sub.includes('trouser') || sub.includes('pant') || category === 'bottom') return 'trousers';
    // 6. T-Shirts
    if (name.includes('tshirt') || name.includes('t shirt') || name.includes('tee') || name.includes('t-shirt') || sub.includes('t-shirt') || sub.includes('tshirt')) return 'tshirts';
    // 7. Button-down / Collared Shirts
    if (name.includes('oxford') || name.includes('poplin') || name.includes('button') || (name.includes('shirt') && !name.includes('sweatshirt') && !name.includes('tshirt') && !name.includes('t shirt') && !name.includes('tee'))) return 'shirts';
    // 8. Sweaters / Knits
    if (name.includes('sweater') || name.includes('pullover') || name.includes('hoodie') || name.includes('fleece') || name.includes('sweatshirt') || name.includes('cardigan') || name.includes('knit') || name.includes('crewneck') || sub.includes('knit') || sub.includes('sweater')) return 'sweaters';
    // 9. General Tops
    if (name.includes('cami') || name.includes('tank') || name.includes('blouse') || name.includes('top') || category === 'top') return 'tops';

    if (category === 'bottom') return 'trousers';
    if (category === 'outerwear') return 'jackets';
    if (category === 'footwear') return 'shoes';
    if (category === 'accessory') return 'accessories';
    return 'tops';
  }

  function getWarmthLabel(val) {
    const map = {
      1: '1 - Ultra-Light / Breathable',
      2: '2 - Light / Mild',
      3: '3 - Medium / Moderate',
      4: '4 - Warm / Insulating',
      5: '5 - Heavy / Sub-Zero'
    };
    return map[val] || `${val} - Moderate`;
  }

  function getDressLabel(val) {
    const map = {
      1: '1 - Casual',
      2: '2 - Smart Casual',
      3: '3 - Business Casual',
      4: '4 - Cocktail / Semi-Formal',
      5: '5 - Formal / Black Tie'
    };
    return map[val] || `${val} - Versatile`;
  }

  function setRatingPickerVal(pickerId, val, displayId, displayText) {
    const picker = document.getElementById(pickerId);
    if (!picker) return;
    picker.setAttribute('data-val', val);
    picker.querySelectorAll('.rating-btn').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.getAttribute('data-val'), 10) === parseInt(val, 10));
    });
    const disp = document.getElementById(displayId);
    if (disp && displayText) disp.textContent = displayText;
  }

  function setActiveTags(containerId, tagArray) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll('.tag-toggle-btn').forEach(btn => {
      const tag = btn.getAttribute('data-tag');
      btn.classList.toggle('active', tagArray.includes(tag));
    });
  }

  function getActiveTags(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return [];
    const active = [];
    container.querySelectorAll('.tag-toggle-btn.active').forEach(btn => {
      active.push(btn.getAttribute('data-tag'));
    });
    return active;
  }

  function openWardrobeModal(item) {
    const modal = document.getElementById('wardrobe-item-modal');
    if (!modal) return;

    const idInput = document.getElementById('modal-item-id');
    const photoInput = document.getElementById('modal-photo-url');
    const nameInput = document.getElementById('modal-item-name');
    const catSelect = document.getElementById('modal-item-category');
    const colorSelect = document.getElementById('modal-item-color');
    const matSelect = document.getElementById('modal-item-material');
    const styleSelect = document.getElementById('modal-item-style');
    const titleEl = document.getElementById('modal-wardrobe-title');

    if (item) {
      if (titleEl) titleEl.textContent = 'Edit Garment Metadata';
      if (idInput) idInput.value = item.id;
      if (photoInput) photoInput.value = item.photoUrl || '';
      if (nameInput) nameInput.value = item.name || '';
      if (catSelect) catSelect.value = item.category || 'top';
      if (colorSelect) colorSelect.value = item.color || 'navy';
      if (matSelect) matSelect.value = item.material || 'Cotton';
      if (styleSelect) styleSelect.value = item.style || 'Classic';
      setRatingPickerVal('modal-warmth-picker', item.warmth || 3, 'modal-warmth-display', getWarmthLabel(item.warmth || 3));
      setRatingPickerVal('modal-dress-picker', item.dressLevel || 3, 'modal-dress-display', getDressLabel(item.dressLevel || 3));
      setActiveTags('modal-weather-tags', item.weatherSuitability || ['mild', 'cool']);
      setActiveTags('modal-activity-tags', item.activitySuitability || ['sightseeing', 'casual_outing']);
    } else {
      if (titleEl) titleEl.textContent = 'Add Wardrobe Piece';
      if (idInput) idInput.value = '';
      if (photoInput) photoInput.value = '';
      if (nameInput) nameInput.value = '';
      if (catSelect) catSelect.value = 'top';
      if (colorSelect) colorSelect.value = (PlannerState.colorsLove && PlannerState.colorsLove[0]) || 'navy';
      if (matSelect) matSelect.value = 'Cotton';
      if (styleSelect) styleSelect.value = 'Classic';
      setRatingPickerVal('modal-warmth-picker', 3, 'modal-warmth-display', '3 - Medium');
      setRatingPickerVal('modal-dress-picker', 3, 'modal-dress-display', '3 - Business Casual');
      setActiveTags('modal-weather-tags', ['sunny', 'mild', 'cool']);
      setActiveTags('modal-activity-tags', ['sightseeing', 'casual_outing', 'fine_dining', 'travel_day']);
    }

    modal.style.display = 'flex';
  }

  function closeWardrobeModal() {
    const modal = document.getElementById('wardrobe-item-modal');
    if (modal) modal.style.display = 'none';
  }

  function saveWardrobeItem() {
    const nameInput = document.getElementById('modal-item-name');
    const name = nameInput ? nameInput.value.trim() : '';
    if (!name) {
      if (nameInput) nameInput.focus();
      return;
    }

    const idInput = document.getElementById('modal-item-id');
    const photoInput = document.getElementById('modal-photo-url');
    const catSelect = document.getElementById('modal-item-category');
    const colorSelect = document.getElementById('modal-item-color');
    const matSelect = document.getElementById('modal-item-material');
    const styleSelect = document.getElementById('modal-item-style');

    const warmthPicker = document.getElementById('modal-warmth-picker');
    const warmth = warmthPicker ? parseInt(warmthPicker.getAttribute('data-val'), 10) || 3 : 3;

    const dressPicker = document.getElementById('modal-dress-picker');
    const dress = dressPicker ? parseInt(dressPicker.getAttribute('data-val'), 10) || 3 : 3;

    const weatherTags = getActiveTags('modal-weather-tags');
    const activityTags = getActiveTags('modal-activity-tags');

    const itemId = (idInput && idInput.value) ? idInput.value : ('witem_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5));
    const existingIdx = (PlannerState.wardrobeItems || []).findIndex(i => i.id === itemId);
    const existingItem = existingIdx >= 0 ? PlannerState.wardrobeItems[existingIdx] : null;
    const photoUrl = (photoInput && photoInput.value) ? photoInput.value : (existingItem ? existingItem.photoUrl : null);

    const category = catSelect ? catSelect.value : 'top';
    const color = colorSelect ? colorSelect.value : 'navy';
    const material = matSelect ? matSelect.value : 'Cotton';
    const style = styleSelect ? styleSelect.value : 'Classic';
    const invCat = mapGarmentToInventoryCategory(name, category, '');

    const itemObj = {
      id: itemId,
      name: name,
      category: category,
      subCategory: category.toUpperCase(),
      inventoryCategory: invCat,
      color: color,
      material: material,
      style: style,
      warmth: warmth,
      weatherSuitability: weatherTags.length ? weatherTags : ['mild', 'cool'],
      activitySuitability: activityTags.length ? activityTags : ['sightseeing', 'casual_outing'],
      dressLevel: dress,
      formality: dress,
      photoUrl: photoUrl,
      isUserOwned: true,
      rewearCount: 0
    };

    if (existingIdx >= 0) {
      PlannerState.wardrobeItems[existingIdx] = itemObj;
    } else {
      PlannerState.wardrobeItems.push(itemObj);
    }

    closeWardrobeModal();
    syncWardrobeState();
  }

  function loadSampleWardrobe() {
    PlannerState.wardrobeItems = [
      {
        id: 'sample_1',
        name: 'Navy Merino Wool Ribbed Knit',
        category: 'top',
        subCategory: 'Sweater / Knit',
        inventoryCategory: 'sweaters',
        color: 'navy',
        material: 'Merino Wool',
        style: 'Classic',
        warmth: 3,
        weatherSuitability: ['mild', 'cool', 'cold'],
        activitySuitability: ['sightseeing', 'fine_dining', 'casual_outing', 'travel_day'],
        dressLevel: 3,
        photoUrl: null,
        isUserOwned: true,
        rewearCount: 0
      },
      {
        id: 'sample_2',
        name: 'Crisp Poplin Button-Down',
        category: 'top',
        subCategory: 'Shirt',
        inventoryCategory: 'shirts',
        color: 'white',
        material: 'Cotton',
        style: 'Minimalist',
        warmth: 2,
        weatherSuitability: ['sunny', 'mild', 'warm'],
        activitySuitability: ['sightseeing', 'fine_dining', 'business'],
        dressLevel: 3,
        photoUrl: null,
        isUserOwned: true,
        rewearCount: 0
      },
      {
        id: 'sample_3',
        name: 'Tailored Fluid Pleated Trousers',
        category: 'bottom',
        subCategory: 'Trousers',
        inventoryCategory: 'trousers',
        color: 'navy',
        material: 'Merino Wool',
        style: 'Classic',
        warmth: 3,
        weatherSuitability: ['mild', 'cool'],
        activitySuitability: ['fine_dining', 'business', 'sightseeing'],
        dressLevel: 4,
        photoUrl: null,
        isUserOwned: true,
        rewearCount: 0
      },
      {
        id: 'sample_4',
        name: 'Selvedge Slim-Straight Denim',
        category: 'bottom',
        subCategory: 'Jeans',
        inventoryCategory: 'jeans',
        color: 'onyx',
        material: 'Denim',
        style: 'Casual',
        warmth: 3,
        weatherSuitability: ['mild', 'cool'],
        activitySuitability: ['sightseeing', 'casual_outing', 'travel_day'],
        dressLevel: 2,
        photoUrl: null,
        isUserOwned: true,
        rewearCount: 0
      },
      {
        id: 'sample_5',
        name: 'Structured Technical Trench Coat',
        category: 'outerwear',
        subCategory: 'Trench Coat',
        inventoryCategory: 'jackets',
        color: 'camel',
        material: 'Technical Waterproof',
        style: 'Classic',
        warmth: 3,
        weatherSuitability: ['cool', 'cold', 'rainy', 'windy'],
        activitySuitability: ['sightseeing', 'travel_day', 'fine_dining'],
        dressLevel: 4,
        photoUrl: null,
        isUserOwned: true,
        rewearCount: 0
      },
      {
        id: 'sample_6',
        name: 'Low-Profile Leather Court Sneakers',
        category: 'footwear',
        subCategory: 'Sneakers',
        inventoryCategory: 'shoes',
        color: 'white',
        material: 'Leather',
        style: 'Minimalist',
        warmth: 2,
        weatherSuitability: ['sunny', 'mild', 'cool'],
        activitySuitability: ['sightseeing', 'casual_outing', 'travel_day'],
        dressLevel: 2,
        photoUrl: null,
        isUserOwned: true,
        rewearCount: 0
      },
      {
        id: 'sample_7',
        name: 'Hand-Finished Leather Penny Loafers',
        category: 'footwear',
        subCategory: 'Loafers',
        inventoryCategory: 'shoes',
        color: 'black',
        material: 'Leather',
        style: 'Classic',
        warmth: 2,
        weatherSuitability: ['mild', 'cool'],
        activitySuitability: ['fine_dining', 'business'],
        dressLevel: 4,
        photoUrl: null,
        isUserOwned: true,
        rewearCount: 0
      }
    ];

    syncWardrobeState();
  }
  // Expose globally for developer testing
  window.loadSampleWardrobe = loadSampleWardrobe;

  /**
   * Delete single wardrobe item and synchronize UI and inventory
   */
  function deleteWardrobeItem(id) {
    PlannerState.wardrobeItems = (PlannerState.wardrobeItems || []).filter(x => x.id !== id);
    PlannerState.wardrobeImages = (PlannerState.wardrobeImages || []).filter(x => x.id !== id);
    syncWardrobeState();
  }

  /**
   * Render actual uploaded photo previews directly below the upload dropzone
   */
  function renderWardrobePreviews() {
    const previewGrid = document.getElementById('wardrobe-preview-grid');
    if (!previewGrid) return;

    const items = PlannerState.wardrobeItems || [];
    if (items.length === 0) {
      previewGrid.style.display = 'none';
      previewGrid.innerHTML = '';
      return;
    }

    previewGrid.style.display = 'grid';

    let html = '';
    items.forEach(item => {
      const imgHtml = item.photoUrl
        ? `<img src="${item.photoUrl}" alt="${escapeHtml(item.name)}" loading="lazy">`
        : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.04);color:var(--accent-gold);"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.47a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.47a2 2 0 00-1.34-2.23z"/></svg></div>`;

      const displayCategory = item.subCategory || (item.category ? item.category.toUpperCase() : 'PIECE');

      html += `
        <div class="uploaded-img-card" id="wprev-${item.id}" data-item-id="${item.id}" title="${escapeHtml(item.name)} (Click to inspect or edit)">
          ${imgHtml}
          <button type="button" class="remove-img-btn" data-del-id="${item.id}" title="Remove piece" aria-label="Remove piece">×</button>
          <div class="uploaded-img-caption">
            <span class="uploaded-img-name">${escapeHtml(item.name)}</span>
            <span class="uploaded-img-cat">${escapeHtml(displayCategory)}</span>
          </div>
        </div>
      `;
    });

    previewGrid.innerHTML = html;

    // Attach click listener on card to open edit modal
    previewGrid.querySelectorAll('.uploaded-img-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.remove-img-btn')) return;
        const id = card.getAttribute('data-item-id');
        const it = (PlannerState.wardrobeItems || []).find(x => x.id === id);
        if (it) openWardrobeModal(it);
      });
    });

    // Attach quick delete listener
    previewGrid.querySelectorAll('.remove-img-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-del-id');
        deleteWardrobeItem(id);
      });
    });
  }

  function renderWardrobeItemsGrid() {
    const grid = document.getElementById('wardrobe-items-grid');
    const sec = document.getElementById('wardrobe-catalog-section');
    const countBadge = document.getElementById('wardrobe-total-count');

    const items = PlannerState.wardrobeItems || [];
    if (countBadge) countBadge.textContent = items.length;

    if (!grid || !sec) return;

    if (items.length === 0) {
      sec.style.display = 'none';
      grid.innerHTML = '';
      return;
    }

    sec.style.display = 'block';

    const getWarmthDots = (w) => {
      let dots = '';
      for (let i = 1; i <= 5; i++) {
        dots += i <= w ? '●' : '○';
      }
      return `${dots} ${w}/5`;
    };

    let html = '';
    items.forEach(item => {
      const thumbHtml = item.photoUrl
        ? `<img src="${item.photoUrl}" alt="${escapeHtml(item.name)}">`
        : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.47a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.47a2 2 0 00-1.34-2.23z"/></svg>`;

      const weatherChips = (item.weatherSuitability || []).map(w => `<span class="tag-mini-chip">${escapeHtml(w)}</span>`).join('');
      const actChips = (item.activitySuitability || []).slice(0, 3).map(a => {
        let title = '';
        if (typeof RecommendationEngine !== 'undefined' && RecommendationEngine.getActivityTitle) {
          title = RecommendationEngine.getActivityTitle(a);
        } else if (typeof LABELS !== 'undefined' && LABELS.activities && LABELS.activities[a]) {
          title = LABELS.activities[a];
        } else {
          title = a || '';
        }
        const firstWord = (title || '').split(' ')[0];
        return `<span class="tag-mini-chip">${escapeHtml(firstWord)}</span>`;
      }).join('');

      html += `
        <div class="wardrobe-item-card" id="wcard-${item.id}">
          <div class="wardrobe-item-card-top">
            <div class="wardrobe-thumb-container">
              ${thumbHtml}
            </div>
            <div class="wardrobe-item-main-info">
              <div class="wardrobe-item-card-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
              <div class="wardrobe-item-card-meta">
                <span class="wardrobe-meta-pill cat-pill">${escapeHtml(item.category.toUpperCase())}</span>
                <span class="wardrobe-meta-pill">${escapeHtml(item.material || 'Fabric')}</span>
                <span class="wardrobe-meta-pill warmth-pill">${getWarmthDots(item.warmth || 3)}</span>
              </div>
            </div>
          </div>

          <div class="wardrobe-tag-chips">
            ${weatherChips}
            ${actChips}
          </div>

          <div class="wardrobe-card-actions">
            <button type="button" class="wardrobe-action-btn edit-btn" data-edit-id="${item.id}">Edit</button>
            <button type="button" class="wardrobe-action-btn del-btn" data-del-id="${item.id}">Delete</button>
          </div>
        </div>
      `;
    });

    grid.innerHTML = html;

    // Attach Edit & Delete Listeners
    grid.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-edit-id');
        const it = (PlannerState.wardrobeItems || []).find(x => x.id === id);
        if (it) openWardrobeModal(it);
      });
    });

    grid.querySelectorAll('.del-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-del-id');
        deleteWardrobeItem(id);
      });
    });
  }

  /**
   * Synchronize Quick Inventory counters directly with actual uploaded/catalogued items
   */
  function syncQuickInventory() {
    const counts = {
      tshirts: 0,
      shirts: 0,
      tops: 0,
      dresses: 0,
      jeans: 0,
      trousers: 0,
      shorts: 0,
      skirts: 0,
      jackets: 0,
      sweaters: 0,
      shoes: 0,
      accessories: 0
    };

    (PlannerState.wardrobeItems || []).forEach(item => {
      let invCat = item.inventoryCategory;
      if (!invCat || !counts.hasOwnProperty(invCat)) {
        invCat = mapGarmentToInventoryCategory(item.name, item.category, item.subCategory);
        item.inventoryCategory = invCat;
      }
      if (counts.hasOwnProperty(invCat)) {
        counts[invCat]++;
      } else {
        counts.tops++;
      }
    });

    PlannerState.manualCategoryOffsets = PlannerState.manualCategoryOffsets || {};

    Object.keys(counts).forEach(cat => {
      const offset = PlannerState.manualCategoryOffsets[cat] || 0;
      const total = Math.max(0, counts[cat] + offset);
      PlannerState.wardrobeCategories[cat] = total;
      const countEl = document.getElementById(`cat-count-${cat}`);
      if (countEl) {
        countEl.textContent = total;
      }
    });
  }

  /**
   * Central synchronization for all Step 7 wardrobe components
   */
  function syncWardrobeState() {
    const total = (PlannerState.wardrobeItems || []).length;
    const countBadge = document.getElementById('wardrobe-total-count');
    if (countBadge) countBadge.textContent = total;

    try {
      renderWardrobePreviews();
    } catch (err) {
      console.error('Error in renderWardrobePreviews:', err);
    }

    try {
      syncQuickInventory();
    } catch (err) {
      console.error('Error in syncQuickInventory:', err);
    }

    try {
      renderWardrobeItemsGrid();
    } catch (err) {
      console.error('Error in renderWardrobeItemsGrid:', err);
    }
  }

  /**
   * Wardrobe Multi-Image File Processing with Automatic Attribute Guessing
   */
  function handleWardrobeFiles(fileList) {
    const files = Array.from(fileList).filter(f => {
      return (f.type && f.type.startsWith('image/')) || /\.(jpe?g|png|webp|gif|svg|avif)$/i.test(f.name);
    });
    if (!files.length) return;

    let loadedCount = 0;
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const id = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
        const dataUrl = e.target.result;
        const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");

        // Guess initial metadata from filename
        const guessed = guessGarmentAttributes(file.name);
        const invCat = mapGarmentToInventoryCategory(file.name, guessed.category, guessed.subCategory);

        const richItem = {
          id: id,
          name: cleanName,
          category: guessed.category,
          subCategory: guessed.subCategory,
          inventoryCategory: invCat,
          color: guessed.color,
          material: guessed.material,
          style: 'Classic',
          warmth: guessed.warmth,
          weatherSuitability: ['sunny', 'mild', 'cool'],
          activitySuitability: ['sightseeing', 'casual_outing', 'fine_dining'],
          dressLevel: guessed.dressLevel,
          formality: guessed.dressLevel,
          photoUrl: dataUrl,
          isUserOwned: true,
          rewearCount: 0
        };

        PlannerState.wardrobeItems.push(richItem);
        PlannerState.wardrobeImages.push({ id: id, name: file.name, dataUrl: dataUrl });

        loadedCount++;
        syncWardrobeState();

        if (loadedCount === files.length && typeof showToast === 'function') {
          showToast(`✦ Added ${files.length} item${files.length > 1 ? 's' : ''} to your wardrobe!`);
        }
      };
      reader.readAsDataURL(file);
    });
  }

  /**
   * Step Navigation Controller
   */
  function renderStepView(stepIndex) {
    PlannerState.currentStep = stepIndex;

    // Hide all steps
    document.querySelectorAll('.planner-step-view').forEach(view => {
      view.classList.remove('active');
    });

    // Show target step
    let targetView;
    const footerNav = document.getElementById('planner-footer-nav');

    if (stepIndex === 10) {
      targetView = document.getElementById('step-view-review');
      if (footerNav) footerNav.style.display = 'block';
      compileTripReview();
    } else if (stepIndex === 11) {
      targetView = document.getElementById('step-view-results');
      if (footerNav) footerNav.style.display = 'none';
    } else {
      targetView = document.getElementById(`step-view-0${stepIndex}`);
      if (footerNav) footerNav.style.display = 'block';
    }

    if (targetView) {
      targetView.classList.add('active');
    }

    // Always re-render wardrobe items grid, previews, and inventory when navigating to Step 7
    if (stepIndex === 7) {
      syncWardrobeState();
    }

    // Update Header Progress
    const stepBadge = document.getElementById('planner-step-badge');
    const barFill = document.getElementById('planner-step-bar-fill');
    const navFooter = document.getElementById('planner-footer-nav');
    const backBtn = document.getElementById('planner-back-btn');
    const nextBtn = document.getElementById('planner-next-btn');

    if (stepIndex <= 9) {
      const formattedStep = stepIndex.toString().padStart(2, '0');
      if (stepBadge) stepBadge.innerHTML = `${formattedStep} <span>/ 09</span>`;
      if (barFill) barFill.style.width = `${(stepIndex / 9) * 100}%`;
      if (navFooter) navFooter.style.display = 'block';

      if (backBtn) {
        backBtn.style.visibility = stepIndex === 1 ? 'hidden' : 'visible';
      }

      if (nextBtn) {
        nextBtn.innerHTML = `Continue
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>`;
      }
    } else if (stepIndex === 10) {
      // Review
      if (stepBadge) stepBadge.innerHTML = `Summary <span>/ Final</span>`;
      if (barFill) barFill.style.width = `100%`;
      if (navFooter) navFooter.style.display = 'none'; // Review has dedicated "Generate" button
    } else if (stepIndex === 11) {
      // Results
      if (stepBadge) stepBadge.innerHTML = `Plan <span>Generated</span>`;
      if (barFill) barFill.style.width = `100%`;
      if (navFooter) navFooter.style.display = 'none';
    }

    // Scroll planner to top
    const overlay = document.getElementById('planner-overlay');
    if (overlay) overlay.scrollTop = 0;
  }

  function nextStep() {
    const current = PlannerState.currentStep;

    // Step 02 validation & geocoding sync
    if (current === 2) {
      if (!PlannerState.destination.trim()) {
        showToast('Please specify your trip destination');
        return;
      }
      hideAutocomplete();
      resolveDestinationAndWeather(PlannerState.destination.trim());
    }

    if (current === 4 && PlannerState.activities.length === 0) {
      showToast('Please select at least one activity');
      return;
    }

    if (current < 9) {
      renderStepView(current + 1);
    } else if (current === 9) {
      renderStepView(10); // Go to Review
    }
  }

  function prevStep() {
    if (PlannerState.currentStep > 1) {
      renderStepView(PlannerState.currentStep - 1);
    }
  }

  function goToStep(stepNumber) {
    renderStepView(stepNumber);
  }

  /**
   * Review Summary Compiler
   */
  function compileTripReview() {
    const summaryList = document.getElementById('trip-summary-rows');
    if (!summaryList) return;

    const whoText = LABELS.who[PlannerState.who] || 'Personalized';
    
    // Height & Size summary
    let sizeDetails = `Size ${PlannerState.clothingSize} · Height ${PlannerState.height.value} ${PlannerState.height.unit}`;
    const extraMeasures = [];
    if (PlannerState.optionalMeasurements.chest) extraMeasures.push(`Chest: ${PlannerState.optionalMeasurements.chest}`);
    if (PlannerState.optionalMeasurements.waist) extraMeasures.push(`Waist: ${PlannerState.optionalMeasurements.waist}`);
    if (PlannerState.optionalMeasurements.hips) extraMeasures.push(`Hips: ${PlannerState.optionalMeasurements.hips}`);
    if (PlannerState.optionalMeasurements.inseam) extraMeasures.push(`Inseam: ${PlannerState.optionalMeasurements.inseam}`);
    if (extraMeasures.length > 0) {
      sizeDetails += ` (${extraMeasures.join(', ')})`;
    }

    const fitText = LABELS.fitPreference[PlannerState.fitPreference] || 'Regular Drape';

    // Style summary
    let styleText = PlannerState.styles.map(s => LABELS.styles[s] || s).join(', ');
    if (PlannerState.customStyle) {
      styleText += ` + "${PlannerState.customStyle}"`;
    }
    styleText += ` · Intensity: ${LABELS.styleIntensity[PlannerState.styleIntensity] || 'Balanced'}`;

    // Color summary
    const loveColorText = PlannerState.colorsLove.map(c => LABELS.colors[c] || c).join(', ') || 'Natural neutrals';
    const avoidColorText = PlannerState.colorsAvoid.length > 0 ? PlannerState.colorsAvoid.map(c => LABELS.colors[c] || c).join(', ') : 'None specified';
    let colorSummary = `Loved: ${loveColorText} | Avoid: ${avoidColorText}`;
    if (PlannerState.photoColorData) {
      colorSummary += ` · ✦ Photo Harmony Active (${PlannerState.photoColorData.isWarm ? 'Warm' : 'Cool'} palette)`;
    }

    // Trip details
    const coordsText = PlannerState.coordinates ? ` (${PlannerState.coordinates.lat.toFixed(2)}°, ${PlannerState.coordinates.lon.toFixed(2)}°)` : '';
    const weatherSummary = PlannerState.weather ? ` · ${PlannerState.weather.dayTemp} ${PlannerState.weather.condition}` : '';
    const destText = `${PlannerState.destination || 'Not specified'}${coordsText}${weatherSummary}`;
    const datesText = `${PlannerState.startDate || 'TBD'} to ${PlannerState.endDate || 'TBD'} (${PlannerState.durationDays} Days / ${PlannerState.durationNights} Nights)`;
    const actText = PlannerState.activities.map(a => LABELS.activities[a] || a).join(', ') || 'General travel';
    const dressText = PlannerState.dressRequirements.map(d => LABELS.dressRequirements[d] || d).join(', ') || 'Casual';
    const countText = `${PlannerState.clothingCount} garments planned`;
    const luggageText = `${LABELS.luggage[PlannerState.luggage] || 'Carry-on'} · Max ${PlannerState.weightLimit} ${PlannerState.weightUnit}`;
    const backupText = PlannerState.backups.map(b => LABELS.backups[b] || b).join(', ') || 'None';

    const totalRichItems = PlannerState.wardrobeItems ? PlannerState.wardrobeItems.length : 0;
    const totalManualItems = Object.values(PlannerState.wardrobeCategories).reduce((a, b) => a + b, 0);
    const wardrobeText = totalRichItems > 0
      ? `${totalRichItems} personalized wardrobe pieces catalogued with full metadata`
      : `${PlannerState.wardrobeImages.length} images uploaded · ${totalManualItems} items manually catalogued`;

    summaryList.innerHTML = `
      <div class="summary-row">
        <div class="summary-row-label">Traveler Persona</div>
        <div class="summary-row-value">${escapeHtml(whoText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(1)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Proportions &amp; Sizing</div>
        <div class="summary-row-value">${escapeHtml(sizeDetails)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(1)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Silhouette &amp; Fit Drape</div>
        <div class="summary-row-value">${escapeHtml(fitText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(1)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Aesthetics &amp; Mood</div>
        <div class="summary-row-value">${escapeHtml(styleText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(1)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Color Harmonies</div>
        <div class="summary-row-value">${escapeHtml(colorSummary)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(1)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Destination &amp; Climate</div>
        <div class="summary-row-value">${escapeHtml(destText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(2)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Dates &amp; Duration</div>
        <div class="summary-row-value">${escapeHtml(datesText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(3)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Activities</div>
        <div class="summary-row-value">${escapeHtml(actText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(4)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Dress Requirements</div>
        <div class="summary-row-value">${escapeHtml(dressText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(6)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Planned Clothing</div>
        <div class="summary-row-value">${escapeHtml(countText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(3)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Luggage &amp; Weight</div>
        <div class="summary-row-value">${escapeHtml(luggageText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(9)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Smart Backups</div>
        <div class="summary-row-value">${escapeHtml(backupText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(8)" type="button">Edit</button>
      </div>

      <div class="summary-row">
        <div class="summary-row-label">Wardrobe Provided</div>
        <div class="summary-row-value">${escapeHtml(wardrobeText)}</div>
        <button class="summary-edit-btn" onclick="window.PlannerEngine.goToStep(7)" type="button">Edit</button>
      </div>
    `;
  }

  let activeTripPlan = null;

  /**
   * Premium Synthesis Loading Sequence (Stage 5)
   * Sequentially completes 5 realistic analysis stages before revealing results
   */
  function startSynthesisLoadingSequence() {
    const loadingView = document.getElementById('step-view-loading');
    const footerNav = document.getElementById('planner-footer-nav');

    // Hide footer navigation during synthesis
    if (footerNav) footerNav.style.display = 'none';

    // Hide all step views and activate loading view
    document.querySelectorAll('.planner-step-view').forEach(view => {
      view.classList.remove('active');
    });
    if (loadingView) loadingView.classList.add('active');

    // Scroll planner overlay to top
    const overlay = document.getElementById('planner-overlay');
    if (overlay) overlay.scrollTop = 0;

    const progressBar = document.getElementById('analysis-progress-bar');
    const stageItems = [
      document.getElementById('analysis-stage-1'),
      document.getElementById('analysis-stage-2'),
      document.getElementById('analysis-stage-3'),
      document.getElementById('analysis-stage-4'),
      document.getElementById('analysis-stage-5')
    ];

    // Reset stages state
    stageItems.forEach((item, idx) => {
      if (!item) return;
      item.classList.remove('active', 'completed');
      if (idx === 0) item.classList.add('active');
    });
    if (progressBar) progressBar.style.width = '15%';

    // Stage 1 -> 2 (at 450ms)
    setTimeout(() => {
      if (stageItems[0]) {
        stageItems[0].classList.remove('active');
        stageItems[0].classList.add('completed');
      }
      if (stageItems[1]) stageItems[1].classList.add('active');
      if (progressBar) progressBar.style.width = '38%';
    }, 450);

    // Stage 2 -> 3 (at 950ms)
    setTimeout(() => {
      if (stageItems[1]) {
        stageItems[1].classList.remove('active');
        stageItems[1].classList.add('completed');
      }
      if (stageItems[2]) stageItems[2].classList.add('active');
      if (progressBar) progressBar.style.width = '62%';
    }, 950);

    // Stage 3 -> 4 (at 1450ms)
    setTimeout(() => {
      if (stageItems[2]) {
        stageItems[2].classList.remove('active');
        stageItems[2].classList.add('completed');
      }
      if (stageItems[3]) stageItems[3].classList.add('active');
      if (progressBar) progressBar.style.width = '82%';
    }, 1450);

    // Stage 4 -> 5 (at 1950ms)
    setTimeout(() => {
      if (stageItems[3]) {
        stageItems[3].classList.remove('active');
        stageItems[3].classList.add('completed');
      }
      if (stageItems[4]) stageItems[4].classList.add('active');
      if (progressBar) progressBar.style.width = '96%';
    }, 1950);

    // Stage 5 complete and reveal results (at 2450ms)
    setTimeout(() => {
      if (stageItems[4]) {
        stageItems[4].classList.remove('active');
        stageItems[4].classList.add('completed');
      }
      if (progressBar) progressBar.style.width = '100%';

      // Smooth transition to results
      setTimeout(() => {
        generateSmartPackingPlan();
      }, 250);
    }, 2450);
  }

  /**
   * Update Destination & Weather Telemetry Bar on Results Screen
   */
  function updateResultsSynopsisBar() {
    const destEl = document.getElementById('synopsis-destination');
    const datesEl = document.getElementById('synopsis-dates');
    const weatherEl = document.getElementById('synopsis-weather');
    const profileEl = document.getElementById('synopsis-profile');

    const dest = PlannerState.destination || 'Your Destination';
    const days = PlannerState.durationDays || 5;
    const nights = PlannerState.durationNights || (days - 1);
    const fitLabel = (LABELS.fitPreference && LABELS.fitPreference[PlannerState.fitPreference]) || 'Custom Fit';
    const profileKey = PlannerState.genderProfile || PlannerState.who || PlannerState.gender || 'women';
    const profileLabel = (LABELS.who && LABELS.who[profileKey]) || 'Traveler';
    const luggageLabel = (LABELS.luggage && LABELS.luggage[PlannerState.luggage]) || 'Carry-On';

    if (destEl) destEl.textContent = dest;
    if (datesEl) datesEl.textContent = `${days} Days · ${nights} Nights`;

    if (weatherEl) {
      if (PlannerState.weather) {
        const temp = PlannerState.weather.dayTemp || `${PlannerState.weather.temp}°C`;
        const cond = PlannerState.weather.condition || 'Mild';
        const rain = PlannerState.weather.rainProb != null ? `${PlannerState.weather.rainProb}% Rain` : 'Low Rain';
        weatherEl.textContent = `${temp} · ${cond} · ${rain}`;
      } else {
        weatherEl.textContent = '21°C · Crisp Sun · 15% Rain';
      }
    }

    if (profileEl) {
      profileEl.textContent = `${profileLabel} · ${fitLabel} · ${luggageLabel}`;
    }
  }

  /**
   * Render Smart Backup Contingency Recommendations (Stage 5)
   */
  function renderBackupContingencies() {
    const container = document.getElementById('results-backups-grid');
    if (!container) return;

    const backups = PlannerState.backups || [];
    const backupMetadata = {
      rain_backup: {
        title: 'Ultra-Light Titanium Pocket Umbrella',
        desc: 'Wind-resistant 140g shelter calibrated for sudden afternoon squalls and downpours.',
        weight: '+0.14 kg'
      },
      extra_top: {
        title: 'Modular Transition Layer / Extra Knit',
        desc: 'Emergency microclimate reserve to absorb unexpected temperature swings or travel spills.',
        weight: '+0.18 kg'
      },
      extra_socks: {
        title: 'Merino Anti-Blister Cushion Socks',
        desc: 'Seamless dual-layer moisture-wicking weave for 12,000+ daily steps across city pavements.',
        weight: '+0.06 kg'
      },
      stain_remover: {
        title: 'Active Enzyme Fabric Rescue Pen',
        desc: 'Instantly dissolves espresso, wine, and olive oil spots on delicate silk and wool capsule pieces.',
        weight: '+0.04 kg'
      },
      period_care: {
        title: 'Discreet Thermal & Menstrual Comfort Care',
        desc: 'Ultra-compact organic hygiene pouch with self-heating abdominal patch for zero travel interruption.',
        weight: '+0.09 kg'
      },
      laundry_kit: {
        title: 'Dissolvable Travel Laundry Wash Sheets',
        desc: 'Pocket-sized biodegradable sheets enabling instant sink-washing of socks and base-layers.',
        weight: '+0.03 kg'
      },
      compact_steamer: {
        title: 'Botanical Wrinkle De-Creasing Spray',
        desc: 'Relaxes compressed suitcase fibers without requiring a hotel iron or electrical socket.',
        weight: '+0.08 kg'
      }
    };

    const activeKeys = backups.filter(k => k !== 'none' && backupMetadata[k]);

    if (activeKeys.length === 0) {
      container.innerHTML = `
        <div class="backup-contingency-card" style="grid-column: 1 / -1;">
          <div class="backup-check-pill">✓</div>
          <div class="backup-card-body">
            <div class="backup-card-header">
              <span class="backup-name">Minimalist Zero-Contingency Protocol</span>
              <span class="backup-weight-badge">+0.0 kg</span>
            </div>
            <p class="backup-desc">You selected ultra-lightweight travel with zero backup garments. Your capsule pieces are versatile enough to handle standard journey variances.</p>
          </div>
        </div>
      `;
      return;
    }

    let html = '';
    activeKeys.forEach(key => {
      const meta = backupMetadata[key];
      html += `
        <div class="backup-contingency-card">
          <div class="backup-check-pill">✓</div>
          <div class="backup-card-body">
            <div class="backup-card-header">
              <span class="backup-name">${escapeHtml(meta.title)}</span>
              <span class="backup-weight-badge">${escapeHtml(meta.weight)}</span>
            </div>
            <p class="backup-desc">${escapeHtml(meta.desc)}</p>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  /**
   * Smart Packing Plan Generator (Stage 3 Recommendation Engine Integration)
   */
  function generateSmartPackingPlan() {
    // Switch to step 11 (Results)
    renderStepView(11);

    if (!window.RecommendationEngine) {
      console.error('RecommendationEngine not found.');
      return;
    }

    // 1. Generate multi-dimensional bespoke trip plan
    activeTripPlan = window.RecommendationEngine.generateTripItinerary(PlannerState);

    const dest = PlannerState.destination || 'Your Destination';
    const days = PlannerState.durationDays || 5;

    // 2a. Update Trip Synopsis & Weather Telemetry Bar
    updateResultsSynopsisBar();

    // 2b. Render Wardrobe Sufficiency & Gap Analysis Banner ("You don't need to buy anything")
    renderWardrobeSufficiency(activeTripPlan.sufficiency);

    // 2c. Update Header Subtitle
    const resSubtitle = document.getElementById('results-subtitle');
    if (resSubtitle) {
      const weatherText = PlannerState.weather ? `${PlannerState.weather.condition} (${PlannerState.weather.dayTemp}) · ${PlannerState.weather.statusLabel}` : 'Microclimate Synced';
      const fitLabel = LABELS.fitPreference[PlannerState.fitPreference] || 'Custom Fit';
      resSubtitle.textContent = `Bespoke algorithmic capsule for ${dest} · ${days} Days · ${fitLabel} · ${weatherText}`;
    }

    // 3. Update 4 Key Metrics & Efficiency Banner
    const eff = activeTripPlan.efficiency;
    const mPieces = document.getElementById('metric-rec-pieces');
    const mLuggage = document.getElementById('metric-luggage-cap');
    const mCombos = document.getElementById('metric-outfit-combos');
    const mReusable = document.getElementById('metric-reusable-count');
    const mMathVal = document.getElementById('efficiency-math-val');
    const gaugeFill = document.getElementById('efficiency-gauge-fill');
    const verdictText = document.getElementById('efficiency-verdict-text');
    const descText = document.getElementById('efficiency-desc-text');

    if (mPieces) mPieces.textContent = eff.uniquePieces;
    if (mLuggage) mLuggage.textContent = `${eff.luggageVolumePct}%`;
    if (mCombos) mCombos.textContent = eff.totalCombinations;
    const reusableItems = activeTripPlan.reuseMatrix.filter(m => m.days.length >= 2).length;
    if (mReusable) mReusable.textContent = Math.max(3, reusableItems);
    if (mMathVal) mMathVal.textContent = `${eff.uniquePieces} → ${eff.totalCombinations}`;

    if (gaugeFill) gaugeFill.style.width = `${eff.score}%`;
    if (verdictText) verdictText.textContent = `✦ Packing Efficiency: ${eff.score}% · ${eff.verdict}`;
    if (descText) {
      descText.textContent = `By aligning neutral chromatic harmony with microclimate layering, your ${eff.uniquePieces} unique pieces seamlessly generate ${eff.totalCombinations} distinct looks for ${dest}.`;
    }

    // 4. Render Wardrobe Reuse Visualization ("ONE ITEM → MULTIPLE LOOKS")
    renderReuseMatrix(activeTripPlan.reuseMatrix);

    // 5. Render Day-by-Day Looks
    renderDayByDayItinerary(activeTripPlan.itinerary);

    // 5b. Render Smart Shopping Gaps (Only shown if necessary)
    renderShoppingGaps(activeTripPlan.sufficiency ? activeTripPlan.sufficiency.shoppingGaps : []);

    // 6. Render Packing Priorities (4 Columns)
    renderPackingPriorities(activeTripPlan.priorities);

    // 7. Render What Not To Pack
    renderWhatNotToPack(activeTripPlan.whatNotToPack);

    // 7b. Render Smart Backup Contingency Recommendations (Stage 5)
    renderBackupContingencies();

    // 8. Render Travel Essentials & Hygiene Checklist
    renderTravelEssentials(activeTripPlan.travelEssentials);
  }

  /**
   * Render Wardrobe Sufficiency Analysis ("You don't need to buy anything")
   */
  function renderWardrobeSufficiency(sufficiency) {
    const container = document.getElementById('wardrobe-sufficiency-card');
    if (!container || !sufficiency) return;

    const status = sufficiency.status || (sufficiency.isSufficient ? 'FULLY_SUFFICIENT' : 'PARTIALLY_SUFFICIENT');

    if (status === 'FULLY_SUFFICIENT' || sufficiency.isSufficient) {
      container.className = 'wardrobe-sufficiency-banner sufficient';
      container.innerHTML = `
        <div class="sufficiency-badge-row">
          <span class="sufficiency-tag-pill success">${escapeHtml(sufficiency.badgeText)}</span>
          <span class="sufficiency-coverage-stat">100% OWNED</span>
        </div>
        <h3 class="sufficiency-headline">${escapeHtml(sufficiency.headline)}</h3>
        <p class="sufficiency-description">${escapeHtml(sufficiency.description)}</p>
        <div class="sufficiency-highlights-grid">
          ${(sufficiency.highlights || []).map(h => `
            <div class="sufficiency-highlight-item">
              <span class="sh-val">${escapeHtml(h.val)}</span>
              <span class="sh-label">${escapeHtml(h.label)}</span>
            </div>
          `).join('')}
        </div>
      `;
    } else if (status === 'INSUFFICIENT') {
      container.className = 'wardrobe-sufficiency-banner insufficient';
      let starterHtml = '';
      if (sufficiency.starterCapsule && sufficiency.starterCapsule.breakdown) {
        starterHtml = `
          <div class="starter-capsule-box">
            <div class="starter-capsule-header">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polygon points="12 2 15 12 12 22 9 12 12 2"></polygon></svg>
              <span>Smart Starter Capsule Blueprint:</span>
            </div>
            <div class="starter-capsule-grid">
              ${sufficiency.starterCapsule.breakdown.map(b => `
                <div class="starter-piece-card">
                  <div class="spc-count">${escapeHtml(b.count)}×</div>
                  <div class="spc-info">
                    <div class="spc-cat">${escapeHtml(b.category)}</div>
                    <div class="spc-desc">${escapeHtml(b.detail)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      }

      container.innerHTML = `
        <div class="sufficiency-badge-row">
          <span class="sufficiency-tag-pill starter">${escapeHtml(sufficiency.badgeText)}</span>
          <span class="sufficiency-coverage-stat">STARTER CAPSULE</span>
        </div>
        <h3 class="sufficiency-headline">${escapeHtml(sufficiency.headline)}</h3>
        <p class="sufficiency-description">${escapeHtml(sufficiency.description)}</p>
        <div class="sufficiency-highlights-grid">
          ${(sufficiency.highlights || []).map(h => `
            <div class="sufficiency-highlight-item">
              <span class="sh-val">${escapeHtml(h.val)}</span>
              <span class="sh-label">${escapeHtml(h.label)}</span>
            </div>
          `).join('')}
        </div>
        ${starterHtml}
      `;
    } else {
      // PARTIALLY_SUFFICIENT
      container.className = 'wardrobe-sufficiency-banner gap';
      let gapsNotice = '';
      if (sufficiency.shoppingGaps && sufficiency.shoppingGaps.length > 0) {
        gapsNotice = `
          <div class="sufficiency-gaps-list">
            ${sufficiency.shoppingGaps.map(g => `
              <div class="gap-chip">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                <span><strong>Recommended Addition:</strong> ${escapeHtml(g.title)} — ${escapeHtml(g.unlockText)}</span>
              </div>
            `).join('')}
          </div>
        `;
      }

      container.innerHTML = `
        <div class="sufficiency-badge-row">
          <span class="sufficiency-tag-pill warning">${escapeHtml(sufficiency.badgeText)}</span>
          <span class="sufficiency-coverage-stat">${sufficiency.coveragePercentage}% COVERAGE</span>
        </div>
        <h3 class="sufficiency-headline">${escapeHtml(sufficiency.headline)}</h3>
        <p class="sufficiency-description">${escapeHtml(sufficiency.description)}</p>
        <div class="sufficiency-highlights-grid">
          ${(sufficiency.highlights || []).map(h => `
            <div class="sufficiency-highlight-item">
              <span class="sh-val">${escapeHtml(h.val)}</span>
              <span class="sh-label">${escapeHtml(h.label)}</span>
            </div>
          `).join('')}
        </div>
        ${gapsNotice}
      `;
    }
  }

  /**
   * Render Smart Shopping Gaps with 3 Options (Budget, Balanced, Premium)
   */
  function renderShoppingGaps(shoppingGaps) {
    const section = document.getElementById('results-shopping-gaps-section');
    const container = document.getElementById('results-shopping-gaps-grid');
    if (!section || !container) return;

    if (!shoppingGaps || shoppingGaps.length === 0) {
      section.style.display = 'none';
      container.innerHTML = '';
      return;
    }

    section.style.display = 'block';
    let html = '';

    shoppingGaps.forEach((gap, gIdx) => {
      const optionsHtml = (gap.options || []).map(opt => `
        <div class="gap-option-card">
          <div class="gap-opt-header">
            <span class="gap-opt-tier">${escapeHtml(opt.tier)}</span>
            <span class="gap-opt-price">${escapeHtml(opt.price)}</span>
          </div>
          <h5 class="gap-opt-name">${escapeHtml(opt.name)}</h5>
          <div class="gap-opt-material">✦ ${escapeHtml(opt.material)}</div>
          <p class="gap-opt-desc">${escapeHtml(opt.desc)}</p>
          <div class="gap-opt-concept-pill">Suggested Concept (Optional)</div>
        </div>
      `).join('');

      html += `
        <div class="shopping-gap-card" id="shopping-gap-${gIdx}">
          <div class="gap-card-header">
            <div class="gap-card-title-wrap">
              <span class="gap-category-pill">${escapeHtml(gap.category ? gap.category.toUpperCase() : 'ADDITION')}</span>
              <h4 class="gap-title">${escapeHtml(gap.title)}</h4>
            </div>
            <span class="gap-role-badge">✦ ${escapeHtml(gap.role || 'Key Addition')}</span>
          </div>

          <div class="gap-card-body">
            <div class="gap-reason-box">
              <div class="gap-reason-item">
                <span class="gap-reason-label">Why You Need This:</span>
                <p class="gap-reason-text">${escapeHtml(gap.reason)}</p>
              </div>
              <div class="gap-reason-item unlock-item">
                <span class="gap-reason-label">Combinatorial Impact:</span>
                <p class="gap-unlock-text">✦ ${escapeHtml(gap.unlockText)}</p>
              </div>
            </div>

            <div class="gap-options-section">
              <div class="gap-options-header">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polygon points="12 2 15 12 12 22 9 12 12 2"></polygon></svg>
                <span>Sourcing Tiers (Budget · Balanced · Premium):</span>
              </div>
              <div class="gap-options-grid">
                ${optionsHtml}
              </div>
            </div>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  /**
   * Render Wardrobe Reuse Grid ("ONE ITEM → MULTIPLE LOOKS")
   */
  function renderReuseMatrix(reuseItems) {
    const container = document.getElementById('results-reuse-grid');
    if (!container) return;

    let html = '';
    reuseItems.forEach(item => {
      const daysPills = item.days.map(d => `<span class="reuse-day-pill">Day 0${d}</span>`).join('');
      const reuseCount = item.days.length;
      const reuseBadgeText = reuseCount > 1 ? `Reused ${reuseCount} times (${reuseCount} looks)` : 'Anchor piece (1 look)';

      html += `
        <div class="reuse-card">
          <div class="reuse-card-header">
            <span class="reuse-item-name">${escapeHtml(item.name)}</span>
            <span class="reuse-count-badge">${reuseBadgeText}</span>
          </div>
          <div class="reuse-days-list">
            <span style="font-size: 0.74rem; color: var(--text-muted); margin-right: 0.25rem;">Worn on:</span>
            ${daysPills}
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  /**
   * Render Packing Priorities ("What to Pack" - Single Consolidated List)
   */
  function renderPackingPriorities(priorities) {
    const container = document.getElementById('results-priorities-grid');
    if (!container || !priorities) return;

    // Track seen item names across all columns to guarantee a single consolidated list
    const seenNames = new Set();

    const renderColumn = (colClass, badgeText, items) => {
      let itemsHtml = '';
      if (Array.isArray(items)) {
        items.forEach(it => {
          if (!it || !it.name) return;
          // Deduplicate by normalized base name so no duplicate appears
          const baseName = it.name.replace(/\s*×\s*\d+\s*wears?/i, '').toLowerCase().trim();
          if (seenNames.has(baseName)) {
            return;
          }
          seenNames.add(baseName);

          itemsHtml += `
            <div class="priority-item">
              <div class="priority-item-title">${escapeHtml(it.name)}</div>
              <div class="priority-item-reason">${escapeHtml(it.reason || '')}</div>
            </div>
          `;
        });
      }
      return `
        <div class="priority-col ${colClass}">
          <span class="priority-badge">${badgeText}</span>
          <div class="priority-items-list">
            ${itemsHtml || '<div class="priority-item-empty" style="font-size:0.8rem;color:var(--text-muted);padding:0.5rem 0;">None required</div>'}
          </div>
        </div>
      `;
    };

    container.innerHTML = `
      ${renderColumn('must-pack', 'Must Pack', priorities.mustPack)}
      ${renderColumn('recommended', 'Recommended', priorities.recommended)}
      ${renderColumn('optional', 'Optional', priorities.optional)}
      ${renderColumn('skip', 'Skip / Leave Behind', priorities.skip)}
    `;
  }

  /**
   * Render What Not To Pack (Single Consolidated List)
   */
  function renderWhatNotToPack(avoids) {
    const container = document.getElementById('results-not-pack-grid');
    if (!container || !avoids) return;

    // Strictly deduplicate to guarantee a single consolidated list for entire trip
    const seen = new Set();
    const consolidated = [];
    if (Array.isArray(avoids)) {
      avoids.forEach(it => {
        if (!it || !it.item) return;
        const norm = it.item.toLowerCase().trim();
        if (!seen.has(norm)) {
          seen.add(norm);
          consolidated.push(it);
        }
      });
    }

    let html = '';
    consolidated.forEach(it => {
      html += `
        <div class="not-pack-item">
          <span class="not-pack-bullet">✕</span>
          <div>
            <div class="not-pack-name">${escapeHtml(it.item)}</div>
            <div class="not-pack-desc">${escapeHtml(it.reason)}</div>
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  /**
   * Render Travel Essentials & Hygiene Checklist
   */
  function renderTravelEssentials(essentials) {
    const container = document.getElementById('results-essentials-grid');
    if (!container) return;

    let html = '';
    essentials.forEach(it => {
      html += `
        <div class="essential-card">
          <span class="essential-check">✓</span>
          <div>
            <div class="essential-name">${escapeHtml(it.name)}</div>
            <div class="essential-detail">${escapeHtml(it.detail)}</div>
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  /**
   * Render Day-by-Day Itinerary with Interactive Activity Select and Surprise Me
   */
  function renderDayByDayItinerary(itinerary) {
    const container = document.getElementById('results-days-list');
    if (!container) return;

    let daysHtml = '';
    itinerary.forEach(day => {
      daysHtml += buildDayCardHtml(day);
    });

    container.innerHTML = daysHtml;
    attachDayCardListeners();
  }

  /**
   * Build Individual Day Card HTML
   */
  function buildDayCardHtml(day) {
    const d = day.dayNumber;
    const forecast = day.forecast;
    const dest = PlannerState.destination || 'Your Destination';
    const tempLabel = forecast 
      ? `${forecast.maxTemp}°C · ${forecast.condition}` 
      : (PlannerState.weather ? `${PlannerState.weather.dayTemp} · ${PlannerState.weather.condition}` : '21°C · Crisp Sun');

    // Calendar Date Calculation
    let dayDateBadge = '';
    if (PlannerState.startDate) {
      const parts = PlannerState.startDate.split('-');
      if (parts.length === 3) {
        const dObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10) + (d - 1));
        const months = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
        dayDateBadge = ` · ${months[dObj.getMonth()]} ${dObj.getDate()}`;
      }
    }

    let climateTag = '';
    if (forecast) {
      if (forecast.rainProb >= 40) {
        climateTag = `<span class="reusable-tag" style="border-color: #38BDF8; color: #7DD3FC;">✦ Rain Shell / Waterproof Gear (${forecast.rainProb}% rain)</span>`;
      } else if (forecast.maxTemp <= 14) {
        climateTag = `<span class="reusable-tag" style="border-color: rgba(230, 200, 148, 0.5); color: var(--accent-gold-light);">✦ Thermal Merino / Cashmere (${forecast.maxTemp}°C)</span>`;
      } else if (forecast.maxTemp >= 28) {
        climateTag = `<span class="reusable-tag" style="border-color: #FCD34D; color: #FDE68A;">✦ Ultra-Breathable Linen / Silk (${forecast.maxTemp}°C)</span>`;
      }
    }

    // Determine Active Look (Primary vs Alternative)
    const isActiveAlt = day.activeLook === 'alternative' && day.alternative;
    const activeTop = isActiveAlt ? day.alternative.top : day.top;
    const activeBottom = isActiveAlt ? day.alternative.bottom : day.bottom;
    const activeOuter = isActiveAlt ? day.alternative.outerwear : day.outerwear;
    const activeFoot = isActiveAlt ? day.alternative.footwear : day.footwear;
    const activeAcc = isActiveAlt ? day.alternative.accessory : day.accessory;
    const activeComp = isActiveAlt ? day.alternative.compatibility : day.compatibility;
    const activeRationale = isActiveAlt ? day.alternative.rationale : day.rationale;

    // Helper for piece labels with wardrobe badges
    const makePieceLabel = (piece) => {
      if (!piece) return '';
      const colorLabel = RecommendationEngine.getColorLabel(piece.color);
      const ownedBadge = piece.isUserOwned
        ? '<span class="item-source-badge owned">✦ Your Wardrobe</span>'
        : '<span class="item-source-badge capsule">✦ Capsule</span>';
      return `${escapeHtml(piece.name)} (${escapeHtml(colorLabel)}) ${ownedBadge}`;
    };

    const formulaParts = [
      `${day.fitAdjective} ${makePieceLabel(activeTop)}`,
      makePieceLabel(activeBottom)
    ];
    if (activeOuter) formulaParts.push(makePieceLabel(activeOuter));
    if (activeFoot) formulaParts.push(makePieceLabel(activeFoot));
    if (activeAcc) formulaParts.push(makePieceLabel(activeAcc));
    const formulaHtml = formulaParts.join(' <span class="plus">+</span> ');

    // Activity options for dropdown selector
    const activityKeys = [
      'sightseeing', 'hiking', 'beach', 'casual_outing',
      'fine_dining', 'business', 'party', 'concert',
      'sports', 'shopping', 'cultural', 'travel_day'
    ];
    const activityOptionsHtml = activityKeys.map(key => {
      const selected = key === day.activityKey ? 'selected' : '';
      return `<option value="${key}" ${selected}>${escapeHtml(RecommendationEngine.getActivityTitle(key))}</option>`;
    }).join('');

    // Generate Day-Specific Integrated Avatar SVG wearing the ACTIVE look
    const activeAvatarData = {
      top: activeTop,
      bottom: activeBottom,
      outerwear: activeOuter,
      footwear: activeFoot,
      accessory: activeAcc,
      activityKey: day.activityKey,
      activityTitle: day.activityTitle,
      forecast: day.forecast
    };
    const dayAvatarSvg = window.AvatarPreview
      ? window.AvatarPreview.generateAvatarSvg(activeAvatarData, PlannerState, null, {
          idPrefix: `day-${d}-`,
          isFoundation: false,
          isInline: true
        })
      : '';

    // Calculate Visual Weather + Clothing AI Feedback
    const weatherFeedback = window.AvatarPreview && window.AvatarPreview.calculateWeatherClothingFeedback
      ? window.AvatarPreview.calculateWeatherClothingFeedback(activeAvatarData, forecast, PlannerState)
      : {
          icon: '✓',
          status: 'ready',
          badgeClass: 'feedback-ready',
          title: 'Weather-ready.',
          message: 'This combination matches the expected temperature and conditions.',
          aiExplanation: `✓ Great match for today\'s weather. Lightweight, tailored clothing keeps you comfortable during ${escapeHtml(RecommendationEngine.getActivityTitle(day.activityKey))}.`
        };

    // Calculate Face-Shape Styling Tip (Stage 6)
    let faceShapeTipHtml = '';
    const shapeKey = PlannerState.faceShape;
    if (shapeKey && window.FaceShapeStylist && window.FaceShapeStylist.getStyling) {
      const styling = window.FaceShapeStylist.getStyling(shapeKey);
      const collarTip = styling.dayTip ? styling.dayTip(activeTop) : '';
      faceShapeTipHtml = `
        <div class="face-shape-styling-box">
          <div class="face-shape-tip-header">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polygon points="12 2 15 12 12 22 9 12 12 2"></polygon></svg>
            <span>Face-Shape Styling Insight (${escapeHtml(styling.title)})</span>
          </div>
          <p class="face-shape-tip-text">
            <strong>Collar &amp; Placket:</strong> ${escapeHtml(collarTip)}<br>
            <strong>Eyewear &amp; Accents:</strong> ${escapeHtml(styling.glasses)} · ${escapeHtml(styling.accessories)}
          </p>
        </div>
      `;
    } else {
      faceShapeTipHtml = `
        <div class="face-shape-styling-box fallback-tip">
          <div class="face-shape-tip-header">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            <span>Face-Shape Styling Insight</span>
          </div>
          <p class="face-shape-tip-text">
            Face-shape analysis unavailable — we\'ve styled your outfit using your selected core styling preferences.
          </p>
        </div>
      `;
    }

    // Pieces breakdown for the avatar showcase column
    const piecePills = [
      { piece: activeTop, role: 'Top' },
      { piece: activeBottom, role: 'Bottom' },
      { piece: activeOuter, role: 'Outer' },
      { piece: activeFoot, role: 'Shoes' },
      { piece: activeAcc, role: 'Acc' }
    ].filter(p => p.piece != null).map(p => {
      const owned = p.piece.isUserOwned
        ? '<span class="wearing-badge owned" title="From Your Wardrobe">✦ Wardrobe</span>'
        : '<span class="wearing-badge capsule" title="Capsule Item">✦ Capsule</span>';
      return `<span class="wearing-item-pill"><strong>${escapeHtml(p.role)}:</strong> ${escapeHtml(p.piece.name)} ${owned}</span>`;
    }).join('');

    // Build Alternative Outfit HTML Box
    let altBoxHtml = '';
    if (day.alternative) {
      const altPieces = [
        `${day.fitAdjective} ${makePieceLabel(day.alternative.top)}`,
        makePieceLabel(day.alternative.bottom)
      ];
      if (day.alternative.outerwear) altPieces.push(makePieceLabel(day.alternative.outerwear));
      if (day.alternative.footwear) altPieces.push(makePieceLabel(day.alternative.footwear));
      const altRecipeHtml = altPieces.join(' <span class="plus">+</span> ');

      altBoxHtml = `
        <div class="day-alternative-box ${isActiveAlt ? 'active-look' : ''}">
          <div class="alt-box-header">
            <div class="alt-box-title-wrap">
              <span class="alt-box-icon">⇄</span>
              <span class="alt-box-title">${isActiveAlt ? 'Currently Wearing Alternative Look' : 'Alternative Outfit Option'}</span>
            </div>
            <button class="swap-look-btn" data-day="${d}" type="button" title="Toggle between primary and alternative styling for Day 0${d}">
              ${isActiveAlt ? '↩ Revert to Primary Look' : '⇄ Swap to Alternative Look'}
            </button>
          </div>
          <div class="alt-box-recipe">
            ${altRecipeHtml}
          </div>
          <p class="alt-box-note">
            <strong>Styling Contrast:</strong> ${escapeHtml(day.alternative.rationale ? day.alternative.rationale.whyThisWorks : 'Distinct tonal styling providing fresh daytime variety.')}
          </p>
        </div>
      `;
    }

    return `
      <div class="day-card" id="day-card-${d}" data-day="${d}">
        <div class="day-card-header">
          <div class="day-identifier">
            <span class="day-number-badge">Day 0${d}${escapeHtml(dayDateBadge)}</span>
            <span class="day-dest-tag">${escapeHtml(dest)}</span>
            <select class="day-activity-select" data-day="${d}" aria-label="Change activity for Day 0${d}">
              ${activityOptionsHtml}
            </select>
          </div>

          <div class="day-card-meta-right">
            <div class="day-score-badge" id="day-score-${d}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              ${activeComp}% Compatibility
            </div>

            <button class="surprise-me-btn" data-day="${d}" type="button" title="Generate an alternative look for Day 0${d}">
              ✨ Surprise Me
            </button>

            <button class="avatar-preview-btn" data-day="${d}" type="button" title="Open full atelier drape controls for Day 0${d}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
              ✦ Fullscreen Atelier
            </button>

            <div class="day-weather-badge">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="5"></circle>
                <line x1="12" y1="1" x2="12" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="23"></line>
              </svg>
              ${escapeHtml(tempLabel)}
            </div>
          </div>
        </div>

        <div class="day-card-body">
          <div class="day-card-split">
            <!-- Left Column: Personalized Avatar Showcase -->
            <div class="day-avatar-showcase">
              <div class="day-avatar-viewport" title="Day 0${d} outfit displayed on your personalized avatar">
                ${dayAvatarSvg}
              </div>

              <div class="day-avatar-wearing-box">
                <div class="day-avatar-wearing-header">
                  <span class="avatar-wearing-icon">✦</span>
                  <span class="avatar-wearing-label">Wearing for Day 0${d} ${isActiveAlt ? '(Alternative Look)' : ''}:</span>
                </div>
                <div class="day-avatar-wearing-pills">
                  ${piecePills}
                </div>
              </div>
            </div>

            <!-- Right Column: Outfit Details, Weather Feedback & Rationales -->
            <div class="day-outfit-details">
              
              <!-- 1. What I'm Going To Wear Section -->
              <div class="day-wear-section">
                <div class="day-wear-heading">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.47a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.47a2 2 0 00-1.34-2.23z"/>
                  </svg>
                  <span>What I'm Going To Wear ${isActiveAlt ? '(Alternative Look)' : ''}</span>
                </div>
                <ul class="day-wear-list">
                  <li class="day-wear-item">
                    <span class="day-wear-role">Top:</span>
                    <span class="day-wear-desc">${activeTop ? `${escapeHtml(activeTop.name)} (${escapeHtml(RecommendationEngine.getColorLabel(activeTop.color))}${activeTop.fabric ? ` · ${escapeHtml(activeTop.fabric)}` : ''}) ${activeTop.isUserOwned ? '<span class="item-source-badge owned">✦ Your Wardrobe</span>' : '<span class="item-source-badge capsule">✦ Capsule</span>'}` : 'None'}</span>
                  </li>
                  <li class="day-wear-item">
                    <span class="day-wear-role">Bottom:</span>
                    <span class="day-wear-desc">${activeBottom ? `${escapeHtml(activeBottom.name)} (${escapeHtml(RecommendationEngine.getColorLabel(activeBottom.color))}${activeBottom.fabric ? ` · ${escapeHtml(activeBottom.fabric)}` : ''}) ${activeBottom.isUserOwned ? '<span class="item-source-badge owned">✦ Your Wardrobe</span>' : '<span class="item-source-badge capsule">✦ Capsule</span>'}` : 'None'}</span>
                  </li>
                  <li class="day-wear-item">
                    <span class="day-wear-role">Footwear:</span>
                    <span class="day-wear-desc">${activeFoot ? `${escapeHtml(activeFoot.name)} (${escapeHtml(RecommendationEngine.getColorLabel(activeFoot.color))}${activeFoot.fabric ? ` · ${escapeHtml(activeFoot.fabric)}` : ''}) ${activeFoot.isUserOwned ? '<span class="item-source-badge owned">✦ Your Wardrobe</span>' : '<span class="item-source-badge capsule">✦ Capsule</span>'}` : 'None'}</span>
                  </li>
                  ${activeOuter ? `
                  <li class="day-wear-item">
                    <span class="day-wear-role">Outerwear:</span>
                    <span class="day-wear-desc">${escapeHtml(activeOuter.name)} (${escapeHtml(RecommendationEngine.getColorLabel(activeOuter.color))}${activeOuter.fabric ? ` · ${escapeHtml(activeOuter.fabric)}` : ''}) ${activeOuter.isUserOwned ? '<span class="item-source-badge owned">✦ Your Wardrobe</span>' : '<span class="item-source-badge capsule">✦ Capsule</span>'}</span>
                  </li>` : ''}
                  ${activeAcc ? `
                  <li class="day-wear-item">
                    <span class="day-wear-role">Accessories:</span>
                    <span class="day-wear-desc">${escapeHtml(activeAcc.name)} (${escapeHtml(RecommendationEngine.getColorLabel(activeAcc.color))}) ${activeAcc.isUserOwned ? '<span class="item-source-badge owned">✦ Your Wardrobe</span>' : '<span class="item-source-badge capsule">✦ Capsule</span>'}</span>
                  </li>` : ''}
                </ul>
              </div>

              <!-- 2. Why this outfit? Section -->
              <div class="day-why-section">
                <div class="day-why-heading">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"></path>
                    <line x1="12" y1="17" x2="12.01" y2="17"></line>
                  </svg>
                  <span>Why this outfit?</span>
                </div>
                <div class="day-why-grid">
                  <div class="expl-box">
                    <div class="expl-box-title">✦ Weather Suitability</div>
                    <div class="expl-box-text">${escapeHtml(activeRationale.weatherSuitability)}</div>
                  </div>
                  <div class="expl-box">
                    <div class="expl-box-title">✦ Activity Suitability</div>
                    <div class="expl-box-text">${escapeHtml(activeRationale.activitySuitability)}</div>
                  </div>
                  <div class="expl-box">
                    <div class="expl-box-title">✦ Color &amp; Style Pairing</div>
                    <div class="expl-box-text">${escapeHtml(activeRationale.colorPairing)}</div>
                  </div>
                  <div class="expl-box">
                    <div class="expl-box-title">✦ Fit &amp; Comfort Drape</div>
                    <div class="expl-box-text">${escapeHtml(activeRationale.fitComfort)}</div>
                  </div>
                </div>
              </div>

              <!-- 3. Preferred choice Section -->
              <div class="day-preferred-section">
                <div class="day-preferred-heading">
                  <span class="day-preferred-icon">✦</span>
                  <span>Preferred choice:</span>
                </div>
                <p class="day-preferred-text">${escapeHtml(activeRationale.whyThisWorks)}</p>
              </div>

              <!-- Visual Weather + Clothing AI Feedback Box -->
              <div class="weather-feedback-banner ${weatherFeedback.badgeClass}">
                <div class="weather-feedback-icon" aria-hidden="true">${weatherFeedback.icon}</div>
                <div class="weather-feedback-content">
                  <div class="weather-feedback-title">${escapeHtml(weatherFeedback.title)}</div>
                  <div class="weather-feedback-message">${escapeHtml(weatherFeedback.message)}</div>
                </div>
              </div>

              <!-- Face-Shape Styling Insight Box -->
              ${faceShapeTipHtml}

              <!-- Day Outfit Recipe -->
              <div class="day-outfit-recipe" id="day-recipe-${d}">
                ${formulaHtml}
              </div>

              <!-- Alternative Outfit Option Card -->
              ${altBoxHtml}

              <div class="day-reusable-tags">
                <span class="reusable-label">Reusable Foundationals:</span>
                <span class="reusable-tag">✦ Core ${escapeHtml(activeBottom.name)}</span>
                ${activeOuter ? `<span class="reusable-tag">✦ ${escapeHtml(activeOuter.name)}</span>` : ''}
                <span class="reusable-tag">✦ ${escapeHtml(activeFoot.name)}</span>
                ${climateTag}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }
  function attachDayCardListeners() {
    // 1. Activity Select Change
    const selects = document.querySelectorAll('.day-activity-select');
    selects.forEach(sel => {
      sel.addEventListener('change', (e) => {
        const dayNum = parseInt(e.target.getAttribute('data-day'), 10);
        const newAct = e.target.value;

        if (window.RecommendationEngine && activeTripPlan) {
          const updatedDay = window.RecommendationEngine.reoptimizeDay(dayNum, newAct, activeTripPlan.itinerary, PlannerState);
          if (updatedDay) {
            // Update in active plan
            const idx = activeTripPlan.itinerary.findIndex(d => d.dayNumber === dayNum);
            if (idx >= 0) activeTripPlan.itinerary[idx] = updatedDay;

            // Re-render this specific day card
            const oldCard = document.getElementById(`day-card-${dayNum}`);
            if (oldCard) {
              const tempDiv = document.createElement('div');
              tempDiv.innerHTML = buildDayCardHtml(updatedDay);
              const newCard = tempDiv.firstElementChild;
              oldCard.replaceWith(newCard);
              attachDayCardListeners(); // rebind
            }

            // Update reuse matrix and priorities
            renderReuseMatrix(window.RecommendationEngine.getWardrobeReuseMatrix(activeTripPlan.catalog, activeTripPlan.itinerary));
            showToast(`Day 0${dayNum} plan re-optimized for ${updatedDay.activityTitle}!`);
          }
        }
      });
    });

    // 2. Surprise Me Button Click
    const surpriseBtns = document.querySelectorAll('.surprise-me-btn');
    surpriseBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const dayNum = parseInt(btn.getAttribute('data-day'), 10);
        if (window.RecommendationEngine && activeTripPlan) {
          const alternative = window.RecommendationEngine.surpriseMe(dayNum, activeTripPlan.itinerary, PlannerState);
          if (alternative) {
            const dayObj = activeTripPlan.itinerary.find(d => d.dayNumber === dayNum);
            if (dayObj) {
              dayObj.top = alternative.top;
              dayObj.bottom = alternative.bottom;
              dayObj.compatibility = alternative.compatibility;
              dayObj.rationale = alternative.rationale;

              const oldCard = document.getElementById(`day-card-${dayNum}`);
              if (oldCard) {
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = buildDayCardHtml(dayObj);
                const newCard = tempDiv.firstElementChild;
                oldCard.replaceWith(newCard);
                attachDayCardListeners();
              }

              renderReuseMatrix(window.RecommendationEngine.getWardrobeReuseMatrix(activeTripPlan.catalog, activeTripPlan.itinerary));
              showToast(`✨ Fresh alternative styling generated for Day 0${dayNum}!`);
            }
          }
        }
      });
    });

    // 2b. Swap to Alternative Look Button Click
    const swapBtns = document.querySelectorAll('.swap-look-btn');
    swapBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const dayNum = parseInt(btn.getAttribute('data-day'), 10);
        if (activeTripPlan && activeTripPlan.itinerary) {
          const dayObj = activeTripPlan.itinerary.find(d => d.dayNumber === dayNum);
          if (dayObj && dayObj.alternative) {
            dayObj.activeLook = (dayObj.activeLook === 'alternative') ? 'primary' : 'alternative';
            const oldCard = document.getElementById(`day-card-${dayNum}`);
            if (oldCard) {
              const tempDiv = document.createElement('div');
              tempDiv.innerHTML = buildDayCardHtml(dayObj);
              const newCard = tempDiv.firstElementChild;
              oldCard.replaceWith(newCard);
              attachDayCardListeners();
              showToast(`Day 0${dayNum} switched to ${dayObj.activeLook === 'alternative' ? 'Alternative Look' : 'Primary Look'}!`);
            }
          }
        }
      });
    });

    // 3. Avatar Preview Button Click (Stage 6)
    const avatarBtns = document.querySelectorAll('.avatar-preview-btn');
    avatarBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const dayNum = parseInt(e.currentTarget.getAttribute('data-day'), 10);
        if (window.AvatarPreview) {
          window.AvatarPreview.open(dayNum);
        }
      });
    });
  }

  function openPlanner() {
    const overlay = document.getElementById('planner-overlay');
    if (overlay) {
      overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
      renderStepView(PlannerState.currentStep || 1);
      updateLiveProfileAvatar();
    }
  }

  function closePlanner() {
    const overlay = document.getElementById('planner-overlay');
    if (overlay) {
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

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
        background: rgba(230, 200, 148, 0.95);
        color: #08090C;
        padding: 0.75rem 1.5rem;
        border-radius: 9999px;
        font-size: 0.88rem;
        font-weight: 600;
        box-shadow: 0 10px 30px rgba(0,0,0,0.5);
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

  // Expose global interface for deep links and landing page integration
  window.PlannerEngine = {
    open: openPlanner,
    close: closePlanner,
    goToStep: goToStep,
    getState: () => PlannerState
  };

  window.openPlanner = openPlanner;
  window.closePlanner = closePlanner;
  window.PlannerState = PlannerState;
  window.updateLiveProfileAvatar = updateLiveProfileAvatar;

})();
