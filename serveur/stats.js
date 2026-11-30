/* =====================================================================
   Statistiques de fréquentation anonymes (base D1 « dose-stats », liaison « DB », hébergée dans l'UE)
   ---------------------------------------------------------------------
   Conçues pour l'exemption de consentement de la CNIL (mesure d'audience) :
   - finalité unique : mesurer l'usage de l'app DOSE, consultable par l'administrateur seul ;
   - identifiant d'appareil aléatoire (aucun lien avec l'identité), renouvelé au bout de 13 mois ;
   - adresse IP tronquée (IPv4 : dernier octet masqué ; IPv6 : 3 premiers groupes) ;
   - localisation approximative fournie par Cloudflare (ville, région, pays) ;
   - conservation 13 mois, puis effacement automatique ;
   - information des utilisateurs dans l'avertissement de l'app.
   ===================================================================== */
const RETENTION_DAYS = 395;
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS visits (sid TEXT PRIMARY KEY, did TEXT NOT NULL, day TEXT NOT NULL, started INTEGER NOT NULL,
    updated INTEGER NOT NULL, dur INTEGER NOT NULL DEFAULT 0, acts TEXT, city TEXT, region TEXT, country TEXT, ip TEXT,
    device TEXT, os TEXT, browser TEXT, standalone INTEGER DEFAULT 0, width INTEGER)`,
  'CREATE INDEX IF NOT EXISTS visits_day ON visits(day)',
  'CREATE INDEX IF NOT EXISTS visits_did ON visits(did)'
];
let schemaReady = false;
async function ensure(db) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map(q => db.prepare(q)));
  schemaReady = true;
}
export function truncIp(ip) {
  ip = String(ip || '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return ip.replace(/\.\d+$/, '.x');
  if (ip.includes(':')) return ip.split(':').slice(0, 3).join(':') + '::x';
  return '';
}
export function parseUA(ua) {
  ua = String(ua || '');
  const device = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android' : 'Tablette Android')
    : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'PC Windows' : /Linux|CrOS/.test(ua) ? 'Ordinateur' : 'Autre';
  const os = /iPhone OS (\d+)|iPad.*OS (\d+)/.test(ua) ? 'iOS ' + (RegExp.$1 || RegExp.$2) : /Android (\d+)/.test(ua) ? 'Android ' + RegExp.$1
    : /Mac OS X/.test(ua) ? 'macOS' : /Windows NT/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : '—';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome'
    : /Safari\//.test(ua) ? 'Safari' : '—';
  return { device, os, browser };
}
const ID = /^[A-Za-z0-9_-]{8,40}$/;
const cleanCounts = o => {
  const out = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o).slice(0, 40)) {
    if (/^[a-z][a-z0-9:_-]{0,40}$/i.test(k) && Number.isFinite(+v) && +v > 0) out[k] = Math.min(10000, Math.floor(+v));
  }
  return out;
};
const parisDay = t => new Date(t).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });

/* Réception d'un relevé de visite (envoyé par l'app au plus toutes les minutes et à la fermeture) */
export async function record(env, req) {
  if (!env.DB) return { ok: false };
  const raw = await req.text();
  if (raw.length > 6000) return { ok: false };
  let b; try { b = JSON.parse(raw); } catch (e) { return { ok: false }; }
  if (!ID.test(b.sid || '') || !ID.test(b.did || '')) return { ok: false };
  await ensure(env.DB);
  const now = Date.now(), cf = req.cf || {};
  const ua = parseUA(req.headers.get('User-Agent'));
  const dur = Math.max(0, Math.min(86400, Math.floor(+b.dur || 0)));
  await env.DB.prepare(`INSERT INTO visits (sid, did, day, started, updated, dur, acts, city, region, country, ip, device, os, browser, standalone, width)
      VALUES (?1, ?2, ?3, ?4, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
      ON CONFLICT(sid) DO UPDATE SET updated = excluded.updated, dur = MAX(visits.dur, excluded.dur), acts = excluded.acts
      WHERE visits.did = excluded.did`)
    .bind(b.sid, b.did, parisDay(now), now, dur, JSON.stringify(cleanCounts(b.acts)),
      String(cf.city || '').slice(0, 60), String(cf.region || '').slice(0, 60), String(cf.country || '').slice(0, 4),
      truncIp(req.headers.get('CF-Connecting-IP')), ua.device, ua.os, ua.browser, b.standalone ? 1 : 0, Math.min(10000, Math.floor(+b.w || 0)))
    .run();
  return { ok: true };
}

/* Tableau de bord administrateur */
export async function report(env, days) {
  if (!env.DB) return { disabled: 'Base de statistiques non reliée (liaison D1 « DB »).', totals: { visitors: 0, sessions: 0, avgDur: 0, sumDur: 0, standalone: 0 },
    perDay: [], features: [], cities: [], devices: [], visitors: [], sessions: [] };
  await ensure(env.DB);
  days = Math.max(1, Math.min(400, Math.floor(+days || 30)));
  const since = Date.now() - days * 864e5;
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  const [tot, perDay, feats, cities, devices, visitors, sessions] = await env.DB.batch([
    q('SELECT COUNT(*) AS sessions, COUNT(DISTINCT did) AS visitors, AVG(dur) AS avgDur, SUM(dur) AS sumDur, SUM(standalone) AS standalone FROM visits WHERE started >= ?1', since),
    q('SELECT day, COUNT(*) AS sessions, COUNT(DISTINCT did) AS visitors FROM visits WHERE started >= ?1 GROUP BY day ORDER BY day', since),
    q('SELECT j.key AS k, SUM(j.value) AS n FROM visits, json_each(visits.acts) AS j WHERE visits.started >= ?1 GROUP BY j.key ORDER BY n DESC LIMIT 14', since),
    q("SELECT city, country, COUNT(*) AS n FROM visits WHERE started >= ?1 GROUP BY city, country ORDER BY n DESC LIMIT 10", since),
    q('SELECT device, os, COUNT(*) AS n FROM visits WHERE started >= ?1 GROUP BY device, os ORDER BY n DESC LIMIT 8', since),
    q(`SELECT did, COUNT(*) AS sessions, SUM(dur) AS dur, MIN(started) AS first, MAX(updated) AS last,
        (SELECT city FROM visits v2 WHERE v2.did = visits.did ORDER BY started DESC LIMIT 1) AS city,
        (SELECT country FROM visits v2 WHERE v2.did = visits.did ORDER BY started DESC LIMIT 1) AS country,
        (SELECT device FROM visits v2 WHERE v2.did = visits.did ORDER BY started DESC LIMIT 1) AS device,
        (SELECT os FROM visits v2 WHERE v2.did = visits.did ORDER BY started DESC LIMIT 1) AS os
       FROM visits WHERE started >= ?1 GROUP BY did ORDER BY last DESC LIMIT 100`, since),
    q('SELECT sid, did, started, dur, acts, city, region, country, ip, device, os, browser, standalone FROM visits WHERE started >= ?1 ORDER BY started DESC LIMIT 60', since)
  ]);
  const t = (tot.results || [])[0] || {};
  return {
    days,
    totals: { sessions: t.sessions || 0, visitors: t.visitors || 0, avgDur: Math.round(t.avgDur || 0), sumDur: t.sumDur || 0, standalone: t.standalone || 0 },
    perDay: perDay.results || [], features: feats.results || [], cities: cities.results || [], devices: devices.results || [],
    visitors: visitors.results || [],
    sessions: (sessions.results || []).map(s => Object.assign(s, { acts: (() => { try { return JSON.parse(s.acts || '{}'); } catch (e) { return {}; } })() }))
  };
}
export async function purge(env, all) {
  if (!env.DB) return { deleted: 0 };
  await ensure(env.DB);
  const r = all ? await env.DB.prepare('DELETE FROM visits').run()
    : await env.DB.prepare('DELETE FROM visits WHERE started < ?1').bind(Date.now() - RETENTION_DAYS * 864e5).run();
  return { deleted: (r.meta && r.meta.changes) || 0 };
}
