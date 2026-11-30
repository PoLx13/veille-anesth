"use strict";
// L'app ne doit jamais s'afficher dans le cadre d'un autre site (protection contre le détournement de clics).
if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.style.display = 'none'; } }

/* ---------- Configuration des sources ---------- */
/* Requête PubMed centrée sur l'anesthésie :
   sujet principal (MeSH « Majr ») OU mot du titre OU revue d'anesthésie,
   sans errata, commentaires ni études animales. Envoyée en POST (trop longue pour une URL). */
const Q_MAJR = ['Anesthesia', 'Anesthesiology', 'Anesthesia, Conduction', 'Anesthesia, General', 'Anesthesia, Spinal', 'Anesthesia, Epidural',
  'Anesthesia, Obstetrical', 'Anesthesia, Intravenous', 'Anesthesia, Inhalation', 'Anesthetics, Intravenous', 'Anesthetics, Inhalation',
  'Nerve Block', 'Neuromuscular Blockade', 'Neuromuscular Blocking Agents', 'Airway Management', 'Laryngoscopy', 'Conscious Sedation',
  'Deep Sedation', 'Anesthesia Recovery Period', 'Delayed Emergence from Anesthesia', 'Emergence Delirium', 'Postoperative Nausea and Vomiting',
  'Pain, Postoperative', 'Malignant Hyperthermia', 'Intraoperative Complications', 'Monitoring, Intraoperative'].map(t => '"' + t + '"[Majr]');
const Q_TITLE = ['anesthe*', 'anaesthe*', '"nerve block*"', '"plane block*"', 'neuraxial', '"epidural analges*"', '"epidural catheter*"',
  '"labor epidural"', '"labour epidural"', '"combined spinal-epidural"', '"dural puncture epidural"', '"spinal block*"', 'intubation', 'extubation',
  'laryngoscop*', 'videolaryngoscop*', '"airway management"', '"supraglottic airway"', 'propofol', 'sevoflurane', 'desflurane', 'remimazolam',
  'dexmedetomidine', 'sugammadex', 'rocuronium', 'neostigmine', '"neuromuscular block*"', '"postoperative delirium"', '"postoperative nausea"',
  'pacu', '"post-anesthesia care"', '"postanesthesia care"', '"intraoperative hypotension"', '"procedural sedation"'].map(t => t + '[ti]');
const Q_JOURNALS = ['Anesthesiology', 'Br J Anaesth', 'Anesth Analg', 'Anaesthesia', 'Reg Anesth Pain Med', 'Can J Anaesth', 'Eur J Anaesthesiol',
  'Anaesth Crit Care Pain Med', 'Paediatr Anaesth', 'J Clin Anesth', 'Acta Anaesthesiol Scand', 'BMC Anesthesiol', 'Minerva Anestesiol', 'J Anesth',
  'Korean J Anesthesiol', 'Anaesth Intensive Care', 'Int J Obstet Anesth', 'J Neurosurg Anesthesiol', 'J Cardiothorac Vasc Anesth',
  'Curr Opin Anaesthesiol', 'Anesthesiol Clin', 'Anaesthesiologie', 'Braz J Anesthesiol', 'BJA Open', 'AANA J', 'Anaesth Rep',
  'Turk J Anaesthesiol Reanim'].map(t => '"' + t + '"[ta]');
const Q_ANIMALS = ['dog', 'dogs', 'cat', 'cats', 'horse*', 'mice', 'mouse', 'rat', 'rats', 'murine', 'canine', 'feline', 'equine', 'porcine', 'swine',
  'piglet*', 'sheep', 'rabbit*', 'zebrafish'].map(t => t + '[ti]').concat(['Animals (Basel)', 'Vet Sci', 'J Vet Med Sci', 'Vet Anaesth Analg', 'Front Vet Sci'].map(t => '"' + t + '"[ta]'));
const PUBMED_TERM = '(' + Q_MAJR.concat(Q_TITLE, Q_JOURNALS).join(' OR ') + ') AND hasabstract' +
  ' NOT ("published erratum"[pt] OR comment[pt] OR "retraction of publication"[pt])' +
  ' NOT (animals[mh] NOT humans[mh])' +
  ' NOT ("in vitro techniques"[mh] OR "drug design"[mh] OR "chemistry, pharmaceutical"[mh])' +
  ' NOT (' + Q_ANIMALS.join(' OR ') + ')';
const EUTILS = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
const RETMAX = 300;
const eu = path => EUTILS + path + '&tool=veille_anesth' + (cfg.ncbiKey ? '&api_key=' + encodeURIComponent(cfg.ncbiKey) : '');
// Requête envoyée dans le corps (POST) : la requête complète dépasse la longueur admise dans une URL.
async function euPost(path, params) {
  const body = new URLSearchParams(Object.assign({ tool: 'veille_anesth' }, cfg.ncbiKey ? { api_key: cfg.ncbiKey } : {}, params));
  const r = await fetch(EUTILS + path, { method: 'POST', body });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r;
}
const FR_JOURNALS = /Anaesth Crit Care Pain Med|Anaesthesia,? Critical Care (&|and) Pain|Ann Fr Anesth|Prat Anesth|Anesth Reanim|Rev Infirm|Soins/i;
const MAJOR = /^(Anesthesiology|Br J Anaesth|British Journal of Anaesthesia|Anesth Analg|Anesthesia (&|and) Analgesia|Anaesthesia|Reg Anesth Pain Med|Regional Anesthesia|Can J Anaesth|Canadian Journal of Anesthesia|Eur J Anaesthesiol|European Journal of Anaesthesiology|Anaesth Crit Care Pain Med|Anaesthesia Critical Care|JAMA|N Engl J Med|Lancet|BMJ)/i;

const ISSNS = ['0003-3022','1528-1175','0007-0912','1471-6771','0003-2999','1526-7598','0003-2409','1365-2044',
  '1098-7339','1532-8651','0832-610X','1496-8975','0265-0215','1365-2346','2352-5568','1155-5645','1460-9592',
  '0952-8180','1873-4529','0001-5172','1399-6576'];
const PPR_TERM = ['anesthe*', 'anaesthe*', '"nerve block"', '"plane block"', 'neuraxial', 'intubation', 'extubation', 'laryngoscop*', 'propofol',
  'sevoflurane', 'desflurane', 'remimazolam', 'dexmedetomidine', 'sugammadex', '"neuromuscular block*"', '"postoperative delirium"',
  '"postoperative nausea"', '"intraoperative hypotension"', '"procedural sedation"'].map(t => 'TITLE:' + t).join(' OR ');

/* ---------- Thèmes ---------- */
const TOPICS = [
  ['tech', 'Techniques', /intubat|laryngoscop|airway|ultrasound|catheter|total intravenous|\btiva\b|target-controlled|depth of an(a)?esth|bispectral|\bbis\b|processed eeg|monitoring|ventilat|oxygenation|warming|hypothermia/i],
  ['pharma', 'Pharmacologie', /propofol|sevoflurane|desflurane|isoflurane|remimazolam|ciprofol|cipepofol|dexmedetomidine|ketamine|esketamine|sugammadex|neostigmine|rocuronium|etomidate|midazolam|opioid|fentanyl|remifentanil|sufentanil|pharmacokinet|pharmacodynam|nitrous|xenon|neuromuscular|vasopressor|norepinephrine|phenylephrine|tranexamic|dexamethasone/i],
  ['airway', 'Voies aériennes', /airway|intubat|extubat|laryngoscop|videolaryngoscop|supraglottic|laryngeal mask|i-gel|tracheal tube|difficult mask|preoxygen|apn(o|e)ic oxygenation|high-flow nasal/i],
  ['sspi', 'SSPI', /post-?an(a)?esthesia care|\bpacu\b|recovery room|emergence|extubat|residual (neuromuscular|paralysis|blockade)|shivering|postoperative nausea|\bponv\b|early recovery|quality of recovery/i],
  ['curare', 'Curarisation', /neuromuscular|sugammadex|neostigmine|rocuronium|cisatracurium|succinylcholine|suxamethonium|train-of-four|\btof\b|residual paralysis/i],
  ['alr', 'ALR', /regional an(a)?esth|locoregional|loco-regional|nerve blocks?|plane blocks?|fascial blocks?|peripheral blocks?|erector spinae|transversus abdominis|\btap block|fascia iliaca|pericapsular|\bpeng\b|adductor canal|interscalene|supraclavicular|infraclavicular|axillary (brachial|plexus|block)|brachial plexus|sciatic|popliteal|femoral nerve|genicular|ipack|serratus anterior|pecs|pectoral nerve|paravertebral|quadratus lumborum|neuraxial|spinal an(a)?esth|subarachnoid block|intrathecal|epidural (analges|an(a)?esth|catheter|block)|combined spinal|caudal (block|an(a)?esth|epidural)|local an(a)?esthetics?|ropivacaine|bupivacaine|levobupivacaine|prilocaine|chloroprocaine|systemic toxicity|perineural|ultrasound-guided (nerve|block|regional)/i],
  ['hypo', 'Hypotension', /hypotension|vasopressor|norepinephrine|noradrenaline|phenylephrine|ephedrine|mean arterial pressure|blood pressure management|hypotension prediction/i],
  ['ambu', 'Ambulatoire', /ambulatory|day[- ]case|day surgery|outpatient|same-day discharge|office-based/i],
  ['pain', 'Douleur', /\bpain|analges|nocicept|multimodal|opioid-sparing|opioid-free/i],
  ['periop', 'Périopératoire', /perioperative|postoperative|preoperative|delirium|cognitive|\bponv\b|nausea|vomiting|enhanced recovery|\beras\b|frailty|fluid|transfusion|hemodynamic|haemodynamic|surgical/i],
  ['pedia', 'Pédiatrie', /pediatric|paediatric|children|\bchild\b|infant|neonat|newborn|adolescen/i],
  ['icu', 'Réanimation', /intensive care|\bicu\b|critically ill|sepsis|\bards\b|cardiac arrest|resuscitation|mechanical ventilation|\bshock\b/i]
];
/* Spécialités non pratiquées dans notre bloc : masquables (filtre « Hors pratique »),
   et reléguées en bas du tri « Pertinents » quand elles sont affichées.
   Détection sur le titre et la revue (pas le résumé, pour éviter les faux positifs
   du type « les femmes enceintes étaient exclues »). Modifier ces expressions pour changer la liste. */
const SPECIALTIES = [
  ['obst', 'Obstétrique',
    /obstetric|cesarean|caesarean|c-section|labou?r (analgesia|epidural)|epidural labou?r|parturient|pregnan|postpartum|post-partum|peripartum|pre-?eclampsia|vaginal delivery|maternal (hypotension|outcomes?|morbidity|mortality|death)/i,
    /Obstet|Gyn[a]?ecol|Matern|Perinat|Midwifery/i],
  ['cardio', 'Cardiaque',
    /cardiac surgery|cardiac an(a)?esthesi|heart surgery|open[- ]heart|cardiopulmonary bypass|\bcabg\b|coronary artery bypass|valve (replacement|repair|surgery)|aortic valve|mitral valve|\btavi\b|\btavr\b|cardiothoracic|sternotomy|heart transplant|congenital heart|aortic (arch|dissection)/i,
    /Cardiothorac|Card Surg|Ann Thorac Surg|Thorac Cardiovasc|Perfusion|Heart Surg/i],
  ['thorax', 'Thoracique',
    /thoracic surgery|thoracic an(a)?esthesi|thoracotomy|thoracoscop|\bvats\b|\brats\b|lung (resection|cancer surgery|transplant)|lobectomy|pneumonectomy|segmentectomy|one[- ]lung ventilation|lung isolation|double[- ]lumen|o?esophagectomy|mediastin/i,
    /Thorac Surg|Thorac Dis|Thorac Oncol|J Thorac|Thorac Cardiovasc|Eur J Cardiothorac/i],
  ['neuro', 'Neurologique',
    /neurosurg|neuroan(a)?esthes|craniotomy|intracranial (tumou?r|surgery|aneurysm)|brain tumou?r|glioma|subarachnoid ha?emorrhage|aneurysmal subarachnoid|deep brain stimulation|spine surgery|spinal fusion|endovascular thrombectomy|mechanical thrombectomy/i,
    /Neurosurg|Neurosurgery|Spine|Neurol Surg/i]
];
const SPEC_LABEL = Object.fromEntries(SPECIALTIES.map(x => [x[0], x[1]]));
const specsOf = it => SPECIALTIES.filter(([, , re, jr]) => re.test(it.title || '') || jr.test(it.journal || '')).map(x => x[0]);
const notOurs = it => (it._spec || specsOf(it)).length > 0;
// Masquées : choix enregistré par appareil ; par défaut les quatre spécialités.
const hiddenSpecs = () => Array.isArray(cfg.hideSpecs) ? cfg.hideSpecs : SPECIALTIES.map(x => x[0]);
const isHiddenSpec = it => (it._spec || []).some(k => hiddenSpecs().includes(k));
const TOPIC_LABEL = Object.fromEntries(TOPICS.map(t => [t[0], t[1]]));
TOPIC_LABEL.other = 'Autres';

