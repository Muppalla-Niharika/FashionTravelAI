/* Runs before the page is drawn: without a signed-in person only the sign in page shows. */
(function () {
  let me = null;
  try { me = JSON.parse(localStorage.getItem('ftai_account_v1')); } catch (e) { me = null; }
  if (!me || !me.refresh) document.documentElement.classList.add('locked');
})();
