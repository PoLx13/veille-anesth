/* Affichage : thème (automatique / clair / sombre) et taille du texte.
   Chargé dans <head> : appliqué avant l'affichage (pas de flash), et autonome,
   pour fonctionner même si le reste de l'app est encore en cache. */
(function () {
  var KEY = 'veille:look';
  var LABEL = { '1': 'Taille normale', '1.15': 'Grande', '1.3': 'Très grande', '1.5': 'Maximale' };
  var root = document.documentElement;
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} }
  var look = read();

  function apply() {
    var th = look.theme === 'light' || look.theme === 'dark' ? look.theme : 'auto';
    var fs = String(look.fs || 1);
    if (th === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', th);
    if (fs === '1') root.style.removeProperty('--fs'); else root.style.setProperty('--fs', fs);
    // Barre d'état iOS assortie au thème choisi
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      var m = metas[i];
      if (m.getAttribute('data-orig') == null) m.setAttribute('data-orig', m.getAttribute('media') || '');
      var o = m.getAttribute('data-orig');
      m.setAttribute('media', th === 'auto' ? o : (o.indexOf(th) >= 0 ? 'all' : 'not all'));
    }
    var tb = document.querySelectorAll('[data-theme-v]');
    for (var j = 0; j < tb.length; j++) tb[j].setAttribute('aria-pressed', String(tb[j].getAttribute('data-theme-v') === th));
    var fb = document.querySelectorAll('[data-fs]');
    for (var k = 0; k < fb.length; k++) fb[k].setAttribute('aria-pressed', String(fb[k].getAttribute('data-fs') === fs));
    var lbl = document.getElementById('fsLabel');
    if (lbl) lbl.textContent = LABEL[fs] || '';
  }

  // Délégation : un seul écouteur, valable quel que soit le moment où les boutons apparaissent.
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-theme-v],[data-fs]') : null;
    if (!t) return;
    e.preventDefault();
    if (t.hasAttribute('data-theme-v')) look.theme = t.getAttribute('data-theme-v');
    else look.fs = +t.getAttribute('data-fs') || 1;
    save(look); apply();
    window.dispatchEvent(new Event('resize'));
  });

  apply();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})();