function topicsOf(it) {
  const hay = it.title + ' ' + it.abs.map(a => a.text).join(' ') + ' ' + it.journal;
  const out = TOPICS.filter(t => t[2].test(hay)).map(t => t[0]);
  if (/pediatric anesth|paediatr anaesth/i.test(it.journal) && !out.includes('pedia')) out.push('pedia');
  return out.length ? out : ['other'];
}
const NON_RANDOM = /non-?randomi[sz]ed|not randomi[sz]ed|quasi-?randomi[sz]ed/i;
function kindOf(it) {
  const t = it.types.join('|') + ' | ' + it.title;
  return {
    rct: /Randomi[sz]ed Controlled Trial/i.test(t) || (/randomi[sz]ed|\btrial\b/i.test(t) && !NON_RANDOM.test(t)),
    meta: /Meta-?Analysis/i.test(t),
    review: /Review|Systematic/i.test(t),
    guide: /Guideline|Consensus/i.test(it.types.join('|')) || /\b(guidelines?|consensus|recommendations? (of|from|for)|position statement|practice advisory)\b/i.test(it.title)
  };
}

/* ---------- Utilitaires ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const iso = d => d.toISOString().slice(0, 10);
const strip = s => (s || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
const initials = g => (g || '').split(/[\s-]+/).filter(Boolean).map(x => x[0].toUpperCase()).join('');
const doiKey = d => (d || '').toLowerCase();

let state = { days: 1, type: 'all', source: 'all', topic: 'all', items: [], status: {}, fetchedAt: null, q: '', view: 'feed',
  sort: 'score', favSt: 'all', reg: null, regAt: null, more: 0 };
// Serveur de veille commun : connecté d'office pour tout le monde, sans code d'accès.
const DEFAULT_SERVER = 'https://veille-anesth.asoulet-paul.workers.dev';
let cfg = Object.assign({ keywords: [], ncbiKey: '', server: '', token: '', syncCode: '' },
  (() => { try { return JSON.parse(localStorage.getItem('veille:cfg') || '{}'); } catch (e) { return {}; } })());
if (!/^https:\/\/[^\s/]+/.test(cfg.server || '')) cfg.server = DEFAULT_SERVER;
const saveCfg = () => { try { localStorage.setItem('veille:cfg', JSON.stringify(cfg)); } catch (e) {} };

/* ---------- Évaluation : niveau de preuve, effectif, mots-clés, pertinence ---------- */
const OBS = /cohort|case[- ]control|retrospective|prospective(ly)? (study|collected|registry)|observational|registry|database|propensity|cross-sectional|before-and-after/i;
const LOW = /Case Reports|Letter|Editorial|Comment|News|Erratum|^Correspondence/i;
function levelOf(it) {
  const k = it._kind, t = it.types.join('|'), hay = it.title + ' ' + it.abs.map(a => a.text).join(' ').slice(0, 1500);
  if (k.guide) return { c: 'g', l: 'Recommandation', d: '◆' };
  if (k.meta) return { c: '1', l: 'Méta-analyse', d: '●●●●' };
  if (/Randomi[sz]ed Controlled Trial/i.test(t) || (/randomi[sz]ed/i.test(it.title) && !NON_RANDOM.test(it.title))) return { c: '2', l: 'Essai randomisé', d: '●●●○' };
  if (OBS.test(hay)) return { c: '3', l: 'Observationnel', d: '●●○○' };
  if (LOW.test(t) || /case report|a case of/i.test(it.title)) return { c: '4', l: 'Cas / avis', d: '●○○○' };
  return null;
}
function nOf(it) {
  const txt = it.abs.map(a => a.text).join(' ');
  let best = 0, m;
  const re1 = /\b[nN]\s*=\s*(\d{1,3}(?:[ ,]\d{3})+|\d{2,7})\b/g;
  const re2 = /\b(\d{1,3}(?:,\d{3})+|\d{2,7})\s+(?:[a-z-]+\s+){0,3}?(patients|participants|children|women|parturients|subjects|infants|neonates|adults|volunteers|cases|pregnancies|procedures)\b/gi;
  while ((m = re1.exec(txt))) best = Math.max(best, +m[1].replace(/[ ,]/g, ''));
  while ((m = re2.exec(txt))) { const v = +m[1].replace(/,/g, ''); if (!(v >= 1900 && v <= 2100)) best = Math.max(best, v); }
  return best >= 10 && best < 1e8 ? best : 0;
}
function watchHits(it) {
  if (!cfg.keywords.length) return [];
  const hay = norm(it.title + ' ' + it.abs.map(a => a.text).join(' '));
  return cfg.keywords.filter(k => hay.includes(norm(k)));
}
const isFr = it => !!it.fr || FR_JOURNALS.test(it.journal);
function scoreOf(it) {
  const lv = it._lv ? { g: 50, 1: 40, 2: 30, 3: 10, 4: -10 }[it._lv.c] : 0;
  return lv + (MAJOR.test(it.journal) ? 15 : 0) + it._kw.length * 25 + (isNew(it) ? 5 : 0) + (it._n >= 1000 ? 5 : 0) + (it.preprint ? -5 : 0) +
    (notOurs(it) ? -60 : 0);
}
const fmtN = n => n.toLocaleString('fr-FR');

/* ---------- Sélection DOSE ----------
   Comme une lettre de veille de spécialité : peu d'articles, choisis pour la pratique
   de l'anesthésie au bloc chez l'adulte et l'enfant. Le reste reste accessible (« Voir plus »).
   Écartés de la sélection : cas cliniques, lettres, éditoriaux, protocoles, preprints,
   études animales ou de laboratoire, bibliométrie, enseignement et organisation,
   et les spécialités hors pratique. */
const SEL_CAP = { 1: 10, 7: 20, 14: 25, 30: 30, 182: 30, 365: 30 };
const SEL_MUL = { sel: 1, large: 2 };
const capOf = days => Math.round((SEL_CAP[days] || 30) * (SEL_MUL[cfg.selMode] || 1));
const SEL_BAD_TYPE = /Case Reports|Letter|Editorial|Comment|News|Erratum|Retraction|Biography|Historical Article|Interview|Portrait|Video-Audio|Clinical Trial Protocol/i;
const SEL_BAD_TITLE = /\bcase report\b|\ba case of\b|\bcase series\b|study protocol|trial protocol|protocol for an?\b|: a protocol|protocol of an?\b|bibliometric|scientometric|citation analysis|mendelian randomi[sz]ation|bioinformatic|transcriptom|in vitro|cell line|\brats?\b|\bmice\b|murine|porcine|veterinar|\bdogs?\b|\bcats?\b|\bhorses?\b|education|curriculum|teaching|simulation[- ]based training|residents?\b|residency|trainees|survey|questionnaire|burnout|well-?being|gender|workforce|staffing|environmental|carbon|sustainab|greenhouse|cost-effectiveness|national trends|temporal trends|\btrends in\b|reply to|response to|comment on|correction to|erratum|large language model|chatgpt|machine learning model to predict|artificial intelligence|editorial|commentary|insurance|reimbursement|health policy|prescribing patterns|program evaluation|quality improvement|tattoo|lessons (from|learned)|earthquake|disaster|global health|low- and middle-income|sub-saharan|service delivery/i;
// Signal « anesthésie au bloc » : sans lui, l'article n'est pas retenu dans la sélection.
const SEL_OR = /an(a)?esthe|surg|operat|perioperat|postoperat|intraoperat|preoperat|intubat|extubat|airway|laryngoscop|nerve block|plane block|neuraxial|spinal|epidural|sedation|pacu|recovery|emergence|propofol|sevoflurane|desflurane|remimazolam|dexmedetomidine|ketamine|rocuronium|sugammadex|neostigmine|opioid|analges/i;
// Hors du bloc : réanimation pure, douleur chronique.
const SEL_ICU = /sepsis|septic shock|\bards\b|critically ill|intensive care|\bicu\b|\bpicu\b|cardiac arrest|out-of-hospital|prolonged (mechanical )?ventilation/i;
// Études animales ou de laboratoire repérées dans le résumé.
const SEL_ANIMAL = /\b(in|of|using) (mice|rats|rodents|piglets|pigs|sheep|dogs|rabbits)\b|\b(mice|rats) (were|received|underwent)|murine model|animal model|optogenetic|chemogenetic|knockout mice|cell cultures?/i;
const SEL_CHRONIC = /chronic pain|fibromyalgia|migraine|cancer pain|low back pain|neuropathic pain|headache|osteoarthritis pain/i;
const SEL_PERIOP = /surg|operat|perioperat|postoperat|intraoperat|\bpacu\b|an(a)?esthesia\b|an(a)?esthetic management/i;
const CORE_TOPICS = ['tech', 'pharma', 'airway', 'sspi', 'curare', 'alr', 'hypo', 'ambu', 'pain', 'periop', 'pedia'];
function selScore(it) {
  if (it._sel !== undefined && it._selV === it._pv) return it._sel;
  const t = it.types.join('|'), hay = it.title + ' ' + it.abs.map(a => a.text).join(' ').slice(0, 2500);
  let s = null;
  const off = (it._spec || []).length > 0;
  if (!(it.preprint || off || SEL_BAD_TYPE.test(t) || SEL_BAD_TITLE.test(it.title) || SEL_ANIMAL.test(hay) || !SEL_OR.test(hay) ||
      (it._lv && it._lv.c === '4') || ((SEL_ICU.test(it.title) || SEL_CHRONIC.test(hay)) && !SEL_PERIOP.test(it.title)))) {
    const lv = it._lv ? { g: 55, 1: 45, 2: 35, 3: 12 }[it._lv.c] || 0 : 0;
    const core = it._topics.filter(k => CORE_TOPICS.includes(k)).length;
    s = lv + (MAJOR.test(it.journal) ? 15 : 0) + Math.min(core, 3) * 7 + it._kw.length * 25 +
      (it._lv && it._lv.c === '3' && it._n >= 1000 ? 10 : 0) + (it._n >= 200 ? 4 : 0) + (isFr(it) ? 5 : 0) +
      (it.abs.length ? 0 : -25) + (SEL_ICU.test(hay) ? -10 : 0) +
      (it._lv ? 0 : it._kind.review ? -4 : -12);   // ni essai, ni méta-analyse, ni étude de cohorte : moins prioritaire
    if (s < 25) s = null;       // trop faible pour une lettre de veille : mieux vaut moins d'articles
  }
  it._sel = s; it._selV = it._pv;
  return s;
}

