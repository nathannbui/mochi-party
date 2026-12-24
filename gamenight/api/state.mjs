// Shared scores for the game night. Anyone can read. Players send only their own result,
// another player confirms it, and everything else needs the host PIN.
import { createHash, timingSafeEqual } from 'node:crypto';

// Accept the settings however they were added: with a prefix, with stray quotes or spaces,
// or as the redis:// address, which for Upstash holds the same host and token.
const tidy = v => String(v || '').trim().replace(/^[A-Z0-9_]+=/, '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();
export function findPairs(env) {
  const all = Object.entries(env).filter(([k]) => /KV|REDIS|UPSTASH|STORAGE/i.test(k)).map(([k, v]) => [k, tidy(v)]);
  const urls = [], tokens = [], pairs = [];
  for (const [k, v] of all) {
    const m = v.match(/rediss?:\/\/[^:@\s]*:([^@\s]+)@([a-z0-9.-]+\.upstash\.io)/i);
    if (m) pairs.push([`https://${m[2]}`, decodeURIComponent(m[1])]);
    else if (/REST(_API)?_URL$/.test(k) && v) urls.push((/^https?:\/\//.test(v) ? v : 'https://' + v).replace(/\/+$/, ''));
    else if (/REST(_API)?_TOKEN$/.test(k) && v) tokens.push(v);
  }
  for (const u of urls) for (const t of tokens) pairs.unshift([u, t]);
  return pairs.filter(([u, t], i) => pairs.findIndex(p => p[0] === u && p[1] === t) === i).slice(0, 6);
}
const PAIRS = findPairs(process.env);
let good = null;
const PIN = tidy(process.env.HOST_PIN);
// the public address, so the QR code never points at a deployment link that asks for a Vercel login
const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL || '';
const KEY = 'gamenight', PLAYS = 'gamenight:plays', SEATS = 'gamenight:seats';
const GAMES = ['scoop', 'stack', 'spoon', 'runway', 'straw', 'match', 'balloon', 'toss', 'candy'];
const IDS = new Set(['players', 'tiebreak', 'live', ...GAMES]);
const MAX_WRONG = 30; // wrong PINs per home network every 5 minutes (guests on your wifi share this)

class Setup extends Error {}
async function ask([url, token], cmd) {
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }); }
  catch (e) { throw new Setup(/ENOTFOUND|Invalid URL|parse URL/i.test(`${e.cause?.code} ${e.message}`) ? 'Setup: the database URL is wrong, or that database was deleted.' : 'The database didn’t answer. Trying again.'); }
  const j = await r.json().catch(() => ({}));
  if (r.ok && !j.error) return j.result;
  if (/NOPERM|read.?only/i.test(j.error || '')) throw new Setup('Setup: that is the read-only token. Use the standard token.');
  if (r.status === 401 || r.status === 403 || /WRONGPASS|unauthorized/i.test(j.error || '')) throw new Setup('Setup: the database token is wrong. Copy it again from the same database as the URL.');
  if (r.status === 404 || r.status === 405) throw new Setup('Setup: the database URL is wrong. Copy the REST URL from Upstash.');
  throw new Error(`database answered ${r.status} ${j.error || ''}`);
}
async function redis(...cmd) {
  if (!good) {
    let last;
    for (const p of PAIRS) try { await ask(p, ['PING']); good = p; break; } catch (e) { last = e; }
    if (!good) throw last;
  }
  return ask(good, cmd);
}
const sha = s => createHash('sha256').update(String(s)).digest('hex');
const same = (a, b) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const decode = s => { try { return decodeURIComponent(s || ''); } catch { return ''; } };
const parse = t => (t ? JSON.parse(t) : null);
async function readAll(key) {
  const flat = (await redis('HGETALL', key)) || [], out = {};
  for (let i = 0; i < flat.length; i += 2) out[flat[i]] = flat[i + 1];
  return out;
}

// These three match the page: how a result is written down, which row a player belongs to, and who checks whom.
export const sig = v => (!v ? '' : v.out ? 'x' + (v.c ?? '') : v.t ? v.t.join() : v.n !== undefined ? 'n' + v.n : `s${v.s}d${v.d || 0}`);
const rowOf = (game, i) => { if (!game.duo) return 'p' + i; const j = (game.teams || []).findIndex(t => t.includes(i)); return j < 0 ? '' : 't' + j; };
const SHIFT = [1, 2, 4, 5, 1, 2, 4];
function checkers(g, game, k) {
  const n = +k.slice(1);
  if (k[0] === 't') return game.teams?.[(n + 1) % 3] || [];
  return [(n + SHIFT[GAMES.indexOf(g)]) % 6];
}

