// Same-origin telescope ephemeris helper.
// Browsers cannot call JPL Horizons directly (no CORS), so the local server
// and the Vercel function both use this module.
const https = require('https');

const HORIZONS = {
  Hubble: { id: '-48', regime: 'leo' },
  SPHEREx: { id: '-163182', regime: 'leo' },
  NuSTAR: { id: '-138358', regime: 'leo' },
  'XMM-Newton': { id: '-125989', regime: 'heo' },
  Chandra: { id: '-151', regime: 'heo' },
  TESS: { id: '-95', regime: 'tess' },
  JWST: { id: '-170', regime: 'l2' },
  Euclid: { id: '-680', regime: 'l2' },
  Roman: { id: '-211', regime: 'l2' }
};

const TLE_CATNR = {
  Hubble: '20580',
  CHEOPS: '44874',
  SPHEREx: '63182',
  Fermi: '33053',
  IXPE: '49954',
  NuSTAR: '38358',
  'Einstein Probe': '58753',
  Chandra: '25867',
  'XMM-Newton': '25989'
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_INDEX = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11
};

const cache = new Map();
const tleCache = { at: 0, data: null };
const TLE_TTL_MS = 6 * 60 * 60 * 1000;
const ORBIT_TTL_MS = 90 * 1000;

function getText(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: { 'User-Agent': 'SmartersWorld-orrery/1.1 (educational visualization)' }
    }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        getText(res.headers.location, timeoutMs).then(resolve, reject);
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode !== 200) {
          reject(new Error('HTTP ' + res.statusCode));
          return;
        }
        resolve(body);
      });
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('timeout'));
    });
  });
}

function pad(n) { return String(n).padStart(2, '0'); }

function horizonsTime(ms) {
  const d = new Date(ms);
  return d.getUTCFullYear() + '-' + MONTHS[d.getUTCMonth()] + '-' + pad(d.getUTCDate()) +
    ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
}

function stepFor(regime, spanHours) {
  if (spanHours <= 12) {
    if (regime === 'leo') return '2 min';
    if (regime === 'heo') return '8 min';
    if (regime === 'tess') return '20 min';
    return '60 min';
  }
  if (spanHours <= 36) {
    if (regime === 'leo') return '6 min';
    if (regime === 'heo') return '15 min';
    if (regime === 'tess') return '40 min';
    return '2 h';
  }
  if (regime === 'leo') return '12 min';
  if (regime === 'heo') return '30 min';
  if (regime === 'tess') return '1 h';
  return '3 h';
}

function parseHorizonsVectors(text) {
  if (/No ephemeris|No such record|Cannot interpret|Matching small-bodies|No matches found/i.test(text) && text.indexOf('$$SOE') < 0) {
    const line = text.split(/\r?\n/).find((l) => /No ephemeris|No such record|Cannot interpret|No matches/i.test(l));
    throw new Error(line ? line.trim() : 'Horizons returned no vectors');
  }
  const start = text.indexOf('$$SOE');
  const end = text.indexOf('$$EOE');
  if (start < 0 || end < 0 || end <= start) throw new Error('Horizons vector table missing');
  const block = text.slice(start + 5, end).trim();
  const samples = [];
  block.split(/\r?\n/).forEach((line) => {
    const parts = line.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length < 5) return;
    const jd = Number(parts[0]);
    const x = Number(parts[2]);
    const y = Number(parts[3]);
    const z = Number(parts[4]);
    if (![jd, x, y, z].every(Number.isFinite)) return;
    const cal = parts[1].replace(/^A\.D\.\s*/, '');
    const m = cal.match(/^(\d+)-([A-Za-z]{3})-(\d+)\s+(\d+):(\d+):(\d+(?:\.\d+)?)/);
    let ms;
    if (m && MONTH_INDEX[m[2]] !== undefined) {
      ms = Date.UTC(+m[1], MONTH_INDEX[m[2]], +m[3], +m[4], +m[5], Math.floor(+m[6]));
    } else {
      ms = Math.round((jd - 2440587.5) * 86400000);
    }
    samples.push([ms, x, y, z]);
  });
  if (!samples.length) throw new Error('Horizons vector table empty');
  return samples;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const idx = next++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  const n = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: n }, worker));
  return out;
}