/* ---------- Persistance locale : À lire et déjà vus ---------- */
const keyOf = it => it.doi ? 'doi:' + doiKey(it.doi) : it.pmid ? 'pm:' + it.pmid : it.eid ? 'ppr:' + it.eid : 't:' + it.title.toLowerCase().slice(0, 120);
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) {
    const raw = JSON.stringify(v);
    try { localStorage.setItem(k, raw); return true; } catch (e) {}
    // Stockage plein : on libère ce qui se reconstruit (caches de recherche, synthèses), puis on réessaie.
    try { Object.keys(localStorage).filter(x => x !== k && (/^veille4:/.test(x) || x === 'veille:ai' || /^veille:reg[23]:/.test(x))).forEach(x => localStorage.removeItem(x)); } catch (e) {}
    try { localStorage.setItem(k, raw); return true; } catch (e) {
      if (k === 'veille:favs' && typeof toast === 'function') toast('Stockage plein : impossible d’enregistrer la liste À lire');
      return false;
    }
  }
};
// À lire : copie complète de l'article, pour le garder au-delà de la période affichée.
const favs = new Map(store.get('veille:favs', []).map(it => [keyOf(it), it]));
function saveFavs() { store.set('veille:favs', [...favs.values()].map(({ _topics, _kind, _lv, _n, _kw, _pv, ...it }) => it)); syncSoon(); }
// Déjà vus : clés des articles affichés lors des visites précédentes (instantané pris à l'ouverture).
const seenStored = store.get('veille:seen', null);
const seenBefore = new Set(seenStored || []);
const firstVisit = seenStored == null;
function markSeen(items) {
  const all = new Set(store.get('veille:seen', []));
  items.forEach(it => all.add(keyOf(it)));
  store.set('veille:seen', [...all].slice(-4000));
}
const isNew = it => !firstVisit && !seenBefore.has(keyOf(it));
const linkOf = it => it.doi ? 'https://doi.org/' + it.doi : it.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + it.pmid + '/' :
  it.eid ? 'https://europepmc.org/article/PPR/' + it.eid : '';
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function matches(it, q) {
  if (!q) return true;
  const hay = norm(it.title + ' ' + (trCache.get(hash(it.title.trim())) || '') + ' ' + it.journal + ' ' + it.authors.join(' ') + ' ' + it.abs.map(a => a.text).join(' '));
  return q.split(/\s+/).filter(Boolean).every(w => hay.includes(w));
}
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800);
}
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 17.3l-6.2 3.7 1.7-7L2 9.2l7.2-.6L12 2l2.8 6.6 7.2.6-5.5 4.8 1.7 7z"/></svg>';
const STAR_O = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 3.6l2.3 5.4 5.9.5-4.5 3.9 1.4 5.8L12 16.1l-5.1 3.1 1.4-5.8-4.5-3.9 5.9-.5z"/></svg>';
/* ---------- Traduction anglais → français ----------
   1) IA gratuite du serveur de veille (Workers AI, terminologie d'anesthésie), si le serveur est configuré ;
   2) à défaut, Google Traduction (point d'accès public « gtx », sans clé) ;
   3) en dernier recours, MyMemory (gratuit, quota quotidien limité).
   Les traductions sont gardées sur l'appareil : chaque texte n'est traduit qu'une fois.
   Une traduction faite par l'IA remplace une ancienne traduction Google. */
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length.toString(36); };
const trCache = new Map(store.get('veille:tr', []));
const trAI = new Set(store.get('veille:trai', []));
let trSaveT;
const trSave = () => {
  clearTimeout(trSaveT);
  trSaveT = setTimeout(() => {
    const keep = [...trCache].slice(-3000);
    store.set('veille:tr', keep);
    const kept = new Set(keep.map(x => x[0]));
    store.set('veille:trai', [...trAI].filter(h => kept.has(h)));
  }, 400);
};
const trDone = h => trCache.has(h) && (trAI.has(h) || !hasServer());
const decode = s => new DOMParser().parseFromString(s, 'text/html').documentElement.textContent;
function chunksOf(text, max) {
  if (text.length <= max) return [text];
  const out = []; let cur = '';
  (text.match(/[^.!?;]+[.!?;]*\s*/g) || [text]).forEach(p => {
    while (p.length > max) { if (cur) { out.push(cur); cur = ''; } out.push(p.slice(0, max)); p = p.slice(max); }
    if (cur && (cur + p).length > max) { out.push(cur); cur = ''; }
    cur += p;
  });
  if (cur) out.push(cur);
  return out;
}
let googleOffUntil = 0, aiOffUntil = 0;
const googleOk = () => Date.now() > googleOffUntil;
const googleOff = () => { googleOffUntil = Date.now() + 10 * 6e4; };
const aiOk = () => hasServer() && Date.now() > aiOffUntil;
const aiOff = () => { aiOffUntil = Date.now() + 10 * 6e4; };
async function viaServer(texts, kind) {
  const d = await api('/translate', { method: 'POST', body: { texts, kind } });
  if (!d || !Array.isArray(d.translations) || d.translations.length !== texts.length) throw new Error('format');
  return d.translations.map(t => String(t || '').trim());
}
async function viaGoogle(text) {
  const d = await getJSON('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fr&dt=t&q=' + encodeURIComponent(text));
  if (!Array.isArray(d) || !Array.isArray(d[0])) throw new Error('format');
  return d[0].map(s => (s && s[0]) || '').join('');
}
async function viaMyMemory(text) {
  const out = [];
  for (const c of chunksOf(text, 450)) {
    const d = await getJSON('https://api.mymemory.translated.net/get?langpair=en%7Cfr&q=' + encodeURIComponent(c));
    const t = d && d.responseData && d.responseData.translatedText;
    if (+d.responseStatus !== 200 || !t || /MYMEMORY WARNING/i.test(t)) throw new Error('MyMemory');
    out.push(decode(t));
  }
  return out.join(' ');
}
async function viaPublic(text) {
  if (googleOk()) {
    try { const parts = []; for (const c of chunksOf(text, 1800)) parts.push(await viaGoogle(c)); return parts.join(''); }
    catch (e) { googleOff(); }
  }
  return viaMyMemory(text);
}
// Traduit une liste de textes ; renvoie les traductions dans le même ordre (chaîne vide si échec).
async function translateMany(texts, kind) {
  const list = texts.map(t => (t || '').trim());
  const todo = [...new Set(list.filter(t => t && !trDone(hash(t))))];
  if (todo.length && aiOk()) {
    const size = kind === 'title' ? 25 : 12, parts = [];
    for (let i = 0; i < todo.length; i += size) parts.push(todo.slice(i, i + size));
    // 3 paquets traduits en parallèle.
    const worker = async () => {
      while (parts.length && aiOk()) {
        const part = parts.shift();
        try {
          const fr = await viaServer(part, kind);
          part.forEach((t, j) => { if (fr[j]) { const h = hash(t); trCache.set(h, fr[j]); trAI.add(h); } });
          trSave();
        } catch (e) { if (/quota|injoignable|non configuré|accès/i.test(e.message)) aiOff(); }
        if (kind === 'title') paintTitles(false);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }
  const rest = todo.filter(t => !trCache.has(hash(t)));
  if (rest.length && kind === 'title' && googleOk()) {
    // Repli : Google, un titre par ligne, par paquets.
    for (let i = 0; i < rest.length; i += 20) {
      const b = rest.slice(i, i + 20);
      try {
        const fr = (await viaGoogle(b.join('\n'))).split('\n');
        if (fr.length === b.length) b.forEach((t, j) => trCache.set(hash(t), fr[j].trim()));
      } catch (e) { googleOff(); break; }
    }
    trSave(); paintTitles(false);
  }
  for (const t of todo.filter(t => !trCache.has(hash(t)))) {
    try { trCache.set(hash(t), (await viaPublic(t)).trim()); } catch (e) {}
  }
  trSave();
  return list.map(t => (t ? trCache.get(hash(t)) || '' : ''));
}
async function translateTitles(titles) { await translateMany(titles, 'title'); paintTitles(true); }
let titleQueue = Promise.resolve();
const queueTitles = titles => { titleQueue = titleQueue.then(() => translateTitles(titles)).catch(() => paintTitles(true)); };
function frTitleHTML(title) {
  const h = hash(title.trim()), fr = trCache.get(h);
  const same = fr && fr.toLowerCase() === title.trim().toLowerCase();
  return '<p class="fr' + (same ? ' fail' : fr ? '' : ' loading') + '" data-h="' + h + '" lang="fr"><span class="lang">FR</span><span class="txt">' +
    (fr ? esc(fr) : '') + '</span></p>';
}
// Met à jour les titres affichés (y compris ceux dont la traduction Google est remplacée par celle de l'IA).
function paintTitles(final) {
  document.querySelectorAll('.fr[data-h]').forEach(el => {
    const fr = trCache.get(el.dataset.h), txt = el.querySelector('.txt');
    if (fr && txt.textContent !== fr) { txt.textContent = fr; el.classList.remove('loading', 'fail'); }
    else if (final && el.classList.contains('loading')) { el.classList.remove('loading'); el.classList.add('fail'); }
  });
}
const LABELS = { BACKGROUND: 'Contexte', INTRODUCTION: 'Introduction', OBJECTIVE: 'Objectif', OBJECTIVES: 'Objectifs', AIM: 'Objectif', AIMS: 'Objectifs',
  PURPOSE: 'Objectif', IMPORTANCE: 'Enjeu', METHODS: 'Méthodes', METHOD: 'Méthode', DESIGN: 'Schéma', SETTING: 'Cadre', PARTICIPANTS: 'Participants',
  PATIENTS: 'Patients', INTERVENTIONS: 'Interventions', INTERVENTION: 'Intervention', MEASUREMENTS: 'Mesures', 'MAIN OUTCOMES AND MEASURES': 'Critères principaux',
  RESULTS: 'Résultats', FINDINGS: 'Résultats', CONCLUSION: 'Conclusion', CONCLUSIONS: 'Conclusions', INTERPRETATION: 'Interprétation',
  'CONCLUSIONS AND RELEVANCE': 'Conclusions et portée', 'CLINICAL TRIAL REGISTRATION': 'Enregistrement de l’essai', 'TRIAL REGISTRATION': 'Enregistrement de l’essai',
  FUNDING: 'Financement', LIMITATIONS: 'Limites', DISCUSSION: 'Discussion' };
let absLang = store.get('veille:absLang', 'en');
async function showAbstract(det, it, lang) {
  if (!det) return;
  if (lang === 'ai' && !det.querySelector('[data-act="abs-ai"]')) lang = 'en';
  det.querySelectorAll('.seg button').forEach(x => x.setAttribute('aria-selected', x.dataset.act === 'abs-' + lang));
  ['en', 'fr', 'ai'].forEach(l => { const p = det.querySelector('.abs-' + l); if (p) p.hidden = l !== lang; });
  if (lang === 'en') return;
  const box = det.querySelector('.abs-' + lang);
  if (box.dataset.done || box.dataset.busy) return;
  box.dataset.busy = '1';
  box.innerHTML = '<p class="abs wait">' + (lang === 'fr' ? 'Traduction en cours…' : 'Synthèse en cours…') + '</p>';
  try {
    if (lang === 'fr') {
      const unknown = it.abs.filter(p => p.label && !LABELS[p.label.toUpperCase()]).map(p => p.label);
      const tr = await translateMany(it.abs.map(p => p.text).concat(unknown), 'abstract');
      if (it.abs.some((p, i) => p.text && !tr[i])) throw new Error('traduction incomplète');
      const lab = Object.fromEntries(unknown.map((l, i) => [l, tr[it.abs.length + i] || l]));
      const parts = it.abs.map((p, i) => ({ label: p.label ? (LABELS[p.label.toUpperCase()] || lab[p.label]) : '', text: tr[i] }));
      box.innerHTML = parts.map(p => '<p class="abs" lang="fr">' + (p.label ? '<b>' + esc(p.label) + '.</b> ' : '') + esc(p.text) + '</p>').join('') +
        '<p class="disc">' + (hasServer() ? 'Traduction par IA' : 'Traduction automatique') + ' : vérifiez les chiffres et les conclusions sur l’original.</p>';
    } else {
      const t = await aiSummary(it);
      box.innerHTML = '<div class="ai" lang="fr">' + esc(t) + '</div><p class="disc">Synthèse rédigée par IA à partir du résumé : vérifiez-la sur l’original avant toute utilisation.</p>';
    }
    box.dataset.done = '1';
  } catch (e) {
    box.innerHTML = '<p class="abs wait">' + (lang === 'fr' ? 'Traduction indisponible pour le moment.' : 'Synthèse indisponible : ' + esc(e.message) + '.') +
      ' Touchez l’onglet pour réessayer.</p>';
  }
  delete box.dataset.busy;
}

const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/></svg>';

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

/* ---------- Source 1 : PubMed ---------- */
// Sur 6 mois ou 1 an, PubMed compte des milliers d'articles : on garde les études les plus solides
// (recommandations, méta-analyses, revues systématiques, essais randomisés), classées par pertinence.
const LONG_DAYS = 30;
const STRONG = '("guideline"[pt] OR "practice guideline"[pt] OR "consensus development conference"[pt] OR "meta-analysis"[pt] OR ' +
  '"systematic review"[pt] OR "randomized controlled trial"[pt])';
async function fromPubMed(days) {
  const long = days > LONG_DAYS;
  const s = await (await euPost('esearch.fcgi', { db: 'pubmed', retmode: 'json', sort: long ? 'relevance' : 'pub_date', retmax: String(RETMAX),
    datetype: 'edat', reldate: String(days), term: long ? PUBMED_TERM + ' AND ' + STRONG : PUBMED_TERM })).json();
  const ids = (s.esearchresult && s.esearchresult.idlist) || [];
  const total = +((s.esearchresult && s.esearchresult.count) || ids.length);
  if (!ids.length) return [];
  const r = await euPost('efetch.fcgi', { db: 'pubmed', retmode: 'xml', id: ids.join(',') });
  const doc = new DOMParser().parseFromString(await r.text(), 'text/xml');
  const list = [...doc.querySelectorAll('PubmedArticle')].map(a => {
    const t = sel => { const n = a.querySelector(sel); return n ? n.textContent.trim() : ''; };
    const pmid = t('MedlineCitation > PMID');
    const authors = [...a.querySelectorAll('AuthorList > Author')].map(x => {
      const ln = x.querySelector('LastName'), ini = x.querySelector('Initials');
      return ln ? ln.textContent + (ini ? ' ' + ini.textContent : '') : '';
    }).filter(Boolean);
    const abs = [...a.querySelectorAll('Abstract > AbstractText')].map(x => ({
      label: x.getAttribute('Label') || '', text: x.textContent.trim()
    }));
    const types = [...a.querySelectorAll('PublicationTypeList > PublicationType')].map(x => x.textContent);
    const fr = [...a.querySelectorAll('AffiliationInfo > Affiliation')].some(x => /\bFrance\b|\bFrench\b/.test(x.textContent));
    const doiN = [...a.querySelectorAll('ArticleIdList > ArticleId')].find(x => x.getAttribute('IdType') === 'doi');
    const ent = a.querySelector('PubMedPubDate[PubStatus="entrez"]');
    let ts = Date.now();
    if (ent) {
      const g = n => { const e = ent.querySelector(n); return e ? +e.textContent : 1; };
      ts = new Date(g('Year'), g('Month') - 1, g('Day'), 12).getTime();
    }
    return {
      title: t('ArticleTitle').replace(/\.$/, ''), journal: t('Journal > ISOAbbreviation') || t('Journal > Title'),
      ts, authors, abs, types, doi: doiN ? doiN.textContent : '', pmid, src: ['PubMed'], preprint: false, fr
    };
  }).filter(x => x.title);
  list.total = total;
  return list;
}

/* ---------- Source 2 : grandes revues via Crossref ---------- */
async function fromJournals(days) {
  const from = iso(new Date(Date.now() - days * 864e5));
  const filter = ISSNS.map(i => 'issn:' + i).join(',') + ',type:journal-article,from-created-date:' + from;
  const d = await getJSON('https://api.crossref.org/works?rows=300&sort=created&order=desc' +
    '&select=DOI,title,container-title,author,created,abstract&filter=' + filter);
  const skip = /^(reply|response|in this issue|editorial board|index|erratum|correction|corrigendum|letter|author reply|errata)/i;
  return ((d.message && d.message.items) || []).map(x => {
    const title = strip((x.title || [''])[0]);
    const abs = strip(x.abstract).replace(/^abstract\s*/i, '');
    return {
      title, journal: strip((x['container-title'] || [''])[0]),
      ts: x.created && x.created['date-time'] ? Date.parse(x.created['date-time']) : Date.now(),
      authors: (x.author || []).map(a => (a.family || '') + (a.given ? ' ' + initials(a.given) : '')).filter(a => a.trim()),
      abs: abs ? [{ label: '', text: abs }] : [], types: [], doi: x.DOI || '', pmid: '', src: ['Revues'], preprint: false,
      fr: (x.author || []).some(a => (a.affiliation || []).some(f => /\bFrance\b/.test(f.name || '')))
    };
  }).filter(x => x.title.length > 15 && !skip.test(x.title));
}

/* ---------- Source 3 : preprints via Europe PMC ---------- */
async function fromPreprints(days) {
  const to = iso(new Date()), from = iso(new Date(Date.now() - days * 864e5));
  const q = '(' + PPR_TERM + ') AND SRC:PPR AND FIRST_PDATE:[' + from + ' TO ' + to + ']';
  const d = await getJSON('https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=60&query=' + encodeURIComponent(q));
  return ((d.resultList && d.resultList.result) || []).map(x => {
    const abs = strip(x.abstractText);
    return {
      title: strip(x.title).replace(/\.$/, ''),
      journal: (x.bookOrReportDetails && x.bookOrReportDetails.publisher) || 'Preprint',
      ts: x.firstPublicationDate ? Date.parse(x.firstPublicationDate) : Date.now(),
      authors: (x.authorString || '').replace(/\.$/, '').split(', ').filter(Boolean),
      abs: abs ? [{ label: '', text: abs }] : [], types: ['Preprint'], doi: x.doi || '', pmid: '',
      eid: x.id, src: ['Preprints'], preprint: true
    };
  }).filter(x => x.title);
}

/* ---------- Chargement et fusion ---------- */
// Nettoyage des anciens caches (versions précédentes de l'app) pour libérer le stockage du téléphone.
try {
  Object.keys(localStorage).filter(k => /^veille[23]:|^veille:reg2?:/.test(k)).forEach(k => localStorage.removeItem(k));
} catch (e) {}
let loadSeq = 0;
async function load(force) {
  const days = state.days, seq = ++loadSeq;
  const key = 'veille4:' + days;
  if (!force) {
    try {
      const c = JSON.parse(localStorage.getItem(key) || 'null');
      if (c && Date.now() - c.t < 6 * 36e5) { state.items = c.items; state.status = c.status; state.fetchedAt = c.t; render(); markSeen(c.items); return; }
    } catch (e) {}
  }
  showLoading();
  const res = await Promise.allSettled([fromPubMed(days), fromJournals(days), fromPreprints(days)]);
  if (seq !== loadSeq || state.days !== days) return;   // une recherche plus récente a été lancée entre-temps
  const names = ['PubMed', 'Revues', 'Preprints'];
  const status = {};
  res.forEach((r, i) => { status[names[i]] = r.status === 'fulfilled' ? r.value.length : null; });
  if (res[0].status === 'fulfilled' && res[0].value.total > res[0].value.length) status.PubMedTotal = res[0].value.total;

  if (res.every(r => r.status === 'rejected')) {
    let c = null;
    try { c = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    if (c) { state.items = c.items; state.status = c.status; state.fetchedAt = c.t; render('Connexion impossible : dernière version enregistrée.'); }
    else showError();
    return;
  }

  const byDoi = new Map(), out = [];
  res.forEach(r => {
    if (r.status !== 'fulfilled') return;
    r.value.forEach(it => {
      const k = doiKey(it.doi);
      if (k && byDoi.has(k)) {
        const ex = byDoi.get(k);
        it.src.forEach(s => { if (!ex.src.includes(s)) ex.src.push(s); });
        if (!ex.abs.length && it.abs.length) ex.abs = it.abs;
        if (it.fr) ex.fr = true;
        return;
      }
      if (k) byDoi.set(k, it);
      out.push(it);
    });
  });
  out.sort((a, b) => b.ts - a.ts);
  state.items = out; state.status = status; state.fetchedAt = Date.now();
  // Un seul cache de période à la fois : le stockage reste disponible pour les articles À lire et les traductions.
  try {
    Object.keys(localStorage).filter(k => k.startsWith('veille4:') && k !== key).forEach(k => localStorage.removeItem(k));
    localStorage.setItem(key, JSON.stringify({ t: state.fetchedAt, items: out, status }));
  } catch (e) { try { localStorage.removeItem(key); } catch (e2) {} }
  render();
  markSeen(out);
}

/* ---------- Rendu ---------- */
function updateRange() {
  const end = new Date(), start = new Date(Date.now() - state.days * 864e5);
  const f = d => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const sameYear = start.getFullYear() === end.getFullYear();
  $('#range').textContent = state.days === 1 ? 'Dernières 24 heures · ' + f(end) + ' ' + end.getFullYear()
    : 'Du ' + f(start) + (sameYear ? '' : ' ' + start.getFullYear()) + ' au ' + f(end) + ' ' + end.getFullYear();
  $('#mastDate').textContent = end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
function showLoading() {
  $('#count').textContent = '–';
  $('#list').innerHTML = '<div class="state"><div class="spin"></div><strong>Recherche en cours</strong>Interrogation de PubMed, des grandes revues et des preprints…</div>';
}
function showError() {
  $('#count').textContent = '–';
  $('#list').innerHTML = '<div class="state"><strong>Impossible de joindre les sources</strong>Vérifiez votre connexion, puis touchez Actualiser.</div>';
}
function renderTabs(base) {
  const counts = { all: base.length };
  base.forEach(it => it._topics.forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
  const defs = [['all', 'Tout']].concat(TOPICS.map(t => [t[0], t[1]]), [['other', 'Autres']]);
  $('#tabs').innerHTML = defs.filter(d => d[0] === 'all' || counts[d[0]]).map(d =>
    '<button class="tab" role="tab" data-v="' + d[0] + '" aria-selected="' + (state.topic === d[0]) + '">' +
    d[1] + '<small>' + (counts[d[0]] || 0) + '</small></button>').join('');
  $('#tabs').querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => { state.topic = b.dataset.v; render(); }));
  if (state.topic !== 'all' && !counts[state.topic]) state.topic = 'all';
}
function renderStatus() {
  const lbl = { PubMed: 'PubMed', Revues: 'grandes revues', Preprints: 'preprints' };
  $('#srcStatus').textContent = 'Cette période : ' + Object.keys(lbl).map(k =>
    lbl[k] + ' ' + (state.status[k] == null ? '(indisponible)' : state.status[k]) +
    (k === 'PubMed' && state.status.PubMedTotal ? ' (les plus pertinents sur ' + state.status.PubMedTotal.toLocaleString('fr-FR') + ')' : '')).join(', ') + '.' +
    (state.days > LONG_DAYS ? ' Sur une longue période, PubMed est limité aux recommandations, méta-analyses, revues systématiques et essais randomisés.' : '');
}
let shown = [];
const hasServer = () => /^https:\/\/[^\s/]+/.test(cfg.server || '');
const ST_LABEL = { todo: 'À lire', again: 'À relire', done: 'Lu' };
// Classement d'un article (thèmes, type, niveau de preuve, effectif, mots-clés), mémorisé :
// recalculé seulement si l'article ou la liste des mots-clés change.
let prepVer = 0;
function prep(it) {
  const v = 's2|' + prepVer + '|' + cfg.keywords.join('|');
  if (it._pv === v) return;
  it._topics = topicsOf(it); it._kind = kindOf(it); it._lv = levelOf(it); it._n = nOf(it); it._kw = watchHits(it); it._spec = specsOf(it);
  it._pv = v;
}
function absBlock(it, i, open) {
  if (!it.abs.length) return '';
  return '<details data-i="' + i + '"' + (open ? ' open' : '') + '><summary>Résumé</summary>' +
    '<div class="seg" role="tablist" aria-label="Version du résumé">' +
    '<button role="tab" data-act="abs-en" data-i="' + i + '" aria-selected="true">Original</button>' +
    '<button role="tab" data-act="abs-fr" data-i="' + i + '" aria-selected="false">Français</button>' +
    (hasServer() ? '<button role="tab" data-act="abs-ai" data-i="' + i + '" aria-selected="false">L’essentiel ✦</button>' : '') + '</div>' +
    '<div class="abs-en" lang="en">' + it.abs.map(p =>
      '<p class="abs">' + (p.label ? '<b>' + esc(p.label) + '.</b> ' : '') + esc(p.text) + '</p>').join('') + '</div>' +
    '<div class="abs-fr" hidden></div><div class="abs-ai" hidden></div></details>';
}
function linksHTML(it) {
  const links = [];
  if (it.pmid) links.push('<a href="https://pubmed.ncbi.nlm.nih.gov/' + it.pmid + '/" target="_blank" rel="noopener">PubMed</a>');
  if (it.preprint && it.eid) links.push('<a href="https://europepmc.org/article/PPR/' + encodeURIComponent(it.eid) + '" target="_blank" rel="noopener">Europe PMC</a>');
  else if (it.pmid) links.push('<a href="https://europepmc.org/article/MED/' + it.pmid + '" target="_blank" rel="noopener">Europe PMC</a>');
  if (it.doi) {
    links.push('<a href="https://doi.org/' + encodeURI(it.doi) + '" target="_blank" rel="noopener">Texte (DOI)</a>');
    links.push('<a href="https://oadoi.org/' + encodeURI(it.doi) + '" target="_blank" rel="noopener">Accès libre</a>');
  }
  return '<div class="links">' + links.join('') + '<span class="src">' + esc(it.src.join(' + ')) + '</span></div>';
}
function metaHTML(it, i, favMode, withActs) {
  const fav = favs.get(keyOf(it));
  const lv = it._lv ? '<span class="lv lv-' + it._lv.c + '" title="Niveau de preuve"><i aria-hidden="true">' + it._lv.d + '</i>' + it._lv.l + '</span>' : '';
  const tags = (isNew(it) && !favMode ? '<span class="new">Nouveau</span>' : '') +
    (fav && favMode && ST_LABEL[fav.st] ? '<span class="st st-' + fav.st + '">' + ST_LABEL[fav.st] + '</span>' : '') +
    it._kw.slice(0, 2).map(k => '<span class="kw">🔔 ' + esc(k) + '</span>').join('') +
    (it.preprint ? '<span class="tag">Preprint</span>' : '') + lv +
    (it._kind.review && !it._kind.meta ? '<span class="tag">Revue</span>' : '');
  const tps = it._topics.slice(0, 2).map(t => '<span class="tp">' + TOPIC_LABEL[t] + '</span>').join('');
  const n = it._n ? '<span class="nn">n = ' + fmtN(it._n) + '</span>' : '';
  const date = new Date(it.ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const acts = withActs ? '<span class="acts">' +
    '<button class="ico" data-act="fav" data-i="' + i + '" aria-pressed="' + !!fav + '" aria-label="' + (fav ? 'Retirer de À lire' : 'Ajouter à À lire') + '">' + (fav ? STAR : STAR_O) + '</button>' +
    '<button class="ico" data-act="share" data-i="' + i + '" aria-label="Partager">' + SHARE + '</button></span>' : '';
  return '<div class="meta">' + tags + '<span class="jr">' + esc(it.journal) + '</span><span>' + date + '</span>' + n + tps + acts + '</div>';
}
function cardHTML(it, i, favMode) {
  const au = it.authors.length > 3 ? it.authors.slice(0, 3).join(', ') + ' et al.' : it.authors.join(', ');
  const fav = favs.get(keyOf(it));
  return '<article>' + metaHTML(it, i, favMode, true) +
    '<h2 class="serif" lang="en"><button class="rd" data-act="read" data-i="' + i + '">' + esc(it.title) + '</button></h2>' +
    frTitleHTML(it.title) + (au ? '<p class="au">' + esc(au) + '</p>' : '') +
    (favMode && fav && fav.note ? '<p class="mynote">' + esc(fav.note) + '</p>' : '') +
    absBlock(it, i, false) + linksHTML(it) + '</article>';
}
function setChrome() {
  const v = state.view;
  document.querySelectorAll('#viewSeg button').forEach(b => b.setAttribute('aria-selected', b.dataset.view === (v === 'reg' ? 'reg' : 'feed')));
  $('#periods').style.display = v === 'favs' ? 'none' : '';
  $('#sources').style.display = $('#types').style.display = v === 'reg' ? 'none' : '';
  $('.tabsbar').style.display = v === 'reg' ? 'none' : '';
  $('#favView').style.display = v === 'reg' ? 'none' : '';
  $('#favView').setAttribute('aria-pressed', v === 'favs');
  $('#sortSeg').hidden = v === 'reg';
  $('#brief').hidden = v !== 'feed';
  $('#favSeg').hidden = $('#exportBtn').hidden = v !== 'favs';
}
function render(notice) {
  setChrome();
  if (state.view === 'reg') return renderReg();
  const favMode = state.view === 'favs';
  updateRange();
  if (favMode) $('#range').textContent = 'Articles mis de côté';
  const pool = favMode ? [...favs.values()].sort((a, b) => (b.savedAt || b.ts) - (a.savedAt || a.ts)) : state.items;
  pool.forEach(prep);
  const q = norm(state.q.trim());
  const srcOk = it => state.source === 'all' || (state.source === 'fr' ? isFr(it) : state.source === 'watch' ? it._kw.length > 0 : it.src.includes(state.source));
  const pre = pool.filter(it => srcOk(it) && (state.type === 'all' || it._kind[state.type]) && matches(it, q) &&
    (!favMode || state.favSt === 'all' || (favs.get(keyOf(it)).st || 'todo') === state.favSt));
  // Spécialités hors pratique : masquées dans le fil (jamais dans « À lire »)
  const base = favMode ? pre : pre.filter(it => !isHiddenSpec(it));
  const specCounts = {};
  pre.forEach(it => (it._spec || []).forEach(k => { specCounts[k] = (specCounts[k] || 0) + 1; }));
  drawSpecBar(favMode, specCounts, pre.length - base.length);
  renderTabs(base);
  requestAnimationFrame(updateScrollers);
  let items = base.filter(it => state.topic === 'all' || it._topics.includes(state.topic));
  // Sélection DOSE : sauf recherche, mots-clés, « À lire » ou choix « Tout afficher »
  const selOn = !favMode && !q && state.source !== 'watch' && cfg.selMode !== 'all';
  let selInfo = null;
  if (selOn) {
    const ranked = items.map(it => [selScore(it), it]).filter(x => x[0] !== null)
      .sort((a, b) => b[0] - a[0] || b[1].ts - a[1].ts).map(x => x[1]);
    const cap = capOf(state.days) + state.more;
    selInfo = { total: items.length, eligible: ranked.length, cap };
    items = ranked.slice(0, cap);
    if (state.sort === 'date') items.sort((a, b) => b.ts - a.ts);
  } else if (state.sort === 'score') items = items.map(it => [scoreOf(it), it]).sort((a, b) => b[0] - a[0] || b[1].ts - a[1].ts).map(x => x[1]);
  shown = items;
  $('#count').textContent = items.length;
  $('#countLabel').textContent = (favMode ? 'à lire' : selInfo ? (items.length > 1 ? 'études sélectionnées' : 'étude sélectionnée') : items.length > 1 ? 'publications' : 'publication');
  const nNew = favMode ? 0 : items.filter(isNew).length;
  const nKw = favMode ? 0 : items.filter(it => it._kw.length).length;
  $('#newcount').textContent = [nNew ? nNew + (nNew > 1 ? ' nouvelles depuis votre dernière visite' : ' nouvelle depuis votre dernière visite') : '',
    nKw ? nKw + ' sur vos mots-clés' : ''].filter(Boolean).join(' · ');
  $('#updated').textContent = notice || (state.fetchedAt ? 'Mis à jour à ' +
    new Date(state.fetchedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '');
  $('#favView').textContent = '★ À lire' + (favs.size ? ' (' + favs.size + ')' : '');
  renderStatus();
  if (!items.length) {
    $('#list').innerHTML = favMode && !favs.size
      ? '<div class="state"><strong>Rien à lire pour l’instant</strong>Touchez l’étoile d’un article pour le garder ici, même après la fin de la période.</div>'
      : state.source === 'watch' && !cfg.keywords.length
      ? '<div class="state"><strong>Aucun mot-clé</strong>Ajoutez vos mots-clés dans les réglages (roue dentée en haut à droite).</div>'
      : '<div class="state"><strong>Aucune publication</strong>' + (q ? 'Aucun résultat pour cette recherche.' : 'Essayez une période plus longue ou un autre thème.') + '</div>';
    return;
  }
  $('#list').innerHTML = items.map((it, i) => cardHTML(it, i, favMode)).join('') + selFooter(selInfo, items.length);
  queueTitles(items.map(it => it.title));
  requestAnimationFrame(updateScrollers);
}

/* ---------- Pied de liste de la sélection ---------- */
function selFooter(info, n) {
  if (!info) return cfg.selMode === 'all' && state.view === 'feed'
    ? '<div class="selfoot"><p>Toutes les publications sont affichées.</p><button class="chip" data-sel="reset">Revenir à la sélection DOSE</button></div>' : '';
  const rest = info.total - n;
  if (rest <= 0) return '<div class="selfoot"><p>Sélection DOSE : ' + n + (n > 1 ? ' études retenues' : ' étude retenue') + ' sur ' + info.total + '.</p></div>';
  const more = Math.max(0, info.eligible - n);
  return '<div class="selfoot"><p>Sélection DOSE : les ' + n + ' études les plus utiles au bloc, sur ' + info.total + ' publications de la période.' +
    ' Les autres (cas cliniques, lettres, protocoles, preprints, études hors bloc…) sont écartées.</p>' +
    (more ? '<button class="chip" data-sel="more">Voir ' + Math.min(10, more) + ' de plus</button>' : '') +
    '<button class="chip" data-sel="all">Tout afficher (' + info.total + ')</button></div>';
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sel]'); if (!b) return;
  const v = b.dataset.sel;
  if (v === 'more') state.more += 10;
  else if (v === 'all') { cfg.selMode = 'all'; saveCfg(); drawSelSettings(); }
  else if (v === 'reset') { cfg.selMode = 'sel'; state.more = 0; saveCfg(); drawSelSettings(); }
  render();
});
function drawSelSettings() {
  const box = $('#selSet'); if (!box) return;
  const m = cfg.selMode || 'sel';
  box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.selm === m)));
}
document.addEventListener('click', e => {
  const b = e.target.closest('#selSet [data-selm]'); if (!b) return;
  cfg.selMode = b.dataset.selm; state.more = 0; saveCfg(); drawSelSettings(); render();
});

