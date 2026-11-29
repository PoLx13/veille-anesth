// Apparence (thème et taille du texte) appliquée avant l'affichage, pour éviter un flash.
(function () {
  var p = {};
  try { p = JSON.parse(localStorage.getItem('veille:look') || '{}'); } catch (e) {}
  var r = document.documentElement;
  if (p.theme === 'light' || p.theme === 'dark') r.setAttribute('data-theme', p.theme);
  if (p.fs && p.fs !== 1) r.style.setProperty('--fs', String(p.fs));
})();
