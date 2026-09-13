/* ==========================================================================
   Weather & Geocoding Service - FashionTravelAI
   Integrates free, keyless Open-Meteo Geocoding & Forecast APIs
   ========================================================================== */

(function () {
  'use strict';

  const GEOCODING_API_URL = 'https://geocoding-api.open-meteo.com/v1/search';
  const FORECAST_API_URL = 'https://api.open-meteo.com/v1/forecast';
  const REVERSE_GEO_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

  // Cache to prevent redundant network requests
  const geocodeCache = new Map();
  const weatherCache = new Map();

  /**
   * Search worldwide destinations using Open-Meteo Geocoding API
   * @param {string} query - Destination search query (e.g. "Ooty", "Paris", "Tokyo")
   * @returns {Promise<Array>} List of matching locations
   */
  async function searchDestinations(query) {
    if (!query || query.trim().length < 2) return [];

    const cleanQuery = query.trim().toLowerCase();
    if (geocodeCache.has(cleanQuery)) {
      return geocodeCache.get(cleanQuery);
    }

    try {
      const url = `${GEOCODING_API_URL}?name=${encodeURIComponent(query.trim())}&count=6&language=en&format=json`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Geocoding failed with status ${response.status}`);
      }

      const data = await response.json();
      if (!data.results || !data.results.length) {
        return [];
      }

      const formattedResults = data.results.map(item => {
        const parts = [item.name];
        if (item.admin1 && item.admin1 !== item.name) parts.push(item.admin1);
        if (item.country) parts.push(item.country);

        return {
          id: item.id,
          name: item.name,
          admin1: item.admin1 || '',
          country: item.country || '',
          countryCode: item.country_code || '',
          latitude: item.latitude,
          longitude: item.longitude,
          elevation: item.elevation,
          timezone: item.timezone || 'auto',
          displayName: parts.join(', '),
          shortName: `${item.name}, ${item.country || ''}`.trim()
        };
      });

      geocodeCache.set(cleanQuery, formattedResults);
      return formattedResults;
    } catch (err) {
      console.warn('FashionTravelAI: Destination geocoding network error:', err);
      return [];
    }
  }

  /**
   * Reverse-geocode coordinates into readable city and country
   * @param {number} lat - Latitude
   * @param {number} lon - Longitude
   * @returns {Promise<Object>}
   */
  async function reverseGeocode(lat, lon) {
    try {
      const url = `${REVERSE_GEO_URL}?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        const city = data.city || data.locality || data.principalSubdivision || 'Current Location';
        const country = data.countryName || '';
        const displayName = country ? `${city}, ${country}` : city;

        return {
          city,
          country,
          displayName,
          latitude: lat,
          longitude: lon
        };
      }
    } catch (err) {
      console.warn('FashionTravelAI: Reverse geocode error:', err);
    }

    return {
      city: 'Current Location',
      country: '',
      displayName: `Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
      latitude: lat,
      longitude: lon
    };
  }

  /**
   * Fetch real weather telemetry for coordinates and trip dates
   * @param {number} lat - Latitude
   * @param {number} lon - Longitude
   * @param {string} startDate - YYYY-MM-DD
   * @param {string} endDate - YYYY-MM-DD
   * @returns {Promise<Object>}
   */
  async function fetchTripWeather(lat, lon, startDate, endDate) {
    const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)},${startDate},${endDate}`;
    if (weatherCache.has(cacheKey)) {
      return weatherCache.get(cacheKey);
    }

    try {
      // Check if dates fall within Open-Meteo's 16-day forecast horizon
      const today = new Date();
      const todayStr = today.toISOString().split('T')[0];
      const maxForecastDate = new Date(today);
      maxForecastDate.setDate(today.getDate() + 15);

      const tripStart = new Date(startDate || todayStr);
      const isWithinForecastWindow = tripStart <= maxForecastDate;

      // Call Open-Meteo 16-day forecast
      const url = `${FORECAST_API_URL}?latitude=${lat}&longitude=${lon}` +
        `&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max,windspeed_10m_max` +
        `&hourly=temperature_2m,relativehumidity_2m,apparent_temperature,precipitation_probability,weathercode,windspeed_10m` +
        `&timezone=auto`;

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Weather API failed with status ${response.status}`);
      }

      const data = await response.json();
      const processed = processWeatherData(data, startDate, endDate, isWithinForecastWindow);
      weatherCache.set(cacheKey, processed);
      return processed;
    } catch (err) {
      console.warn('FashionTravelAI: Weather fetch error, using robust fallback telemetry:', err);
      return generateFallbackWeather(lat, lon, startDate, endDate);
    }
  }

  /**
   * Process raw Open-Meteo response into structured capsule telemetry
   */
  function processWeatherData(data, startDate, endDate, isWithinForecastWindow) {
    const daily = data.daily || {};
    const dates = daily.time || [];
    const maxTemps = daily.temperature_2m_max || [];
    const minTemps = daily.temperature_2m_min || [];
    const rainProbs = daily.precipitation_probability_max || [];
    const weatherCodes = daily.weathercode || [];
    const windSpeeds = daily.windspeed_10m_max || [];

    const hourly = data.hourly || {};
    const hourlyApparent = hourly.apparent_temperature || [];
    const hourlyHumidity = hourly.relativehumidity_2m || [];

    // Filter indices that overlap with trip dates if available
    let targetIndices = [];
    if (startDate && endDate) {
      targetIndices = dates.map((d, idx) => (d >= startDate && d <= endDate ? idx : -1)).filter(i => i !== -1);
    }

    // Default to first 5-7 days if trip dates don't overlap with the 16-day forecast
    if (!targetIndices.length) {
      targetIndices = dates.slice(0, Math.min(dates.length, 7)).map((_, idx) => idx);
    }

    // Compute averages across target days
    const avgMax = computeAverage(targetIndices.map(i => maxTemps[i]));
    const avgMin = computeAverage(targetIndices.map(i => minTemps[i]));
    const avgRain = Math.round(computeAverage(targetIndices.map(i => rainProbs[i] ?? 15)));
    const avgWind = Math.round(computeAverage(targetIndices.map(i => windSpeeds[i] ?? 12)));
    const avgHumidity = Math.round(computeAverage(hourlyHumidity.slice(0, targetIndices.length * 24)));
    const avgFeelsLike = Math.round(computeAverage(hourlyApparent.slice(0, targetIndices.length * 24)) || avgMax);

    // Dominant weather code
    const targetCodes = targetIndices.map(i => weatherCodes[i] || 0);
    const dominantCode = findMostFrequent(targetCodes) || targetCodes[0] || 0;
    const conditionInfo = wmoToCondition(dominantCode);

    // Build day-by-day forecast cards
    const dailyForecasts = targetIndices.map(i => {
      const dateStr = dates[i];
      const dateObj = new Date(dateStr + 'T00:00:00');
      const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
      const monthDay = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const code = weatherCodes[i] || 0;
      const cond = wmoToCondition(code);

      return {
        date: dateStr,
        dayName,
        monthDay,
        maxTemp: Math.round(maxTemps[i]),
        minTemp: Math.round(minTemps[i]),
        rainProb: rainProbs[i] != null ? rainProbs[i] : 10,
        windSpeed: Math.round(windSpeeds[i] || 12),
        condition: cond.text,
        wmoCode: code,
        iconSvg: cond.iconSvg
      };
    });

    const weatherPayload = {
      isLiveForecast: isWithinForecastWindow,
      isRealData: true,
      statusLabel: isWithinForecastWindow ? 'Live Forecast Verified' : 'Seasonal Climate Estimate',
      temp: Math.round(avgMax),
      feelsLike: avgFeelsLike,
      condition: conditionInfo.text,
      iconSvg: conditionInfo.iconSvg,
      rainProb: `${avgRain}%`,
      humidity: `${avgHumidity || 55}%`,
      wind: `${avgWind} km/h`,
      dayTemp: `${Math.round(avgMax)}°C`,
      nightTemp: `${Math.round(avgMin)}°C`,
      dailyForecasts,
      hints: []
    };

    weatherPayload.hints = generateWeatherHints(weatherPayload);
    weatherPayload.advice = weatherPayload.hints[0] || 'Pack balanced day-to-night layers.';

    return weatherPayload;
  }

  /**
   * Robust fallback weather if offline or remote coordinates
   */
  function generateFallbackWeather(lat, lon, startDate, endDate) {
    let temp = 22;
    let minTemp = 15;
    let rainProb = 20;
    let condition = 'Pleasant Sun & Breeze';

    if (lat > 50 || lat < -40) {
      temp = 12;
      minTemp = 6;
      condition = 'Crisp Cool Air';
    } else if (Math.abs(lat) < 20) {
      temp = 31;
      minTemp = 24;
      condition = 'Tropical Warmth';
    }

    const payload = {
      isLiveForecast: false,
      isRealData: false,
      statusLabel: 'Climate Model Baseline',
      temp,
      feelsLike: temp,
      condition,
      iconSvg: getSunIcon(),
      rainProb: `${rainProb}%`,
      humidity: '58%',
      wind: '14 km/h',
      dayTemp: `${temp}°C`,
      nightTemp: `${minTemp}°C`,
      dailyForecasts: [],
      hints: []
    };

    payload.hints = generateWeatherHints(payload);
    payload.advice = payload.hints[0];
    return payload;
  }

  /**
   * Rule-based clothing hints engine analyzing live weather telemetry
   * @param {Object} weather - Structured weather data
   * @returns {Array<string>} Rule-based recommendations
   */
  function generateWeatherHints(weather) {
    const hints = [];
    const temp = weather.temp;
    const nightTemp = parseInt(weather.nightTemp, 10) || temp - 6;
    const rainNum = parseInt(weather.rainProb, 10) || 0;
    const windNum = parseInt(weather.wind, 10) || 0;

    // Cold / Alpine
    if (temp <= 8 || nightTemp <= 4) {
      hints.push('Sub-zero / alpine chill expected. Pack heavy thermal base layers, cashmere knitwear, and wind-resistant outerwear.');
    } else if (temp <= 15 || nightTemp <= 10) {
      hints.push('Layering recommended. Pack tailored knitwear, an unstructured wool blazer or a lightweight trench for crisp mornings and evenings.');
    }

    // Rain / Precipitation
    if (rainNum >= 45 || weather.condition.toLowerCase().includes('rain') || weather.condition.toLowerCase().includes('drizzle')) {
      hints.push(`Rain likely (${weather.rainProb} probability). Water-repellent outerwear, quick-dry fabrics, and a compact umbrella are recommended.`);
    }

    // Warm / Tropical
    if (temp >= 27) {
      hints.push(`High daytime temperatures (${temp}°C). Prioritize ultra-breathable linen separates, silk-blend base layers, and UV protection.`);
    }

    // High Wind
    if (windNum >= 22) {
      hints.push(`Breezy conditions (${weather.wind}). A structured outer shell or high-collar jacket will prevent thermal wind chill.`);
    }

    // Mild / General
    if (hints.length === 0) {
      hints.push('Mild and predictable climate. Prioritize versatile day-to-night capsule pieces that adapt seamlessly between walking tours and dining.');
    }

    return hints;
  }

  /**
   * WMO Weather Code Mapping to Luxury Typography and Icons
   */
  function wmoToCondition(code) {
    switch (code) {
      case 0:
        return { text: 'Clear Sky · Pure Sun', iconSvg: getSunIcon() };
      case 1:
        return { text: 'Mainly Clear · Light Breeze', iconSvg: getSunIcon() };
      case 2:
        return { text: 'Partly Cloudy · Pleasant', iconSvg: getCloudSunIcon() };
      case 3:
        return { text: 'Overcast · Diffused Light', iconSvg: getCloudIcon() };
      case 45:
      case 48:
        return { text: 'Atmospheric Fog & Mist', iconSvg: getMistIcon() };
      case 51:
      case 53:
      case 55:
        return { text: 'Light Drizzle', iconSvg: getRainIcon() };
      case 61:
      case 63:
      case 65:
        return { text: 'Rain Showers', iconSvg: getRainIcon() };
      case 71:
      case 73:
      case 75:
      case 77:
        return { text: 'Snow Flurries', iconSvg: getSnowIcon() };
      case 80:
      case 81:
      case 82:
        return { text: 'Passing Showers', iconSvg: getRainIcon() };
      case 85:
      case 86:
        return { text: 'Snow Showers', iconSvg: getSnowIcon() };
      case 95:
      case 96:
      case 99:
        return { text: 'Thunderstorm Risk', iconSvg: getStormIcon() };
      default:
        return { text: 'Pleasant Microclimate', iconSvg: getSunIcon() };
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

  // --- Math Utility Helpers ---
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
    let maxCount = 1;
    for (const item of arr) {
      counts[item] = (counts[item] || 0) + 1;
      if (counts[item] > maxCount) {
        maxCount = counts[item];
        maxItem = item;
      }
    }
    return maxItem;
  }

  // Expose global module interface
  window.WeatherService = {
    searchDestinations,
    reverseGeocode,
    fetchTripWeather,
    generateWeatherHints,
    wmoToCondition
  };

})();