/* ---------- Newsletter du lundi ---------- */
$('#nlForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#nlEmail').value.trim(), st = $('#nlState');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { st.textContent = 'Adresse e-mail invalide.'; return; }
  $('#nlBtn').disabled = true; st.textContent = 'Envoi en cours…';
  try {
    const d = await api('/newsletter/subscribe', { method: 'POST', body: { email } });
    track('newsletter');
    st.textContent = d.pending === false ? 'Cette adresse est déjà inscrite.'
      : 'C’est presque fini : ouvrez l’e-mail envoyé à ' + email + ' et confirmez votre inscription (pensez aux courriers indésirables).';
    $('#nlEmail').value = '';
  } catch (err) { st.textContent = 'Inscription impossible : ' + err.message + '.'; }
  finally { $('#nlBtn').disabled = false; }
});

/* ---------- Filtre « Hors pratique » ----------
   Cases à cocher : cochée = études de la spécialité masquées ; décochée = affichées.
   Le même composant sert sous les filtres et dans les réglages. */
function specBoxHTML(counts) {
  const list = hiddenSpecs();
  return SPECIALTIES.map(([k, l]) => {
    const on = list.includes(k), n = counts ? counts[k] || 0 : null;
    return '<button class="specck" role="checkbox" aria-checked="' + on + '" data-spec-k="' + k + '">' +
      '<span class="box" aria-hidden="true">' + (on ? '✓' : '') + '</span><span class="lbl">' + l + '</span>' +
      (n !== null ? '<span class="n">' + n + '</span>' : '') + '</button>';
  }).join('');
}
function drawSpecBar(favMode, counts, nHidden) {
  const bar = $('#specBar'); if (!bar) return;
  bar.hidden = favMode;
  if (favMode) return;
  bar.innerHTML = '<div class="spechead"><b>Spécialités hors pratique</b>' +
    '<span>Cochée : études masquées · décochée : études affichées</span></div>' +
    '<div class="specgrid">' + specBoxHTML(counts) + '</div>' +
    (nHidden ? '<p class="specnote">' + nHidden + (nHidden > 1 ? ' études masquées' : ' étude masquée') + ' sur cette période.</p>' : '');
}
function drawSpecSettings() {
  const box = $('#specSet'); if (!box) return;
  box.innerHTML = specBoxHTML(null);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-spec-k]'); if (!b) return;
  const set = new Set(hiddenSpecs()), k = b.dataset.specK;
  set.has(k) ? set.delete(k) : set.add(k);
  cfg.hideSpecs = SPECIALTIES.map(x => x[0]).filter(x => set.has(x)); saveCfg();
  drawSpecSettings(); render();
});