const num = (x, max) => (typeof x === 'number' && x >= 0 && x <= max ? x : undefined);
function clean(v) {
  if (!v || typeof v !== 'object') return null;
  if (v.out) return { out: 1, c: num(v.c, 100) };
  if (Array.isArray(v.t)) return v.t.length === 3 && v.t.every(x => [0, 1, 2, 3, 5].includes(x)) ? { t: v.t } : null;
  if (num(v.n, 999) !== undefined) return { n: Math.floor(v.n) };
  return num(v.s, 3600) !== undefined ? { s: v.s, d: num(v.d, 100) || 0 } : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const no = (code, error) => res.status(code).json({ error }), ok = () => res.status(200).json({ ok: true });
  if (!PAIRS.length) return no(503, 'Setup: connect the Upstash database in Vercel, then redeploy.');
  try {
    if (req.method === 'GET') {
      const [d, p, s] = await Promise.all([readAll(KEY), readAll(PLAYS), readAll(SEATS)]);
      const json = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, parse(v)]));
      return res.status(200).json({ now: Date.now(), site: SITE, docs: json(d), plays: json(p), seats: Object.keys(s).map(Number) });
    }
    if (req.method !== 'POST') return no(405, 'Not allowed');
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

    if (body.player) {
      const { i, token, claim, play, check } = body.player;
      if (!Number.isInteger(i) || i < 0 || i > 5 || typeof token !== 'string' || token.length < 16 || token.length > 80) return no(400, 'Bad player');
      if (claim) {
        if (await redis('HSETNX', SEATS, String(i), sha(token))) return ok();
        return (await redis('HGET', SEATS, String(i))) === sha(token) ? ok() : no(409, 'Someone already picked that name. Ask the host to free it up.');
      }
      if ((await redis('HGET', SEATS, String(i))) !== sha(token)) return no(403, 'The host freed up your name. Pick it again.');
      const { g, r, k } = play || check || {};
      if (!GAMES.includes(g)) return no(400, 'Bad score data');
      const [game, live] = (await redis('HMGET', KEY, g, 'live')).map(parse);
      if (!game || !live || live.g !== g || game.done || game.r !== r) return no(409, 'That game is closed.');
      game.duo = g === 'toss' || g === 'candy';
      if (play) {
        const row = rowOf(game, i), v = clean(play.v);
        if (!row || !v) return no(400, 'Bad score data');
        const f = `${g}:${r}:${row}`, [old, chk] = (await redis('HMGET', PLAYS, f, 'c:' + f)).map(parse);
        const back = game.back?.[row] || 0;
        // one try only, unless the checker said it was wrong or the host sent it back
        if (old && old.back === back && !(chk && !chk.ok && chk.sig === sig(old.v))) return no(409, 'You already sent this score.');
        await redis('HSET', PLAYS, f, JSON.stringify({ v, by: i, back }));
        return ok();
      }
      if (typeof k !== 'string' || !/^[pt][0-5]$/.test(k) || !checkers(g, game, k).includes(i)) return no(403, 'You’re not the checker for that score.');
      await redis('HSET', PLAYS, `c:${g}:${r}:${k}`, JSON.stringify({ ok: !!check.ok, sig: String(check.sig).slice(0, 40), by: i }));
      return ok();
    }

    if (!PIN) return no(503, 'Setup: add HOST_PIN in Vercel, then redeploy.');
    const ip = String(req.headers['x-forwarded-for'] || 'local').split(',')[0].trim();
    const wrongKey = `${KEY}:wrong:${ip}`;
    if (Number(await redis('GET', wrongKey)) >= MAX_WRONG) return no(429, 'Too many wrong PINs. Try again in 5 minutes.');
    if (!same(decode(req.headers['x-pin']), PIN)) {
      if ((await redis('INCR', wrongKey)) === 1) await redis('EXPIRE', wrongKey, 300);
      return no(401, 'That PIN isn’t right.');
    }
    if (body.check) return ok();
    if (Number.isInteger(body.free)) { await redis('HDEL', SEATS, String(body.free)); return ok(); }
    if (body.reset) { await redis('DEL', PLAYS); return ok(); }
    const text = JSON.stringify(body.data);
    if (!IDS.has(body.id) || typeof body.data !== 'object' || !body.data || text.length > 20000) return no(400, 'Bad score data');
    await redis('HSET', KEY, body.id, text);
    return ok();
  } catch (e) {
    console.error(e.message);
    if (e instanceof Setup) return no(503, e.message);
    return no(502, 'The database didn’t answer. Trying again.');
  }
}
