/* ==========================================================================
   Device Persistence Service - FashionTravelAI
   Stores planner answers in localStorage and photo blobs in IndexedDB.
   Everything stays on the user's device; nothing is uploaded anywhere.
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'ftai_trip_state_v2';
  const DB_NAME = 'FashionTravelDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'photos';

  function openDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
    });
  }

  async function savePhotoBlob(id, dataUrl, meta) {
    if (!id || !dataUrl) return;
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({ id, dataUrl, meta: meta || null, updatedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
    }
  }

  async function getAllPhotosMap() {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const map = new Map();
          (req.result || []).forEach(rec => {
            if (rec && rec.id && rec.dataUrl) map.set(rec.id, rec.dataUrl);
          });
          resolve(map);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      return new Map();
    }
  }

  async function deletePhotoBlob(id) {
    if (!id) return;
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        [id].concat(['top', 'bottom', 'whole'].map(k => `${id}__${k}`)).forEach(k => store.delete(k));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
    }
  }

  const photosSaved = new Map(); // each photo is written once, not on every tap
  function saveState(stateSnapshot) {
    try {
      // Strip inline dataUrls before saving to localStorage; store photos in IndexedDB
      const serializable = Object.assign({}, stateSnapshot);
      if (Array.isArray(serializable.wardrobeItems)) {
        serializable.wardrobeItems = serializable.wardrobeItems.map(item => {
          const copy = Object.assign({}, item);
          if (copy.photoUrl && String(copy.photoUrl).startsWith('data:')) {
            const mark = `${copy.photoUrl.length}:${copy.photoUrl.slice(-40)}`;
            if (photosSaved.get(copy.id) !== mark) {
              photosSaved.set(copy.id, mark);
              savePhotoBlob(`wardrobe_${copy.id}`, copy.photoUrl, { name: copy.name });
            }
            copy.photoRefId = `wardrobe_${copy.id}`;
            delete copy.photoUrl;
          }
          if (copy.setPhotos) { // the blouse and skirt pictures of a set
            copy.setRefs = Object.keys(copy.setPhotos).filter(k => String(copy.setPhotos[k] || '').startsWith('data:'));
            copy.setRest = {};
            Object.keys(copy.setPhotos).forEach(k => {
              if (!copy.setRefs.includes(k)) { copy.setRest[k] = copy.setPhotos[k]; return; }
              const id = `${copy.id}__${k}`, url = copy.setPhotos[k], mark = `${url.length}:${url.slice(-40)}`;
              if (photosSaved.get(id) !== mark) { photosSaved.set(id, mark); savePhotoBlob(`wardrobe_${id}`, url); }
            });
            delete copy.setPhotos;
          }
          return copy;
        });
      }
      if (serializable.colorSamplePhoto && String(serializable.colorSamplePhoto).startsWith('data:')) {
        savePhotoBlob('color_sample_photo', serializable.colorSamplePhoto);
        serializable.hasColorSamplePhoto = true;
        delete serializable.colorSamplePhoto;
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch (err) {
    }
  }

  async function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const photoMap = await getAllPhotosMap();

      if (Array.isArray(parsed.wardrobeItems)) {
        parsed.wardrobeItems = parsed.wardrobeItems.map(item => {
          if (!item.photoUrl && item.photoRefId && photoMap.has(item.photoRefId)) {
            item.photoUrl = photoMap.get(item.photoRefId);
          }
          if (item.setRefs) {
            item.setPhotos = Object.assign({}, item.setRest);
            item.setRefs.forEach(k => { item.setPhotos[k] = photoMap.get(`wardrobe_${item.id}__${k}`) || null; });
            if (item.setRefs.some(k => !item.setPhotos[k])) item.setPhotos = null;
            delete item.setRefs; delete item.setRest;
          }
          return item;
        });
      }
      if (parsed.hasColorSamplePhoto && photoMap.has('color_sample_photo')) {
        parsed.colorSamplePhoto = photoMap.get('color_sample_photo');
      }
      return parsed;
    } catch (err) {
      return null;
    }
  }

  async function clearAll() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
    }
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
    }
  }

  window.StorageService = {
    saveState,
    loadState,
    deletePhotoBlob,
    clearAll
  };
})();
