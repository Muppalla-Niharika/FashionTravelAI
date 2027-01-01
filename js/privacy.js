/* The delete button on the Privacy page */
document.getElementById('privacyDeleteBtn').addEventListener('click', () => {
  const status = document.getElementById('privacyStatus');
  let ok = true;
  try {
    localStorage.removeItem('ftai_trip_state_v2');
    localStorage.removeItem('ftai_my_trips_v1');
    localStorage.removeItem('ftai_group_v1');
    sessionStorage.clear();
  } catch (e) { ok = false; }
  const done = () => { status.textContent = ok ? 'All your saved trips and photos are deleted from this device.' : 'Your browser blocked this. Clear the site data in your browser settings.'; };
  if (!window.indexedDB) { done(); return; }
  const job = indexedDB.deleteDatabase('FashionTravelDB');
  job.onsuccess = done;
  job.onerror = () => { ok = false; done(); };
  job.onblocked = () => { status.textContent = 'Close the other FashionTravelAI tabs to finish deleting your photos.'; };
});