async function fetchHorizonsBody(name, spec, startMs, stopMs, spanHours) {
  const params = new URLSearchParams({
    format: 'text',
    COMMAND: "'" + spec.id + "'",
    CENTER: "'500@399'",
    MAKE_EPHEM: 'YES',
    EPHEM_TYPE: 'VECTORS',
    START_TIME: "'" + horizonsTime(startMs) + "'",
    STOP_TIME: "'" + horizonsTime(stopMs) + "'",
    STEP_SIZE: "'" + stepFor(spec.regime, spanHours) + "'",
    TIME_TYPE: 'UT',
    REF_PLANE: 'FRAME',
    OUT_UNITS: 'KM-S',
    VEC_TABLE: '1',
    CSV_FORMAT: 'YES'
  });
  const url = 'https://ssd.jpl.nasa.gov/api/horizons.api?' + params.toString();
  let lastErr = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const text = await getText(url, 14000);
      return { ok: true, id: spec.id, source: 'JPL Horizons', samples: parseHorizonsVectors(text) };
    } catch (err) {
      lastErr = err;
      const msg = String(err && err.message || err);
      if (!/HTTP 503|HTTP 429|timeout|ECONNRESET|socket hang up/i.test(msg) || attempt === 3) break;
      await sleep(350 * (attempt + 1) * (attempt + 1));
    }
  }
  throw lastErr;
}

function parseTle(text, catnr) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i].startsWith('1 ') && lines[i + 1].startsWith('2 ')) {
      const l1 = lines[i];
      const l2 = lines[i + 1];
      if (catnr && l1.slice(2, 7).trim() !== String(catnr)) continue;
      return { name: i > 0 ? lines[i - 1] : '', l1: l1, l2: l2 };
    }
  }
  return null;
}

async function fetchTles() {
  const now = Date.now();
  if (tleCache.data && now - tleCache.at < TLE_TTL_MS) return tleCache.data;
  const entries = Object.keys(TLE_CATNR);
  const out = {};
  await Promise.all(entries.map(async (name) => {
    const catnr = TLE_CATNR[name];
    try {
      const text = await getText('https://celestrak.org/NORAD/elements/gp.php?CATNR=' + catnr + '&FORMAT=TLE', 10000);
      const tle = parseTle(text, catnr);
      if (tle) out[name] = tle;
    } catch (err) {
      out[name] = { error: String(err.message || err) };
    }
  }));
  tleCache.at = now;
  tleCache.data = out;
  return out;
}

function clampQuery(searchParams) {
  const at = Number(searchParams.get('at'));
  let spanHours = Number(searchParams.get('spanHours'));
  if (!Number.isFinite(at)) throw new Error('at must be a millisecond timestamp');
  if (!Number.isFinite(spanHours)) spanHours = 8;
  spanHours = Math.min(72, Math.max(4, spanHours));
  const startMs = at - 60 * 60 * 1000;
  const stopMs = at + spanHours * 60 * 60 * 1000;
  return { at: at, spanHours: spanHours, startMs: startMs, stopMs: stopMs };
}

async function buildOrbitPayload(searchParams) {
  const q = clampQuery(searchParams);
  const key = Math.round(q.at / 600000) + ':' + q.spanHours;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ORBIT_TTL_MS) return hit.payload;

  const bodies = {};
  const names = Object.keys(HORIZONS);
  await mapLimit(names, 2, async (name) => {
    try {
      bodies[name] = await fetchHorizonsBody(name, HORIZONS[name], q.startMs, q.stopMs, q.spanHours);
    } catch (err) {
      bodies[name] = { ok: false, id: HORIZONS[name].id, error: String(err.message || err) };
    }
  });

  const tles = await fetchTles();
  const payload = {
    source: 'JPL Horizons + Celestrak TLE',
    generated: new Date().toISOString(),
    startMs: q.startMs,
    stopMs: q.stopMs,
    spanHours: q.spanHours,
    bodies: bodies,
    tles: tles
  };
  const okCount = names.filter((name) => bodies[name] && bodies[name].ok).length;
  if (okCount < names.length) return payload;
  cache.set(key, { at: Date.now(), payload: payload });
  if (cache.size > 40) {
    const first = cache.keys().next().value;
    cache.delete(first);
  }
  return payload;
}

async function handleTelescopeOrbits(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'GET required' }));
    return;
  }
  try {
    const host = req.headers.host || 'localhost';
    const url = new URL(req.url, 'http://' + host);
    const payload = await buildOrbitPayload(url.searchParams);
    res.statusCode = 200;
    res.end(JSON.stringify(payload));
  } catch (err) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: String(err.message || err) }));
  }
}

module.exports = {
  HORIZONS: HORIZONS,
  TLE_CATNR: TLE_CATNR,
  buildOrbitPayload: buildOrbitPayload,
  handleTelescopeOrbits: handleTelescopeOrbits
};
