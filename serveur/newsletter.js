/* =====================================================================
   Newsletter DOSE du lundi (9 h, heure de Paris)
   ---------------------------------------------------------------------
   - Inscription depuis l'app (adresse e-mail), confirmée par un lien (double opt-in).
   - Désinscription en un clic (lien en bas de chaque e-mail + en-têtes List-Unsubscribe).
   - Sélection des 5 à 10 études de la semaine :
       1. PubMed, 7 derniers jours, requête anesthésie de l'app ;
       2. filtre strict : pas de cas cliniques, lettres, éditoriaux, protocoles, études animales,
          réanimation pure, douleur chronique, ni obstétrique / cardiaque / thoracique / neurologique ;
       3. score : niveau de preuve, grande revue, thèmes du bloc ;
       4. lecture des résumés par l'IA gratuite (Workers AI) : pertinence pour le bloc,
          résumé, points à retenir et limites, en n'utilisant que le résumé de l'étude.
   - Envoi par Resend (clé RESEND_API_KEY, expéditeur NEWSLETTER_FROM sur votre domaine vérifié).
   ===================================================================== */

const THEMES = {
  airway: 'Voies aériennes', alr: 'ALR', pharma: 'Pharmacologie', curare: 'Curarisation', hemo: 'Hémodynamique',
  sspi: 'SSPI et réveil', pain: 'Douleur postopératoire', ambu: 'Ambulatoire', pedia: 'Pédiatrie', periop: 'Périopératoire',
  monitor: 'Monitorage'
};
const THEME_RE = [
  ['airway', /airway|intubat|extubat|laryngoscop|supraglottic|laryngeal mask|preoxygen|apn(o|e)ic oxygenation|tracheal/i],
  ['curare', /neuromuscular|sugammadex|neostigmine|rocuronium|cisatracurium|succinylcholine|train-of-four|residual (paralysis|blockade)/i],
  ['alr', /nerve block|plane block|regional an(a)?esth|neuraxial|spinal an(a)?esth|epidural|erector spinae|interscalene|femoral|fascia iliaca|pericapsular|ropivacaine|bupivacaine|local an(a)?esthetic/i],
  ['hemo', /hypotension|vasopressor|norepinephrine|phenylephrine|ephedrine|blood pressure|haemodynamic|hemodynamic|fluid|transfusion/i],
  ['sspi', /pacu|post-?an(a)?esthesia care|recovery room|emergence|shivering|nausea|vomiting|\bponv\b|quality of recovery/i],
  ['pedia', /child|children|pediatric|paediatric|infant|neonat|adolescen/i],
  ['ambu', /ambulatory|day[- ]case|day surgery|outpatient|same-day discharge/i],
  ['pain', /postoperative pain|analges|opioid|pain score|multimodal/i],
  ['monitor', /bispectral|\bbis\b|processed eeg|monitoring|depth of an(a)?esth|ultrasound|gastric ultrasound|near-infrared/i],
  ['pharma', /propofol|sevoflurane|desflurane|remimazolam|ciprofol|dexmedetomidine|ketamine|esketamine|midazolam|remifentanil|sufentanil|dexamethasone|tranexamic|lidocaine/i]
];
const themeOf = t => (THEME_RE.find(([, re]) => re.test(t)) || ['periop'])[0];

const BAD_PT = /Case Reports|Letter|Editorial|Comment|News|Erratum|Retraction|Biography|Historical Article|Interview|Portrait|Video-Audio|Clinical Trial Protocol|Published Erratum/i;
const BAD_TITLE = /\bcase report\b|\ba case of\b|\bcase series\b|study protocol|trial protocol|protocol for an?\b|: a protocol|protocol of an?\b|bibliometric|scientometric|citation analysis|mendelian randomi[sz]ation|bioinformatic|transcriptom|in vitro|cell line|\brats?\b|\bmice\b|murine|porcine|veterinar|\bdogs?\b|\bcats?\b|\bhorses?\b|education|curriculum|teaching|simulation[- ]based training|residents?\b|residency|trainees|survey|questionnaire|burnout|well-?being|gender|workforce|staffing|environmental|carbon|sustainab|greenhouse|cost-effectiveness|national trends|temporal trends|\btrends in\b|reply to|response to|comment on|correction to|erratum|large language model|chatgpt|artificial intelligence|machine learning|editorial|commentary|insurance|reimbursement|health policy|prescribing patterns|program evaluation|quality improvement|tattoo|global health|low- and middle-income|sub-saharan|service delivery|veterinary/i;
const ICU_CHRONIC = /sepsis|septic shock|\bards\b|critically ill|intensive care|\bicu\b|\bpicu\b|cardiac arrest|out-of-hospital|chronic pain|fibromyalgia|migraine|cancer pain|low back pain|neuropathic pain|headache/i;
const PERIOP = /surg|operat|perioperat|postoperat|intraoperat|\bpacu\b|an(a)?esthesia\b/i;
const ANIMAL_ABS = /\b(in|of|using) (mice|rats|rodents|piglets|pigs|sheep|dogs|rabbits)\b|\b(mice|rats) (were|received|underwent)|murine model|animal model|optogenetic|chemogenetic|knockout mice/i;
const OBS = /cohort|case[- ]control|retrospective|prospective(ly)? (study|collected|registry)|observational|registry|database|propensity|cross-sectional/i;