/* ---------- Interactions ---------- */
function bind(sel, cb) {
  document.querySelectorAll(sel + ' .chip').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll(sel + ' .chip').forEach(x => x.setAttribute('aria-pressed', x === b));
    cb(b.dataset.v);
  }));
}
function setView(v) {
  track('view:' + v);
  const wasReg = state.view === 'reg';
  state.view = v;
  if (v === 'feed' && wasReg) { load(false); return; }
  render();
}
function segBind(sel, attr, cb) {
  $(sel).addEventListener('click', e => {
    const b = e.target.closest('button[' + attr + ']');
    if (!b) return;
    $(sel).querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x === b));
    cb(b.getAttribute(attr));
  });
}
bind('#periods', v => {
  state.days = +v; state.more = 0; track('period:' + v);
  if (state.view === 'reg') { state.reg = null; state.regMsg = null; render(); } else load(false);
});
bind('#sources', v => { state.source = v; render(); });
bind('#types', v => { state.type = v; render(); });
segBind('#viewSeg', 'data-view', v => setView(v));
segBind('#sortSeg', 'data-sort', v => { state.sort = v; render(); });
segBind('#favSeg', 'data-st', v => { state.favSt = v; render(); });
$('#refresh').addEventListener('click', () => {
  if (state.view === 'reg') { loadReg(true); return; }
  if (state.view === 'favs') state.view = 'feed';
  load(true);
});
$('#favView').addEventListener('click', () => setView(state.view === 'favs' ? 'feed' : 'favs'));
let qT;
$('#q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { state.q = e.target.value; render(); }, 200); });

/* ---------- Actions sur un article (liste et mode lecture) ---------- */
const readerOpen = () => !$('#reader').hidden;
function ensureFav(it) {
  const k = keyOf(it);
  if (!favs.has(k)) { it.savedAt = Date.now(); it.st = it.st || ''; favs.set(k, it); }
  return favs.get(k);
}
function updateStars(it) {
  const on = favs.has(keyOf(it));
  document.querySelectorAll('button[data-act="fav"]').forEach(b => {
    if (shown[+b.dataset.i] !== it) return;
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? 'Retirer de À lire' : 'Ajouter à À lire');
    b.innerHTML = on ? STAR : STAR_O;
  });
  $('#favView').textContent = '★ À lire' + (favs.size ? ' (' + favs.size + ')' : '');
}
async function handleAct(e) {
  if (e.target.closest('[data-open-settings]')) { openSettings(); return; }
  if (e.target.closest('[data-open-legal]')) { openSheet('#legal'); return; }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const it = shown[+b.dataset.i];
  if (!it) return;
  const act = b.dataset.act;
  if (act === 'read') { openReader(+b.dataset.i); return; }
  if (act.startsWith('abs-')) {
    absLang = act.slice(4); store.set('veille:absLang', absLang);
    showAbstract(b.closest('details'), it, absLang);
    return;
  }
  if (act === 'fav') {
    const k = keyOf(it);
    if (favs.has(k)) { favs.delete(k); toast('Retiré de À lire'); }
    else { ensureFav(it); toast('Ajouté à À lire'); }
    saveFavs();
    if (state.view === 'favs' && !readerOpen()) { render(); return; }
    updateStars(it);
    if (readerOpen()) drawReaderNotes(it);
  } else if (act === 'share') {
    const url = linkOf(it), text = it.title + (it.journal ? ' (' + it.journal + ')' : '');
    if (navigator.share) {
      try { await navigator.share({ title: it.title, text, url }); } catch (err) {}
    } else {
      try { await navigator.clipboard.writeText(text + (url ? '\n' + url : '')); toast('Lien copié'); }
      catch (err) { toast('Partage indisponible'); }
    }
  }
}
$('#list').addEventListener('click', handleAct);
$('#rBody').addEventListener('click', handleAct);
// Un résumé s'ouvre dans la dernière version choisie (original, français ou L'essentiel).
document.addEventListener('toggle', e => {
  const d = e.target;
  if (d.tagName !== 'DETAILS' || !d.open || absLang === 'en' || !d.dataset.i) return;
  const it = shown[+d.dataset.i];
  if (it) showAbstract(d, it, absLang);
}, true);

