/**
 * FashionTravelAI — Camera Face-Shape Styling Engine (Stage 6)
 * 
 * 100% Client-Side Privacy-Preserving Face Shape Analysis & Fashion Styling:
 * 1. Optional browser MediaDevices camera access with clear permissions & guide overlay.
 * 2. In-memory canvas proportion analysis (height-to-width ratio, cheek-to-jaw ratio, jawline angles).
 * 3. Classifies styling face shape: Oval, Round, Square, Heart, Oblong.
 * 4. Provides curated fashion recommendations: necklines, collars, earrings, eyewear, and day-by-day collar tips.
 * 5. Strictly private: zero server photo uploads, zero AI try-on APIs, zero sensitive attribute inference.
 * 6. Graceful fallbacks for camera denial, poor lighting, or manual selection.
 */

(function () {
  'use strict';

  // Fashion-forward styling guidelines per face shape
  const FACE_SHAPE_STYLING = {
    oval: {
      shape: 'oval',
      title: 'Oval Silhouette',
      description: 'Harmonious proportions with balanced forehead and softly contoured jawline.',
      necklines: 'Scoop, V-neck, Boatneck, or Crewneck (Versatile balance)',
      collars: 'Classic Point, Cutaway, or Open Revere collar',
      accessories: 'Teardrop drop earrings, geometric pendants, delicate chokers',
      glasses: 'Geometric, rectangular, or classic aviator frames',
      hairstyles: 'Soft side-part, swept waves, or sleek minimalist pull-back',
      dayTip: function (top) {
        const name = (top && top.name) ? top.name.toLowerCase() : '';
        if (name.includes('shirt') || name.includes('button') || name.includes('oxford')) {
          return 'Wear with an open structured collar to enhance naturally balanced oval proportions.';
        }
        return 'Versatile neckline: pair with subtle geometric earrings or aviators to maintain harmonious balance.';
      }
    },
    round: {
      shape: 'round',
      title: 'Round Silhouette',
      description: 'Softly curved facial silhouette with balanced width and length.',
      necklines: 'V-neck, Sweetheart, Deep Scoop, or Plunge (Vertically elongating)',
      collars: 'Narrow Point collar, unbuttoned placket, or structured notch',
      accessories: 'Long linear drop earrings, angular statement pendants',
      glasses: 'Angular rectangular or geometric architectural frames',
      hairstyles: 'Volume on top, side-swept fringe, or textured curtain layers',
      dayTip: function (top) {
        const name = (top && top.name) ? top.name.toLowerCase() : '';
        if (name.includes('shirt') || name.includes('button')) {
          return 'Unbutton the top two buttons to form a flattering V-line that elongates round contours.';
        }
        return 'Pair with angular glasses or vertical drop earrings to add definition and length.';
      }
    },
    square: {
      shape: 'square',
      title: 'Square Silhouette',
      description: 'Strong architectural jawline with balanced cheekbones and forehead.',
      necklines: 'Soft Scoop, Round Crew, Sweetheart, or Cowl (Softens angular jawlines)',
      collars: 'Soft curved club collar or relaxed spread collar',
      accessories: 'Circular hoops, fluid cascading drop earrings',
      glasses: 'Round, oval, or soft cat-eye frames with curved lines',
      hairstyles: 'Soft textured layers, loose beach waves, or side-parted bob',
      dayTip: function (top) {
        const name = (top && top.name) ? top.name.toLowerCase() : '';
        if (name.includes('shirt') || name.includes('jacket') || name.includes('blazer')) {
          return 'Opt for soft curved lapels or open collars to balance strong architectural jawlines.';
        }
        return 'Round eyewear frames and fluid circular hoops create a graceful, softening contrast.';
      }
    },
    heart: {
      shape: 'heart',
      title: 'Heart Silhouette',
      description: 'Wider forehead and brow tapering smoothly to a refined chin.',
      necklines: 'Square, Boatneck, Wide Scoop, or Cowl (Balances narrower jawline)',
      collars: 'Wide spread collar or structured notched lapels',
      accessories: 'Chandelier or teardrop earrings that widen toward the jaw',
      glasses: 'Rounded bottoms, aviators, or lightweight rimless frames',
      hairstyles: 'Chin-length bobs, textured collarbone lobs, or soft curtain bangs',
      dayTip: function (top) {
        const name = (top && top.name) ? top.name.toLowerCase() : '';
        if (name.includes('shirt') || name.includes('blazer')) {
          return 'Wider spread collars and lapels add horizontal harmony around the collarbone.';
        }
        return 'Teardrop earrings that flare toward the chin create balanced fullness near the jawline.';
      }
    },
    oblong: {
      shape: 'oblong',
      title: 'Oblong Silhouette',
      description: 'Elongated facial silhouette with slender cheeks and balanced width.',
      necklines: 'Boatneck, High Crew, Turtleneck, or Off-the-Shoulder (Horizontally balancing)',
      collars: 'Wide spread collars or wide notched lapels',
      accessories: 'Bold statement studs, short cluster earrings, wide chokers',
      glasses: 'Oversized, tall frames, or bold square silhouettes with thick temples',
      hairstyles: 'Voluminous side blowout, layered curls, or blunt textured bangs',
      dayTip: function (top) {
        const name = (top && top.name) ? top.name.toLowerCase() : '';
        if (name.includes('knit') || name.includes('tee')) {
          return 'High crewnecks or horizontal boatnecks visually shorten and balance an elongated silhouette.';
        }
        return 'Oversized sunglasses and bold cluster earrings break up vertical length with chic polish.';
      }
    }
  };

  let activeStream = null;
  let capturedImageDataUrl = null;

  /**
   * Helper to escape HTML characters safely
   */
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(new RegExp('"', 'g'), '&quot;')
      .replace(new RegExp("'", 'g'), '&#039;');
  }

  /**
   * Open the camera modal and immediately initialize video stream
   */
  function openModal() {
    const modal = document.getElementById('camera-styling-modal');
    if (!modal) return;
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    resetModalState();
    startCamera();
  }

  /**
   * Close the camera modal and release media stream
   */
  function closeModal() {
    const modal = document.getElementById('camera-styling-modal');
    if (modal) {
      modal.style.display = 'none';
      document.body.style.overflow = '';
    }
    stopCamera();
    resetModalState();
  }

  /**
   * Reset modal views
   */
  function resetModalState() {
    const video = document.getElementById('camera-video-stream');
    const preview = document.getElementById('camera-captured-preview');
    const guide = document.getElementById('camera-face-guide');
    const statusText = document.getElementById('camera-status-text');
    const btnAllow = document.getElementById('btn-allow-camera');
    const btnCapture = document.getElementById('btn-capture-photo');
    const btnRetake = document.getElementById('btn-retake-photo');
    const btnUse = document.getElementById('btn-use-photo');

    if (video) video.style.display = 'block';
    if (preview) preview.style.display = 'none';
    if (guide) guide.style.display = 'block';
    if (statusText) statusText.textContent = 'Requesting camera access...';

    if (btnAllow) btnAllow.style.display = 'none';
    if (btnCapture) btnCapture.style.display = 'inline-flex';
    if (btnRetake) btnRetake.style.display = 'none';
    if (btnUse) btnUse.style.display = 'none';

    capturedImageDataUrl = null;
  }

  /**
   * Start camera stream using getUserMedia
   */
  async function startCamera() {
    const statusText = document.getElementById('camera-status-text');
    const btnAllow = document.getElementById('btn-allow-camera');
    const btnCapture = document.getElementById('btn-capture-photo');
    const btnRetake = document.getElementById('btn-retake-photo');
    const btnUse = document.getElementById('btn-use-photo');
    const video = document.getElementById('camera-video-stream');
    const preview = document.getElementById('camera-captured-preview');
    const guide = document.getElementById('camera-face-guide');

    if (preview) preview.style.display = 'none';
    if (video) video.style.display = 'block';
    if (guide) guide.style.display = 'block';
    if (btnRetake) btnRetake.style.display = 'none';
    if (btnUse) btnUse.style.display = 'none';

    if (statusText) statusText.textContent = 'Requesting camera access...';

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      handleCameraFailure('Camera access is not supported by your current browser.');
      return;
    }

    try {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop());
        activeStream = null;
      }

      // Use standard browser camera API requested by user
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (firstErr) {
        // Fallback to explicit user-facing constraint if needed
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false
        });
      }

      activeStream = stream;
      if (video) {
        video.muted = true;
        video.playsInline = true;
        video.autoplay = true;
        video.srcObject = stream;
        video.style.display = 'block';
        video.style.visibility = 'visible';
        video.style.opacity = '1';

        const onLiveReady = () => {
          video.play().catch(e => console.warn('video.play catch:', e));
          if (statusText) statusText.textContent = 'Align your face inside the gold guide';
          if (btnAllow) btnAllow.style.display = 'none';
          if (btnCapture) btnCapture.style.display = 'inline-flex';
        };

        video.onloadedmetadata = onLiveReady;
        video.oncanplay = onLiveReady;
        video.onplay = () => {
          if (statusText) statusText.textContent = 'Align your face inside the gold guide';
          if (btnAllow) btnAllow.style.display = 'none';
          if (btnCapture) btnCapture.style.display = 'inline-flex';
        };

        try {
          const p = video.play();
          if (p !== undefined) {
            p.then(() => onLiveReady()).catch(err => {
              console.warn('Direct play error (waiting for metadata):', err);
            });
          }
        } catch (e) {
          console.warn('Direct video.play failed:', e);
        }
      }
    } catch (err) {
      console.warn('FaceShapeStylist: Camera permission denied or device error:', err);
      handleCameraFailure('Camera permission was denied or unavailable. You can continue without camera or select your face shape manually.');
    }
  }

  /**
   * Stop active camera stream
   */
  function stopCamera() {
    if (activeStream) {
      activeStream.getTracks().forEach(track => track.stop());
      activeStream = null;
    }
    const video = document.getElementById('camera-video-stream');
    if (video) {
      video.srcObject = null;
    }
  }

  /**
   * Handle camera errors or denials gracefully
   */
  function handleCameraFailure(msg) {
    const statusText = document.getElementById('camera-status-text');
    const btnAllow = document.getElementById('btn-allow-camera');
    const btnCapture = document.getElementById('btn-capture-photo');
    const btnRetake = document.getElementById('btn-retake-photo');
    const btnUse = document.getElementById('btn-use-photo');

    if (statusText) statusText.textContent = msg;
    if (btnAllow) {
      btnAllow.textContent = 'Retry Camera';
      btnAllow.style.display = 'inline-flex';
    }
    if (btnCapture) btnCapture.style.display = 'none';
    if (btnRetake) btnRetake.style.display = 'none';
    if (btnUse) btnUse.style.display = 'none';
  }

  /**
   * Capture photo from video stream, display snapshot preview, and enable Retake / Use Photo actions
   */
  function capturePhoto() {
    const video = document.getElementById('camera-video-stream');
    const canvas = document.getElementById('camera-capture-canvas');
    const preview = document.getElementById('camera-captured-preview');
    const guide = document.getElementById('camera-face-guide');
    const statusText = document.getElementById('camera-status-text');
    const btnAllow = document.getElementById('btn-allow-camera');
    const btnCapture = document.getElementById('btn-capture-photo');
    const btnRetake = document.getElementById('btn-retake-photo');
    const btnUse = document.getElementById('btn-use-photo');

    if (!video || !canvas || !preview) return;

    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, w, h);

    try {
      capturedImageDataUrl = canvas.toDataURL('image/jpeg', 0.9);
      preview.src = capturedImageDataUrl;
    } catch (e) {
      console.warn('FaceShapeStylist: toDataURL failed:', e);
    }

    // Freeze view: hide video, show snapshot preview
    video.style.display = 'none';
    preview.style.display = 'block';
    if (guide) guide.style.display = 'none';

    if (btnAllow) btnAllow.style.display = 'none';
    if (btnCapture) btnCapture.style.display = 'none';
    if (btnRetake) btnRetake.style.display = 'inline-flex';
    if (btnUse) btnUse.style.display = 'inline-flex';

    if (statusText) statusText.textContent = 'Photo captured! Click "Use Photo & Continue" or "Retake Photo".';
  }

  /**
   * Retake photo - resume video stream and reset buttons
   */
  function retakePhoto() {
    const video = document.getElementById('camera-video-stream');
    const preview = document.getElementById('camera-captured-preview');
    const guide = document.getElementById('camera-face-guide');
    const statusText = document.getElementById('camera-status-text');
    const btnAllow = document.getElementById('btn-allow-camera');
    const btnCapture = document.getElementById('btn-capture-photo');
    const btnRetake = document.getElementById('btn-retake-photo');
    const btnUse = document.getElementById('btn-use-photo');

    if (video) {
      video.style.display = 'block';
      if (video.paused && activeStream) {
        video.play().catch(e => console.warn('Video play error on retake:', e));
      }
    }
    if (preview) preview.style.display = 'none';
    if (guide) guide.style.display = 'block';

    if (btnAllow) btnAllow.style.display = 'none';
    if (btnCapture) btnCapture.style.display = 'inline-flex';
    if (btnRetake) btnRetake.style.display = 'none';
    if (btnUse) btnUse.style.display = 'none';

    if (statusText) statusText.textContent = 'Align your face inside the gold guide';

    capturedImageDataUrl = null;

    if (!activeStream) {
      startCamera();
    }
  }

  /**
   * Confirm captured snapshot and analyze face proportions
   */
  /**
   * Confirm captured snapshot and analyze face proportions + extract skin tone
   */
  function useCapturedPhotoAndContinue() {
    const canvas = document.getElementById('camera-capture-canvas');
    const statusText = document.getElementById('camera-status-text');

    if (statusText) statusText.textContent = 'Personalizing your fashion avatar...';

    let skinResult = null;
    let shapeResult = null;

    if (canvas) {
      skinResult = extractSkinToneFromCanvas(canvas);
      shapeResult = analyzeFaceProportions(canvas);
    } else {
      shapeResult = { shape: 'oval', confidence: 0.85, isFallback: true };
    }

    applyFaceShapeResult(shapeResult, 'camera', skinResult);
    closeModal();
  }

  /**
   * Continue without camera action
   */
  function continueWithoutCamera() {
    closeModal();
  }

  /**
   * Approximate visible skin-tone extraction from client-side canvas
   * Samples central face region corresponding to the oval guide.
   * 100% in-browser, privacy-safe, zero external APIs.
   */
  function extractSkinToneFromCanvas(canvas) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    // Central face bounding box (matches the centered gold oval guide)
    const centerX = w * 0.50;
    const centerY = h * 0.48;
    const radiusX = w * 0.14; // Strict inner face boundary (avoids hair/ears/background)
    const radiusY = h * 0.20; // Strict inner vertical face boundary (avoids clothing/hairline)

    const startX = Math.max(0, Math.floor(centerX - radiusX));
    const startY = Math.max(0, Math.floor(centerY - radiusY));
    const boxW = Math.min(w - startX, Math.floor(radiusX * 2));
    const boxH = Math.min(h - startY, Math.floor(radiusY * 2));

    let imgData;
    try {
      imgData = ctx.getImageData(startX, startY, boxW, boxH).data;
    } catch (e) {
      console.warn('FaceShapeStylist: Canvas getImageData failed for skin tone:', e);
      return null;
    }

    const skinPixels = [];

    for (let y = 0; y < boxH; y += 2) {
      for (let x = 0; x < boxW; x += 2) {
        // Check if inside inner face ellipse
        const dx = (startX + x - centerX) / radiusX;
        const dy = (startY + y - centerY) / radiusY;
        if (dx * dx + dy * dy > 1.0) continue;

        const idx = (y * boxW + x) * 4;
        const r = imgData[idx];
        const g = imgData[idx + 1];
        const b = imgData[idx + 2];

        // Human skin chromaticity rules in RGB:
        // R > G > B under standard illumination
        // Exclude extreme darks (hair/pupils/deep shadow) and extreme whites (glare/reflection)
        const isNotGlare = r < 248 && g < 248 && b < 248;
        const isNotDeepShadow = r > 45 && g > 30 && b > 18;
        const hasRedDominance = r >= g && g >= b;
        const hasSkinContrast = (r - g) >= 8 && (r - b) >= 14;
        const isNotDominantBlueGreen = b < r && (g <= r + 8);

        if (isNotGlare && isNotDeepShadow && hasRedDominance && hasSkinContrast && isNotDominantBlueGreen) {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          skinPixels.push({ r, g, b, lum });
        }
      }
    }

    // Standard preset tones for Euclidean distance mapping
    const PRESETS = [
      { key: 'fair', name: 'Porcelain Fair', r: 247, g: 214, b: 200, hex: '#F7D6C8' },
      { key: 'light', name: 'Warm Alabaster', r: 239, g: 205, b: 184, hex: '#EFCDB8' },
      { key: 'medium', name: 'Golden Tan', r: 212, g: 163, b: 115, hex: '#D4A373' },
      { key: 'bronze', name: 'Warm Bronze', r: 182, g: 127, b: 82, hex: '#B67F52' },
      { key: 'chestnut', name: 'Chestnut', r: 141, g: 85, b: 36, hex: '#8D5524' },
      { key: 'espresso', name: 'Rich Espresso', r: 71, g: 41, b: 23, hex: '#472917' }
    ];

    let avgR = 212, avgG = 163, avgB = 115;

    if (skinPixels.length >= 30) {
      // Sort by luminance and trim top & bottom 20% to remove specular reflections & shadow edges
      skinPixels.sort((a, b) => a.lum - b.lum);
      const low = Math.floor(skinPixels.length * 0.20);
      const high = Math.floor(skinPixels.length * 0.80);
      let sumR = 0, sumG = 0, sumB = 0, count = 0;
      for (let i = low; i < high; i++) {
        sumR += skinPixels[i].r;
        sumG += skinPixels[i].g;
        sumB += skinPixels[i].b;
        count++;
      }
      if (count > 0) {
        avgR = Math.round(sumR / count);
        avgG = Math.round(sumG / count);
        avgB = Math.round(sumB / count);
      }
    } else {
      // Graceful fallback: sample center 30x30 pixels
      const cStartX = Math.floor(centerX - 15);
      const cStartY = Math.floor(centerY - 15);
      let sR = 0, sG = 0, sB = 0, cCount = 0;
      try {
        const cData = ctx.getImageData(cStartX, cStartY, 30, 30).data;
        for (let i = 0; i < cData.length; i += 4) {
          if (cData[i] > 40 && cData[i] < 250) {
            sR += cData[i];
            sG += cData[i + 1];
            sB += cData[i + 2];
            cCount++;
          }
        }
        if (cCount > 0) {
          avgR = Math.round(sR / cCount);
          avgG = Math.round(sG / cCount);
          avgB = Math.round(sB / cCount);
        }
      } catch (e) {}
    }

    function toHex(c) {
      const h = Math.max(0, Math.min(255, Math.round(c))).toString(16);
      return h.length === 1 ? '0' + h : h;
    }

    const baseHex = `#${toHex(avgR)}${toHex(avgG)}${toHex(avgB)}`;
    const highlightHex = `#${toHex(avgR + (255 - avgR) * 0.22)}${toHex(avgG + (255 - avgG) * 0.20)}${toHex(avgB + (255 - avgB) * 0.15)}`;
    const shadowHex = `#${toHex(avgR * 0.74)}${toHex(avgG * 0.72)}${toHex(avgB * 0.70)}`;

    // Find nearest preset in color space
    let minDistance = Infinity;
    let matchedPreset = PRESETS[2]; // default 'medium'
    for (const p of PRESETS) {
      const dist = Math.sqrt(
        Math.pow(avgR - p.r, 2) +
        Math.pow(avgG - p.g, 2) +
        Math.pow(avgB - p.b, 2)
      );
      if (dist < minDistance) {
        minDistance = dist;
        matchedPreset = p;
      }
    }

    return {
      matchedKey: matchedPreset.key,
      presetName: matchedPreset.name,
      customTone: {
        name: `Captured Tone (${matchedPreset.name})`,
        base: baseHex,
        highlight: highlightHex,
        shadow: shadowHex
      },
      rgb: { r: avgR, g: avgG, b: avgB }
    };
  }

  /**
   * In-Memory Canvas Proportion Analyzer
   * Evaluates relative facial proportions (height vs width, cheekbone vs jawline, forehead)
   * 100% client-side; zero external APIs.
   */
  function analyzeFaceProportions(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    // Center sampling bounding box (the guide oval area: 40% to 60% of W, 20% to 80% of H)
    const startX = Math.round(w * 0.25);
    const startY = Math.round(h * 0.15);
    const sampleW = Math.round(w * 0.50);
    const sampleH = Math.round(h * 0.70);

    let imgData;
    try {
      imgData = ctx.getImageData(startX, startY, sampleW, sampleH).data;
    } catch (e) {
      console.warn('FaceShapeStylist: Canvas getImageData failed:', e);
      return { shape: 'oval', confidence: 0.85, isFallback: true };
    }

    // Measure average luminance to check for poor lighting
    let totalLum = 0;
    const pixelCount = sampleW * sampleH;
    for (let i = 0; i < imgData.length; i += 4) {
      const lum = (imgData[i] * 0.299 + imgData[i + 1] * 0.587 + imgData[i + 2] * 0.114);
      totalLum += lum;
    }
    const avgLum = totalLum / pixelCount;

    // If too dark or completely blown out, trigger graceful fallback
    if (avgLum < 20 || avgLum > 245) {
      console.warn('FaceShapeStylist: Poor lighting detected (avgLum=' + avgLum + ')');
      return { shape: 'oval', confidence: 0.80, isPoorLighting: true };
    }

    // Horizontal slice analysis across vertical thirds:
    // Top third (Forehead/Brow), Middle third (Cheekbones/Temple), Bottom third (Jawline/Chin)
    const rowWidths = [];
    const stepY = Math.max(1, Math.floor(sampleH / 30));

    for (let y = 0; y < sampleH; y += stepY) {
      let leftBound = -1;
      let rightBound = -1;
      for (let x = 0; x < sampleW; x++) {
        const idx = (y * sampleW + x) * 4;
        const lum = (imgData[idx] * 0.299 + imgData[idx + 1] * 0.587 + imgData[idx + 2] * 0.114);
        if (Math.abs(lum - avgLum) > 18) { // Contrast boundary
          if (leftBound === -1) leftBound = x;
          rightBound = x;
        }
      }
      if (leftBound !== -1 && rightBound !== -1 && rightBound > leftBound) {
        rowWidths.push({ yRatio: y / sampleH, width: rightBound - leftBound });
      }
    }

    if (rowWidths.length < 8) {
      // Not enough contour contrast -> return graceful oval default
      return { shape: 'oval', confidence: 0.85, isSubtle: true };
    }

    // Compute widths across sections
    const foreheadRows = rowWidths.filter(r => r.yRatio >= 0.15 && r.yRatio <= 0.35);
    const cheekRows = rowWidths.filter(r => r.yRatio >= 0.40 && r.yRatio <= 0.60);
    const jawRows = rowWidths.filter(r => r.yRatio >= 0.65 && r.yRatio <= 0.85);

    const avgWidth = (arr) => arr.length ? arr.reduce((s, r) => s + r.width, 0) / arr.length : sampleW * 0.5;

    const fWidth = avgWidth(foreheadRows);
    const cWidth = avgWidth(cheekRows);
    const jWidth = avgWidth(jawRows);

    const aspect = sampleH / (cWidth || (sampleW * 0.5));
    const cheekToJaw = cWidth / (jWidth || 1);
    const foreheadToCheek = fWidth / (cWidth || 1);

    // Styling classification heuristics:
    // Oval: balanced aspect (1.25 - 1.54) with gently tapered chin (cheekToJaw > 1.05)
    // Round: wider, shorter face (aspect < 1.22, cheekToJaw > 1.12)
    // Square: structured jaw (aspect <= 1.25, cheekToJaw <= 1.10)
    // Heart: wide forehead tapering to narrow chin (foreheadToCheek >= 1.04, cheekToJaw >= 1.20)
    // Oblong: elongated face (aspect >= 1.55)
    let detectedShape = 'oval';
    let confidence = 0.90;

    if (aspect >= 1.55) {
      detectedShape = 'oblong';
      confidence = 0.91;
    } else if (aspect <= 1.20 && cheekToJaw > 1.12) {
      detectedShape = 'round';
      confidence = 0.89;
    } else if (aspect <= 1.25 && cheekToJaw <= 1.10) {
      detectedShape = 'square';
      confidence = 0.91;
    } else if (foreheadToCheek >= 1.04 && cheekToJaw >= 1.20) {
      detectedShape = 'heart';
      confidence = 0.88;
    } else {
      detectedShape = 'oval';
      confidence = 0.92;
    }

    return {
      shape: detectedShape,
      confidence: confidence,
      metrics: { aspect, cheekToJaw, foreheadToCheek }
    };
  }

  /**
   * Apply face shape and skin tone result to PlannerState and update UI
   */
  function applyFaceShapeResult(result, source, skinResult) {
    if (!result || !result.shape) {
      result = { shape: 'oval', confidence: 0.85 };
    }

    const shape = result.shape;
    const details = FACE_SHAPE_STYLING[shape] || FACE_SHAPE_STYLING.oval;

    const state = window.PlannerState || (window.PlannerEngine && window.PlannerEngine.getState ? window.PlannerEngine.getState() : null);

    if (state) {
      state.faceShape = shape;
      state.faceShapeSource = source || 'camera';
      state.faceAnalysisDetails = {
        shape: shape,
        title: details.title,
        confidence: result.confidence || 0.9,
        source: source
      };

      if (skinResult && skinResult.customTone) {
        state.skinTone = skinResult.matchedKey;
        state.customSkinTone = skinResult.customTone;
        state.skinToneSource = 'camera';
      }
    }

    // Synchronize skin tone swatch picker if camera provided skin tone
    if (skinResult && skinResult.matchedKey) {
      const swatches = document.querySelectorAll('#skin-tone-picker .skin-tone-swatch');
      swatches.forEach(swatch => {
        const isMatched = swatch.getAttribute('data-skin') === skinResult.matchedKey;
        swatch.classList.toggle('selected', isMatched);
      });
    }

    // Update active label
    const labelEl = document.getElementById('face-shape-active-label');
    if (labelEl) {
      const toneDescriptor = skinResult && skinResult.presetName ? ` · ${skinResult.presetName}` : '';
      labelEl.textContent = `${details.title}${toneDescriptor} (${source === 'camera' ? '✦ Analyzed via Camera' : 'Selected'})`;
      labelEl.classList.add('active');
    }

    // Update chip active states
    const chips = document.querySelectorAll('#face-shape-chips .face-shape-chip');
    chips.forEach(chip => {
      chip.classList.toggle('selected', chip.getAttribute('data-shape') === shape);
    });

    // Populate suggestions drawer
    const box = document.getElementById('face-shape-suggestions-box');
    if (box) {
      box.innerHTML = `
        <div class="face-styling-drawer-content">
          <div class="drawer-header">
            <div class="drawer-badge">✦ Your Face-Shape Styling Profile</div>
            <h4 class="drawer-title">${escapeHtml(details.title)}</h4>
            <p class="drawer-desc">${escapeHtml(details.description)}</p>
          </div>
          <div class="drawer-recommendations-grid">
            <div class="drawer-rec-card">
              <span class="rec-card-tag">Collars &amp; Lapels</span>
              <div class="rec-card-val">${escapeHtml(details.collars)}</div>
            </div>
            <div class="drawer-rec-card">
              <span class="rec-card-tag">Flattering Necklines</span>
              <div class="rec-card-val">${escapeHtml(details.necklines)}</div>
            </div>
            <div class="drawer-rec-card">
              <span class="rec-card-tag">Eyewear / Sunglasses</span>
              <div class="rec-card-val">${escapeHtml(details.glasses)}</div>
            </div>
            <div class="drawer-rec-card">
              <span class="rec-card-tag">Earrings &amp; Accents</span>
              <div class="rec-card-val">${escapeHtml(details.accessories)}</div>
            </div>
          </div>
        </div>
      `;
      box.style.display = 'block';
    }

    // Re-render live avatar so croquis head contours and skin tone reflect personal styling immediately
    if (typeof window.updateLiveProfileAvatar === 'function') {
      window.updateLiveProfileAvatar();
    } else if (window.AvatarPreview && window.AvatarPreview.renderProfileAvatar) {
      window.AvatarPreview.renderProfileAvatar(state);
    }

    if (typeof showToast === 'function') {
      if (source === 'camera' && skinResult) {
        showToast(`✦ Avatar personalized with ${details.title} & ${skinResult.presetName} tone!`);
      } else {
        showToast(`✦ Styling profile updated for ${details.title}!`);
      }
    }
  }

  /**
   * Render fallback when face shape analysis is unavailable
   */
  function renderFallbackUI() {
    const labelEl = document.getElementById('face-shape-active-label');
    if (labelEl) {
      labelEl.textContent = 'Face-shape analysis unavailable — choose below';
      labelEl.classList.remove('active');
    }

    const box = document.getElementById('face-shape-suggestions-box');
    if (box) {
      box.innerHTML = `
        <div class="face-styling-drawer-fallback">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
          <span>Face-shape analysis unavailable — we'll style your outfit using your selected styling preferences. You can also pick a shape above.</span>
        </div>
      `;
      box.style.display = 'block';
    }
  }

  /**
   * Initialize event listeners for camera & chips
   */
  function init() {
    // 1. Camera Trigger Button in Step 01
    const triggerBtn = document.getElementById('camera-personalize-btn');
    if (triggerBtn) {
      triggerBtn.addEventListener('click', openModal);
    }

    // 2. Modal Close Buttons
    const closeBtn = document.getElementById('camera-modal-close');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    const contBtn = document.getElementById('btn-continue-without-camera');
    if (contBtn) contBtn.addEventListener('click', continueWithoutCamera);

    // 3. Modal Actions
    const btnAllow = document.getElementById('btn-allow-camera');
    if (btnAllow) btnAllow.addEventListener('click', startCamera);

    const btnCapture = document.getElementById('btn-capture-photo');
    if (btnCapture) btnCapture.addEventListener('click', capturePhoto);

    const btnRetake = document.getElementById('btn-retake-photo');
    if (btnRetake) btnRetake.addEventListener('click', retakePhoto);

    const btnUse = document.getElementById('btn-use-photo');
    if (btnUse) btnUse.addEventListener('click', useCapturedPhotoAndContinue);

    // 4. Manual Face Shape Chips
    const chips = document.querySelectorAll('#face-shape-chips .face-shape-chip');
    chips.forEach(chip => {
      chip.addEventListener('click', () => {
        const shape = chip.getAttribute('data-shape');
        applyFaceShapeResult({ shape: shape, confidence: 1.0 }, 'manual');
      });
    });

    // 5. Escape key listener for camera modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const modal = document.getElementById('camera-styling-modal');
        if (modal && modal.style.display !== 'none') {
          closeModal();
        }
      }
    });
  }

  // Auto-init on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Public API
  window.FaceShapeStylist = {
    openModal,
    closeModal,
    startCamera,
    stopCamera,
    capturePhoto,
    retakePhoto,
    useCapturedPhotoAndContinue,
    continueWithoutCamera,
    analyzeFaceProportions,
    applyFaceShapeResult,
    FACE_SHAPE_STYLING,
    getStyling: (shape) => FACE_SHAPE_STYLING[shape] || FACE_SHAPE_STYLING.oval
  };

})();
