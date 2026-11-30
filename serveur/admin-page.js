/* Interface d'administration du serveur DOSE (page /setup).
   Page publique sans aucun secret : le code se saisit dans un champ et chaque appel part avec l'en-tête X-App-Token.
   Le script est servi à part (/setup.js) pour respecter la politique de sécurité (pas de script en ligne).
   Toutes les données affichées sont insérées avec textContent (jamais innerHTML). */

export const ADMIN_HTML = String.raw`<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow"><title>DOSE · Administration</title>
<style>
:root{--bg:#EEF3F2;--card:#fff;--ink:#13262B;--muted:#5B6F73;--line:#DCE6E4;--teal:#0E5A5A;--teal2:#19A79A;--mint:#7FF0E2;--dark:#03171A;--red:#C0392B;--amber:#B86E00}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
header{background:radial-gradient(120% 140% at 20% 0%,#0F4C50 0,#052A2E 55%,var(--dark) 100%);color:#fff;padding:18px 20px 0}
.top{max-width:1100px;margin:auto;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.brand{font-weight:800;letter-spacing:.08em;font-size:22px}.brand span{font-weight:500;letter-spacing:0;color:var(--mint);font-size:15px;margin-left:8px}
.who{margin-left:auto;font-size:13px;opacity:.8}
nav{max-width:1100px;margin:14px auto 0;display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}
nav button{border:0;background:transparent;color:#cfe7e4;font:inherit;font-weight:600;padding:10px 14px;border-radius:12px 12px 0 0;cursor:pointer;white-space:nowrap}
nav button[aria-selected=true]{background:var(--bg);color:var(--teal)}
main{max-width:1100px;margin:auto;padding:20px}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(145px,1fr))}
@media (max-width:480px){main{padding:14px}.kpi{font-size:24px}.card{padding:14px}}
.grid2{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px;box-shadow:0 1px 2px rgba(0,0,0,.03)}
.card h3{margin:0 0 10px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.kpi{font-size:30px;font-weight:800;color:var(--teal);line-height:1.1}.kpi small{font-size:13px;font-weight:500;color:var(--muted);display:block;margin-top:4px}
h2{font-size:20px;margin:6px 0 14px}
.btn{font:inherit;font-weight:600;border:1px solid var(--line);background:#fff;color:var(--ink);padding:9px 14px;border-radius:999px;cursor:pointer;margin:4px 6px 4px 0}
.btn:hover{border-color:var(--teal2)}.btn.primary{background:var(--teal);border-color:var(--teal);color:#fff}.btn.danger{color:var(--red)}
.btn:disabled{opacity:.5;cursor:wait}
input,select{font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:12px;width:100%;background:#fff;color:var(--ink)}
label{display:block;font-size:13px;color:var(--muted);margin:10px 0 4px}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.status{list-style:none;padding:0;margin:0}.status li{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}.status li:last-child{border:0}
.dot{flex:none;width:10px;height:10px;border-radius:50%;margin-top:7px;background:var(--teal2)}.dot.off{background:#C9D3D1}
.hint{font-size:13px;color:var(--muted)}
table{border-collapse:collapse;width:100%;font-size:13.5px}
th,td{text-align:left;padding:8px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--muted);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
.tablewrap{overflow-x:auto}
.bar{height:8px;border-radius:999px;background:#E3ECEA;overflow:hidden}.bar i{display:block;height:100%;background:linear-gradient(90deg,var(--teal2),var(--mint))}
.list li{list-style:none;margin:0 0 9px}.list{padding:0;margin:0}.list .l{display:flex;justify-content:space-between;gap:10px;font-size:14px;margin-bottom:3px}
pre{white-space:pre-wrap;word-break:break-word;background:#F4F8F7;border:1px solid var(--line);padding:12px;border-radius:12px;font-size:13px;margin:10px 0 0;max-height:420px;overflow:auto}
.login{max-width:420px;margin:60px auto}.login .card{padding:26px}
.hidden{display:none!important}
.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:var(--dark);color:#fff;padding:10px 16px;border-radius:999px;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.25)}
svg text{font:11px -apple-system,Segoe UI,Arial,sans-serif;fill:#5B6F73}
.tag{display:inline-block;font-size:12px;padding:1px 8px;border-radius:999px;background:#E6F4F2;color:var(--teal)}
</style></head><body>
<header><div class="top"><div class="brand">DOSE<span>Administration du serveur</span></div><div class="who" id="who"></div></div>
<nav id="nav" class="hidden" role="tablist">
<button role="tab" data-tab="stats" aria-selected="true">Statistiques</button>
<button role="tab" data-tab="news" aria-selected="false">Newsletter</button>
<button role="tab" data-tab="subs" aria-selected="false">Inscrits</button>
<button role="tab" data-tab="server" aria-selected="false">Serveur</button>
<button role="tab" data-tab="security" aria-selected="false">Sécurité</button>
</nav></header>
<main>
<section class="login" id="login"><div class="card"><h2>Connexion</h2>
<form id="f"><label for="t">Code d’administration</label><input id="t" type="password" autocomplete="current-password" required>
<p><button class="btn primary">Se connecter</button></p></form></div></section>

<section id="tab-stats" class="hidden">
<div class="row" style="justify-content:space-between"><h2>Fréquentation de l’app</h2>
<div class="row"><select id="days" style="width:auto"><option value="1">24 heures</option><option value="7">7 jours</option><option value="30" selected>30 jours</option><option value="90">90 jours</option><option value="365">12 mois</option></select>
<button class="btn" id="statsBtn">Actualiser</button></div></div>
<p class="hint" id="statsNote">Statistiques anonymes : adresse IP tronquée, ville approximative, durée et fonctions utilisées. Conservation 13 mois.</p>
<div class="grid" id="kpis"></div>
<div class="grid2" style="margin-top:14px">
<div class="card"><h3>Visites par jour</h3><div id="chart"></div></div>
<div class="card"><h3>Fonctions utilisées</h3><ul class="list" id="feats"></ul></div>
<div class="card"><h3>Villes</h3><ul class="list" id="cities"></ul></div>
<div class="card"><h3>Appareils</h3><ul class="list" id="devices"></ul></div>
</div>
<div class="card" style="margin-top:14px"><h3>Visiteurs</h3><div class="tablewrap"><table id="visitors"></table></div></div>
<div class="card" style="margin-top:14px"><h3>Dernières visites</h3><div class="tablewrap"><table id="sessions"></table></div></div>
</section>

<section id="tab-news" class="hidden"><h2>Newsletter du lundi</h2>
<div class="grid" id="quota"></div>
<div class="grid2" style="margin-top:14px">
<div class="card"><h3>Sélection de la semaine</h3>
<button class="btn primary" data-a="/setup/newsletter/build">Préparer la sélection</button>
<button class="btn" data-a="/setup/newsletter/preview">Aperçu</button>
<p class="hint">La préparation prend une à deux minutes (lecture des études par l’IA).</p></div>
<div class="card"><h3>Envoi</h3><label for="to">Envoyer un test à</label><input id="to" type="email" placeholder="votre adresse e-mail" autocomplete="email">
<p><button class="btn" data-a="/setup/newsletter/test">Envoyer le test</button>
<button class="btn danger" data-a="/setup/newsletter/send" data-confirm="Envoyer la newsletter de la semaine à tous les inscrits maintenant ?">Envoyer à tous maintenant</button></p></div>
</div>
<pre id="out-news" class="hidden"></pre>
</section>

<section id="tab-subs" class="hidden"><h2>Inscrits à la newsletter</h2>
<div class="card"><p class="hint" id="subsInfo">—</p><div class="tablewrap"><table id="subs"></table></div>
<p class="hint">Données personnelles : visibles uniquement avec votre code, à ne pas diffuser.</p></div>
</section>

<section id="tab-server" class="hidden"><h2>Serveur</h2>
<div class="grid2"><div class="card"><h3>État</h3><ul class="status" id="st"></ul></div>
<div class="card"><h3>Actions</h3>
<button class="btn" data-a="/setup/brief">Régénérer le point du jour</button>
<button class="btn" data-a="/setup/digest">Calculer le message du jour</button>
<button class="btn" data-a="/setup/push" data-confirm="Envoyer la notification du jour à tous les abonnés maintenant ?">Envoyer une notification</button>
<button class="btn" data-a="/setup/reg">Tester la réglementation</button>
<button class="btn" data-a="/setup/vapid" data-confirm="Générer une nouvelle paire de clés de notification ? (à n’utiliser qu’à l’installation)">Générer des clés de notification</button>
</div></div>
<pre id="out-server" class="hidden"></pre>
</section>

<section id="tab-security" class="hidden"><h2>Sécurité</h2>
<div class="grid2"><div class="card"><h3>Changer le code d’administration</h3>
<label for="pw1">Nouveau code (16 caractères au moins ; une phrase de quelques mots est idéale)</label><input id="pw1" type="password" autocomplete="new-password" minlength="16">
<label for="pw2">Confirmez le nouveau code</label><input id="pw2" type="password" autocomplete="new-password" minlength="16">
<p><button class="btn primary" id="pwBtn">Changer le code</button></p>
<p class="hint">L’ancien code cessera de fonctionner. Remplacez-le aussi dans l’app (réglages → Administration). Code oublié : supprimez la clé « admin:pw » du KV dans Cloudflare.</p></div>
<div class="card"><h3>Statistiques et vie privée</h3><p class="hint">Les visites sont comptées de façon anonyme : identifiant aléatoire d’appareil, adresse IP tronquée (dernier groupe masqué), ville déduite par Cloudflare, durée et fonctions utilisées. Les utilisateurs en sont informés dans l’avertissement de l’app. Les visites de plus de 13 mois sont effacées automatiquement.</p>
<button class="btn danger" id="purgeBtn">Effacer toutes les statistiques</button></div></div>
</section>
</main>
<div class="toast hidden" id="toast"></div>
<script src="/setup.js"></script></body></html>`;