/* ---------- Mode lecture ---------- */
let rIdx = -1;
function openReader(i) {
  rIdx = i; drawReader();
  $('#reader').hidden = false; document.body.style.overflow = 'hidden';
  $('#rClose').focus();
}
function closeReader() {
  $('#reader').hidden = true; document.body.style.overflow = '';
  if (state.view === 'favs') render();
  else if (shown[rIdx]) { updateStars(shown[rIdx]); }
}
function drawReader() {
  const it = shown[rIdx];
  if (!it) { closeReader(); return; }
  prep(it);
  const au = it.authors.join(', ');
  $('#rPos').textContent = (rIdx + 1) + ' / ' + shown.length;
  $('#rPrev').disabled = rIdx === 0; $('#rNext').disabled = rIdx === shown.length - 1;
  $('#rBody').innerHTML = metaHTML(it, rIdx, state.view === 'favs', true) +
    '<h2 class="serif" lang="en">' + esc(it.title) + '</h2>' + frTitleHTML(it.title) +
    (au ? '<p class="au">' + esc(au) + '</p>' : '') + absBlock(it, rIdx, true) + linksHTML(it) +
    '<h3>Mes notes</h3><div id="rNotes"></div>';
  drawReaderNotes(it);
  $('#rBody').scrollTop = 0;
  queueTitles([it.title]);
  const d = $('#rBody details');
  if (d && absLang !== 'en') showAbstract(d, it, absLang);
}
function drawReaderNotes(it) {
  const fav = favs.get(keyOf(it));
  const st = fav ? (fav.st || '') : '';
  $('#rNotes').innerHTML = '<div class="seg" id="rSt" role="tablist" aria-label="Statut">' +
    ['todo', 'again', 'done'].map(k => '<button role="tab" data-st="' + k + '" aria-selected="' + (st === k) + '">' + ST_LABEL[k] + '</button>').join('') +
    '</div><textarea id="rNote" placeholder="Points clés, idées pour le service…" aria-label="Note personnelle">' + esc((fav && fav.note) || '') + '</textarea>' +
    '<p class="hint">Écrire une note ou choisir un statut ajoute l’article à « À lire ». Touchez à nouveau un statut pour le retirer.</p>';
  let nT;
  $('#rNote').addEventListener('input', e => {
    clearTimeout(nT);
    nT = setTimeout(() => { const f = ensureFav(it); f.note = e.target.value; saveFavs(); updateStars(it); }, 400);
  });
  $('#rSt').addEventListener('click', e => {
    const b = e.target.closest('button[data-st]');
    if (!b) return;
    const f = ensureFav(it);
    f.st = f.st === b.dataset.st ? '' : b.dataset.st;   // recliquer retire le statut
    saveFavs();
    $('#rSt').querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x.dataset.st === f.st));
    updateStars(it);
  });
}
const rGo = d => { const n = rIdx + d; if (n >= 0 && n < shown.length) { rIdx = n; drawReader(); } };
$('#rClose').addEventListener('click', closeReader);
$('#rPrev').addEventListener('click', () => rGo(-1));
$('#rNext').addEventListener('click', () => rGo(1));
let tx = null, ty = 0;
$('#rBody').addEventListener('touchstart', e => { if (e.target.closest('textarea')) { tx = null; return; } tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
$('#rBody').addEventListener('touchend', e => {
  if (tx == null) return;
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
  if (Math.abs(dx) > 70 && Math.abs(dy) < 50) rGo(dx < 0 ? 1 : -1);
  tx = null;
}, { passive: true });
document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  const sheet = document.querySelector('.sheet:not([hidden])');
  if (e.key === 'Escape' && sheet) { closeSheet(sheet); return; }
  if (!readerOpen()) return;
  if (e.key === 'Escape') closeReader();
  if (e.key === 'ArrowRight') rGo(1);
  if (e.key === 'ArrowLeft') rGo(-1);
});

/* ---------- Panneaux ---------- */
function openSheet(sel) { $(sel).hidden = false; document.body.style.overflow = 'hidden'; }
function closeSheet(el) {
  el.hidden = true;
  if (!readerOpen()) document.body.style.overflow = '';
  if (el.id === 'settings') { state.reg = null; state.regMsg = null; render(); loadBrief(false); }
}
document.querySelectorAll('.sheet').forEach(sh => sh.addEventListener('click', e => {
  if (e.target === sh || e.target.closest('[data-close]')) closeSheet(sh);
}));

/* ---------- Réglages ---------- */
function drawKw() {
  $('#kwList').innerHTML = cfg.keywords.length
    ? cfg.keywords.map((k, i) => '<button data-i="' + i + '" aria-label="Retirer ' + esc(k) + '">' + esc(k) + ' ✕</button>').join('')
    : '<span class="hint">Aucun mot-clé pour l’instant.</span>';
}
function openSettings() {
  drawKw(); drawSpecSettings(); drawSelSettings();
  $('#ncbiKey').value = cfg.ncbiKey; $('#srvUrl').value = cfg.server; $('#srvToken').value = cfg.token; $('#syncCode').value = cfg.syncCode;
  $('#srvState').textContent = 'Connecté au serveur DOSE : point du jour, réglementation, IA et notifications actifs, rien à configurer.' +
    (cfg.token ? ' (Mode administrateur.)' : '');
  refreshPushState();
  openSheet('#settings');
}
$('#openSettings').addEventListener('click', openSettings);
function keywordsChanged() {
  saveCfg(); drawKw(); syncSoon();
  if (hasServer() && cfg.token) api('/keywords', { method: 'POST', body: { keywords: cfg.keywords } }).catch(() => {});
  resubscribe();
}
$('#kwForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#kwInput').value.trim();
  if (v && !cfg.keywords.some(k => norm(k) === norm(v))) { cfg.keywords.push(v); keywordsChanged(); }
  $('#kwInput').value = '';
});
$('#kwList').addEventListener('click', e => {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  cfg.keywords.splice(+b.dataset.i, 1); keywordsChanged();
});
[['#ncbiKey', 'ncbiKey'], ['#srvUrl', 'server'], ['#srvToken', 'token'], ['#syncCode', 'syncCode']].forEach(([sel, k]) =>
  $(sel).addEventListener('change', e => { cfg[k] = e.target.value.trim().replace(/\/+$/, ''); if (k === 'server' && !cfg.server) cfg.server = DEFAULT_SERVER; saveCfg(); if (k === 'server') swConfig(); }));
$('#srvTest').addEventListener('click', async () => {
  cfg.server = $('#srvUrl').value.trim().replace(/\/+$/, '') || DEFAULT_SERVER; cfg.token = $('#srvToken').value.trim(); saveCfg();
  if (!/^https:\/\/[^\s/]+/.test(cfg.server)) { $('#srvState').textContent = 'L’adresse du serveur doit commencer par https://'; return; }
  $('#srvState').textContent = 'Test en cours…';
  try {
    if (!cfg.token) { await api('/brief'); $('#srvState').textContent = 'Connecté au serveur DOSE : point du jour, réglementation, IA et notifications actifs.'; swConfig(); return; }
    const d = await api('/status');
    const f = (ok, l) => (ok ? '✓ ' : '✗ ') + l;
    $('#srvState').textContent = 'Connecté. ' + [f(d.legifrance, 'Légifrance'), f(d.rss, 'flux des sociétés savantes'), f(d.ai, 'L’essentiel (IA)'),
      f(d.push, 'notifications'), f(d.kv, 'stockage')].join(' · ') +
      (d.tokenWeak ? ' ⚠️ Code d’accès trop court : choisissez-en un d’au moins 16 caractères.' : '');
    swConfig();
  } catch (err) { $('#srvState').textContent = 'Échec : ' + err.message; }
});

