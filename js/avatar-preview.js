/**
 * FashionTravelAI — Integrated Personalized Fashion Avatar (Stage 6)
 * 
 * Parametric client-side SVG fashion croquis generator and interactive showcase:
 * 1. Visual proportions modulated by height, clothing size, fit preference, gender, and optional measurements.
 * 2. Skin tone customizer with 7 luxury foundation tones (Fair Alabaster to Rich Espresso & Atelier Noir).
 * 3. Live Profile Avatar in Step 01 with real-time updates as user tweaks profile parameters.
 * 4. Day-by-Day Itinerary Integrated Avatar beside each recommended outfit wearing the actual items and colors.
 * 5. Visual Weather + Clothing AI Feedback states (Too warm, Rain expected, Cold conditions, Weather-ready).
 * 6. Interactive full-screen atelier modal with multi-day switcher and drape toggles.
 */

(function () {
  'use strict';

  // Luxury Skin Tone Palette with base, highlight, and shadow stops
  const SKIN_TONES = {
    fair: { name: 'Fair Alabaster', highlight: '#FDF0E7', base: '#F7D8C5', shadow: '#E3BC9E' },
    light: { name: 'Warm Ivory', highlight: '#F7E1D2', base: '#ECC0A4', shadow: '#D19E7E' },
    medium: { name: 'Golden Tan', highlight: '#E7C6A5', base: '#D4A373', shadow: '#B57E4E' },
    bronze: { name: 'Warm Bronze', highlight: '#CCA07A', base: '#B67F52', shadow: '#935F36' },
    chestnut: { name: 'Chestnut', highlight: '#A26A42', base: '#8D5524', shadow: '#6A3D18' },
    espresso: { name: 'Rich Espresso', highlight: '#663925', base: '#472917', shadow: '#2F140A' },
    atelier: { name: 'Atelier Noir', highlight: '#3A404D', base: '#262B35', shadow: '#181B22' }
  };

  // Palette color definitions with base, highlight, and shadow stops for realistic vector drape
  const PALETTE_GRADIENTS = {
    champagne: { base: '#D4AF37', highlight: '#F5E6B8', shadow: '#96781E' },
    ivory: { base: '#F4EFE6', highlight: '#FFFFFF', shadow: '#DDD5C7' },
    white: { base: '#F8FAFC', highlight: '#FFFFFF', shadow: '#CBD5E1' },
    onyx: { base: '#1E2024', highlight: '#3A3F47', shadow: '#0B0C0E' },
    black: { base: '#181A1D', highlight: '#33373E', shadow: '#090A0C' },
    navy: { base: '#1E293B', highlight: '#3B4F6E', shadow: '#0F172A' },
    slate: { base: '#5D6E82', highlight: '#8496AC', shadow: '#414E5E' },
    olive: { base: '#4E5A42', highlight: '#6F7F5E', shadow: '#353D2D' },
    camel: { base: '#B88B57', highlight: '#D4AA77', shadow: '#8B6437' },
    beige: { base: '#D8C6AC', highlight: '#EDE2D0', shadow: '#B5A083' },
    terracotta: { base: '#B85E43', highlight: '#D67B60', shadow: '#8C4029' },
    burgundy: { base: '#5E1E2B', highlight: '#802E3F', shadow: '#3E0F19' },
    forest: { base: '#23442A', highlight: '#376842', shadow: '#152C1B' },
    rose: { base: '#BF7D86', highlight: '#D89FA7', shadow: '#985B64' },
    skyblue: { base: '#6B9BC2', highlight: '#95BDDD', shadow: '#4C7699' },
    sky_blue: { base: '#6B9BC2', highlight: '#95BDDD', shadow: '#4C7699' },
    lavender: { base: '#8F82A8', highlight: '#B0A5C6', shadow: '#6A5E82' },
    chocolate: { base: '#4E3626', highlight: '#6F503A', shadow: '#332115' },
    denim: { base: '#2F4866', highlight: '#486890', shadow: '#1E3045' },
    charcoal: { base: '#363B42', highlight: '#525964', shadow: '#22252A' }
  };

  // Human-readable labels for colors
  const COLOR_NAMES = {
    champagne: 'Champagne Gold',
    ivory: 'Ivory / Cream',
    white: 'Crisp White',
    onyx: 'Onyx Black',
    black: 'Midnight Black',
    navy: 'Deep Navy',
    slate: 'Slate Grey',
    olive: 'Olive / Forest',
    camel: 'Warm Camel',
    beige: 'Airy Sand Beige',
    terracotta: 'Terracotta Rust',
    burgundy: 'Burgundy Wine',
    forest: 'Forest Green',
    rose: 'Dusty Rose',
    skyblue: 'Sky Blue',
    sky_blue: 'Sky Blue',
    lavender: 'Soft Lilac',
    chocolate: 'Espresso Brown',
    denim: 'Raw Indigo Denim',
    charcoal: 'Charcoal Wool'
  };

  let currentPreviewDay = 1;
  let activeFitOverride = null;

  /**
   * Helper to escape HTML characters safely
   */
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Retrieve skin tone palette or graceful default
   */
  function getSkinTone(key) {
    const k = (key || 'medium').toLowerCase();
    return SKIN_TONES[k] || SKIN_TONES.medium;
  }

  /**
   * Retrieve color gradients or graceful neutral fallback
   */
  function getColorGradient(colorKey) {
    const key = (colorKey || 'navy').toLowerCase().replace(/\s+/g, '_');
    return PALETTE_GRADIENTS[key] || PALETTE_GRADIENTS.navy;
  }

  /**
   * Calculate avatar parametric proportions based on height, size, and fit preference
   */
  function calculateProportions(state, fitOverride) {
    // 1. Height Scale (standard reference = 168 cm / 5'6")
    let heightCm = 168;
    if (state && state.height) {
      if (typeof state.height === 'number') {
        heightCm = state.height;
      } else if (state.height.value) {
        heightCm = state.height.unit === 'in' 
          ? Math.round(state.height.value * 2.54) 
          : Number(state.height.value);
      }
    }
    // Bounded vertical stretch: 0.92 (approx 152cm) to 1.08 (approx 192cm)
    const scaleY = Math.min(1.08, Math.max(0.92, heightCm / 168));

    // 2. Size Horizontal Volume (Torso, waist, hip width)
    const size = (state && state.clothingSize ? state.clothingSize : 'M').toUpperCase();
    const sizeScaleMap = {
      'XS': 0.93,
      'S': 0.96,
      'M': 1.00,
      'L': 1.06,
      'XL': 1.12,
      'XXL': 1.18,
      '3XL': 1.22,
      '4XL+': 1.26,
      'CUSTOM': 1.00,
      'NONE': 1.00
    };
    let scaleX = sizeScaleMap[size] || 1.00;

    // 3. Optional Measurements refinement (if provided)
    if (state && state.optionalMeasurements) {
      const { chest, waist, hips } = state.optionalMeasurements;
      if (waist && Number(waist) > 0) {
        const wVal = Number(waist);
        if (wVal > 85) scaleX = Math.max(scaleX, 1.05);
        else if (wVal < 68) scaleX = Math.min(scaleX, 0.96);
      }
    }

    // 4. Fit Preference modifier
    const fit = fitOverride || (state && state.fitPreference) || 'regular';
    let fitEaseOffset = 0;
    if (fit === 'fitted') fitEaseOffset = -3;
    else if (fit === 'regular') fitEaseOffset = 0;
    else if (fit === 'relaxed') fitEaseOffset = 5;
    else if (fit === 'oversized') fitEaseOffset = 11;
    else if (fit === 'flowing') fitEaseOffset = 8;
    else if (fit === 'none') fitEaseOffset = 0;

    // 5. Gender Profile
    const gender = ((state && (state.genderProfile || state.who)) || 'women').toLowerCase();

    // 6. Skin Tone
    const skinToneKey = (state && state.skinTone) || 'medium';
    let skinTone = getSkinTone(skinToneKey);
    if (state && state.customSkinTone && state.skinToneSource === 'camera') {
      skinTone = state.customSkinTone;
    }

    // 7. Face Shape (Stage 6)
    const faceShape = (state && state.faceShape) || 'oval';

    return {
      scaleY,
      scaleX,
      fitEaseOffset,
      fit,
      gender,
      heightCm,
      size,
      skinToneKey,
      skinTone,
      faceShape
    };
  }

  /**
   * Generate SVG markup for the personalized fashion croquis and garments.
   * Options:
   *  - idPrefix: string (prevents SVG <defs> collisions across multiple cards)
   *  - isFoundation: boolean (renders chic base atelier underwear/tank for Step 01)
   *  - isInline: boolean (compact mode for day cards)
   */
  function generateAvatarSvg(dayOutfit, state, fitOverride, options = {}) {
    const idPrefix = options.idPrefix || 'av-';
    const isFoundation = !!options.isFoundation;
    const isInline = !!options.isInline;
    const props = calculateProportions(state, fitOverride);
    const skin = props.skinTone;

    // Garment pieces (or foundation placeholders)
    const top = (!isFoundation && dayOutfit && dayOutfit.top) ? dayOutfit.top : { name: 'Atelier Ribbed Knit', color: 'onyx' };
    const bottom = (!isFoundation && dayOutfit && dayOutfit.bottom) ? dayOutfit.bottom : { name: 'Foundation Tailored Pants', color: 'charcoal' };
    const outer = (!isFoundation && dayOutfit && dayOutfit.outerwear) ? dayOutfit.outerwear : null;
    const footwear = (!isFoundation && dayOutfit && dayOutfit.footwear) ? dayOutfit.footwear : { name: 'Atelier Studio Slides', color: 'black' };
    const accessory = (!isFoundation && dayOutfit && dayOutfit.accessory) ? dayOutfit.accessory : null;

    const topGrad = getColorGradient(top.color || 'ivory');
    const botGrad = getColorGradient(bottom.color || 'navy');
    const outerGrad = outer ? getColorGradient(outer.color || 'camel') : null;
    const footGrad = getColorGradient(footwear.color || 'white');
    const accGrad = accessory ? getColorGradient(accessory.color || 'champagne') : null;

    // Dynamic width variables based on scaleX & fitEaseOffset
    const isMen = props.gender === 'men';
    const shoulderWidth = (isMen ? 56 : 46) * props.scaleX + (props.fitEaseOffset * 0.4);
    const waistWidth = (isMen ? 38 : 31) * props.scaleX + props.fitEaseOffset;
    const hipWidth = (isMen ? 42 : 44) * props.scaleX + props.fitEaseOffset;
    const legWidth = (isMen ? 15 : 13) * props.scaleX + (props.fitEaseOffset * 0.6);

    const cx = 160; // Center X of croquis
    const headY = 48;
    const shoulderY = 94;

    // Face Shape head contour dimensions
    let headRx = 12.5;
    let headRy = 20;
    let jawContourHtml = '';
    const faceShape = props.faceShape || 'oval';

    if (faceShape === 'round') {
      headRx = 17;
      headRy = 16;
      jawContourHtml = `<path d="M${cx - 14} ${headY + 10} Q${cx} ${headY + 16.5} ${cx + 14} ${headY + 10}" fill="none" stroke="rgba(230, 200, 148, 0.35)" stroke-width="1.2" stroke-linecap="round" />`;
    } else if (faceShape === 'square') {
      headRx = 15.5;
      headRy = 17.5;
      jawContourHtml = `<path d="M${cx - 13} ${headY + 11} L${cx - 11} ${headY + 17.5} L${cx + 11} ${headY + 17.5} L${cx + 13} ${headY + 11}" fill="none" stroke="rgba(230, 200, 148, 0.4)" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round" />`;
    } else if (faceShape === 'heart') {
      headRx = 15.5;
      headRy = 18.5;
      jawContourHtml = `<path d="M${cx - 12} ${headY + 9} Q${cx} ${headY + 21} ${cx + 12} ${headY + 9}" fill="none" stroke="rgba(230, 200, 148, 0.35)" stroke-width="1.2" stroke-linecap="round" />`;
    } else if (faceShape === 'oblong' || faceShape === 'long') {
      headRx = 11;
      headRy = 23;
      jawContourHtml = `<path d="M${cx - 9} ${headY + 14} Q${cx} ${headY + 23} ${cx + 9} ${headY + 14}" fill="none" stroke="rgba(230, 200, 148, 0.35)" stroke-width="1.2" stroke-linecap="round" />`;
    } else {
      // Default: Oval (graceful, slender, tapered)
      headRx = 12.5;
      headRy = 20;
      jawContourHtml = `<path d="M${cx - 10} ${headY + 10} Q${cx} ${headY + 20} ${cx + 10} ${headY + 10}" fill="none" stroke="rgba(230, 200, 148, 0.35)" stroke-width="1" stroke-linecap="round" />`;
    }
    const bustY = 132;
    const waistY = 186;
    const hipY = 236;
    const kneeY = 360 * props.scaleY;
    const ankleY = 490 * props.scaleY;
    const footY = 530 * props.scaleY;

    // Top Garment Category Detection
    const topName = (top.name || '').toLowerCase();
    const isButtonDown = !isFoundation && (topName.includes('shirt') || topName.includes('button') || topName.includes('oxford'));
    const isKnit = isFoundation || topName.includes('knit') || topName.includes('sweater') || topName.includes('crewneck');
    const isSleeveless = isFoundation || topName.includes('resort') || topName.includes('tank') || (topName.includes('top') && !topName.includes('tee'));

    // Bottom Garment Category Detection
    const botName = (bottom.name || '').toLowerCase();
    const isShorts = !isFoundation && (botName.includes('short') || botName.includes('culotte'));
    const isSkirt = !isFoundation && (botName.includes('skirt') || botName.includes('dress'));

    // Outerwear Category Detection
    const outerName = outer ? (outer.name || '').toLowerCase() : '';
    const isTrench = outer ? (outerName.includes('trench') || outerName.includes('mac') || outerName.includes('coat')) : false;

    return `
      <svg class="avatar-croquis-svg ${isInline ? 'avatar-inline-svg' : ''}" viewBox="0 0 320 580" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Personalized Fashion Avatar">
        <defs>
          <!-- Pedestal Radial Glow -->
          <radialGradient id="${idPrefix}pedestalGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="rgba(230, 200, 148, 0.35)" />
            <stop offset="50%" stop-color="rgba(230, 200, 148, 0.12)" />
            <stop offset="100%" stop-color="rgba(10, 12, 16, 0)" />
          </radialGradient>

          <!-- Mannequin / Skin Tone Gradient -->
          <linearGradient id="${idPrefix}skinTone" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${skin.highlight}" />
            <stop offset="55%" stop-color="${skin.base}" />
            <stop offset="100%" stop-color="${skin.shadow}" />
          </linearGradient>

          <!-- Top Fabric Gradient -->
          <linearGradient id="${idPrefix}topFabricGrad" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="${topGrad.highlight}" />
            <stop offset="50%" stop-color="${topGrad.base}" />
            <stop offset="100%" stop-color="${topGrad.shadow}" />
          </linearGradient>

          <!-- Bottom Fabric Gradient -->
          <linearGradient id="${idPrefix}botFabricGrad" x1="10%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stop-color="${botGrad.highlight}" />
            <stop offset="55%" stop-color="${botGrad.base}" />
            <stop offset="100%" stop-color="${botGrad.shadow}" />
          </linearGradient>

          <!-- Outerwear Fabric Gradient -->
          ${outerGrad ? `
          <linearGradient id="${idPrefix}outerFabricGrad" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="${outerGrad.highlight}" />
            <stop offset="50%" stop-color="${outerGrad.base}" />
            <stop offset="100%" stop-color="${outerGrad.shadow}" />
          </linearGradient>` : ''}

          <!-- Footwear Gradient -->
          <linearGradient id="${idPrefix}footFabricGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${footGrad.highlight}" />
            <stop offset="60%" stop-color="${footGrad.base}" />
            <stop offset="100%" stop-color="${footGrad.shadow}" />
          </linearGradient>

          <!-- Accessory Gradient -->
          ${accGrad ? `
          <linearGradient id="${idPrefix}accFabricGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${accGrad.highlight}" />
            <stop offset="60%" stop-color="${accGrad.base}" />
            <stop offset="100%" stop-color="${accGrad.shadow}" />
          </linearGradient>` : ''}

          <!-- Subtle Gold Wireframe Stroke -->
          <linearGradient id="${idPrefix}goldWire" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="rgba(230, 200, 148, 0.7)" />
            <stop offset="100%" stop-color="rgba(230, 200, 148, 0.2)" />
          </linearGradient>
        </defs>

        <!-- 1. Ambient Circular Marble/Glass Pedestal -->
        <ellipse cx="${cx}" cy="${footY + 24}" rx="92" ry="18" fill="url(#${idPrefix}pedestalGlow)" />
        <ellipse cx="${cx}" cy="${footY + 24}" rx="68" ry="12" fill="none" stroke="rgba(230, 200, 148, 0.3)" stroke-width="1.2" stroke-dasharray="3 3" />
        <ellipse cx="${cx}" cy="${footY + 24}" rx="46" ry="8" fill="rgba(255, 255, 255, 0.04)" />

        <!-- 2. Stylized Mannequin Anatomy (Silhouette Layer with dynamic skin tone) -->
        <g class="avatar-anatomy-layer" opacity="0.96">
          <!-- Stylized Head & Hair Contours (Face Shape geometry) -->
          <ellipse cx="${cx}" cy="${headY}" rx="${headRx}" ry="${headRy}" fill="url(#${idPrefix}skinTone)" stroke="rgba(230, 200, 148, 0.35)" stroke-width="1.2" />
          ${jawContourHtml}
          <!-- Editorial Facial Aura Line -->
          <path d="M${cx - 1} ${headY - 6} L${cx - 1} ${headY + 8}" stroke="rgba(230, 200, 148, 0.45)" stroke-width="1.2" stroke-linecap="round" />

          <!-- Slender Neck -->
          <path d="M${cx - 6} ${headY + 16} L${cx - 7} ${shoulderY - 6} L${cx + 7} ${shoulderY - 6} L${cx + 6} ${headY + 16} Z" fill="url(#${idPrefix}skinTone)" />

          <!-- Arms & Hands -->
          <!-- Left Arm -->
          <path d="M${cx - shoulderWidth + 2} ${shoulderY + 6} Q${cx - shoulderWidth - 12} ${waistY} ${cx - shoulderWidth - 8} ${hipY + 24}" fill="none" stroke="url(#${idPrefix}skinTone)" stroke-width="8" stroke-linecap="round" />
          <path d="M${cx - shoulderWidth + 2} ${shoulderY + 6} Q${cx - shoulderWidth - 12} ${waistY} ${cx - shoulderWidth - 8} ${hipY + 24}" fill="none" stroke="url(#${idPrefix}goldWire)" stroke-width="0.8" stroke-dasharray="2 3" opacity="0.6" />
          <!-- Right Arm -->
          <path d="M${cx + shoulderWidth - 2} ${shoulderY + 6} Q${cx + shoulderWidth + 12} ${waistY} ${cx + shoulderWidth + 8} ${hipY + 24}" fill="none" stroke="url(#${idPrefix}skinTone)" stroke-width="8" stroke-linecap="round" />
          <path d="M${cx + shoulderWidth - 2} ${shoulderY + 6} Q${cx + shoulderWidth + 12} ${waistY} ${cx + shoulderWidth + 8} ${hipY + 24}" fill="none" stroke="url(#${idPrefix}goldWire)" stroke-width="0.8" stroke-dasharray="2 3" opacity="0.6" />

          <!-- Lower Legs / Calves / Ankles -->
          <!-- Left Leg -->
          <path d="M${cx - 16} ${hipY + 30} L${cx - 14} ${kneeY} L${cx - 12} ${ankleY}" fill="none" stroke="url(#${idPrefix}skinTone)" stroke-width="9" stroke-linecap="round" />
          <!-- Right Leg -->
          <path d="M${cx + 16} ${hipY + 30} L${cx + 14} ${kneeY} L${cx + 12} ${ankleY}" fill="none" stroke="url(#${idPrefix}skinTone)" stroke-width="9" stroke-linecap="round" />
        </g>

        <!-- 3. Bottom Garment Layer (Pants / Jeans / Skirt / Shorts) -->
        <g class="avatar-garment-layer bottom-layer" filter="drop-shadow(0 4px 8px rgba(0,0,0,0.4))">
          ${isSkirt ? `
            <!-- Fluid Midi Skirt Silhouette -->
            <path d="M${cx - waistWidth} ${waistY - 2}
                     Q${cx} ${waistY + 2} ${cx + waistWidth} ${waistY - 2}
                     L${cx + hipWidth + 18} ${kneeY + 20}
                     Q${cx} ${kneeY + 28} ${cx - hipWidth - 18} ${kneeY + 20} Z"
                  fill="url(#${idPrefix}botFabricGrad)" stroke="rgba(255,255,255,0.15)" stroke-width="1.2" />
            <!-- Drape Folds -->
            <path d="M${cx - 10} ${waistY + 12} Q${cx - 16} ${(waistY + kneeY)/2} ${cx - 24} ${kneeY + 20}" stroke="rgba(0,0,0,0.25)" stroke-width="1.2" fill="none" />
            <path d="M${cx + 10} ${waistY + 12} Q${cx + 16} ${(waistY + kneeY)/2} ${cx + 24} ${kneeY + 20}" stroke="rgba(0,0,0,0.25)" stroke-width="1.2" fill="none" />
          ` : isShorts ? `
            <!-- Tailored Shorts Silhouette -->
            <path d="M${cx - waistWidth} ${waistY - 2}
                     L${cx + waistWidth} ${waistY - 2}
                     L${cx + hipWidth + 4} ${kneeY - 40}
                     L${cx + 4} ${kneeY - 40}
                     L${cx} ${waistY + 54}
                     L${cx - 4} ${kneeY - 40}
                     L${cx - hipWidth - 4} ${kneeY - 40} Z"
                  fill="url(#${idPrefix}botFabricGrad)" stroke="rgba(255,255,255,0.15)" stroke-width="1.2" />
          ` : `
            <!-- Tailored Trousers / Raw Denim Silhouette -->
            <path d="M${cx - waistWidth} ${waistY - 2}
                     L${cx + waistWidth} ${waistY - 2}
                     L${cx + hipWidth + 2} ${hipY + 10}
                     L${cx + legWidth + 14} ${kneeY}
                     L${cx + legWidth + 8} ${ankleY + 4}
                     L${cx + 4} ${ankleY + 4}
                     L${cx} ${waistY + 58}
                     L${cx - 4} ${ankleY + 4}
                     L${cx - legWidth - 8} ${ankleY + 4}
                     L${cx - legWidth - 14} ${kneeY}
                     L${cx - hipWidth - 2} ${hipY + 10} Z"
                  fill="url(#${idPrefix}botFabricGrad)" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" />
            <!-- Crease / Inseam Architectural Lines -->
            <line x1="${cx - 16}" y1="${hipY + 20}" x2="${cx - 14}" y2="${ankleY}" stroke="rgba(0,0,0,0.3)" stroke-width="1" />
            <line x1="${cx + 16}" y1="${hipY + 20}" x2="${cx + 14}" y2="${ankleY}" stroke="rgba(0,0,0,0.3)" stroke-width="1" />
          `}
        </g>

        <!-- 4. Top Garment Layer (Knit / Poplin Shirt / Tee / Blouse) -->
        <g class="avatar-garment-layer top-layer" filter="drop-shadow(0 6px 12px rgba(0,0,0,0.35))">
          <!-- Torso Bodice -->
          <path d="M${cx - shoulderWidth} ${shoulderY}
                   Q${cx} ${shoulderY - 8} ${cx + shoulderWidth} ${shoulderY}
                   L${cx + waistWidth + 2} ${waistY + 8}
                   Q${cx} ${waistY + 12} ${cx - waistWidth - 2} ${waistY + 8} Z"
                fill="url(#${idPrefix}topFabricGrad)" stroke="rgba(255,255,255,0.2)" stroke-width="1.2" />

          <!-- Sleeves -->
          ${isSleeveless ? `
            <!-- Sleeveless Armhole Trim -->
            <path d="M${cx - shoulderWidth} ${shoulderY} Q${cx - shoulderWidth + 6} ${bustY} ${cx - shoulderWidth + 2} ${shoulderY + 36}" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1.5" />
            <path d="M${cx + shoulderWidth} ${shoulderY} Q${cx + shoulderWidth - 6} ${bustY} ${cx + shoulderWidth - 2} ${shoulderY + 36}" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1.5" />
          ` : `
            <!-- Tailored Sleeves down to wrists/elbows -->
            <path d="M${cx - shoulderWidth} ${shoulderY}
                     L${cx - shoulderWidth - 12} ${waistY + 10}
                     L${cx - shoulderWidth - 4} ${waistY + 14}
                     L${cx - waistWidth + 2} ${shoulderY + 36} Z"
                  fill="url(#${idPrefix}topFabricGrad)" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
            <path d="M${cx + shoulderWidth} ${shoulderY}
                     L${cx + shoulderWidth + 12} ${waistY + 10}
                     L${cx + shoulderWidth + 4} ${waistY + 14}
                     L${cx + waistWidth - 2} ${shoulderY + 36} Z"
                  fill="url(#${idPrefix}topFabricGrad)" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
          `}

          <!-- Neckline & Collar Features -->
          ${isButtonDown ? `
            <!-- Crisp Poplin Collar & Placket -->
            <polygon points="${cx - 14},${shoulderY - 4} ${cx},${shoulderY + 14} ${cx - 4},${shoulderY + 22}" fill="url(#${idPrefix}topFabricGrad)" stroke="rgba(255,255,255,0.3)" stroke-width="1" />
            <polygon points="${cx + 14},${shoulderY - 4} ${cx},${shoulderY + 14} ${cx + 4},${shoulderY + 22}" fill="url(#${idPrefix}topFabricGrad)" stroke="rgba(255,255,255,0.3)" stroke-width="1" />
            <!-- Button Front Placket -->
            <line x1="${cx}" y1="${shoulderY + 14}" x2="${cx}" y2="${waistY + 8}" stroke="rgba(0,0,0,0.2)" stroke-width="1.5" />
            <circle cx="${cx}" cy="${shoulderY + 28}" r="1.5" fill="rgba(255,255,255,0.8)" />
            <circle cx="${cx}" cy="${shoulderY + 48}" r="1.5" fill="rgba(255,255,255,0.8)" />
            <circle cx="${cx}" cy="${shoulderY + 68}" r="1.5" fill="rgba(255,255,255,0.8)" />
          ` : isKnit ? `
            <!-- Ribbed Crewneck Collar -->
            <path d="M${cx - 16} ${shoulderY - 2} Q${cx} ${shoulderY + 12} ${cx + 16} ${shoulderY - 2}" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="2.5" />
          ` : `
            <!-- Elegant Scoop/Crew Neckline -->
            <path d="M${cx - 18} ${shoulderY - 2} Q${cx} ${shoulderY + 14} ${cx + 18} ${shoulderY - 2}" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="1.5" />
          `}
        </g>

        <!-- 5. Outerwear Layer (Trench Coat / Blazer / Mac Coat if present) -->
        ${outer ? `
        <g class="avatar-garment-layer outerwear-layer" filter="drop-shadow(0 8px 16px rgba(0,0,0,0.5))">
          ${isTrench ? `
            <!-- Double-Breasted Wool Trench Coat -->
            <!-- Left Trench Flap & Drape -->
            <path d="M${cx - shoulderWidth - 4} ${shoulderY - 2}
                     L${cx - 8} ${shoulderY + 18}
                     L${cx - 12} ${waistY + 4}
                     L${cx - hipWidth - 14} ${kneeY + 24}
                     L${cx - 6} ${kneeY + 28}
                     L${cx - 2} ${waistY + 6}
                     L${cx - shoulderWidth - 14} ${waistY + 16}
                     L${cx - shoulderWidth - 4} ${shoulderY - 2} Z"
                  fill="url(#${idPrefix}outerFabricGrad)" stroke="rgba(255,255,255,0.2)" stroke-width="1.2" />
            <!-- Right Trench Flap & Drape -->
            <path d="M${cx + shoulderWidth + 4} ${shoulderY - 2}
                     L${cx + 8} ${shoulderY + 18}
                     L${cx + 12} ${waistY + 4}
                     L${cx + hipWidth + 14} ${kneeY + 24}
                     L${cx + 6} ${kneeY + 28}
                     L${cx + 2} ${waistY + 6}
                     L${cx + shoulderWidth + 14} ${waistY + 16}
                     L${cx + shoulderWidth + 4} ${shoulderY - 2} Z"
                  fill="url(#${idPrefix}outerFabricGrad)" stroke="rgba(255,255,255,0.2)" stroke-width="1.2" />
            <!-- Trench Lapels & Belt Accent -->
            <polygon points="${cx - 22},${shoulderY - 2} ${cx - 6},${shoulderY + 36} ${cx - 16},${shoulderY + 44}" fill="url(#${idPrefix}outerFabricGrad)" stroke="rgba(255,255,255,0.3)" stroke-width="1" />
            <polygon points="${cx + 22},${shoulderY - 2} ${cx + 6},${shoulderY + 36} ${cx + 16},${shoulderY + 44}" fill="url(#${idPrefix}outerFabricGrad)" stroke="rgba(255,255,255,0.3)" stroke-width="1" />
            <!-- Waist Belt Tie -->
            <rect x="${cx - waistWidth - 8}" y="${waistY - 2}" width="${(waistWidth + 8) * 2}" height="8" rx="2" fill="url(#${idPrefix}outerFabricGrad)" stroke="rgba(255,255,255,0.25)" stroke-width="1" />
            <rect x="${cx - 8}" y="${waistY - 4}" width="16" height="12" rx="2" fill="none" stroke="var(--accent-gold)" stroke-width="1.5" />
          ` : `
            <!-- Tailored Blazer / Unstructured Jacket -->
            <path d="M${cx - shoulderWidth - 3} ${shoulderY - 2}
                     L${cx - 10} ${shoulderY + 24}
                     L${cx - 6} ${waistY + 22}
                     L${cx - hipWidth - 8} ${hipY + 14}
                     L${cx - shoulderWidth - 12} ${waistY + 12} Z"
                  fill="url(#${idPrefix}outerFabricGrad)" stroke="rgba(255,255,255,0.2)" stroke-width="1.2" />
            <path d="M${cx + shoulderWidth + 3} ${shoulderY - 2}
                     L${cx + 10} ${shoulderY + 24}
                     L${cx + 6} ${waistY + 22}
                     L${cx + hipWidth + 8} ${hipY + 14}
                     L${cx + shoulderWidth + 12} ${waistY + 12} Z"
                  fill="url(#${idPrefix}outerFabricGrad)" stroke="rgba(255,255,255,0.2)" stroke-width="1.2" />
            <!-- Sharp Notched Lapels -->
            <polygon points="${cx - 18},${shoulderY} ${cx - 4},${shoulderY + 32} ${cx - 18},${shoulderY + 42}" fill="url(#${idPrefix}outerFabricGrad)" stroke="rgba(255,255,255,0.25)" stroke-width="1" />
            <polygon points="${cx + 18},${shoulderY} ${cx + 4},${shoulderY + 32} ${cx + 18},${shoulderY + 42}" fill="url(#${idPrefix}outerFabricGrad)" stroke="rgba(255,255,255,0.25)" stroke-width="1" />
          `}
        </g>` : ''}

        <!-- 6. Footwear Layer (Court Sneakers / Penny Loafers) -->
        <g class="avatar-garment-layer footwear-layer" filter="drop-shadow(0 3px 6px rgba(0,0,0,0.4))">
          <!-- Left Shoe -->
          <ellipse cx="${cx - 15}" cy="${footY}" rx="9" ry="16" fill="url(#${idPrefix}footFabricGrad)" stroke="rgba(255,255,255,0.2)" stroke-width="1" />
          <!-- Right Shoe -->
          <ellipse cx="${cx + 15}" cy="${footY}" rx="9" ry="16" fill="url(#${idPrefix}footFabricGrad)" stroke="rgba(255,255,255,0.2)" stroke-width="1" />
          <!-- Sole Trim -->
          <path d="M${cx - 23} ${footY + 8} Q${cx - 15} ${footY + 16} ${cx - 7} ${footY + 8}" fill="none" stroke="rgba(230, 200, 148, 0.5)" stroke-width="2" />
          <path d="M${cx + 7} ${footY + 8} Q${cx + 15} ${footY + 16} ${cx + 23} ${footY + 8}" fill="none" stroke="rgba(230, 200, 148, 0.5)" stroke-width="2" />
        </g>

        <!-- 7. Accessory Layer (Crossbody Bag / Draped Scarf if present) -->
        ${accessory && accGrad ? `
        <g class="avatar-garment-layer accessory-layer" filter="drop-shadow(0 4px 10px rgba(0,0,0,0.4))">
          <!-- Crossbody Leather Strap from right shoulder to left hip -->
          <line x1="${cx + shoulderWidth - 10}" y1="${shoulderY + 2}" x2="${cx - hipWidth - 2}" y2="${waistY + 24}" stroke="url(#${idPrefix}accFabricGrad)" stroke-width="4.5" stroke-linecap="round" />
          <line x1="${cx + shoulderWidth - 10}" y1="${shoulderY + 2}" x2="${cx - hipWidth - 2}" y2="${waistY + 24}" stroke="rgba(230, 200, 148, 0.3)" stroke-width="0.8" />
          <!-- Crossbody Structured Bag Silhouette -->
          <rect x="${cx - hipWidth - 14}" y="${waistY + 18}" width="24" height="20" rx="4" fill="url(#${idPrefix}accFabricGrad)" stroke="rgba(255,255,255,0.25)" stroke-width="1" />
          <circle cx="${cx - hipWidth - 2}" cy="${waistY + 28}" r="2" fill="var(--accent-gold)" />
        </g>` : ''}
      </svg>
    `;
  }

  /**
   * Calculate visual weather & clothing feedback state for an outfit:
   * Returns: { icon, status, badgeClass, title, message, aiExplanation }
   */
  function calculateWeatherClothingFeedback(day, forecast, state) {
    const temp = forecast ? (forecast.maxTemp != null ? forecast.maxTemp : 21) : (state && state.weather ? state.weather.temp || 21 : 21);
    const rainProb = forecast ? (forecast.rainProb || 0) : (state && state.weather ? state.weather.rainProb || 0 : 0);
    const condition = forecast ? (forecast.condition || 'Mild') : (state && state.weather ? state.weather.condition || 'Mild' : 'Mild');
    const hasOuterwear = !!day.outerwear;
    const outerWarmth = day.outerwear ? (day.outerwear.warmth || 2) : 0;
    const topWarmth = day.top ? (day.top.warmth || 2) : 2;
    const actKey = day.activityKey || 'sightseeing';
    
    // Format human-friendly activity label
    let actLabel = 'sightseeing';
    if (typeof RecommendationEngine !== 'undefined' && RecommendationEngine.getActivityTitle) {
      actLabel = RecommendationEngine.getActivityTitle(actKey);
    } else {
      actLabel = actKey.replace(/_/g, ' ');
    }

    // 1. Check for too warm (Heavy outer layer or high warmth in hot weather)
    if (temp >= 26 && hasOuterwear && outerWarmth >= 3) {
      return {
        status: 'too_warm',
        icon: '🥵',
        badgeClass: 'feedback-warning',
        title: 'Too warm for this weather.',
        message: 'Too warm for this weather. A heavy outer layer may cause discomfort. Try a lightweight option.',
        aiExplanation: `At ${temp}°C in ${condition.toLowerCase()}, this heavy outer layer is overly insulating. Opt for lightweight breathable pieces to stay comfortable during ${actLabel.toLowerCase()}.`
      };
    }

    // 2. Check for rain expected
    if (rainProb >= 40) {
      const outerName = hasOuterwear ? (day.outerwear.name || '').toLowerCase() : '';
      const isWaterResistant = outerName.includes('trench') || outerName.includes('mac') || outerName.includes('rain') || outerName.includes('technical');
      return {
        status: 'rain',
        icon: '🌧️',
        badgeClass: 'feedback-rain',
        title: 'Rain expected.',
        message: 'Rain expected. Consider a water-resistant outer layer.',
        aiExplanation: `With a ${rainProb}% chance of rain, your ${isWaterResistant ? 'protective outer layer' : 'weatherproof backup'} ensures full comfort during ${actLabel.toLowerCase()}.`
      };
    }

    // 3. Check for cold weather without adequate warm outerwear
    if (temp <= 14 && (!hasOuterwear || (topWarmth <= 1 && !hasOuterwear))) {
      return {
        status: 'cold',
        icon: '❄️',
        badgeClass: 'feedback-cold',
        title: 'Cold conditions detected.',
        message: 'Cold conditions detected. Add a warm outer layer.',
        aiExplanation: `Cold conditions detected (${temp}°C). Adding a warm outer layer or thermal knit ensures refined comfort during ${actLabel.toLowerCase()}.`
      };
    }

    // 4. Default: Matches weather
    return {
      status: 'ready',
      icon: '✓',
      badgeClass: 'feedback-ready',
      title: 'Weather-ready.',
      message: 'Weather-ready. This combination matches the expected temperature and conditions.',
      aiExplanation: `✓ Great match for today's weather. Lightweight, tailored clothing keeps you comfortable during ${actLabel.toLowerCase()}.`
    };
  }

  /**
   * Render the Live Avatar in Step 01 (Profile Studio)
   */
  function renderProfileAvatar(state) {
    const stageEl = document.getElementById('profile-live-avatar-container');
    const telemetryEl = document.getElementById('profile-avatar-telemetry');
    if (!stageEl) return;

    const props = calculateProportions(state);
    const svgMarkup = generateAvatarSvg(null, state, null, {
      idPrefix: 'profile-',
      isFoundation: true,
      isInline: false
    });

    stageEl.innerHTML = svgMarkup;

    if (telemetryEl) {
      const genderLabel = props.gender === 'men' ? 'Men’s Silhouette' : (props.gender === 'neutral' ? 'Neutral Minimal' : 'Women’s Silhouette');
      const fitLabel = props.fit.charAt(0).toUpperCase() + props.fit.slice(1) + ' Fit';
      const skinLabel = props.skinTone.name;
      const shapeLabel = props.faceShape ? ` · ${props.faceShape.charAt(0).toUpperCase() + props.faceShape.slice(1)} Face` : '';
      telemetryEl.textContent = `${genderLabel} · ${props.heightCm} cm · Size ${props.size} · ${fitLabel} · ${skinLabel}${shapeLabel}`;
    }
  }

  /**
   * Render the complete modal contents for the selected trip day (Expanded atelier view)
   */
  function renderModalView(dayNumber) {
    const modal = document.getElementById('avatar-preview-modal');
    if (!modal) return;

    const plan = window.activeTripPlan;
    if (!plan || !plan.itinerary || !plan.itinerary.length) {
      console.warn('AvatarPreview: No active trip plan available.');
      return;
    }

    const totalDays = plan.itinerary.length;
    currentPreviewDay = Math.max(1, Math.min(totalDays, dayNumber || 1));
    const dayData = plan.itinerary[currentPreviewDay - 1];
    if (!dayData) return;

    const state = window.PlannerState || {};
    const props = calculateProportions(state, activeFitOverride);

    // 1. Update Header Information
    const titleEl = document.getElementById('avatar-modal-title');
    const subtitleEl = document.getElementById('avatar-modal-subtitle');
    if (titleEl) {
      titleEl.textContent = `Personalized Avatar Preview — Day 0${currentPreviewDay}`;
    }
    if (subtitleEl) {
      const actTitle = dayData.activityTitle || 'Curated Look';
      const tempText = dayData.forecast ? `${dayData.forecast.maxTemp}°C` : (state.weather ? `${state.weather.dayTemp}` : '21°C');
      subtitleEl.textContent = `${actTitle} · ${tempText} · ${dayData.compatibility}% Compatibility`;
    }

    // 2. Render Day Selector Tabs
    const tabsContainer = document.getElementById('avatar-day-tabs');
    if (tabsContainer) {
      let tabsHtml = '';
      for (let d = 1; d <= totalDays; d++) {
        const isCurrent = d === currentPreviewDay;
        tabsHtml += `
          <button class="avatar-day-pill ${isCurrent ? 'active' : ''}" data-day="${d}" type="button">
            Day 0${d}
          </button>
        `;
      }
      tabsContainer.innerHTML = tabsHtml;

      // Attach tab switch clicks
      tabsContainer.querySelectorAll('.avatar-day-pill').forEach(pill => {
        pill.addEventListener('click', (e) => {
          const targetDay = parseInt(e.currentTarget.getAttribute('data-day'), 10);
          switchDay(targetDay);
        });
      });
    }

    // 3. Render SVG Avatar on Pedestal Stage
    const stageContainer = document.getElementById('avatar-svg-viewport');
    if (stageContainer) {
      stageContainer.innerHTML = generateAvatarSvg(dayData, state, activeFitOverride, {
        idPrefix: 'modal-',
        isFoundation: false
      });
    }

    // 4. Render Fit Drape Toggles
    const fitTogglesContainer = document.getElementById('avatar-fit-toggles');
    if (fitTogglesContainer) {
      const fitOptions = [
        { key: 'fitted', label: 'Fitted' },
        { key: 'regular', label: 'Regular' },
        { key: 'relaxed', label: 'Relaxed' },
        { key: 'oversized', label: 'Oversized' },
        { key: 'flowing', label: 'Flowing' }
      ];
      const activeFit = props.fit;

      fitTogglesContainer.innerHTML = fitOptions.map(opt => `
        <button class="avatar-fit-btn ${opt.key === activeFit ? 'active' : ''}" data-fit="${opt.key}" type="button">
          ${opt.label}
        </button>
      `).join('');

      fitTogglesContainer.querySelectorAll('.avatar-fit-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const fitKey = e.currentTarget.getAttribute('data-fit');
          setFitPreference(fitKey);
        });
      });
    }

    // 5. Update Telemetry Pill
    const telemetryBadge = document.getElementById('avatar-telemetry-badge');
    if (telemetryBadge) {
      const genderLabel = props.gender === 'men' ? 'Men’s Silhouette' : (props.gender === 'neutral' ? 'Neutral Minimal' : 'Women’s Silhouette');
      const fitLabel = props.fit.charAt(0).toUpperCase() + props.fit.slice(1) + ' Fit';
      const skinLabel = props.skinTone.name;
      const shapeLabel = props.faceShape ? ` · ${props.faceShape.charAt(0).toUpperCase() + props.faceShape.slice(1)} Face` : '';
      telemetryBadge.textContent = `${genderLabel} · ${props.heightCm} cm · Size ${props.size} · ${fitLabel} · ${skinLabel}${shapeLabel}`;
    }

    // 6. Render Deconstructed Outfit Breakdown Cards
    const breakdownList = document.getElementById('avatar-breakdown-list');
    if (breakdownList) {
      const pieces = [
        { role: 'Top Foundation', item: dayData.top },
        { role: 'Bottom Silhouette', item: dayData.bottom },
        { role: 'Outerwear Layer', item: dayData.outerwear },
        { role: 'Footwear', item: dayData.footwear },
        { role: 'Accessory Accent', item: dayData.accessory }
      ].filter(p => p.item != null);

      breakdownList.innerHTML = pieces.map(p => {
        const item = p.item;
        const colorKey = (item.color || 'navy').toLowerCase();
        const colorName = COLOR_NAMES[colorKey] || item.color || 'Neutral';
        const grad = getColorGradient(colorKey);
        const ownedBadge = item.isUserOwned 
          ? '<span class="item-source-badge owned">✦ Your Wardrobe</span>'
          : '<span class="item-source-badge capsule">✦ Capsule Item</span>';

        return `
          <div class="avatar-piece-card">
            <div class="avatar-piece-color-swatch" style="background: linear-gradient(135deg, ${grad.highlight} 0%, ${grad.base} 55%, ${grad.shadow} 100%);"></div>
            <div class="avatar-piece-info">
              <div class="avatar-piece-role">${escapeHtml(p.role)}</div>
              <div class="avatar-piece-name">${escapeHtml(item.name)}</div>
              <div class="avatar-piece-meta">
                <span>${escapeHtml(colorName)}</span>
                ${ownedBadge}
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  /**
   * Open the Avatar Preview Modal for a specific day
   */
  function open(dayNumber) {
    const modal = document.getElementById('avatar-preview-modal');
    if (!modal) return;

    activeFitOverride = null; // reset to user state preference
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';

    renderModalView(dayNumber || 1);

    // Trap focus to close button
    const closeBtn = document.getElementById('avatar-modal-close');
    if (closeBtn) closeBtn.focus();
  }

  /**
   * Close the Avatar Preview Modal
   */
  function close() {
    const modal = document.getElementById('avatar-preview-modal');
    if (!modal) return;

    modal.classList.remove('active');
    document.body.style.overflow = '';
    activeFitOverride = null;
  }

  /**
   * Switch the previewed itinerary day
   */
  function switchDay(dayNumber) {
    currentPreviewDay = dayNumber;
    renderModalView(dayNumber);
  }

  /**
   * Change the fit drape override
   */
  function setFitPreference(fitKey) {
    activeFitOverride = fitKey;
    renderModalView(currentPreviewDay);
  }

  // Escape key dismiss handler for modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('avatar-preview-modal');
      if (modal && modal.classList.contains('active')) {
        close();
      }
    }
  });

  // Expose Global Public API
  window.AvatarPreview = {
    open,
    close,
    switchDay,
    setFitPreference,
    generateAvatarSvg,
    calculateProportions,
    calculateWeatherClothingFeedback,
    renderProfileAvatar,
    getSkinTone,
    SKIN_TONES,
    COLOR_NAMES
  };

})();