export const ADMIN_JS = String.raw`"use strict";
let tok = '';
const $ = s => document.querySelector(s);
function el(tag, text, cls) { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), 3500); }
async function call(path, body) {
  const r = await fetch(path, { method: 'POST', headers: Object.assign({ 'X-App-Token': tok }, body ? { 'Content-Type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({ error: 'réponse illisible' }));
  if (!r.ok) throw new Error(d.error || ('erreur ' + r.status));
  return d;
}
const fmtDur = s => { s = Math.round(s || 0); if (s < 60) return s + ' s'; const m = Math.floor(s / 60); if (m < 60) return m + ' min ' + String(s % 60).padStart(2, '0'); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
const fmtN = n => Number(n || 0).toLocaleString('fr-FR');
const fmtDate = t => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const FEAT = { 'view:feed': 'Publications', 'view:reg': 'Réglementation', 'view:favs': 'À lire', 'act:open': 'Lecture d’un article', 'act:abs-fr': 'Résumé traduit',
  'act:abs-ai': 'L’essentiel (IA)', 'act:fav': 'Mise de côté', 'act:share': 'Partage', 'act:link': 'Ouverture de l’étude', 'chat': 'Questions à Morphée',
  'search': 'Recherche', 'brief': 'Point du jour ouvert', 'more': 'Voir plus / tout afficher', 'export': 'Export', 'newsletter': 'Inscription newsletter' };
const featName = k => FEAT[k] || (k.startsWith('period:') ? 'Période ' + k.slice(7) + ' j' : k.startsWith('act:') ? k.slice(4) : k);

/* ---------- Navigation ---------- */
function show(tab) {
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  document.querySelectorAll('main > section').forEach(s => s.classList.toggle('hidden', s.id !== 'tab-' + tab));
  if (tab === 'stats') loadStats();
  if (tab === 'news') loadQuota();
  if (tab === 'subs') loadSubs();
  if (tab === 'server') loadStatus();
}
$('#nav').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) show(b.dataset.tab); });

/* ---------- Connexion ---------- */
$('#f').addEventListener('submit', async e => {
  e.preventDefault(); tok = $('#t').value.trim();
  try {
    await call('/status');
    $('#login').classList.add('hidden'); $('#nav').classList.remove('hidden');
    $('#who').textContent = 'Connecté'; show('stats');
  } catch (err) { toast('Connexion refusée : ' + err.message); }
});

/* ---------- Statistiques ---------- */
function kpi(label, value, sub) { const c = el('div', null, 'card'); c.appendChild(el('h3', label)); const k = el('div', value, 'kpi'); if (sub) k.appendChild(el('small', sub)); c.appendChild(k); return c; }
function bars(list, rows, total) {
  clear(list);
  if (!rows.length) { list.appendChild(el('li', 'Aucune donnée pour cette période.', 'hint')); return; }
  const max = Math.max(...rows.map(r => r.n), 1);
  rows.forEach(r => { const li = el('li'); const l = el('div', null, 'l'); l.appendChild(el('span', r.label)); l.appendChild(el('b', fmtN(r.n) + (total ? ' · ' + Math.round(r.n * 100 / total) + ' %' : '')));
    const b = el('div', null, 'bar'), i = el('i'); i.style.width = Math.max(3, r.n * 100 / max) + '%'; b.appendChild(i); li.appendChild(l); li.appendChild(b); list.appendChild(li); });
}
function chart(box, days) {
  clear(box);
  if (!days.length) { box.appendChild(el('p', 'Aucune visite pour cette période.', 'hint')); return; }
  const NS = 'http://www.w3.org/2000/svg', W = 520, H = 170, pad = 22, n = days.length, max = Math.max(...days.map(d => d.sessions), 1);
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('width', '100%');
  const bw = Math.min(40, (W - pad) / n);
  days.forEach((d, i) => {
    const h = (H - 34) * d.sessions / max, x = pad + i * bw + bw * .15, y = H - 18 - h;
    const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', Math.max(2, bw * .7)); r.setAttribute('height', Math.max(1, h)); r.setAttribute('rx', 3); r.setAttribute('fill', '#19A79A');
    const t = document.createElementNS(NS, 'title'); t.textContent = d.day + ' : ' + d.sessions + ' visite(s), ' + d.visitors + ' visiteur(s)'; r.appendChild(t); svg.appendChild(r);
    if (n <= 14 || i % Math.ceil(n / 10) === 0) { const tx = document.createElementNS(NS, 'text'); tx.setAttribute('x', x); tx.setAttribute('y', H - 4); tx.textContent = d.day.slice(8, 10) + '/' + d.day.slice(5, 7); svg.appendChild(tx); }
  });
  const m = document.createElementNS(NS, 'text'); m.setAttribute('x', 0); m.setAttribute('y', 12); m.textContent = String(max); svg.appendChild(m);
  box.appendChild(svg);
}
function table(t, head, rows) {
  clear(t); const tr = el('tr'); head.forEach(h => tr.appendChild(el('th', h))); t.appendChild(tr);
  if (!rows.length) { const r = el('tr'), c = el('td', 'Aucune donnée.', 'hint'); c.colSpan = head.length; r.appendChild(c); t.appendChild(r); return; }
  rows.forEach(cells => { const r = el('tr'); cells.forEach(c => r.appendChild(typeof c === 'object' ? c : el('td', c))); t.appendChild(r); });
}
async function loadStats() {
  $('#statsBtn').disabled = true;
  try {
    const d = await call('/setup/stats', { days: +$('#days').value });
    if (d.disabled) { $('#statsNote').textContent = d.disabled; }
    const k = clear($('#kpis'));
    k.appendChild(kpi('Visiteurs', fmtN(d.totals.visitors), 'appareils distincts'));
    k.appendChild(kpi('Visites', fmtN(d.totals.sessions), fmtN(d.totals.sessions / Math.max(1, d.totals.visitors)) + ' par visiteur'));
    k.appendChild(kpi('Durée moyenne', fmtDur(d.totals.avgDur), 'par visite'));
    k.appendChild(kpi('Temps total', fmtDur(d.totals.sumDur), 'sur la période'));
    k.appendChild(kpi('App installée', Math.round(d.totals.standalone * 100 / Math.max(1, d.totals.sessions)) + ' %', 'des visites depuis l’écran d’accueil'));
    chart($('#chart'), d.perDay);
    bars($('#feats'), d.features.map(f => ({ label: featName(f.k), n: f.n })), 0);
    bars($('#cities'), d.cities.map(c => ({ label: (c.city || 'Inconnue') + (c.country ? ' (' + c.country + ')' : ''), n: c.n })), d.totals.sessions);
    bars($('#devices'), d.devices.map(c => ({ label: c.device + ' · ' + c.os, n: c.n })), d.totals.sessions);
    table($('#visitors'), ['Visiteur', 'Ville', 'Appareil', 'Visites', 'Temps total', 'Première visite', 'Dernière visite'],
      d.visitors.map(v => [(() => { const td = el('td'); td.appendChild(el('span', '#' + v.did.slice(0, 6), 'tag')); return td; })(), (v.city || '—') + (v.country ? ', ' + v.country : ''), v.device + ' · ' + v.os, fmtN(v.sessions), fmtDur(v.dur), fmtDate(v.first), fmtDate(v.last)]));
    table($('#sessions'), ['Date', 'Visiteur', 'Ville', 'IP (tronquée)', 'Appareil', 'Durée', 'Activité'],
      d.sessions.map(s => [fmtDate(s.started), '#' + s.did.slice(0, 6), (s.city || '—') + (s.region ? ' · ' + s.region : '') + (s.country ? ', ' + s.country : ''), s.ip || '—',
        s.device + ' · ' + s.os + ' · ' + s.browser + (s.standalone ? ' (app)' : ''), fmtDur(s.dur),
        Object.entries(s.acts || {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(a => featName(a[0]) + ' ×' + a[1]).join(', ') || '—']));
  } catch (err) { toast('Statistiques : ' + err.message); }
  finally { $('#statsBtn').disabled = false; }
}
$('#statsBtn').addEventListener('click', loadStats);
$('#days').addEventListener('change', loadStats);
$('#purgeBtn').addEventListener('click', async () => {
  if (!confirm('Effacer définitivement toutes les statistiques de fréquentation ?')) return;
  try { const d = await call('/setup/stats/purge'); toast(fmtN(d.deleted) + ' visites effacées'); } catch (err) { toast(err.message); }
});

/* ---------- Newsletter ---------- */
async function loadQuota() {
  try {
    const q = await call('/setup/newsletter/quota'), g = clear($('#quota'));
    g.appendChild(kpi('Inscrits', fmtN(q.inscrits), 'sur ' + fmtN(q.inscritsMax) + ' au maximum'));
    g.appendChild(kpi('Envois aujourd’hui', fmtN(q.envoisAujourdhui), 'sur ' + fmtN(q.maxJour) + ' gratuits'));
    g.appendChild(kpi('Envois ce mois', fmtN(q.envoisCeMois), 'sur ' + fmtN(q.maxMois) + ' gratuits'));
    g.appendChild(kpi('Service', q.service === 'brevo' ? 'Brevo' : q.service === 'resend' ? 'Resend' : '—', 'envoi des e-mails'));
  } catch (err) { toast('Quota : ' + err.message); }
}
async function loadSubs() {
  try {
    const d = await call('/setup/newsletter/subscribers');
    $('#subsInfo').textContent = d.inscrits.length + ' inscrit(s) confirmé(s) sur ' + d.max + ' au maximum' + (d.enAttente ? ' · ' + d.enAttente + ' en attente de confirmation' : '') + '.';
    table($('#subs'), ['Adresse', 'Inscrit le', ''], d.inscrits.map(s => {
      const td = el('td'), b = el('button', 'Retirer', 'btn danger');
      b.addEventListener('click', async () => {
        if (!confirm('Retirer ' + s.email + ' de la newsletter ?')) return;
        try { await call('/setup/newsletter/remove', { id: s.id }); toast('Adresse retirée'); loadSubs(); } catch (err) { toast(err.message); }
      });
      td.appendChild(b); return [s.email, s.date, td];
    }));
  } catch (err) { toast('Inscrits : ' + err.message); }
}

/* ---------- Serveur ---------- */
async function loadStatus() {
  try {
    const s = await call('/status'), ul = clear($('#st'));
    [[s.kv, 'Stockage KV', 'liaison KV absente'], [s.stats, 'Base de statistiques (D1)', 'liaison D1 « DB » absente'],
     [s.ai, 'IA gratuite (point du jour, L’essentiel, Morphée, traductions)', 'liaison Workers AI « AI » absente'],
     [s.push, 'Notifications', 'secrets VAPID_PUBLIC_KEY et VAPID_PRIVATE_KEY'],
     [s.legifrance, 'Journal officiel (Légifrance)', 'secrets PISTE_CLIENT_ID et PISTE_CLIENT_SECRET'],
     [s.newsletter, 'Newsletter du lundi (' + s.subscribers + ' inscrit(s))', 'secret BREVO_API_KEY (ou RESEND_API_KEY) et NEWSLETTER_FROM'],
     [!s.tokenWeak, 'Code d’administration robuste' + (s.pwChanged ? ' (changé depuis cette page)' : ''), 'moins de 16 caractères : changez-le dans Sécurité']].forEach(x => {
      const li = el('li'); li.appendChild(el('span', null, 'dot' + (x[0] ? '' : ' off'))); const t = el('div'); t.appendChild(el('div', x[1])); if (!x[0]) t.appendChild(el('div', x[2], 'hint')); li.appendChild(t); ul.appendChild(li); });
  } catch (err) { toast('État : ' + err.message); }
}

/* ---------- Boutons d'action ---------- */
document.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', async () => {
  if (b.dataset.confirm && !confirm(b.dataset.confirm)) return;
  const out = b.closest('section').querySelector('pre');
  out.classList.remove('hidden'); out.textContent = 'En cours…'; b.disabled = true;
  try {
    const d = await call(b.dataset.a, b.dataset.a === '/setup/newsletter/test' ? { to: $('#to').value.trim() } : null);
    if (d.preview) window.open(d.preview, '_blank', 'noopener');
    out.textContent = d.VAPID_PUBLIC_KEY
      ? 'Copiez ces deux valeurs comme SECRETS du Worker (Settings → Variables and Secrets), puis Deploy :\n\nVAPID_PUBLIC_KEY\n' + d.VAPID_PUBLIC_KEY + '\n\nVAPID_PRIVATE_KEY\n' + d.VAPID_PRIVATE_KEY + '\n\nChaque clic génère une nouvelle paire.'
      : d.etudes ? 'Semaine du ' + d.semaine + ' : ' + d.retenues + ' étude(s) retenue(s) sur ' + d.examinees + ' publications.\n\n' + d.etudes.join('\n')
      : JSON.stringify(d, null, 2);
    if (b.dataset.a.startsWith('/setup/newsletter/')) loadQuota();
  } catch (err) { out.textContent = 'Erreur : ' + err.message; }
  finally { b.disabled = false; }
}));

/* ---------- Sécurité ---------- */
$('#pwBtn').addEventListener('click', async () => {
  const a = $('#pw1').value, b = $('#pw2').value;
  if (a !== b) { toast('Les deux codes ne sont pas identiques.'); return; }
  if (a.length < 16) { toast('Le nouveau code doit faire au moins 16 caractères.'); return; }
  if (!confirm('Changer le code d’administration ? L’ancien ne fonctionnera plus.')) return;
  try { const d = await call('/setup/password', { password: a }); tok = a; $('#pw1').value = $('#pw2').value = ''; toast('Code changé'); alert(d.message); }
  catch (err) { toast('Erreur : ' + err.message); }
});`;