/* ---------- Serveur ---------- */
async function api(path, opts) {
  opts = opts || {};
  if (!hasServer()) throw new Error('serveur non configuré (réglages)');
  let r;
  try {
    r = await fetch(cfg.server + path, {
      method: opts.method || 'GET',
      headers: Object.assign(cfg.token ? { 'X-App-Token': cfg.token } : {}, opts.body ? { 'Content-Type': 'application/json' } : {}),
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
  } catch (e) { throw new Error('serveur injoignable'); }
  let d = null;
  try { d = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error((d && d.error) || 'erreur ' + r.status);
  return d;
}
async function swConfig() {
  try { const c = await caches.open('veille-cfg'); await c.put('/__cfg', new Response(JSON.stringify({ server: cfg.server }))); } catch (e) {}
}

/* ---------- L'essentiel (synthèse IA) ---------- */
const aiCache = new Map(store.get('veille:ai', []));
async function aiSummary(it) {
  const k = keyOf(it);
  if (aiCache.has(k)) return aiCache.get(k);
  const d = await api('/resume', { method: 'POST', body: {
    title: it.title, journal: it.journal, abstract: it.abs.map(p => (p.label ? p.label + ': ' : '') + p.text).join('\n') } });
  if (!d || !d.summary) throw new Error('réponse vide');
  aiCache.set(k, d.summary);
  store.set('veille:ai', [...aiCache].slice(-300));
  return d.summary;
}

/* ---------- Réglementation ---------- */
async function loadReg(force) {
  const key = 'veille:reg3:' + state.days;
  const c = store.get(key, null);
  if (!force && c && Date.now() - c.t < 3 * 36e5) { state.reg = c.items; state.regLatest = c.latest || []; state.regAt = c.t; state.regErr = c.errors || []; render(); return; }
  $('#count').textContent = '–';
  $('#list').innerHTML = '<div class="state"><div class="spin"></div><strong>Recherche en cours</strong>Journal officiel et sociétés savantes…</div>';
  try {
    const d = await api('/reglementation?days=' + state.days);
    state.reg = d.items || []; state.regLatest = d.latest || []; state.regAt = Date.now(); state.regErr = d.errors || []; state.regMsg = null;
    store.set(key, { t: state.regAt, items: state.reg, latest: state.regLatest, errors: state.regErr });
  } catch (e) {
    if (c) { state.reg = c.items; state.regLatest = c.latest || []; state.regAt = c.t; state.regErr = ['connexion impossible, dernière version enregistrée']; }
    else { state.reg = null; state.regMsg = e.message; }
  }
  render();
}
const NATURE = { DECRET: 'Décret', ARRETE: 'Arrêté', LOI: 'Loi', ORDONNANCE: 'Ordonnance', CIRCULAIRE: 'Circulaire', AVIS: 'Avis',
  DECISION: 'Décision', INSTRUCTION: 'Instruction', DELIBERATION: 'Délibération', RAPPORT: 'Rapport' };
const natureOf = n => NATURE[String(n || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')] || n;
function renderReg() {
  updateRange();
  $('#newcount').textContent = '';
  $('#countLabel').textContent = 'textes';
  if (!hasServer()) {
    $('#count').textContent = '–'; $('#updated').textContent = '';
    $('#list').innerHTML = '<div class="state"><strong>Serveur non configuré</strong>La réglementation (Journal officiel, SFAR…) passe par votre serveur de veille.<br><br>' +
      '<button class="refresh" data-open-settings>Ouvrir les réglages</button></div>';
    return;
  }
  if (!state.reg) {
    if (state.regMsg) {
      $('#count').textContent = '–';
      $('#list').innerHTML = '<div class="state"><strong>Réglementation indisponible</strong>' + esc(state.regMsg) + '</div>';
    } else loadReg(false);
    return;
  }
  const q = norm(state.q.trim());
  const hit = r => !q || q.split(/\s+/).every(w => norm(r.title + ' ' + (r.summary || '') + ' ' + r.source + ' ' + (r.nature || '')).includes(w));
  const items = state.reg.filter(hit);
  const older = (state.regLatest || []).filter(hit);
  $('#count').textContent = items.length;
  $('#countLabel').textContent = (items.length > 1 ? 'textes' : 'texte') + ' sur la période';
  $('#updated').textContent = state.regAt ? 'Mis à jour à ' + new Date(state.regAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  $('#srcStatus').textContent = state.regErr && state.regErr.length ? 'Réglementation : ' + state.regErr.join(' ; ') + '.' : '';
  const card = (r, old) => {
    const date = r.date ? new Date(r.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const url = /^https?:\/\//.test(r.url || '') ? r.url : '';
    return '<article class="reg' + (old ? ' old' : '') + '"><div class="meta"><span class="srcb">' + esc(r.source) + '</span>' +
      (r.nature ? '<span class="tp">' + esc(natureOf(r.nature)) + '</span>' : '') + '<span>' + date + '</span></div>' +
      '<h2 class="serif">' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">' + esc(r.title) + '</a>' : esc(r.title)) + '</h2>' +
      (r.summary ? '<p class="sum">' + esc(r.summary) + '</p>' : '') +
      (url ? '<div class="links"><a href="' + esc(url) + '" target="_blank" rel="noopener">Lire le texte</a></div>' : '') + '</article>';
  };
  let html = items.map(r => card(r, false)).join('');
  if (!items.length) html += '<div class="regnote">' + (q ? 'Aucun texte de la période ne correspond à cette recherche.' : 'Rien de nouveau sur cette période.') + '</div>';
  if (older.length) html += '<h3 class="reghead">Dernières parutions</h3><p class="regsub">Publiées avant la période affichée, pour garder le fil.</p>' + older.map(r => card(r, true)).join('');
  if (!html.includes('<article')) html += '<div class="state"><strong>Aucun texte</strong>' + (q ? 'Aucun résultat pour cette recherche.' : 'Aucune source n’a encore publié de texte.') + '</div>';
  $('#list').innerHTML = html;
}

/* ---------- Notifications ---------- */
const b64u = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function refreshPushState() {
  const el = $('#pushState');
  if (!pushSupported()) { el.textContent = 'Indisponible ici. Sur iPhone : installez l’app sur l’écran d’accueil (Partager → Sur l’écran d’accueil), puis ouvrez-la depuis l’icône.'; return; }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && await reg.pushManager.getSubscription();
    el.textContent = sub ? 'Activées sur cet appareil.' : 'Désactivées sur cet appareil.';
  } catch (e) { el.textContent = ''; }
}
$('#pushOn').addEventListener('click', async () => {
  const el = $('#pushState');
  try {
    if (!pushSupported()) { refreshPushState(); return; }
    if (!hasServer()) throw new Error('configurez d’abord le serveur');
    if (await Notification.requestPermission() !== 'granted') throw new Error('autorisation refusée (Réglages iOS → Notifications)');
    const reg = await navigator.serviceWorker.ready;
    const { publicKey } = await api('/vapid');
    if (!publicKey) throw new Error('clés VAPID absentes sur le serveur');
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(publicKey) });
    await api('/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), keywords: cfg.keywords } });
    await swConfig();
    el.textContent = 'Activées. Premier message demain matin' + (cfg.keywords.length ? ', avec vos mots-clés.' : '.');
  } catch (e) { el.textContent = 'Échec : ' + e.message; }
});
// Mots-clés personnels : l'abonnement aux notifications suit la liste de l'appareil.
async function resubscribe() {
  try {
    if (!pushSupported() || !hasServer()) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && await reg.pushManager.getSubscription();
    if (sub) await api('/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), keywords: cfg.keywords } });
  } catch (e) {}
}
$('#pushOff').addEventListener('click', async () => {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && await reg.pushManager.getSubscription();
    if (sub) {
      if (hasServer()) await api('/subscribe', { method: 'DELETE', body: { endpoint: sub.endpoint } }).catch(() => {});
      await sub.unsubscribe();
    }
  } catch (e) {}
  refreshPushState();
});

/* ---------- Synchronisation ---------- */
let syncT;
function syncSoon() {
  store.set('veille:localAt', Date.now());
  if (!hasServer() || !cfg.syncCode) return;
  clearTimeout(syncT);
  syncT = setTimeout(() => syncPush().catch(() => {}), 1500);
}
const favsArray = () => [...favs.values()].map(({ _topics, _kind, _lv, _n, _kw, _pv, ...it }) => it);
async function syncPush() {
  const at = store.get('veille:localAt', Date.now());
  await api('/sync/' + encodeURIComponent(cfg.syncCode), { method: 'PUT', body: { at, favs: favsArray(), keywords: cfg.keywords } });
}
async function syncPull() {
  const d = await api('/sync/' + encodeURIComponent(cfg.syncCode));
  if (d && d.at && d.at > store.get('veille:localAt', 0)) {
    favs.clear(); (d.favs || []).forEach(it => favs.set(keyOf(it), it));
    store.set('veille:favs', d.favs || []);
    cfg.keywords = d.keywords || []; saveCfg();
    store.set('veille:localAt', d.at);
    return true;
  }
  return false;
}
async function syncNow() {
  if (!hasServer() || !cfg.syncCode) throw new Error('serveur et code de synchronisation requis');
  const pulled = await syncPull();
  if (!pulled) await syncPush();
  return pulled;
}
$('#syncNew').addEventListener('click', () => {
  const a = new Uint8Array(12); crypto.getRandomValues(a);
  cfg.syncCode = [...a].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('').replace(/(.{4})(?!$)/g, '$1-');
  $('#syncCode').value = cfg.syncCode; saveCfg();
  $('#syncState').textContent = 'Nouveau code créé : recopiez-le sur vos autres appareils.';
});
$('#syncNow').addEventListener('click', async () => {
  cfg.syncCode = $('#syncCode').value.trim(); saveCfg();
  $('#syncState').textContent = 'Synchronisation…';
  try {
    const pulled = await syncNow();
    $('#syncState').textContent = pulled ? 'Données récupérées depuis le serveur (' + favs.size + ' articles).' : 'Données envoyées au serveur (' + favs.size + ' articles).';
    drawKw();
  } catch (e) { $('#syncState').textContent = 'Échec : ' + e.message; }
});

/* ---------- Export ---------- */
$('#exportBtn').addEventListener('click', () => {
  $('#exportInfo').textContent = shown.length + (shown.length > 1 ? ' articles' : ' article') + ' (selon les filtres affichés).';
  openSheet('#exportSheet');
});
const frTitle = it => trCache.get(hash(it.title.trim())) || '';
function exportText() {
  return 'DOSE · Veille d’Anesthésie, à lire (' + new Date().toLocaleDateString('fr-FR') + ')\n\n' + shown.map(it => {
    const f = favs.get(keyOf(it)) || {};
    return '• ' + it.title + (frTitle(it) ? '\n  ' + frTitle(it) : '') + '\n  ' + it.journal + ', ' +
      new Date(it.ts).toLocaleDateString('fr-FR') + (linkOf(it) ? '\n  ' + linkOf(it) : '') + (f.note ? '\n  Note : ' + f.note : '');
  }).join('\n\n');
}
function exportRIS() {
  return shown.map(it => {
    const f = favs.get(keyOf(it)) || {}, d = new Date(it.ts);
    const L = [['TY', it.preprint ? 'UNPB' : 'JOUR'], ['TI', it.title]].concat(
      it.authors.map(a => ['AU', a]), [['T2', it.journal], ['PY', String(d.getFullYear())],
      ['DA', d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0')]],
      it.doi ? [['DO', it.doi]] : [], linkOf(it) ? [['UR', linkOf(it)]] : [], it.pmid ? [['AN', 'PMID:' + it.pmid]] : [],
      it.abs.length ? [['AB', it.abs.map(p => (p.label ? p.label + ': ' : '') + p.text).join(' ')]] : [],
      frTitle(it) ? [['N1', 'Titre FR : ' + frTitle(it)]] : [], f.note ? [['N1', f.note.replace(/\n/g, ' ')]] : [], [['ER', '']]);
    return L.map(([k, v]) => k + '  - ' + String(v).replace(/[\r\n]+/g, ' ')).join('\r\n');
  }).join('\r\n\r\n') + '\r\n';
}
function exportPrint() {
  $('#print').innerHTML = '<h1>DOSE · Veille d’Anesthésie : à lire</h1><p class="pm">' + new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) +
    ' · ' + shown.length + ' articles</p>' + shown.map(it => {
      const f = favs.get(keyOf(it)) || {};
      return '<article><p class="pm">' + esc(it.journal) + ' · ' + new Date(it.ts).toLocaleDateString('fr-FR') + (it._lv ? ' · ' + it._lv.l : '') +
        (it._n ? ' · n = ' + fmtN(it._n) : '') + '</p><h2>' + esc(it.title) + '</h2>' + (frTitle(it) ? '<p class="pfr">' + esc(frTitle(it)) + '</p>' : '') +
        '<p class="pm">' + esc(it.authors.slice(0, 6).join(', ')) + (it.authors.length > 6 ? ' et al.' : '') + '</p>' +
        (f.note ? '<p><b>Note :</b> ' + esc(f.note) + '</p>' : '') + (linkOf(it) ? '<p class="pm">' + esc(linkOf(it)) + '</p>' : '') + '</article>';
    }).join('');
  closeSheet($('#exportSheet'));
  setTimeout(() => window.print(), 100);
}
async function shareFile(name, type, content) {
  const file = new File([content], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
$('#exportSheet').addEventListener('click', async e => {
  const b = e.target.closest('[data-exp]');
  if (!b) return;
  if (!shown.length) { toast('Rien à exporter'); return; }
  const kind = b.dataset.exp;
  if (kind === 'pdf') { exportPrint(); return; }
  if (kind === 'ris') { await shareFile('veille-anesthesie.ris', 'application/x-research-info-systems', exportRIS()); return; }
  const text = exportText();
  if (navigator.share) { try { await navigator.share({ title: 'DOSE · Veille d’Anesthésie', text }); } catch (err) {} }
  else { try { await navigator.clipboard.writeText(text); toast('Liste copiée'); } catch (err) { toast('Copie impossible'); } }
});

/* ---------- Le point du jour ---------- */
const parisDay = () => { try { return new Date().toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' }); } catch (e) { return iso(new Date()); } };
function drawBrief(b, msg) {
  const body = $('#briefBody');
  $('#briefDate').textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  if (!hasServer()) {
    body.innerHTML = '<p>Chaque matin, une synthèse de quelques lignes des dernières études, recommandations et avancées, et de ce qu’elles peuvent changer pour nous au bloc.</p>' +
      '<p class="disc">Rédigée par IA via votre serveur de veille.</p><button class="refresh" data-open-settings>Configurer le serveur</button>';
    return;
  }
  if (msg) { body.innerHTML = '<p class="disc" style="font-size:14px">' + esc(msg) + '</p>'; return; }
  if (!b) { body.innerHTML = '<div class="bline" style="width:96%"></div><div class="bline" style="width:88%"></div><div class="bline" style="width:70%"></div>'; return; }
  const byN = Object.fromEntries((b.refs || []).map(r => [r.n, r]));
  const cite = t => esc(t).replace(/\[(\d+)\]/g, (m, n) => byN[n] && /^https?:/.test(byN[n].url || '')
    ? '<sup><a href="' + esc(byN[n].url) + '" target="_blank" rel="noopener" aria-label="Source ' + n + '">' + n + '</a></sup>' : '');
  body.innerHTML = '<p>' + cite(b.resume) + '</p>' +
    (b.bloc ? '<p class="bloc"><b>Au bloc</b>' + cite(b.bloc) + '</p>' : '') +
    ((b.refs || []).length ? '<details><summary>Sources (' + b.refs.length + ')</summary><ol>' + b.refs.map(r =>
      '<li value="' + r.n + '">' + (/^https?:/.test(r.url || '') ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a>' : esc(r.title)) +
      ' · ' + esc(r.journal || '') + (r.label ? ' · ' + esc(r.label) : '') + '</li>').join('') + '</ol></details>' : '') +
    '<p class="disc">Synthèse rédigée par IA à partir des résumés : vérifiez les sources avant de changer une pratique.</p>';
}
async function loadBrief(force) {
  if (!hasServer()) { drawBrief(null); return; }
  const c = store.get('veille:brief', null), today = parisDay();
  if (!force && c && c.date === today) { drawBrief(c); return; }
  drawBrief(c && c.date === today ? c : null);
  try {
    const b = await api('/brief');
    store.set('veille:brief', b);
    drawBrief(b);
  } catch (e) {
    if (c) drawBrief(c);
    else drawBrief(null, 'Point du jour indisponible : ' + e.message + '.');
  }
}
$('#brief').addEventListener('click', handleAct);
// Point du jour repliable : l'état est mémorisé pour la journée (il se rouvre le lendemain).
function setBriefFold(folded) {
  $('#brief').classList.toggle('folded', folded);
  $('#briefToggle').setAttribute('aria-expanded', String(!folded));
  $('#briefToggle').setAttribute('aria-label', folded ? 'Afficher le point du jour' : 'Replier le point du jour');
}
setBriefFold(store.get('veille:briefFold', '') === parisDay());
$('#briefToggle').addEventListener('click', () => {
  const folded = !$('#brief').classList.contains('folded');
  setBriefFold(folded);
  store.set('veille:briefFold', folded ? parisDay() : '');
});
loadBrief(false);

/* ---------- Rangées défilantes : flèches, fondus, molette et glisser à la souris ---------- */
const CHEV = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') +
  '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const scrollers = [];
function updateScroller(sc) {
  const r = sc.querySelector('.row');
  const max = r.scrollWidth - r.clientWidth;
  sc.classList.toggle('can-l', r.scrollLeft > 2);
  sc.classList.toggle('can-r', max > 2 && r.scrollLeft < max - 2);
}
function updateScrollers() { scrollers.forEach(updateScroller); }
function enhanceRow(row) {
  const sc = document.createElement('div');
  sc.className = 'scroller';
  row.parentNode.insertBefore(sc, row);
  sc.appendChild(row);
  [-1, 1].forEach(d => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sbtn ' + (d < 0 ? 'l' : 'r');
    b.setAttribute('aria-label', d < 0 ? 'Défiler vers la gauche' : 'Défiler vers la droite');
    b.innerHTML = CHEV(d);
    b.addEventListener('click', () => row.scrollBy({ left: d * Math.max(120, row.clientWidth * 0.7), behavior: 'smooth' }));
    sc.appendChild(b);
  });
  row.addEventListener('scroll', () => updateScroller(sc), { passive: true });
  // Molette verticale → défilement horizontal, seulement si la rangée peut encore défiler dans ce sens.
  row.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const max = row.scrollWidth - row.clientWidth;
    if (max <= 2 || (e.deltaY < 0 && row.scrollLeft <= 0) || (e.deltaY > 0 && row.scrollLeft >= max - 1)) return;
    e.preventDefault();
    row.style.scrollBehavior = 'auto'; row.scrollLeft += e.deltaY; row.style.scrollBehavior = '';
  }, { passive: false });
  // Glisser à la souris (ordinateur) ; le doigt garde le défilement natif.
  let sx = 0, sl = 0, drag = false, moved = false;
  row.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; drag = true; moved = false; sx = e.clientX; sl = row.scrollLeft; });
  window.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - sx;
    if (!moved && Math.abs(dx) > 6) { moved = true; row.classList.add('dragging'); }
    if (moved) row.scrollLeft = sl - dx;
  });
  window.addEventListener('pointerup', () => {
    if (!drag) return;
    drag = false;
    if (moved) { row.dataset.dragged = '1'; setTimeout(() => { row.classList.remove('dragging'); delete row.dataset.dragged; }, 50); }
  });
  // Un glisser ne doit pas déclencher le bouton sous la souris.
  row.addEventListener('click', ev => { if (row.dataset.dragged) { ev.stopPropagation(); ev.preventDefault(); } }, { capture: true });
  scrollers.push(sc);
  updateScroller(sc);
}
['#periods', '#sources', '#types', '#tabs'].forEach(sel => enhanceRow($(sel)));
window.addEventListener('resize', updateScrollers);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(updateScrollers);

/* ---------- Puces de navigation : haut, article précédent/suivant, bas ---------- */
const navpad = $('#navpad');
const navArticles = () => [...document.querySelectorAll('#list article')];
function navOffset() {
  const tb = document.querySelector('.tabsbar');
  return (tb && tb.offsetParent !== null ? tb.getBoundingClientRect().height : 0) + 12;
}
function updateNav() {
  const y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
  const overlay = readerOpen() || !!document.querySelector('.sheet:not([hidden])');
  const long = max > 600, arts = navArticles().length > 1;
  navpad.classList.toggle('on', !overlay && long && y > 150);
  navpad.querySelector('[data-nav="top"]').hidden = y < 300;
  navpad.querySelector('[data-nav="prev"]').hidden = !arts || y < 300;
  navpad.querySelector('[data-nav="next"]').hidden = !arts || y > max - 150;
  navpad.querySelector('[data-nav="bottom"]').hidden = y > max - 150;
}
const goTo = top => window.scrollTo({ top: Math.max(0, top), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
navpad.addEventListener('click', e => {
  const b = e.target.closest('[data-nav]');
  if (!b) return;
  const off = navOffset(), y = window.scrollY, nav = b.dataset.nav;
  if (nav === 'top') goTo(0);
  else if (nav === 'bottom') goTo(document.documentElement.scrollHeight);
  else {
    const arts = navArticles().map(a => a.getBoundingClientRect().top);
    const t = nav === 'next' ? arts.find(top => top > off + 4) : arts.filter(top => top < off - 4).pop();
    if (t != null) goTo(y + t - off); else goTo(nav === 'next' ? document.documentElement.scrollHeight : 0);
  }
});
let navRaf = 0;
window.addEventListener('scroll', () => { if (!navRaf) navRaf = requestAnimationFrame(() => { navRaf = 0; updateNav(); }); }, { passive: true });
window.addEventListener('resize', updateNav);
new MutationObserver(updateNav).observe($('#list'), { childList: true });
const overlayWatch = new MutationObserver(updateNav);
[$('#reader')].concat([...document.querySelectorAll('.sheet')]).forEach(el => overlayWatch.observe(el, { attributes: true, attributeFilter: ['hidden'] }));
updateNav();

/* ---------- Morphée : assistant IA d'anesthésie-réanimation ---------- */
const chatMsgs = store.get('veille:chat', []);
let chatCtx = null, chatBusy = false;
const SUGG = ['Dose de rocuronium pour une ISR chez un patient obèse ?', 'Prophylaxie des NVPO chez une patiente à haut risque : que ferais-tu ?',
  'Hypotension post-induction réfractaire à l’éphédrine : conduite à tenir ?', 'Sugammadex : quelle dose selon le TOF ?'];
// Mise en forme légère et sûre : le texte est échappé avant d'ajouter gras, listes et paragraphes.
function mdLite(t) {
  const lines = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>').split('\n');
  let html = '', list = false;
  lines.forEach(l => {
    const m = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (m) { if (!list) { html += '<ul>'; list = true; } html += '<li>' + m[1] + '</li>'; }
    else { if (list) { html += '</ul>'; list = false; } if (l.trim()) html += '<p>' + l + '</p>'; }
  });
  return html + (list ? '</ul>' : '');
}
function drawChat() {
  $('#chatCtx').innerHTML = chatCtx ? '<div class="ctxchip"><span>📄 À propos de : ' + esc(chatCtx.title) + '</span><button type="button" data-ctxoff aria-label="Ne plus joindre cet article">×</button></div>' : '';
  const log = $('#chatLog');
  if (!chatMsgs.length && !chatBusy) {
    log.innerHTML = '<div class="msg a"><p>Bonjour, je suis <b>Morphée</b>, votre assistant d’anesthésie-réanimation. Posez-moi vos questions de collègue à collègue : doses, protocoles, conduites à tenir, ce que je ferais à votre place.</p></div>' +
      '<div class="sugg">' + SUGG.map(q => '<button type="button" data-sugg="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div>';
  } else {
    log.innerHTML = chatMsgs.map(m => m.role === 'user' ? '<div class="msg u">' + esc(m.content).replace(/\n/g, '<br>') + '</div>'
      : m.role === 'err' ? '<div class="msg err">' + esc(m.content) + '</div>' : '<div class="msg a">' + mdLite(m.content) + '</div>').join('') +
      (chatBusy ? '<div class="msg a wait"><span class="dots">Morphée réfléchit</span></div>' : '');
  }
  log.scrollTop = log.scrollHeight;
  $('#chatForm .send').disabled = chatBusy;
}
function openChat() {
  const it = readerOpen() ? shown[rIdx] : null;
  chatCtx = it ? { title: it.title, journal: it.journal, abstract: it.abs.map(p => (p.label ? p.label + ': ' : '') + p.text).join('\n').slice(0, 6000) } : null;
  openSheet('#chat');
  drawChat();
  if (matchMedia('(hover: hover)').matches) $('#chatIn').focus();
}
async function sendChat(text) {
  text = (text || '').trim();
  if (!text || chatBusy) return;
  track('chat');
  chatMsgs.push({ role: 'user', content: text.slice(0, 4000) });
  if (!hasServer()) {
    chatMsgs.push({ role: 'err', content: 'Morphée passe par votre serveur de veille : configurez-le dans les réglages (roue dentée).' });
    drawChat(); return;
  }
  chatBusy = true; drawChat();
  try {
    const d = await api('/chat', { method: 'POST', body: { messages: chatMsgs.filter(m => m.role !== 'err').slice(-12), context: chatCtx } });
    chatMsgs.push({ role: 'assistant', content: String(d.reply || '').trim() || '(réponse vide)' });
  } catch (e) {
    chatMsgs.push({ role: 'err', content: 'Morphée ne peut pas répondre : ' + e.message + '.' });
  }
  chatBusy = false;
  store.set('veille:chat', chatMsgs.slice(-40));
  drawChat();
}
$('#robotBtn').addEventListener('click', openChat);
// Avertissement : depuis le pied de page et depuis la fenêtre de Morphée.
document.addEventListener('click', e => {
  if (!e.target.closest('[data-open-legal]') || e.target.closest('#list, #rBody, #brief')) return;
  const open = document.querySelector('.sheet:not([hidden])');
  if (open && open.id !== 'legal') open.hidden = true;
  openSheet('#legal');
});
$('#chatForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#chatIn').value; $('#chatIn').value = ''; sendChat(v); });
$('#chatIn').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && matchMedia('(hover: hover)').matches) { e.preventDefault(); $('#chatForm').requestSubmit(); }
});
$('#chat').addEventListener('click', e => {
  const s = e.target.closest('[data-sugg]');
  if (s) { sendChat(s.dataset.sugg); return; }
  if (e.target.closest('[data-ctxoff]')) { chatCtx = null; drawChat(); }
});
$('#chatNew').addEventListener('click', () => { chatMsgs.length = 0; store.set('veille:chat', []); drawChat(); });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').then(swConfig).catch(() => {});
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const bc = store.get('veille:brief', null);
  if (hasServer() && (!bc || bc.date !== parisDay())) loadBrief(false);
  if (state.view === 'reg') return;
  if (!state.fetchedAt || Date.now() - state.fetchedAt > 6 * 36e5) load(false);
});
if (hasServer() && cfg.syncCode) syncNow().then(changed => { if (changed) render(); }).catch(() => {});