const NL_SYSTEM = `Tu es anesthésiste-réanimateur et rédacteur d'une lettre de veille hebdomadaire destinée aux équipes d'anesthésie (médecins anesthésistes et IADE) d'une clinique privée française.
Notre bloc : chirurgie programmée et ambulatoire de spécialités générales (orthopédie et traumatologie, viscéral et digestif, urologie, gynécologie non obstétricale, ORL, ophtalmologie, chirurgie vasculaire périphérique, endoscopies), adultes et enfants, ALR et SSPI. Nous ne pratiquons ni l'obstétrique, ni la chirurgie cardiaque, ni la chirurgie thoracique, ni la neurochirurgie.
On te donne UNE étude (titre, revue, type, résumé). Réponds UNIQUEMENT par un objet JSON :
{"pertinence": entier de 0 à 10 (10 = change ou conforte directement une pratique courante de notre bloc ; 0 = sans rapport avec notre pratique),
 "titre": "titre traduit en français médical, concis",
 "theme": l'un de "airway", "alr", "pharma", "curare", "hemo", "sspi", "pain", "ambu", "pedia", "periop", "monitor",
 "design": "type d'étude et effectif en quelques mots, ex. « Essai randomisé, 240 patients »",
 "resume": "2 phrases au plus : question posée et résultat principal, avec les chiffres clés exactement comme dans le résumé",
 "a_retenir": "1 phrase concrète pour la pratique au bloc ou en SSPI ; si l'étude ne permet pas de conclure, le dire",
 "limites": "1 courte phrase sur la principale limite (monocentrique, faible effectif, critère de substitution, population particulière…)"}
Règles impératives : n'utilise QUE les informations du résumé fourni, n'invente aucun chiffre, résultat, étude ni référence (chaque chiffre doit figurer mot pour mot dans le résumé) ; conserve unités et statistiques (virgule décimale française, « IC à 95 % ») ; DCI françaises (noradrénaline, kétamine, dexmédétomidine, ropivacaïne…) ; termes consacrés (SSPI, NVPO, rachianesthésie, curarisation résiduelle, ALR) ; style professionnel, précis, sans emphase ; pas de Markdown.`;

export function makeNewsletter(H) {
  const { euPost, eu, strip, llm, llmChecked, aiReady, offPractice, PUBMED_TERM, MAJOR, json, page, sha, escHtml } = H;
  const APP = env => (env.APP_URL || 'https://polx13.github.io/veille-anesth/').replace(/\/?$/, '/');
  // Service d'envoi : Resend (clé RESEND_API_KEY) ou Brevo (clé BREVO_API_KEY), tous deux gratuits dans ces limites.
  const provider = env => env.RESEND_API_KEY ? 'resend' : env.BREVO_API_KEY ? 'brevo' : null;
  const ready = env => !!(env.KV && provider(env) && env.NEWSLETTER_FROM);
  /* Plafonds pour rester dans les offres gratuites (marge de sécurité incluse) :
       Resend gratuit : 100 e-mails/jour, 3 000/mois  →  95/jour, 2 900/mois, 80 inscrits
       Brevo gratuit  : 300 e-mails/jour              →  290/jour, 8 700/mois, 250 inscrits
     Modifiables par les variables NL_DAILY_MAX, NL_MONTHLY_MAX, NL_MAX_SUBSCRIBERS (sans dépasser l'offre gratuite). */
  function limits(env) {
    const d = provider(env) === 'brevo' ? { day: 290, month: 8700, subs: 250 } : { day: 95, month: 2900, subs: 80 };
    const n = (v, dflt) => { const x = Math.floor(+v); return x > 0 ? Math.min(x, dflt) : dflt; };   // jamais au-delà du gratuit
    return { day: n(env.NL_DAILY_MAX, d.day), month: n(env.NL_MONTHLY_MAX, d.month), subs: n(env.NL_MAX_SUBSCRIBERS, d.subs) };
  }
  const parisNow = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  // Semaine couverte : les 7 jours précédant le lundi d'envoi
  function weekOf(now) {
    const d = new Date(now); const dow = (d.getDay() + 6) % 7;      // 0 = lundi
    const monday = new Date(d); monday.setDate(d.getDate() - dow);
    const from = new Date(monday); from.setDate(monday.getDate() - 7);
    const to = new Date(monday); to.setDate(monday.getDate() - 1);
    return { key: ymd(monday), from, to };
  }
  const frDate = (d, y) => d.toLocaleDateString('fr-FR', Object.assign({ day: 'numeric', month: 'long' }, y ? { year: 'numeric' } : {}));
  const randTok = () => { const b = crypto.getRandomValues(new Uint8Array(24)); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

  /* ---------- 1. Candidats PubMed ---------- */
  async function candidates(env, days) {
    const s = await (await euPost(env, 'esearch.fcgi', { db: 'pubmed', retmode: 'json', retmax: '400', sort: 'pub_date',
      datetype: 'edat', reldate: String(days), term: PUBMED_TERM })).json();
    const ids = (s.esearchresult && s.esearchresult.idlist) || [];
    if (!ids.length) return [];
    const sum = await (await euPost(env, 'esummary.fcgi', { db: 'pubmed', retmode: 'json', id: ids.join(',') })).json();
    const res = sum.result || {};
    const out = [];
    for (const id of res.uids || []) {
      const x = res[id] || {}, pt = (x.pubtype || []).join('|'), title = strip(x.title).replace(/\.$/, '');
      if (!title || BAD_PT.test(pt) || BAD_TITLE.test(title) || offPractice(title, x.source)) continue;
      if (ICU_CHRONIC.test(title) && !PERIOP.test(title)) continue;
      const level = /Guideline|Consensus/i.test(pt) ? 'Recommandation' : /Meta-Analysis/i.test(pt) ? 'Méta-analyse'
        : /Randomized Controlled Trial/i.test(pt) || (/randomi[sz]ed/i.test(title) && !/non-?randomi[sz]ed/i.test(title)) ? 'Essai randomisé'
        : /Systematic Review/i.test(pt) ? 'Revue systématique' : '';
      const doi = ((x.articleids || []).find(a => a.idtype === 'doi') || {}).value || '';
      const score = ({ 'Recommandation': 55, 'Méta-analyse': 45, 'Essai randomisé': 35, 'Revue systématique': 30 }[level] || 0) +
        (MAJOR.test(x.source || '') ? 15 : 0) + Math.min(3, THEME_RE.filter(([, re]) => re.test(title)).length) * 6;
      out.push({ id, title, journal: x.source || '', date: x.pubdate || '', level, doi, score });
    }
    out.sort((a, b) => b.score - a.score);
    out.total = ids.length;
    return out;
  }
  async function abstracts(env, ids) {
    if (!ids.length) return {};
    const xml = await (await euPost(env, 'efetch.fcgi', { db: 'pubmed', retmode: 'xml', id: ids.join(',') })).text();
    const out = {};
    for (const block of xml.split(/<PubmedArticle[\s>]/).slice(1)) {
      const id = (block.match(/<PMID[^>]*>(\d+)<\/PMID>/) || [])[1];
      if (!id) continue;
      out[id] = [...block.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g)]
        .map(m => { const l = (m[1].match(/Label="([^"]+)"/) || [])[1]; return (l ? l + ': ' : '') + strip(m[2]); }).join(' ');
    }
    return out;
  }

  /* ---------- 2. Lecture par l'IA et choix final ---------- */
  async function analyse(env, c, abs) {
    const user = 'Titre : ' + c.title + '\nRevue : ' + c.journal + (c.level ? '\nType : ' + c.level : '') + '\nRésumé : ' + abs.slice(0, 3500);
    // Chiffres du titre, du design, du résumé, du point à retenir et de la limite : tous présents dans le résumé de l'étude
    const pick = r => { try { const o = JSON.parse(r.slice(r.indexOf('{'), r.lastIndexOf('}') + 1)); return [o.titre, o.design, o.resume, o.a_retenir, o.limites].join(' '); } catch (e) { return r; } };
    const raw = await llmChecked(env, NL_SYSTEM, user, 650, c.title + '\n' + abs, pick);
    if (!raw) throw new Error('analyse non vérifiable');            // l'étude n'est pas retenue plutôt que d'afficher un chiffre douteux
    const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    const clean = v => strip(String(v || '')).slice(0, 600);
    return { pertinence: Math.max(0, Math.min(10, Math.round(+j.pertinence || 0))), titre: clean(j.titre) || c.title,
      theme: THEMES[j.theme] ? j.theme : themeOf(c.title + ' ' + abs), design: clean(j.design), resume: clean(j.resume),
      a_retenir: clean(j.a_retenir), limites: clean(j.limites) };
  }
  async function buildIssue(env, force) {
    const wk = weekOf(parisNow()), key = 'nl:issue:' + wk.key;
    if (!force) { const c = await env.KV.get(key, 'json'); if (c) return c; }
    if (!aiReady(env)) throw Object.assign(new Error('IA non configurée sur le serveur'), { status: 501 });
    const all = await candidates(env, 8), cands = all.slice(0, 45);
    const abs = await abstracts(env, cands.map(c => c.id));
    // Les types PubMed sont attribués avec retard : on précise le niveau de preuve d'après le résumé, puis on reclasse.
    const LV = { 'Recommandation': 55, 'Méta-analyse': 45, 'Essai randomisé': 35, 'Revue systématique': 30, 'Observationnel': 10 };
    const pool = cands.filter(c => (abs[c.id] || '').length > 400 && !ANIMAL_ABS.test(abs[c.id]))
      .map(c => {
        const a = abs[c.id], before = LV[c.level] || 0;
        const level = c.level || (/meta-analys/i.test(a) ? 'Méta-analyse'
          : /randomi[sz]ed|randomly (assigned|allocated)/i.test(a) && !/non-?randomi[sz]ed|retrospective/i.test(a) ? 'Essai randomisé'
          : OBS.test(a) ? 'Observationnel' : 'Étude clinique');
        return Object.assign(c, { level, score: c.score - before + (LV[level] || 0) });
      })
      .sort((a, b) => b.score - a.score).slice(0, 14);
    const analysed = [];
    for (let i = 0; i < pool.length; i += 4) {           // 4 lectures en parallèle
      const part = await Promise.all(pool.slice(i, i + 4).map(c => analyse(env, c, abs[c.id]).then(a => Object.assign({}, c, a)).catch(() => null)));
      analysed.push(...part.filter(Boolean));
    }
    let keep = analysed.filter(a => a.pertinence >= 6);
    if (keep.length < 5) keep = analysed.filter(a => a.pertinence >= 5);
    keep.sort((a, b) => (b.pertinence * 8 + b.score) - (a.pertinence * 8 + a.score));
    const perTheme = {}, items = [];
    for (const a of keep) {                                 // 3 études au plus par thème, 10 au total
      if ((perTheme[a.theme] = (perTheme[a.theme] || 0) + 1) > 3) continue;
      items.push(a); if (items.length >= 10) break;
    }
    const issue = { week: wk.key, from: ymd(wk.from), to: ymd(wk.to), items: items.map(a => ({
      id: a.id, doi: a.doi, url: a.doi ? 'https://doi.org/' + a.doi : 'https://pubmed.ncbi.nlm.nih.gov/' + a.id + '/',
      pubmed: 'https://pubmed.ncbi.nlm.nih.gov/' + a.id + '/', title: a.title, titre: a.titre, journal: a.journal, date: a.date,
      level: a.level, theme: a.theme, design: a.design, resume: a.resume, a_retenir: a.a_retenir, limites: a.limites, pertinence: a.pertinence })),
      screened: all.total || all.length, at: Date.now() };
    await env.KV.put(key, JSON.stringify(issue), { expirationTtl: 21 * 86400 });
    return issue;
  }

  /* ---------- 3. Mise en forme de l'e-mail ---------- */
  const LEVEL_COLOR = { 'Recommandation': '#7A4BD1', 'Méta-analyse': '#1E7A46', 'Revue systématique': '#1E7A46', 'Essai randomisé': '#0E6E6A',
    'Observationnel': '#8A6A12', 'Étude clinique': '#56676B' };
  /* Deux mises en page :
     - « riche » (par défaut) : bannière, miniatures, badges et boutons, aux couleurs de l'app.
     - « lettre » (NL_STYLE = lettre) : message sobre, peu d'images, un seul lien par étude. */
  function renderLetter(env, issue, opts) {
    const app = APP(env), e = escHtml;
    const from = new Date(issue.from + 'T12:00:00'), to = new Date(issue.to + 'T12:00:00');
    const n = issue.items.length, unsub = opts && opts.unsub;
    const item = (it, i) => `
<tr><td style="padding:18px 0 0 0;border-top:1px solid #E1E8E7">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td width="56" valign="top" style="padding:2px 14px 0 0"><img src="${app}nl/${it.theme}.jpg" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border-radius:10px;border:0"></td>
    <td valign="top" style="font-size:15px;line-height:1.55;color:#1F2D30">
      <div style="font-size:12px;color:#5F7276;margin-bottom:2px">${i + 1}. ${e(THEMES[it.theme] || 'Périopératoire')} · ${e(it.level)}${it.design ? ' · ' + e(it.design) : ''}</div>
      <a href="${e(it.url)}" style="color:#0B5C58;font-weight:700;font-size:16px;text-decoration:underline">${e(it.titre)}</a>
      <div style="font-size:12.5px;color:#5F7276;margin:2px 0 8px">${e(it.journal)}</div>
      ${e(it.resume)}
      ${it.a_retenir ? `<div style="margin-top:8px"><b>À retenir au bloc :</b> ${e(it.a_retenir)}</div>` : ''}
      ${it.limites ? `<div style="margin-top:6px;font-size:13px;color:#5F7276">Limite : ${e(it.limites)}</div>` : ''}
    </td></tr></table>
</td></tr>`;
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DOSE</title></head>
<body style="margin:0;padding:0;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 16px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
  <tr><td style="font-size:15px;line-height:1.6;color:#1F2D30;padding-bottom:16px">
    <div style="font-size:20px;font-weight:800;letter-spacing:.04em;color:#0B3A3E">DOSE <span style="font-weight:500;color:#0B5C58;letter-spacing:0">· Veille d’Anesthésie</span></div>
    <p style="margin:14px 0 0">Bonjour,</p>
    <p style="margin:10px 0 0">Voici les ${n} étude${n > 1 ? 's' : ''} de la semaine du ${e(frDate(from))} au ${e(frDate(to, true))} retenue${n > 1 ? 's' : ''} pour notre pratique au bloc, sur ${issue.screened} publications d’anesthésie. Obstétrique, chirurgie cardiaque, thoracique et neurochirurgie exclues.</p>
  </td></tr>
  ${n ? issue.items.map(item).join('') : '<tr><td style="font-size:15px;color:#1F2D30">Aucune étude suffisamment pertinente pour notre pratique cette semaine.</td></tr>'}
  <tr><td style="padding-top:22px;border-top:1px solid #E1E8E7;font-size:14px;line-height:1.6;color:#1F2D30">
    Bonne semaine au bloc,<br>Paul · DOSE
  </td></tr>
  <tr><td style="padding-top:18px;font-size:12px;line-height:1.6;color:#6B7C80">
    Résumés et analyses rédigés automatiquement par IA à partir des résumés des études : vérifiez la publication originale avant de modifier une pratique. Ce message ne remplace ni les recommandations des sociétés savantes ni les RCP.<br>
    Pour recevoir DOSE dans votre boîte principale : ajoutez l’expéditeur à vos contacts.<br>
    Application : <a href="${app}" style="color:#0B5C58">${e(app.replace(/^https:\/\//, '').replace(/\/$/, ''))}</a>${unsub ? ` · <a href="${e(unsub)}" style="color:#6B7C80">se désinscrire</a>` : ''}
  </td></tr>
</table></td></tr></table></body></html>`;
  }
  function renderEmail(env, issue, opts) {
    if (String(env.NL_STYLE || 'riche').toLowerCase() === 'lettre') return renderLetter(env, issue, opts);
    const app = APP(env), e = escHtml;
    const from = new Date(issue.from + 'T12:00:00'), to = new Date(issue.to + 'T12:00:00');
    const span = 'Semaine du ' + frDate(from) + ' au ' + frDate(to, true);
    const n = issue.items.length;
    const card = (it, i) => `
<tr><td style="padding:0 0 16px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #D6E2E0;border-radius:14px;border-collapse:separate">
    <tr><td style="padding:18px 18px 6px 18px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td width="96" valign="top" style="padding-right:14px"><a href="${e(it.url)}"><img src="${app}nl/${it.theme}.jpg" width="96" height="96" alt="${e(THEMES[it.theme] || '')}" style="display:block;width:96px;height:96px;border-radius:12px;object-fit:cover;border:0"></a></td>
        <td valign="top">
          <div style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#0E6E6A;font-weight:700;margin-bottom:4px">${i + 1} · ${e(THEMES[it.theme] || 'Périopératoire')}</div>
          <a href="${e(it.url)}" style="color:#0B2D31;text-decoration:none;font-size:17px;line-height:1.3;font-weight:700">${e(it.titre)}</a>
          <div style="margin-top:6px;font-size:12px;color:#5B6F73">
            <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:${LEVEL_COLOR[it.level] || '#56676B'};color:#fff;font-weight:600">${e(it.level)}</span>
            &nbsp;${e(it.journal)}${it.design ? ' · ' + e(it.design) : ''}
          </div>
        </td></tr></table>
    </td></tr>
    <tr><td style="padding:6px 18px 0 18px;font-size:14.5px;line-height:1.55;color:#1B3236">${e(it.resume)}</td></tr>
    ${it.a_retenir ? `<tr><td style="padding:12px 18px 0 18px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#E6F4F2;border-left:4px solid #19A79A;border-radius:8px;padding:10px 12px;font-size:14px;line-height:1.5;color:#0B2D31">
        <b style="color:#0E6E6A">À retenir au bloc&nbsp;:</b> ${e(it.a_retenir)}</td></tr></table></td></tr>` : ''}
    ${it.limites ? `<tr><td style="padding:10px 18px 0 18px;font-size:12.5px;line-height:1.5;color:#5B6F73"><i>Limite : ${e(it.limites)}</i></td></tr>` : ''}
    <tr><td style="padding:14px 18px 18px 18px">
      <a href="${e(it.url)}" style="display:inline-block;background:#0E5A5A;color:#ffffff;text-decoration:none;font-weight:600;font-size:13.5px;padding:9px 16px;border-radius:999px">Lire l’étude →</a>
      &nbsp;<a href="${e(it.pubmed)}" style="font-size:12.5px;color:#0E6E6A">PubMed</a>
      <div style="font-size:11.5px;color:#8A9A9D;margin-top:8px">${e(it.title)}</div>
    </td></tr>
  </table>
</td></tr>`;
    const unsub = opts && opts.unsub;
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>DOSE · La sélection de la semaine</title></head>
<body style="margin:0;padding:0;background:#E9F0EF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${n} études sélectionnées pour le bloc · ${e(span)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E9F0EF"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
  <tr><td style="background:#03171A;border-radius:18px 18px 0 0;overflow:hidden"><a href="${app}"><img src="${app}logo-dose.jpg" width="600" alt="DOSE · Daily Updates on Scientific Evidence" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:18px 18px 0 0"></a></td></tr>
  <tr><td style="background:#03171A;padding:4px 24px 22px 24px;color:#E8F0EF">
    <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#7FF0E2;font-weight:700">La sélection de la semaine</div>
    <div style="font-size:22px;font-weight:700;margin-top:4px;color:#ffffff">${e(span)}</div>
    <div style="font-size:14px;line-height:1.5;margin-top:8px;color:#B9CDCB">${n} étude${n > 1 ? 's' : ''} retenue${n > 1 ? 's' : ''} pour notre pratique au bloc, sur ${issue.screened} publications d’anesthésie de la semaine. Hors obstétrique, chirurgie cardiaque, thoracique et neurochirurgie.</div>
  </td></tr>
  <tr><td style="height:16px;line-height:16px;font-size:0">&nbsp;</td></tr>
  ${n ? issue.items.map(card).join('') : '<tr><td style="padding:20px;background:#fff;border-radius:14px;font-size:15px;color:#1B3236">Aucune étude suffisamment pertinente pour notre pratique cette semaine.</td></tr>'}
  <tr><td style="padding:6px 8px 0 8px;font-size:12px;line-height:1.6;color:#5B6F73;text-align:center">
    Résumés et analyses rédigés automatiquement par IA à partir des résumés des études : vérifiez toujours la publication originale avant de modifier une pratique. Ce document ne remplace ni les recommandations des sociétés savantes ni les RCP.<br><br>
    <a href="${app}" style="color:#0E6E6A;font-weight:600">Ouvrir DOSE</a>${unsub ? ` · <a href="${e(unsub)}" style="color:#5B6F73">Se désinscrire</a>` : ''}<br>
    DOSE · Veille d’Anesthésie · © Paul Amigo
  </td></tr>
</table></td></tr></table></body></html>`;
  }
  function renderText(issue, unsub) {
    return 'Bonjour,\n\nVoici les études de la semaine retenues pour notre pratique au bloc.\n\n' + issue.items.map((it, i) => (i + 1) + '. ' + it.titre + '\n' + it.level + ' · ' + it.journal +
      '\n' + it.resume + '\nÀ retenir : ' + it.a_retenir + '\n' + it.url + '\n').join('\n') + (unsub ? '\nSe désinscrire : ' + unsub : '');
  }

  /* ---------- 4. Envoi (Resend ou Brevo), compté pour ne jamais dépasser le gratuit ---------- */
  const QUOTA = 'nl:quota';
  async function usage(env) {
    const now = parisNow(), day = ymd(now), month = day.slice(0, 7);
    const q = (await env.KV.get(QUOTA, 'json')) || {};
    return { day, month, today: q.day === day ? q.today || 0 : 0, thisMonth: q.month === month ? q.thisMonth || 0 : 0 };
  }
  // Réserve n envois dans le quota du jour et du mois ; refuse au-delà.
  async function reserve(env, n) {
    const u = await usage(env), L = limits(env);
    if (u.today + n > L.day) throw Object.assign(new Error('limite d’envois gratuite du jour atteinte (' + L.day + ' par jour), réessayez demain'), { status: 429 });
    if (u.thisMonth + n > L.month) throw Object.assign(new Error('limite d’envois gratuite du mois atteinte (' + L.month + ' par mois)'), { status: 429 });
    await env.KV.put(QUOTA, JSON.stringify({ day: u.day, month: u.month, today: u.today + n, thisMonth: u.thisMonth + n }), { expirationTtl: 40 * 86400 });
  }
  async function api(url, headers, body) {
    const r = await fetch(url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(body) });
    const t = await r.text();
    if (!r.ok) throw Object.assign(new Error((url.includes('brevo') ? 'Brevo' : 'Resend') + ' : erreur ' + r.status + ' ' + t.slice(0, 200)), { status: r.status === 429 ? 429 : 502 });
    return t ? JSON.parse(t) : {};
  }
  const parseFrom = f => { const m = String(f).match(/^\s*(.*?)\s*<([^>]+)>\s*$/); return m ? { name: m[1].replace(/^"|"$/g, '') || 'DOSE', email: m[2] } : { name: 'DOSE', email: String(f).trim() }; };
  // msgs : [{ to, subject, html, text, headers }] ; une seule requête par lot de 100 (limite de sous-requêtes du Worker gratuit).
  async function sendMail(env, msgs) {
    if (!msgs.length) return;
    await reserve(env, msgs.length);
    if (provider(env) === 'brevo') {
      for (let i = 0; i < msgs.length; i += 100) {
        const part = msgs.slice(i, i + 100), first = part[0];
        await api('https://api.brevo.com/v3/smtp/email', { 'api-key': env.BREVO_API_KEY, 'accept': 'application/json' }, {
          sender: parseFrom(env.NEWSLETTER_FROM), subject: first.subject, htmlContent: first.html, textContent: first.text, headers: first.headers,
          messageVersions: part.map(m => ({ to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text, headers: m.headers })) });
      }
      return;
    }
    const auth = { 'Authorization': 'Bearer ' + env.RESEND_API_KEY };
    const one = m => ({ from: env.NEWSLETTER_FROM, to: [m.to], subject: m.subject, html: m.html, text: m.text, headers: m.headers });
    if (msgs.length === 1) return api('https://api.resend.com/emails', auth, one(msgs[0]));
    for (let i = 0; i < msgs.length; i += 100) await api('https://api.resend.com/emails/batch', auth, msgs.slice(i, i + 100).map(one));
  }
  const subject = issue => 'DOSE · ' + issue.items.length + ' études pour le bloc cette semaine';
  function message(env, origin, issue, sub) {
    const unsub = origin + '/newsletter/unsubscribe?id=' + sub.id + '&t=' + sub.u;
    return { to: sub.email, subject: subject(issue), html: renderEmail(env, issue, { unsub }), text: renderText(issue, unsub),
      headers: { 'List-Unsubscribe': '<' + unsub + '>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } };
  }
  // Envoi à tous les inscrits dans la limite gratuite du jour ; le reste part le lendemain (tâche du matin).
  async function sendAll(env, origin) {
    if (!ready(env)) return { skipped: 'newsletter non configurée (RESEND_API_KEY ou BREVO_API_KEY, et NEWSLETTER_FROM)' };
    const issue = await buildIssue(env, false);
    if (!issue.items.length) return { skipped: 'aucune étude retenue cette semaine' };
    const state = (await env.KV.get('nl:sent:' + issue.week, 'json')) || { done: [] };
    const done = new Set(state.done);
    const subs = [];
    let cursor;
    do {
      const pageL = await env.KV.list({ prefix: 'nl:sub:', cursor });
      for (const k of pageL.keys) { const id = k.name.slice(7); if (!done.has(id)) { const s = await env.KV.get(k.name, 'json'); if (s) subs.push(Object.assign({ id }, s)); } }
      cursor = pageL.list_complete ? null : pageL.cursor;
    } while (cursor);
    const u = await usage(env), L = limits(env);
    const budget = Math.max(0, Math.min(L.day - u.today, L.month - u.thisMonth));
    let sent = 0, error = budget < subs.length ? 'limite gratuite : ' + budget + ' envoi(s) possible(s) aujourd’hui' : null;
    const todo = subs.slice(0, budget);
    for (let i = 0; i < todo.length; i += 100) {
      const part = todo.slice(i, i + 100);
      try { await sendMail(env, part.map(s => message(env, origin, issue, s))); }
      catch (e) { error = e.message; break; }
      part.forEach(s => done.add(s.id)); sent += part.length;
      await env.KV.put('nl:sent:' + issue.week, JSON.stringify({ done: [...done], at: Date.now() }), { expirationTtl: 14 * 86400 });
    }
    const remaining = subs.length - sent;
    if (remaining > 0) await env.KV.put('nl:pending', issue.week, { expirationTtl: 6 * 86400 }); else await env.KV.delete('nl:pending');
    return { sent, remaining, items: issue.items.length, error };
  }

  /* ---------- 5. Inscription / désinscription ---------- */
  const EMAIL_RE = /^[^\s@<>()",;:]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
  const html = (title, body) => page(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>${title}</title>
<style>body{margin:0;background:#03171A;color:#E8F0EF;font:16px/1.55 -apple-system,Segoe UI,Arial,sans-serif;display:grid;min-height:100vh;place-items:center}
main{max-width:460px;margin:24px;padding:28px;border-radius:18px;background:#0C2A2E;border:1px solid #1F4A4F;text-align:center}
h1{font-size:22px;margin:0 0 10px}p{color:#B9CDCB}button,a.b{font:inherit;font-weight:600;padding:11px 20px;border-radius:999px;border:0;background:#7FF0E2;color:#062A2E;cursor:pointer;text-decoration:none;display:inline-block}</style>
<main>${body}</main></html>`, 'text/html; charset=utf-8',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");

  async function subscribe(env, origin, email) {
    if (!ready(env)) throw Object.assign(new Error('la newsletter n’est pas encore activée sur le serveur'), { status: 501 });
    email = String(email || '').trim().toLowerCase();
    if (email.length > 200 || !EMAIL_RE.test(email)) throw Object.assign(new Error('adresse e-mail invalide'), { status: 400 });
    const id = await sha('nl|' + email);
    if (await env.KV.get('nl:sub:' + id)) return { ok: true, pending: false };       // déjà inscrit : même réponse, rien n'est révélé
    // Nombre d'inscrits plafonné pour que chaque envoi du lundi tienne dans l'offre gratuite
    if (await count(env) >= limits(env).subs) throw Object.assign(new Error('la liste est complète (' + limits(env).subs + ' inscrits au maximum pour rester gratuite)'), { status: 409 });
    // Une seule demande de confirmation par adresse et par heure (évite d'inonder une boîte)
    if (await env.KV.get('nl:ask:' + id)) return { ok: true, pending: true };
    const t = randTok();
    await env.KV.put('nl:pend:' + t, JSON.stringify({ email, at: Date.now() }), { expirationTtl: 2 * 86400 });
    await env.KV.put('nl:ask:' + id, '1', { expirationTtl: 3600 });
    const link = origin + '/newsletter/confirm?t=' + t;
    await sendMail(env, [{ to: email, subject: 'Confirmez votre inscription à la veille DOSE',
      html: `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;padding:20px 16px;color:#1F2D30;font-size:15px;line-height:1.6">
<p>Bonjour,</p>
<p>Pour recevoir chaque lundi à 9 h la sélection DOSE des études d’anesthésie utiles au bloc, confirmez votre adresse :<br>
<a href="${link}" style="color:#0B5C58;font-weight:700">${link}</a></p>
<p><b>Pour que DOSE arrive dans votre boîte principale</b> et non dans « Promotions » :<br>
1. ajoutez l’expéditeur de ce message à vos contacts ;<br>
2. si un message DOSE arrive dans « Promotions », faites-le glisser vers « Principale » puis répondez « Oui » quand Gmail propose de le faire pour les prochains.</p>
<p>Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : aucune inscription ne sera faite.</p>
<p>Paul · DOSE · Veille d’Anesthésie</p></div>`,
      text: 'Bonjour,\n\nConfirmez votre inscription à la veille DOSE : ' + link + '\n\nPour que DOSE arrive dans votre boîte principale : ajoutez l’expéditeur à vos contacts ; si un message arrive dans « Promotions », faites-le glisser vers « Principale ».\n\nPaul · DOSE' }]);
    return { ok: true, pending: true };
  }
  async function confirm(env, req, url) {
    const t = (url.searchParams.get('t') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    const pend = t && await env.KV.get('nl:pend:' + t, 'json');
    if (!pend) return html('Lien expiré', '<h1>Lien expiré</h1><p>Ce lien de confirmation n’est plus valable. Recommencez l’inscription depuis l’app DOSE.</p>');
    // Les antivirus de messagerie « cliquent » les liens : l'inscription n'est validée que par le bouton (POST).
    if (req.method !== 'POST') return html('Confirmer l’inscription', `<h1>Newsletter DOSE</h1><p>Recevoir chaque lundi à 9 h la sélection des études d’anesthésie à l’adresse <b>${escHtml(pend.email)}</b> ?</p>
<form method="post"><button>Confirmer mon inscription</button></form>`);
    const id = await sha('nl|' + pend.email);
    if (!(await env.KV.get('nl:sub:' + id)) && await count(env) >= limits(env).subs)
      return html('Liste complète', '<h1>Liste complète</h1><p>La newsletter DOSE est limitée à ' + limits(env).subs + ' inscrits pour rester gratuite. Réessayez plus tard.</p>');
    await env.KV.put('nl:sub:' + id, JSON.stringify({ email: pend.email, u: randTok(), at: Date.now() }));
    await env.KV.delete('nl:pend:' + t);
    return html('Inscription confirmée', `<h1>C’est fait ✓</h1><p>Vous recevrez la sélection DOSE chaque lundi à 9 h. Un lien de désinscription figure dans chaque envoi.</p><p><a class="b" href="${APP(env)}">Ouvrir DOSE</a></p>`);
  }
  async function unsubscribe(env, req, url) {
    const id = (url.searchParams.get('id') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    const t = (url.searchParams.get('t') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    const sub = id && await env.KV.get('nl:sub:' + id, 'json');
    if (!sub || sub.u !== t) return html('Désinscription', '<h1>Désinscription</h1><p>Cette adresse n’est pas (ou plus) inscrite.</p>');
    if (req.method !== 'POST') return html('Se désinscrire', `<h1>Se désinscrire ?</h1><p>Ne plus recevoir la newsletter DOSE à <b>${escHtml(sub.email)}</b>.</p><form method="post"><button>Me désinscrire</button></form>`);
    await env.KV.delete('nl:sub:' + id);
    return html('Désinscription confirmée', '<h1>Désinscription confirmée</h1><p>Vous ne recevrez plus la newsletter DOSE.</p>');
  }
  async function count(env) {
    let n = 0, cursor;
    do { const l = await env.KV.list({ prefix: 'nl:sub:', cursor }); n += l.keys.length; cursor = l.list_complete ? null : l.cursor; } while (cursor);
    return n;
  }

  /* ---------- 6. Tâche planifiée : chaque lundi à 9 h (heure de Paris) ---------- */
  async function cron(env, origin, kind) {
    if (!env.KV) return;
    const now = parisNow();
    if (kind === 'build') {
      if (now.getDay() === 1) { await buildIssue(env, false).catch(() => {}); return; }   // préparation tôt le lundi
      if (await env.KV.get('nl:pending')) return sendAll(env, origin);                    // suite d'un envoi limité
      return;
    }
    if (now.getDay() !== 1) return;
    if (now.getHours() !== 9) return;                                                   // heure d'été / d'hiver
    return sendAll(env, origin);
  }

  // Administration : liste des inscrits (adresse, date) et retrait manuel
  async function listSubscribers(env) {
    const out = [];
    let cursor;
    do {
      const l = await env.KV.list({ prefix: 'nl:sub:', cursor });
      for (const k of l.keys) {
        const sub = await env.KV.get(k.name, 'json');
        if (sub) out.push({ id: k.name.slice(7), email: sub.email, date: new Date(sub.at || 0).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' }) , at: sub.at || 0 });
      }
      cursor = l.list_complete ? null : l.cursor;
    } while (cursor);
    let pending = 0; cursor = null;
    do { const l = await env.KV.list({ prefix: 'nl:pend:', cursor }); pending += l.keys.length; cursor = l.list_complete ? null : l.cursor; } while (cursor);
    out.sort((a, b) => a.at - b.at);
    return { inscrits: out.map(({ id, email, date }) => ({ id, email, date })), max: limits(env).subs, enAttente: pending };
  }
  async function removeSubscriber(env, id) {
    id = String(id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    if (!id || !(await env.KV.get('nl:sub:' + id))) throw Object.assign(new Error('inscrit introuvable'), { status: 404 });
    await env.KV.delete('nl:sub:' + id);
    return { ok: true };
  }
  async function quota(env) {
    const u = await usage(env), L = limits(env);
    return { service: provider(env) || 'aucun', inscrits: await count(env), inscritsMax: L.subs, envoisAujourdhui: u.today, maxJour: L.day, envoisCeMois: u.thisMonth, maxMois: L.month };
  }
  return { ready, buildIssue, renderEmail, sendAll, sendMail, subscribe, confirm, unsubscribe, count, quota, listSubscribers, removeSubscriber, cron, message, THEMES };
}