updateRange();
load(false);
swConfig();

/* ---------- Statistiques de fréquentation anonymes ----------
   Envoyées au serveur DOSE uniquement (aucun service tiers) : identifiant aléatoire d'appareil (renouvelé après 13 mois),
   durée de la visite (temps où l'app est à l'écran), fonctions utilisées (compteurs), type d'écran.
   L'adresse IP est tronquée et la ville déduite par le serveur. Refus possible dans les réglages. */
const ST = (() => {
  const rid = () => { const b = crypto.getRandomValues(new Uint8Array(12)); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  let dev = store.get('veille:did', null);
  if (!dev || !dev.id || Date.now() - (dev.at || 0) > 395 * 864e5) { dev = { id: rid(), at: Date.now() }; store.set('veille:did', dev); }
  return { sid: rid(), did: dev.id, acts: {}, active: 0, since: document.visibilityState === 'visible' ? Date.now() : 0, last: 0 };
})();
function track(k) { if (cfg.noStats) return; ST.acts[k] = (ST.acts[k] || 0) + 1; }
function statSend(force) {
  if (cfg.noStats || !hasServer()) return;
  const now = Date.now();
  if (!force && now - ST.last < 60000) return;
  ST.last = now;
  const dur = Math.round((ST.active + (ST.since ? now - ST.since : 0)) / 1000);
  const body = JSON.stringify({ sid: ST.sid, did: ST.did, dur, acts: ST.acts, w: innerWidth,
    standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true });
  try {
    const blob = new Blob([body], { type: 'text/plain' });
    if (!(navigator.sendBeacon && navigator.sendBeacon(cfg.server + '/stats', blob)))
      fetch(cfg.server + '/stats', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {});
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (ST.since) { ST.active += Date.now() - ST.since; ST.since = 0; } statSend(true); }
  else { ST.since = Date.now(); }
});
addEventListener('pagehide', () => statSend(true));
setInterval(() => { if (document.visibilityState === 'visible') statSend(false); }, 60000);
setTimeout(() => statSend(true), 4000);
// Ce que l'on compte (jamais le contenu : ni recherches, ni questions, ni articles)
document.addEventListener('click', e => {
  const a = e.target.closest('a[target="_blank"]'); if (a) { track('act:link'); return; }
  const b = e.target.closest('[data-act]'); if (b) { const k = b.dataset.act; track('act:' + (k === 'read' ? 'open' : k)); return; }
  if (e.target.closest('[data-sel]')) track('more');
  if (e.target.closest('#exportBtn')) track('export');
  if (e.target.closest('#briefToggle')) track('brief');
}, true);
$('#q').addEventListener('change', () => track('search'));
$('#statsOpt').checked = !cfg.noStats;
$('#statsOpt').addEventListener('change', e => { cfg.noStats = !e.target.checked; saveCfg(); });
