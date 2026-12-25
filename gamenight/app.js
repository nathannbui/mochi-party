// Christmas Game Night. One page with three views: a player's phone, the host's phone and the TV.
// Each view shows a single step at a time; the host moves the night along and everyone else follows.
const net = window.net, $ = i => document.getElementById(i);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const COUNT = 'count', TIME = 'time', MATCH = 'match', WHEEL = 'wheel', QUIZ = 'quiz';
const CATS = { quick: 'Quick hands', race: 'Races', trend: 'Trending', team: 'Teams', brain: 'Brain games' };
// t: seconds on the clock, which the host can change. The ids and duo flags are repeated in api/state.mjs
const LIB = [
  { id: 'quiz', c: 'brain', n: 'Christmas Quiz', k: QUIZ, t: 20, win: 'Most right answers wins. Fastest breaks a tie.', how: 'A question shows up on the TV. Tap your answer on your own phone before time runs out.', need: 'Just your phones and the TV' },
  { id: 'scoop', c: 'quick', n: 'Cup Hand Scoop', k: COUNT, u: 'cotton balls', t: 45, how: 'Put a cup over each hand. Scoop cotton balls from the pile onto your plate.', need: '2 cups each, cotton balls, plates' },
  { id: 'stack', c: 'race', n: 'Ornament Stack', k: TIME, drops: 1, cups: 1, t: 60, how: 'Balance the ornament on a cup and stack it down the row.', need: 'Cups, 1 ornament each' },
  { id: 'spoon', c: 'quick', n: 'Blindfold Scoop', k: COUNT, u: 'cotton balls', t: 45, how: 'Put on a blindfold. Use a spoon to scoop cotton balls into your bowl.', need: 'Blindfolds, spoons, bowls, cotton balls' },
  { id: 'runway', c: 'race', n: 'Runway Race', k: TIME, t: 45, how: 'Sit with your feet on the wrapping paper. Pull it all in using only your feet.', need: 'Wrapping paper rolls' },
  { id: 'straw', c: 'quick', n: 'Straw Suck Up', k: COUNT, u: 'cotton balls', t: 45, how: 'Suck a cotton ball onto your straw. Carry it to your plate and let go.', need: 'Straws, cotton balls, plates' },
  { id: 'match', c: 'brain', n: 'Mix and Match', k: MATCH, how: 'Copy the hidden order of 5 items. You get 3 tries.', need: '2 sets of 5 items, a box' },
  { id: 'balloon', c: 'race', n: 'Balloon Cup Stack', k: TIME, cups: 1, t: 60, how: 'No hands. Blow up a balloon inside a cup to grab it, lift it and stack it, until every cup is stacked.', need: 'Balloons, cups' },
  { id: 'toss', c: 'team', n: 'Blind Toss', k: COUNT, duo: 1, u: 'catches', t: 45, how: 'The front player is blindfolded and tosses cotton balls back. The partner catches them in a bucket.', need: 'Blindfolds, buckets, cotton balls' },
  { id: 'candy', c: 'team', n: 'Candy Cane Drop', k: TIME, duo: 1, t: 60, how: 'Tie the yarn between you and lower the candy cane into the bottle.', need: 'Yarn, candy canes, bottles' },
  { id: 'fish', c: 'trend', n: 'Candy Cane Fishing', k: COUNT, u: 'candy canes', t: 45, how: 'Hold a candy cane in your mouth. Hook candy canes out of the bowl and drop them on your plate. No hands.', need: 'A box of candy canes, bowls, plates' },
  { id: 'pants', c: 'trend', n: 'Giant Pants Catch', k: COUNT, duo: 1, u: 'balls', t: 30, how: 'One partner wears giant pants and holds the waist wide open. The other throws balls in.', need: '1 huge pair of pants per team, soft balls' },
  { id: 'bells', c: 'trend', n: 'Jingle Bell Toss', k: COUNT, u: 'bells', t: 30, how: 'Stand behind the line and toss jingle bells into the cups.', need: 'Jingle bells, cups, tape for the line' },
  { id: 'wrap', c: 'trend', n: 'Plastic Wrap Ball', k: COUNT, solo: 1, u: 'prizes', t: 20, win: 'Most prizes wins', how: 'One at a time. Unwrap the ball as fast as you can and keep what falls out. When time runs out, pass it on.', need: 'Candy and small prizes rolled up in plastic wrap' },
  { id: 'mitten', c: 'quick', n: 'Mitten Unwrap', k: COUNT, u: 'chocolates', t: 45, how: 'Put on oven mitts. Unwrap as many chocolates as you can.', need: 'Oven mitts, wrapped chocolates' },
  { id: 'cookie', c: 'race', n: 'Cookie Face', k: TIME, t: 45, how: 'Start with a cookie on your forehead. Get it into your mouth without using your hands.', need: '1 cookie each, plus spares' },
  { id: 'shake', c: 'race', n: 'Jingle Shake', k: TIME, t: 45, how: 'Tie on a tissue box full of jingle bells. Shake every bell out. No hands.', need: 'Tissue boxes on ribbon, 8 jingle bells each' },
  { id: 'hum', c: 'brain', n: 'Hum That Carol', k: COUNT, duo: 1, u: 'songs', t: 45, how: 'One partner hums Christmas songs. The other guesses the names. Skip any you get stuck on.', need: 'A list of songs to hum' },
  { id: 'wheel', c: 'brain', n: 'Fortune Wheel', k: WHEEL, t: 30, win: 'Most money wins', how: 'Spin the wheel, pick letters and solve the phrase. Take your turns on your own phone.', need: 'Just your phones and the TV' }];
const DEFAULT = ['scoop', 'stack', 'spoon', 'runway', 'straw', 'match', 'balloon', 'toss', 'candy', 'wheel'];
const G = Object.fromEntries(LIB.map(g => [g.id, g])), PTS = [5, 3, 2], MAXP = 16, FACES = 16, READY = 3400;

// ---------- state: S is the shared night; everything below it is only about this screen
let S = {}, open = false, GAMES = [], P = [];
let role = '', me = -1, sheet = null, form = {}, formOf = '', editing = '', quit = false, sending = false, pick = null, av = null, nm = '', cat = 'all', mode = '', guess = '', forThem = false, phr = null, qs = null, qpick = null, evn = null, ef = {};
// each game night remembers who you are on this phone
const meKey = () => (evn === 'main' ? 'gn3-me' : 'gn3-me:' + evn);
// another game night was opened: forget everything about the last one, so nothing carries over
function switchNight() { evn = net.e; me = -1; try { me = +(localStorage.getItem(meKey()) ?? -1); } catch {} S = {}; dirty.clear(); busy.clear(); sheet = null; form = {}; formOf = ''; quit = false; pick = null; av = null; nm = ''; mode = ''; guess = ''; forThem = false; phr = null; qs = null; qpick = null; undo = null; $('toast').hidden = true; }
const keepMe = i => { me = i; try { i < 0 ? localStorage.removeItem(meKey()) : localStorage.setItem(meKey(), i); } catch {} };
const clone = o => JSON.parse(JSON.stringify(o ?? {})), has = x => x !== undefined && x !== null && x !== '';
const srv = () => Date.now() + net.off, fresh = () => Date.now().toString(36);
const name = i => S.players?.names?.[i] || 'Player', face = i => S.players?.av?.[i] ?? i % FACES;
const res = g => S[g] || {}, val = (g, k) => res(g).v?.[k] || {};
const listed = a => (a.length > 2 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a.join(' and '));
const label = r => listed(r.p.map(name));
const lenOf = g => (g === 'final' ? 30 : S.setup?.len?.[g] || G[g]?.t || 0);
function sync() {
  const on = (S.setup?.on || DEFAULT).filter(id => G[id]), done = LIB.filter(g => S[g.id]?.done && !on.includes(g.id)).map(g => g.id);
  GAMES = [...done, ...on].map(id => G[id]);
  P = (S.players?.names || []).map((_, i) => i).filter(i => !S.players.off?.includes(i));
}
const who = g => (res(g).done && res(g).who) || P;
const rows = g => (G[g].duo ? (res(g).teams || []).map((t, i) => ({ k: 't' + i, p: t })) : who(g).map(i => ({ k: 'p' + i, p: [i] })));
const teamsOk = g => !G[g].duo || (!!res(g).teams && (!!res(g).done || res(g).teams.flat().sort((a, b) => a - b).join() === P.join()));

// ---------- the clock runs on server time, so every screen shows the same second
const clk = () => S.live?.clk;
const el = () => { const c = clk(); return c ? (c.acc + (c.on ? srv() - c.t0 : 0)) / 1000 : 0; };
// lobby, intro, ready (3-2-1), play, score, results, wheel, final
function step() {
  const l = S.live || {}, g = G[l.g];
  if (l.step === 'final') return 'final';
  if (!g || !l.step || !P.length) return 'lobby';
  if (points(g.id)) return 'results';
  if (g.k === WHEEL && l.step !== 'intro') return 'wheel';
  if (g.k === QUIZ && l.step !== 'intro') return 'quiz';
  if (l.step === 'play') { const c = clk(); return !c ? 'intro' : c.on && el() < 0 ? 'ready' : el() >= c.len ? 'score' : 'play'; }
  return l.step;
}
const timeUp = () => S.live?.step === 'play' && step() === 'score';
const cur = () => S.live?.g;

// ---------- scores
const sig = v => (!v ? '' : v.give ? 'g' : v.out ? 'x' + (v.c ?? '') : v.t ? v.t.join() : v.n !== undefined ? 'n' + v.n : `s${v.s}d${v.d || 0}`);
const field = (g, k) => `${g}:${res(g).r}:${k}`;
const cash = n => '$' + Number(n || 0).toLocaleString('en-US');
// higher is better; null means still missing
function score(g, v) {
  const t = G[g].k;
  if (v.give) return -1e9;
  if (t === COUNT || t === WHEEL) return has(v.n) ? +v.n : null;
  if (t === QUIZ) return has(v.n) ? v.n * 1e8 - (v.ms || 0) : null;
  if (t === MATCH) { const a = v.t || []; return [0, 1, 2].every(i => has(a[i])) ? a[0] + a[1] + a[2] : null; }
  if (v.out) return G[g].cups ? (has(v.c) ? -1e6 + +v.c : null) : -1e6;
  return has(v.s) ? -Math.round((+v.s + 5 * (v.d || 0)) * 10) / 10 : null;
}
const one = (n, u) => (n === 1 ? u.replace(/(ch)?es$/, (m, c) => (c ? 'ch' : 'e')).replace(/s$/, '') : u);
function words(g, v) {
  const t = G[g].k, x = score(g, v); if (x === null) return '';
  if (v.give) return 'Gave up'; if (t === QUIZ) return `${v.n} right`; if (t === WHEEL) return cash(x); if (t === COUNT) return `${x} ${one(x, G[g].u)}`; if (t === MATCH) return `${x} right`;
  if (v.out) return G[g].cups ? `Didn’t finish, ${v.c} cup${v.c === 1 ? '' : 's'}` : 'Didn’t finish';
  return (-x).toFixed(1) + ' sec' + (v.d ? `, ${v.d} drop${v.d > 1 ? 's' : ''}` : '');
}
// wait: nothing yet. sent: a player's entry the host hasn't looked at. ok: approved, or typed in by the host
function state(g, k) { const d = res(g), v = val(g, k), x = sig(v); if (score(g, v) === null) return 'wait'; if (v.give) return 'give'; if (d.ok?.[k] === x) return 'ok'; return d.got?.[k] === x + (d.back?.[k] || 0) ? 'sent' : 'ok'; }
const cleared = g => rows(g).length > 0 && teamsOk(g) && rows(g).every(r => ['ok', 'give'].includes(state(g, r.k)));
function ranked(g) {
  const R = rows(g).map(r => ({ ...r, v: val(g, r.k), x: score(g, val(g, r.k)) })); if (!R.length || R.some(r => r.x === null)) return null;
  for (const r of R) { r.pl = 1 + R.filter(o => o.x > r.x).length; r.pts = r.v.give ? 0 : (r.v.out && !G[g].cups) || ([WHEEL, QUIZ].includes(G[g].k) && !r.v.n) ? 1 : PTS[r.pl - 1] ?? 1; }
  return R.sort((a, b) => a.pl - b.pl);
}
function points(g) { if (!res(g).done) return null; const R = ranked(g); if (!R) return null; const o = {}; R.forEach(r => r.p.forEach(i => (o[i] = r.pts))); return o; }
function totals() {
  const by = GAMES.map(g => points(g.id)), tb = S.tiebreak?.order || [], over = by.length > 0 && by.every(Boolean);
  const L = P.map(i => ({ i, by: by.map(b => b?.[i] ?? null), t: by.reduce((s, b) => s + (b?.[i] || 0), 0), b: tb.includes(i) ? tb.indexOf(i) : 99 }));
  L.sort((a, b) => b.t - a.t || (over ? a.b - b.b : 0) || a.i - b.i);
  L.forEach(l => (l.pl = 1 + L.filter(o => o.t > l.t || (over && o.t === l.t && o.b < l.b)).length));
  const at = p => L.filter(l => l.pl === p), tie = over ? (at(1).length > 1 ? at(1) : at(2).length > 1 ? at(2) : null) : null;
  return { L, over, tie, n: by.filter(Boolean).length };
}
const ord = n => n + (n > 3 && n < 21 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const winText = g => { const x = G[g]; return x.win || (x.k === COUNT ? `Most ${x.u} in ${lenOf(g)} seconds wins` : x.k === MATCH ? 'Most right over 3 tries wins' : x.drops ? 'Fastest wins. Each drop adds 5 seconds.' : x.duo ? 'Fastest team wins' : 'Fastest wins'); };
const nextGame = () => GAMES.find(g => !points(g.id));

// ---------- saving (host only): newest value wins, one write at a time per document
const dirty = new Set(), busy = new Set(); let db = null;
async function push(id) {
  if (!db || !net.host || busy.has(id) || !dirty.has(id)) return; busy.add(id); dirty.delete(id); const at = evn;
  try { await db.doc('night/' + id).set(clone(S[id])); } catch { if (at !== evn) return; dirty.add(id); busy.delete(id); if (net.host) setTimeout(() => push(id), 3000); return; }
  if (at !== evn) return; busy.delete(id); if (dirty.has(id)) push(id);
}
function put(id, o) { if (!net.host) return; S = { ...S, [id]: o }; sync(); dirty.add(id); push(id); }
function change(g, fn) { const o = clone(res(g)); o.v ??= {}; fn(o); put(g, o); }
const live = o => put('live', { ...S.live, ...o });
// bring in what players sent; an entry the host already took in is not taken twice
function takePlays() {
  if (!net.host || !open) return; const g = cur(), d = res(g); if (!G[g] || d.done || !d.r) return;
  const n = rows(g).filter(r => { const p = net.plays[field(g, r.k)]; return p && (p.back || 0) === (d.back?.[r.k] || 0) && sig(p.v) + (p.back || 0) !== d.got?.[r.k]; });
  if (n.length) change(g, o => { o.got ??= {}; for (const r of n) { const p = net.plays[field(g, r.k)]; o.v[r.k] = clone(p.v); o.got[r.k] = sig(p.v) + (p.back || 0); } });
}
const mineNow = (g, k) => { const d = res(g), p = net.plays[field(g, k)]; if (p && (p.back || 0) === (d.back?.[k] || 0) && sig(p.v) + (p.back || 0) !== d.got?.[k]) return p.v; return score(g, val(g, k)) === null ? null : val(g, k); };

// ---------- the game nights, each with its own date, players and scores
const tonight = () => net.events.find(e => e.id === net.e) || { n: 'Christmas Game Night', d: '' };
const ymd = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
function day(d) { if (!d) return ''; const t = new Date(d + 'T12:00'); return t.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', ...(t.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }); }

// ---------- small pieces
const pic = (i, c = '') => `<span class="pic ${c}" style="background-image:url(p${face(i)}.png)"></span>`;
const faces = r => `<span class="faces n${r.p.length}">${r.p.map(i => pic(i)).join('')}</span>`;
const ICON = { check: '<path d="M5 13l5 5L20 7"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', pencil: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>', tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6"/>', crown: '<path d="M4 18h16M4 15l-1-8 5 4 4-6 4 6 5-4-1 8z"/>', flag: '<path d="M6 21V4h11l-2 4 2 4H6"/>' };
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const btn = (a, t, c = '', d = '') => `<button class="btn ${c}" data-a="${a}" ${d}>${t}</button>`;
const link = (a, t, d = '') => `<button class="link" data-a="${a}" ${d}>${t}</button>`;
const stepper = (a, v, t, d = '') => `<div class="stepper"><button data-a="${a}" data-d="-1" ${d} aria-label="Less">${ic('minus')}</button><b>${v}${t ? `<small>${t}</small>` : ''}</b><button data-a="${a}" data-d="1" ${d} aria-label="More">${ic('plus')}</button></div>`;
const progress = () => { const g = G[cur()], i = GAMES.indexOf(g); return `Game ${i + 1} of ${GAMES.length}`; };
const url = () => net.link.replace(/^https?:\/\//, '');
function qr() { try { const c = qrcode(0, 'M'); c.addData(net.link + '/#join'); c.make(); return c.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); } catch { return ''; } }
const ring = () => `<div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle r="88" cx="100" cy="100"/><circle id="arc" class="arc" data-own="1" r="88" cx="100" cy="100" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/></svg><b id="clock" data-own="1" role="timer">0</b></div>`;
const lead = (max = 99) => { const { L, n } = totals(); return `<ol class="lead">${L.slice(0, max).map(l => `<li class="${n && l.pl === 1 ? 'first' : ''} ${l.i === me && role !== 'tv' ? 'me' : ''}" data-k="l${l.i}"><i>${n ? l.pl : ''}</i>${pic(l.i)}<span>${E(name(l.i))}</span><b>${l.t}</b></li>`).join('')}</ol>`; };
const rankList = (g, R) => `<ol class="rank">${R.map(r => `<li data-k="${r.k}" class="${r.pl === 1 && r.pts ? 'first' : ''}"><i>${ord(r.pl)}</i>${faces(r)}<span>${E(label(r))}<small>${E(words(g, r.v))}</small></span><b>+${r.pts}</b></li>`).join('')}</ol>`;
const art = (g, c = '') => `<div class="art ${c}"><img src="s/${g}.jpg" alt="People playing ${E(G[g]?.n || 'party games')}"></div>`;

// ---------- entering a score: the same controls on a player's phone and in the host's edit sheet
function entry(g, noStop) {
  const x = G[g], f = form;
  if (x.k === COUNT) return `<h3>How many ${x.u}?</h3><div class="bigstep"><button data-a="fn" data-d="-1" aria-label="One less">${ic('minus')}</button><input id="f-n" data-m="n" type="number" inputmode="numeric" min="0" max="999" value="${E(f.n)}" placeholder="0" aria-label="How many ${x.u}"><button data-a="fn" data-d="1" aria-label="One more">${ic('plus')}</button></div>`;
  if (x.k === MATCH) return `<h3>How many were right?</h3>${[0, 1, 2].map(i => `<div class="try"><span>Try ${i + 1}</span>${[0, 1, 2, 3, 5].map(n => `<button data-a="ft" data-i="${i}" data-n="${n}" aria-pressed="${f.t?.[i] === n}" aria-label="Try ${i + 1}: ${n} right">${n}</button>`).join('')}</div>`).join('')}`;
  const drops = x.drops ? `<div class="line"><span>Times it dropped<small>+5 seconds each</small></span>${stepper('fd', f.d || 0)}</div>` : '';
  if (f.out) return `<h3>Didn’t finish</h3>${x.cups ? `<p>How many cups did ${noStop ? 'they' : 'you'} stack?</p><div class="bigstep"><button data-a="fc" data-d="-1" aria-label="One less">${ic('minus')}</button><input id="f-c" data-m="c" type="number" inputmode="numeric" min="0" max="100" value="${E(f.c)}" placeholder="0" aria-label="Cups stacked"><button data-a="fc" data-d="1" aria-label="One more">${ic('plus')}</button></div>` : ''}${link('freset', 'Change')}`;
  return `<h3>${noStop ? 'Finished in' : 'Your time'}</h3><div class="secs"><input id="f-s" data-m="s" type="number" inputmode="decimal" step="0.1" min="0" value="${E(f.s)}" placeholder="0.0" aria-label="Seconds"><span>seconds</span></div>${drops}<button class="btn soft" data-a="fout">${noStop ? 'They' : 'I'} didn’t finish</button>`;
}
function draft(g) {
  const x = G[g], f = form;
  if (f.give) return { give: 1 };
  if (x.k === COUNT) return has(f.n) ? { n: +f.n } : null;
  if (x.k === MATCH) return [0, 1, 2].every(i => has(f.t?.[i])) ? { t: f.t } : null;
  if (f.out) return x.cups ? (has(f.c) ? { out: 1, c: +f.c } : null) : { out: 1 };
  return +f.s > 0 ? { s: +f.s, d: f.d || 0 } : null;
}

// ================= choosing what this screen is
function chooseUI() {
  return `<main class="screen choose" data-k="choose"><div class="hero"><img src="s/party.jpg" alt=""></div><h1>${E(tonight().n)}</h1>${tonight().d ? `<p class="day">${day(tonight().d)}</p>` : ''}<p>What is this screen for?</p>
  <button class="opt gold" data-a="role" data-r="join">${ic('phone')}<span>I’m playing<small>Join on this phone</small></span></button>
  <button class="opt" data-a="role" data-r="host">${ic('crown')}<span>I’m the host<small>Run the games and check scores</small></span></button>
  <button class="opt" data-a="role" data-r="tv">${ic('tv')}<span>This is the TV<small>Show the game to everyone</small></span></button></main>`;
}
// ================= a player's phone
const joined = () => me >= 0 && P.includes(me) && net.seats.includes(me);
function joinUI(edit) {
  const used = P.filter(i => i !== me).map(face), a = av ?? (edit ? face(me) : [...Array(FACES).keys()].find(x => !used.includes(x)) ?? 0);
  return `<div class="card join">${edit ? '' : `<p class="lab">${E(tonight().n)}${tonight().d ? `<br>${day(tonight().d)}` : ''}</p>`}<h1>${edit ? 'Change your look' : 'Join the party'}</h1><form id="joinform"><label for="nm">Your name</label><input id="nm" data-nm="1" maxlength="18" autocomplete="given-name" placeholder="Type your name" value="${E(nm || (edit ? name(me) : ''))}">
  <p class="lab">Pick your character</p><div class="picks" role="group" aria-label="Characters">${[...Array(FACES).keys()].map(x => `<button type="button" data-a="face" data-f="${x}" aria-pressed="${x === a}" aria-label="Character ${x + 1}" ${used.includes(x) ? 'disabled' : ''}><span class="pic" style="background-image:url(p${x}.png)"></span></button>`).join('')}</div>
  <button class="btn gold" ${sending ? 'disabled' : ''}>${edit ? 'Save' : 'I’m in'}</button></form>${edit ? '' : link('role', 'Go back', 'data-r=""')}</div>`;
}
function playerUI() {
  if (!joined()) return `<main class="screen" data-k="join">${joinUI()}</main>`;
  const { L, n } = totals(), l = L.find(l => l.i === me), s = step();
  const head = `<header><button class="who" data-a="sheet" data-s="look">${pic(me)}<b>${E(name(me))}</b></button><button class="pts" data-a="sheet" data-s="scores">${n ? `<b>${l.t}</b> point${l.t === 1 ? '' : 's'}, ${ord(l.pl)}` : 'Scores'}</button></header>`;
  return `${head}<main class="screen" data-k="${s === 'score' && timeUp() ? 'score' : s}-${cur() || ''}">${stageMe(s, l, n)}</main>`;
}
const RULES = '1st place gets 5 points, 2nd gets 3, 3rd gets 2 and everyone else gets 1. Most points at the end wins the grand prize.';
function stageMe(s, l) {
  const g = cur(), x = G[g];
  if (s === 'lobby') return `<div class="card pass"><div class="big">${pic(me)}</div><h1>You’re in, ${E(name(me))}!</h1><p>Keep this page open. The first game will show up here when the host starts.</p><div class="tear"></div><p class="fine">${RULES}</p></div>`;
  if (s === 'final') return `<div class="card pass"><div class="big">${pic(me)}</div><h1>${l.pl === 1 ? 'You won game night!' : `You came ${ord(l.pl)}`}</h1><p>${l.pl === 1 ? 'The grand prize is yours.' : l.pl === 2 ? 'You get the runner-up gift.' : 'Thanks for playing!'}</p><b class="tot">${l.t} points</b></div>${lead()}`;
  if (s === 'results') { const R = ranked(g), r = R.find(r => r.p.includes(me)); return r ? `<div class="card pass"><p class="lab">${x.n}</p><h1>${r.v.give ? 'You gave up' : `You came ${ord(r.pl)}`}</h1><b class="tot">+${r.pts} point${r.pts === 1 ? '' : 's'}</b><p>${E(words(g, r.v))}</p></div><p class="after">Next game coming up. You have ${l.t} point${l.t === 1 ? '' : 's'} so far.</p>` : `<div class="card pass"><h1>You’re in for the next one</h1></div>`; }
  if (s === 'wheel') return wheelMe();
  if (s === 'quiz') return quizMe();
  const mine = teamsOk(g) ? rows(g).find(r => r.p.includes(me)) : null, mates = mine?.p.filter(i => i !== me) || [];
  if (s === 'intro') return `${art(g)}<div class="card"><p class="lab">${progress()}</p><h1>${x.n}</h1><p>${x.how}</p><p class="win">${winText(g)}</p>${x.duo ? `<p class="mate">${mates.length ? `${mates.map(i => pic(i)).join('')}<b>You’re with ${E(listed(mates.map(name)))}</b>` : 'The host is drawing teams.'}</p>` : ''}</div><p class="after">Get ready. The host will start ${x.t ? 'the timer' : 'soon'}.</p>`;
  if (!mine) return `<div class="card"><h1>${x.n}</h1><p>The host is drawing new teams.</p></div>`;
  const v = mineNow(g, mine.k), team = mates.length ? 'your team' : 'you';
  if (v) { const st = v.give ? 'give' : sig(v) === sig(val(g, mine.k)) ? state(g, mine.k) : 'sent';
    return `<div class="card pass ${st}"><p class="lab">${x.n}</p><h1>${v.give ? 'You gave up' : E(words(g, v))}</h1><div class="tear"></div><p>${st === 'give' ? 'No points for this one. Changed your mind? Ask the host.' : st === 'ok' ? `<b class="yes">${ic('check')} Approved</b>` : 'Sent! The host is checking it.'}</p></div><p class="after">Waiting for everyone else.</p>`; }
  if (quit) return `<div class="card pass"><h1>Give up on this game?</h1><p>${mates.length ? 'Your whole team gets' : 'You’ll get'} 0 points for it.</p>${btn('mgive', 'Yes, give up', 'red')}${btn('mquit', 'Keep playing', 'soft')}</div>`;
  const give = link('mquit', 'Give up on this game');
  if (s === 'ready') return `<div class="card pass count"><p class="lab">${x.n}</p><h1>Get ready</h1><b class="three" id="three" data-own="1">3</b></div>`;
  const back = res(g).back?.[mine.k] ? '<p class="note">The host sent your score back. Please check it and send it again.</p>' : '';
  if (s === 'play' && x.k === TIME && !has(form.s) && !form.out) return `<div class="card pass">${ring()}<button class="slam" data-a="mdone">I’m done!</button><p class="fine">${mates.length ? 'Tap the second your team finishes.' : 'Tap it the second you finish.'}</p></div>${give}`;
  if (s === 'play' && x.k === COUNT && !back) return `<div class="card pass">${ring()}<h2>Go!</h2><p>${x.how}</p><p class="fine">You’ll enter your score when time runs out.</p></div>${give}`;
  const wait = x.solo ? '<p class="note">Haven’t had your turn yet? Just wait. This comes back.</p>' : '';
  return `<div class="card">${timeUp() ? '<p class="up">Time’s up!</p>' : ''}${back || wait}${mates.length ? `<p class="fine">Only one person on ${team} needs to send this.</p>` : ''}${entry(g)}${btn('msend', sending ? 'Sending…' : 'Send my score', 'gold', draft(g) && !sending ? '' : 'disabled')}</div>${give}`;
}

// ================= the host's phone
function hostUI() {
  if (!net.host) return `<main class="screen" data-k="pin"><div class="card"><h1>Host sign-in</h1><form id="pinform"><label for="pin">Host PIN</label><input id="pin" type="password" autocomplete="off" placeholder="PIN"><p class="err" id="pinmsg" role="alert"></p><button class="btn gold">Sign in</button></form>${link('role', 'Go back', 'data-r=""')}</div></main>`;
  const s = step(), [body, dock] = stageHost(s);
  return `<header><b class="ttl">${s === 'lobby' ? 'Before you start' : s === 'final' ? 'Final scores' : progress()}</b><button class="menu" data-a="sheet" data-s="menu" aria-label="Menu">${ic('menu')}<span>Menu</span></button></header><main class="screen host" data-k="h-${s}-${cur() || ''}">${body}</main>${dock ? `<footer class="dock">${dock}</footer>` : ''}`;
}
const guestTile = i => `<button class="guest" data-k="g${i}" data-a="sheet" data-s="guest" data-i="${i}">${pic(i)}<b>${E(name(i))}</b><small>${i === me ? 'You' : net.seats.includes(i) ? 'On their phone' : 'No phone'}</small></button>`;
function timeLine(g) { return G[g].t ? `<div class="line"><span>${G[g].k === WHEEL ? 'Seconds per turn' : G[g].k === QUIZ ? 'Seconds per question' : 'Timer'}</span>${stepper('len', lenOf(g), '', `data-g="${g}"`)}</div>` : ''; }
function stageHost(s) {
  const g = cur(), x = G[g];
  if (s === 'lobby') { const n = nextGame();
    return [`<button class="card row" data-a="sheet" data-s="nights"><span><b>${E(tonight().n)}</b><small>${day(tonight().d) || 'No date yet'}</small></span><em>Change</em></button><section class="card tix"><h1>Get everyone in</h1><p>Each person scans this and types their own name.</p><div class="qr">${qr()}</div><p class="url">${E(url())}</p></section>
    <h2>${P.length ? `${P.length} player${P.length === 1 ? '' : 's'}` : 'No players yet'}</h2><div class="guests">${P.map(guestTile).join('')}${P.length < MAXP ? `<button class="guest add" data-a="sheet" data-s="add">${ic('plus')}<b>Add</b><small>No phone needed</small></button>` : ''}</div>${joined() ? '' : btn('sheet', 'I’m playing too', 'soft', 'data-s="self"')}
    <button class="card row" data-a="sheet" data-s="games"><span><b>${GAMES.length} games tonight</b><small>${E(GAMES.slice(0, 3).map(g => g.n).join(', '))}${GAMES.length > 3 ? ' and more' : ''}</small></span><em>Change</em></button>`,
    btn('begin', P.length < 2 ? 'Waiting for 2 players' : totals().n ? `Continue with ${n ? n.n : 'the results'}` : 'Start game night', 'gold', P.length < 2 ? 'disabled' : '')]; }
  if (s === 'final') { const { L, tie } = totals();
    return [(tie ? `<div class="card"><h1>It’s a tie for ${tie[0].pl === 1 ? '1st' : '2nd'}</h1><p>Play one last quick round of Straw Suck Up. Then tap who won it.</p>${tie.map(l => btn('tb', `${pic(l.i)}${E(name(l.i))}`, 'soft wide', `data-i="${l.i}"`)).join('')}</div>` : `<div class="card pass"><p class="lab">Grand prize</p><div class="big">${pic(L[0].i)}</div><h1>${E(name(L[0].i))}</h1><div class="tear"></div><p class="lab">Runner-up gift</p><p class="mate">${pic(L[1].i)}<b>${E(name(L[1].i))}</b></p></div>`) + lead() + (S.tiebreak?.order?.length ? link('untb', 'Undo the tie-break') : '') + btn('sheet', 'Add another game', 'soft', 'data-s="games"'), '']; }
  if (s === 'results') { const R = ranked(g), n = nextGame(); return [`<div class="card"><p class="lab">Results</p><h1>${x.n}</h1>${rankList(g, R)}</div>${link('fix', 'Fix a score')}`, btn('next', n ? `Next: ${n.n}` : 'See who won', 'gold')]; }
  if (s === 'wheel') return wheelHost();
  if (s === 'quiz') return quizHost();
  if (s === 'intro') { const ok = teamsOk(g);
    const teams = x.duo ? `<section class="card"><h2>Teams</h2>${ok ? `<p class="fine">${pick === null ? 'To swap two people, tap one and then the other.' : `Now tap who trades places with ${E(name(pick))}.`}</p><div class="teams">${res(g).teams.map((t, j) => `<div data-k="tm${j}">${t.map(i => `<button data-a="swap" data-i="${i}" aria-pressed="${pick === i}">${pic(i)}${E(name(i))}</button>`).join('')}</div>`).join('')}</div>${btn('draw', 'Shuffle teams', 'soft')}` : `<p>${P.length % 2 ? 'Pairs, plus one team of three.' : 'Everyone gets a random partner.'}</p>${btn('draw', 'Draw teams', 'gold')}`}</section>` : '';
    return [`${art(g)}<section class="card"><h1>${x.n}</h1><p>${x.how}</p><p class="need"><b>You need</b> ${x.need}</p>${timeLine(g)}${x.k === WHEEL ? `<button class="line" data-a="sheet" data-s="phrases"><span>Phrases</span><em>${phr ? phr.length + ' ready. ' : ''}See or add</em></button>` : ''}${x.k === QUIZ ? `<button class="line" data-a="sheet" data-s="questions"><span>Questions</span><em>${qs ? qs.length + ' ready. ' : ''}See or add</em></button>` : ''}</section>${teams}${GAMES.filter(g => !points(g.id)).length > 1 ? link('skip', 'Skip this game') : ''}`,
    x.k === WHEEL ? btn('wnext', 'Start the wheel', 'gold') : x.k === QUIZ ? btn('qnext', 'Start the quiz', 'gold') : x.t ? btn('start', 'Start the timer', 'gold', ok ? '' : 'disabled') : btn('enter', 'Everyone’s done. Enter scores', 'gold', ok ? '' : 'disabled')]; }
  if (s === 'ready' || s === 'play') {
    const R = rows(g), stop = x.k === TIME && s === 'play' ? `<section class="card"><h2>Tap when they finish</h2><p class="fine">Players can also tap “I’m done” on their own phone.</p>${R.map(r => { const v = val(g, r.k); return `<div class="line" data-k="${r.k}">${faces(r)}<span>${E(label(r))}</span>${score(g, v) === null ? `<button class="btn red sm" data-a="lap" data-k2="${r.k}">Stop</button>` : `<em>${E(words(g, v))}</em>`}</div>`; }).join('')}</section>` : '';
    return [`<div class="card pass">${s === 'ready' ? '<h1>Get ready</h1><b class="three" id="three" data-own="1">3</b>' : ring()}<div class="two">${s === 'play' ? btn('pause', clk().on ? 'Pause' : 'Keep going', 'soft') : ''}${btn('restart', 'Start over', 'soft')}</div></div>${stop}`, btn('enter', x.k === TIME ? 'Everyone’s done' : 'End early', x.k === TIME ? 'gold' : 'soft')]; }
  // checking scores
  const R = rows(g), by = t => R.filter(r => t.includes(state(g, r.k))), sent = by(['sent']), wait = by(['wait']), ok = by(['ok', 'give']);
  if (!teamsOk(g)) return [`<section class="card"><h1>Someone joined or left</h1><p>Draw the teams again to carry on.</p>${btn('draw', 'Draw teams', 'gold')}</section>`, ''];
  return [`${timeUp() ? '<p class="up">Time’s up!</p>' : ''}<h1 class="top">${sent.length ? 'Is this right?' : wait.length ? 'Waiting for scores' : 'All scores are in'}</h1>
  ${sent.length > 1 ? btn('okall', `Approve all ${sent.length}`, 'soft') : ''}
  ${sent.map(r => `<section class="card check" data-k="c${r.k}"><div>${faces(r)}<span>${E(label(r))}<b>${E(words(g, val(g, r.k)))}</b></span></div><div class="two">${btn('back', 'Send back', 'soft', `data-r="${r.k}"`)}${btn('ok', `${ic('check')} Approve`, 'green', `data-r="${r.k}"`)}</div></section>`).join('')}
  ${wait.length ? `<section class="card"><h2>Still to come</h2>${wait.map(r => `<div class="line" data-k="w${r.k}">${faces(r)}<span>${E(label(r))}</span>${btn('edit', 'Enter', 'soft sm', `data-r="${r.k}"`)}</div>`).join('')}${x.k === TIME && !x.cups && wait.length > 1 ? btn('restout', 'Mark all “didn’t finish”', 'soft') : ''}</section>` : ''}
  ${ok.length ? `<section class="card"><h2>Approved</h2>${ok.map(r => `<button class="line" data-k="o${r.k}" data-a="edit" data-r="${r.k}">${faces(r)}<span>${E(label(r))}</span><em>${E(words(g, val(g, r.k)))} ${ic('pencil')}</em></button>`).join('')}</section>` : ''}
  ${x.t ? link('restart', x.solo || x.k === TIME ? 'Run the timer for the next group' : 'Run the timer again') : ''}`,
  `${btn('finish', 'Show the results', 'gold', cleared(g) ? '' : 'disabled')}${cleared(g) ? '' : `<p>${sent.length ? `${sent.length} to approve` : ''}${sent.length && wait.length ? ', ' : ''}${wait.length ? `${wait.length} still to come` : ''}</p>`}`];
}

// ================= sheets that slide up over the page
function sheetUI() {
  if (!sheet) return ''; const s = sheet.s; let h = '';
  if (s === 'menu') h = `<h1>Menu</h1><div class="list"><button data-a="sheet" data-s="nights">Game nights<em>${net.events.length}</em></button><button data-a="sheet" data-s="players">Players<em>${P.length}</em></button><button data-a="sheet" data-s="games">Games and order<em>${GAMES.length}</em></button><button data-a="sheet" data-s="scores">Scores</button><button data-a="sheet" data-s="phrases">Fortune Wheel phrases</button><button data-a="sheet" data-s="questions">Quiz questions</button><button data-a="sheet" data-s="tvhelp">Set up the TV</button><button data-a="sheet" data-s="reset">Start over</button><button data-a="signout">Sign out as host</button></div>`;
  if (s === 'tvhelp') h = `<h1>Set up the TV</h1><ol class="steps"><li>On the TV or a laptop plugged into it, open <b>${E(url())}</b></li><li>Choose <b>This is the TV</b></li><li>That’s it. The TV follows along by itself.</li></ol>`;
  if (s === 'players') h = `<h1>Players</h1><div class="guests">${P.map(guestTile).join('')}${P.length < MAXP ? `<button class="guest add" data-a="sheet" data-s="add">${ic('plus')}<b>Add</b><small>No phone needed</small></button>` : ''}</div><div class="qr sm">${qr()}</div><p class="url">${E(url())}</p>`;
  if (s === 'add') h = `<h1>Add someone without a phone</h1><p>You’ll type in their scores for them.</p><form id="addform"><label for="addnm">Their name</label><input id="addnm" maxlength="18" autocomplete="off" placeholder="Name"><p class="err" id="addmsg" role="alert"></p><button class="btn gold">Add them</button></form>`;
  if (s === 'guest') { const i = +sheet.i; h = P.includes(i) ? `<div class="big">${pic(i)}</div><form id="nameform"><label for="gnm">Name</label><input id="gnm" maxlength="18" autocomplete="off" value="${E(name(i))}"><p class="err" id="addmsg" role="alert"></p><button class="btn gold">Save name</button></form>${net.seats.includes(i) && i !== me ? btn('gfree', 'They got a new phone', 'soft') : ''}${btn('gdrop', `Remove ${E(name(i))}`, 'soft')}` : '<h1>They left the party</h1>'; }
  if (s === 'look' || s === 'self') h = joinUI(joined());
  if (s === 'scores') { const t = totals(); h = `<h1>${t.n ? `After ${t.n} game${t.n > 1 ? 's' : ''}` : 'Scores'}</h1>${lead()}<p class="fine">${RULES}</p>${t.n ? `<div class="tbl"><table><thead><tr><th>Game</th>${P.map(i => `<th>${pic(i)}</th>`).join('')}</tr></thead><tbody>${GAMES.filter(g => points(g.id)).map(g => { const p = points(g.id); return `<tr><td>${g.n}</td>${P.map(i => `<td>${p[i] ?? ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>` : ''}`; }
  if (s === 'edit') { const r = rows(cur()).find(r => r.k === sheet.k); h = r ? `<div class="mate">${faces(r)}<b>${E(label(r))}</b></div>${form.give ? `<h3>Gave up, 0 points</h3>${link('freset', 'Change')}` : entry(cur(), 1)}${btn('esave', 'Save score', 'gold', draft(cur()) ? '' : 'disabled')}${form.give ? '' : link('egive', 'They gave up')}` : ''; }
  if (s === 'reset') h = `<h1>Start over?</h1><p>This can’t be undone.</p>${btn('wipe', 'Clear scores, keep players', 'soft')}${btn('wipe', 'Clear everything', 'red', 'data-all="1"')}`;
  if (s === 'phrases') h = phrasesUI();
  if (s === 'games') h = gamesUI();
  if (s === 'questions') h = questionsUI();
  if (s === 'question') h = questionUI(sheet.i);
  if (s === 'nights') h = nightsUI();
  if (s === 'night') h = nightUI(sheet.i);
  if (s === 'ndel') { const e = net.events.find(e => e.id === sheet.i); h = e ? `<h1>Delete ${E(e.n)}?</h1><p>Its players and scores go too. This can’t be undone.</p>${btn('ndrop', 'Delete it', 'red')}${btn('sheet', 'Keep it', 'soft', 'data-s="nights"')}` : '<h1>Already deleted</h1>'; }
  return `<div class="shade" data-a="close"></div><section class="sheet" role="dialog" aria-modal="true" data-k="s-${s}${sheet.i ?? ''}${sheet.k ?? ''}"><button class="x" data-a="close" aria-label="Close">${ic('x')}</button>${h}</section>`;
}
function nightsUI() {
  const now = ymd(), by = (a, b) => a.d.localeCompare(b.d), next = net.events.filter(e => !e.d || e.d >= now).sort(by), past = net.events.filter(e => e.d && e.d < now).sort((a, b) => by(b, a));
  const list = l => `<ol class="order">${l.map(e => `<li data-k="n${e.id}"><span>${E(e.n)}<small>${e.d === now ? 'Today, ' : ''}${day(e.d) || 'No date yet'}</small></span>${e.id === net.e ? '<em>Open now</em>' : `<button class="btn soft sm" data-a="nopen" data-i="${e.id}">Open</button>`}<button class="x2" data-a="sheet" data-s="night" data-i="${e.id}" aria-label="Edit ${E(e.n)}">${ic('pencil')}</button></li>`).join('')}</ol>`;
  return `<h1>Game nights</h1><p>Each one has its own players and scores. The TV and every phone follow the one that’s open.</p>${next.length ? list(next) : ''}${past.length ? `<h2>Past</h2>${list(past)}` : ''}${btn('sheet', `${ic('plus')} Add a game night`, 'gold', 'data-s="night"')}`;
}
function nightUI(id) {
  const e = net.events.find(e => e.id === id); if (id && !e) return '<h1>That game night was deleted</h1>';
  return `<h1>${e ? 'Edit game night' : 'Add a game night'}</h1><form id="nightform"><label for="evn">Name</label><input id="evn" data-ef="n" maxlength="32" autocomplete="off" placeholder="Like New Year’s Eve" value="${E(ef.n ?? e?.n ?? '')}"><label for="evd">Date</label><input id="evd" data-ef="d" type="date" value="${E(ef.d ?? e?.d ?? '')}"><p class="err" id="addmsg" role="alert"></p><button class="btn gold">${e ? 'Save' : 'Add it'}</button></form>${e ? (e.id === net.e ? '' : btn('sheet', 'Delete this game night', 'soft', `data-s="ndel" data-i="${e.id}"`)) : '<p class="fine">It starts with the same games, wheel phrases and quiz questions as the one that’s open now.</p>'}`;
}
function gamesUI() {
  const up = GAMES.filter(g => !points(g.id)), now = cur() && !points(cur()) && S.live?.step ? cur() : null, rest = LIB.filter(g => !GAMES.includes(g) && (cat === 'all' || g.c === cat));
  return `<h1>Tonight’s games</h1><ol class="order">${GAMES.map((g, i) => { const d = points(g.id), first = up[0] === g; return `<li data-k="o${g.id}" class="${d ? 'd' : ''}"><i>${i + 1}</i><span>${g.n}<small>${CATS[g.c]}${g.t ? `, ${lenOf(g.id)} sec${g.k === WHEEL ? ' turns' : g.k === QUIZ ? ' each' : ''}` : ''}</small></span>${d ? '<em>Played</em>' : now === g.id ? '<em>Playing now</em>' : `${first ? '<em>Next</em>' : `<button class="btn soft sm" data-a="gnext" data-g="${g.id}">Play next</button>`}${up.length > 1 ? `<button class="x2" data-a="goff" data-g="${g.id}" aria-label="Take out ${g.n}">${ic('x')}</button>` : ''}`}</li>`; }).join('')}</ol>
  <h2>Add more games</h2><div class="chips" role="group" aria-label="Categories">${[['all', 'All'], ...Object.entries(CATS)].map(([k, v]) => `<button data-a="cat" data-c="${k}" aria-pressed="${cat === k}">${v}</button>`).join('')}</div>
  <div class="lib">${rest.map(g => `<article data-k="a${g.id}">${art(g.id)}<h3>${g.n}</h3><p>${g.how}</p><p class="fine">You need: ${g.need}</p>${btn('gon', 'Add', 'soft', `data-g="${g.id}"`)}</article>`).join('') || '<p>Every game in this group is already on your list.</p>'}</div>`;
}
let phrBusy = false;
function loadPhr() { if (phrBusy || phr || !net.host) return; phrBusy = true; net.phrases().then(l => { phr = l; draw(); }).catch(() => {}).finally(() => setTimeout(() => (phrBusy = false), 3000)); }
async function savePhr() { try { await net.phrases(phr.filter(p => p.t.trim())); } catch (x) { oops(x); } }
function phrasesUI() { loadPhr(); return `<h1>Phrases</h1><p>They play in this order. Accents and punctuation are fine.</p>${(phr || []).map((p, i) => `<div class="ph" data-k="ph${i}"><input id="ph-${i}" data-ph="${i}" data-w="t" maxlength="60" placeholder="Phrase" aria-label="Phrase ${i + 1}" value="${E(p.t)}"><input id="phh-${i}" data-ph="${i}" data-w="h" maxlength="30" placeholder="Hint, like Place" aria-label="Hint for phrase ${i + 1}" value="${E(p.h)}"><button class="x2" data-a="phdel" data-i="${i}" aria-label="Delete phrase ${i + 1}">${ic('x')}</button></div>`).join('')}${btn('phadd', `${ic('plus')} Add a phrase`, 'soft')}`; }

// ================= Christmas Quiz. The server keeps the right answer until the question closes.
const FAMILY = ['Who takes the longest to open presents?', 'Who always falls asleep first on Christmas?', 'What is Mom’s favorite Christmas song?', 'Where did we spend Christmas last year?', 'Who once broke an ornament?', 'What dish does Dad always go back for?', 'Who still believed in Santa the longest?', 'What was the best family trip we ever took?'];
let qsBusy = false;
function loadQs() { if (qsBusy || qs || !net.host) return; qsBusy = true; net.questions().then(l => { qs = l; draw(); }).catch(() => {}).finally(() => setTimeout(() => (qsBusy = false), 3000)); }
async function saveQs(list) { const l = await net.questions(list); qs = l; }
function questionsUI() { loadQs(); return `<h1>Quiz questions</h1><p>They’re asked in this order, newest first. This list shows the right answers, so keep it to yourself.</p>${btn('sheet', `${ic('plus')} Add a question`, 'gold', 'data-s="question"')}${qs ? `<ol class="order">${qs.map((q, i) => `<li data-k="qq${i}"><span>${E(q.t)}<small>${E(q.a[0])}</small></span><button class="x2" data-a="sheet" data-s="question" data-i="${i}" aria-label="Edit question ${i + 1}">${ic('pencil')}</button></li>`).join('') || '<li><span>No questions yet</span></li>'}</ol>` : '<p>Loading…</p>'}`; }
function questionUI(i) {
  loadQs(); const q = i === undefined ? null : qs?.[i]; if (i !== undefined && !q) return '<h1>That question was deleted</h1>';
  const f = (k, t, v, max, ph) => `<label for="qf-${k}">${t}</label><input id="qf-${k}" data-ef="${k}" maxlength="${max}" autocomplete="off" placeholder="${ph}" value="${E(ef[k] ?? v ?? '')}">`;
  return `<h1>${q ? 'Edit question' : 'Add a question'}</h1><form id="questionform">${f('t', 'Question', q?.t, 120, 'Who burned the cookies?')}${q ? '' : link('qidea', 'Give me a family idea', 'type="button"')}${f('a0', 'Right answer', q?.a[0], 40, 'Uncle Joe')}${f('a1', 'Wrong answers', q?.a[1], 40, 'Grandma')}${[2, 3].map(k => `<input id="qf-a${k}" data-ef="a${k}" maxlength="40" autocomplete="off" aria-label="Wrong answer ${k}" placeholder="Another one (optional)" value="${E(ef['a' + k] ?? q?.a[k] ?? '')}">`).join('')}<p class="fine">The answers get shuffled when it’s asked.</p><p class="err" id="addmsg" role="alert"></p><button class="btn gold">${q ? 'Save' : 'Add it'}</button>${q ? '' : '<button class="btn soft" value="more">Add it and write another</button>'}</form>${q ? btn('qdel', 'Delete this question', 'soft', `data-i="${i}"`) : ''}`;
}
const quizOn = () => { const q = net.quiz; return q && q.id === res('quiz').r ? q : null; };
const reading = q => q.open && srv() < q.at;
const late = q => q.open && srv() >= q.at + q.sec * 1000;
const clockQ = q => (q.open && !reading(q) ? '<b class="wt" id="qt" data-own="1"></b>' : '');
const myPick = q => (qpick && qpick.id === q.id && qpick.num === q.num ? qpick.c : q.picks?.[me]);
const rightN = (q, i) => q.tally[i]?.n || 0;
// the four answers: buttons for whoever is answering, plain tiles everywhere else
const tiles = (q, o = {}) => `<div class="tiles">${q.a.map((t, c) => { const cls = `t${c} ${q.open ? (o.mine === c ? 'mine' : o.mine !== undefined ? 'dimmed' : '') : q.right === c ? 'right' : 'dimmed'}`, inner = `<i>${'ABCD'[c]}</i><span>${E(t)}</span>${!q.open && q.right === c ? ic('check') : ''}${!q.open && o.faces ? `<em>${P.filter(i => q.picks[i] === c).map(i => pic(i)).join('')}</em>` : ''}`; return o.a ? `<button class="tile ${cls}" data-a="${o.a}" data-c="${c}" ${o.d || ''} ${late(q) ? 'disabled' : ''}>${inner}</button>` : `<div class="tile ${cls}">${inner}</div>`; }).join('')}</div>`;
function quizMe(host) {
  const q = quizOn(); if (!q) return `<div class="card pass"><h1>Christmas Quiz</h1><p>The first question is on its way.</p></div>`;
  const mine = myPick(q), playing = joined(), done = mine !== undefined || q.picked.includes(me), head = `<div class="qhead"><p class="hint">Question ${q.num} of ${q.total}</p>${clockQ(q)}</div><h1 class="ask">${E(q.t)}</h1>`;
  if (reading(q)) return `<div class="wp">${head}<p class="say">Answers in a moment…</p></div>`;
  if (q.open) return `<div class="wp">${head}${playing && !done ? tiles(q, { a: 'qa' }) : tiles(q, { mine })}<p class="say">${late(q) ? 'Time’s up!' : !playing ? `${q.picked.length} of ${P.length} answered` : done ? 'Locked in. Waiting for everyone else.' : 'Tap your answer. You only get one try.'}</p></div>`;
  return `<div class="wp">${head}${playing ? `<p class="verdict ${mine === q.right ? 'yep' : ''}">${mine === q.right ? 'You got it!' : mine === undefined ? 'No answer' : 'Not this time'}</p>` : ''}${tiles(q)}${playing ? `<p class="say">You have ${rightN(q, me)} right so far.</p>` : ''}</div>`;
}
const quizLead = q => `<div class="cash">${[...P].sort((a, b) => rightN(q, b) - rightN(q, a) || (q.tally[a]?.ms || 0) - (q.tally[b]?.ms || 0) || a - b).map(i => `<span data-k="qz${i}">${pic(i)}<em>${E(name(i))}</em><strong>${rightN(q, i)} right</strong></span>`).join('')}</div>`;
function quizHost() {
  loadQs(); const q = quizOn(); if (!q) return [`<div class="card"><h1>Christmas Quiz</h1><p>Ready when you are.</p></div>`, btn('qnext', 'Start the quiz', 'gold')];
  const need = q.open && !reading(q) && !late(q) ? P.filter(i => !net.seats.includes(i) && !q.picked.includes(i)) : [];
  const body = `${quizMe(1)}${need.map(i => `<section class="card" data-k="qh${i}"><p class="mate">${pic(i)}<b>Answer for ${E(name(i))}</b></p>${tiles(q, { a: 'qa', d: `data-for="${i}"` })}</section>`).join('')}${q.open ? '' : quizLead(q)}`;
  if (q.open) return [body, `${btn('qshut', 'Show the answer', 'soft')}<p>${q.picked.length} of ${P.length} answered</p>`];
  return [body, q.more ? `${btn('qnext', `Next question (${q.more} left)`, 'gold')}${link('qfinish', 'Finish the quiz now')}` : btn('qfinish', 'Show the results', 'gold')];
}
function tvQuiz() {
  const q = quizOn(); if (!q) return `<div class="quiz"><h1>Christmas Quiz</h1><p class="how">Phones ready!</p></div>`;
  const many = P.length > 8 ? 'many' : '';
  return `<div class="quiz" data-k="qn${q.num}"><div class="qhead"><p class="lab">Question ${q.num} of ${q.total}</p>${clockQ(q)}</div><h1 class="${q.t.length > 60 ? 'long' : ''}">${E(q.t)}</h1>${reading(q) ? '<p class="how">Get your phone ready…</p>' : tiles(q, { faces: 1 })}<div class="crew ${many}">${P.map(i => `<span data-k="qc${i}" class="${q.open ? (q.picked.includes(i) ? 'ok' : '') : q.picks[i] === q.right ? 'ok' : ''}">${pic(i)}<b>${E(name(i))}</b>${q.open ? '' : `<em>${rightN(q, i)}</em>`}</span>`).join('')}</div></div>`;
}

// ================= Fortune Wheel. The server deals the letters; these only draw what it sends.
const SEGS = [500, 900, 700, 'bankrupt', 650, 300, 800, 'lose', 550, 350, 1000, 450, 600, 750, 'bankrupt', 400, 850, 250, 700, 950]; // same list as api/state.mjs
const HUES = [['#ff5a78', '#c4163c'], ['#ffb03a', '#e07a00'], ['#38c793', '#0b7d57'], ['#49b6f2', '#1668b8'], ['#b57bf0', '#6b32b5'], ['#ffe05a', '#dda400']];
const wheelOn = () => { const w = net.wheel; return w && w.id === res('wheel').r ? w : null; };
const spinning = w => !!w?.spin?.at && srv() < w.settle;
const landing = w => !!w?.spin?.at && srv() >= w.settle - 500 && srv() < w.settle + 1500 && ['land', 'bankrupt', 'lose'].includes(w.msg?.k);
const angle = w => { const s = w?.spin; if (!s) return 0; const t = s.at ? Math.min(1, Math.max(0, (srv() - s.at) / s.dur)) : 1; return s.from + (s.to - s.from) * (1 - (1 - t) ** 3.2); };
// while it spins, keep showing the turn and money from before, so nothing gives the result away
const seen = w => (spinning(w) ? w.before : { turn: w.turn, cash: w.cash });
const plainL = c => c.replace(/[đĐ]/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(), isAbc = c => /^[A-Z]$/.test(plainL(c));
const WHEELFACE = (() => {
  const n = SEGS.length, A = (2 * Math.PI) / n, pt = (r, a) => `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`; let hue = 0;
  const defs = HUES.map(([a, b], i) => `<radialGradient id="wg${i}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="240"><stop offset=".2" stop-color="${b}"/><stop offset=".72" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`).join('') + '<radialGradient id="wgb" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="240"><stop offset=".2" stop-color="#050304"/><stop offset=".75" stop-color="#3a3338"/><stop offset="1" stop-color="#0c080a"/></radialGradient><radialGradient id="wgl" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="240"><stop offset=".2" stop-color="#c9c4bb"/><stop offset=".75" stop-color="#fff"/><stop offset="1" stop-color="#cfc9bd"/></radialGradient><linearGradient id="wrim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0c0"/><stop offset=".3" stop-color="#d99a35"/><stop offset=".55" stop-color="#ffe6a3"/><stop offset="1" stop-color="#8f5512"/></linearGradient>';
  const wedges = SEGS.map((v, i) => {
    const bad = typeof v === 'string', c = v === 'bankrupt' ? 'wgb' : v === 'lose' ? 'wgl' : 'wg' + hue++ % HUES.length, dark = v === 'lose' || c === 'wg5', t = v === 'bankrupt' ? 'BANKRUPT' : v === 'lose' ? 'LOSE TURN' : '$' + v;
    let r = 226; const L = [...t].map((ch, j) => { const s = bad ? 21 - j * 0.9 : ch === '$' ? 26 : ([0, 40, 36, 32, 28][j] || 28) * (v > 999 ? 0.86 : 1); r -= s * (bad ? 0.86 : 0.9); const y = -r - 0; return ch === ' ' ? ((r += s * 0.4), '') : `<text y="${y.toFixed(1)}" style="font-size:${s.toFixed(1)}px">${ch}</text>`; }).join('');
    return `<path d="M0 0L${pt(240, i * A)}A240 240 0 0 1 ${pt(240, (i + 1) * A)}Z" fill="url(#${c})"/><path d="M0 0L${pt(240, i * A)}" stroke="#ffe9b0" stroke-width="1.6"/><g class="${dark ? 'dk' : ''}" transform="rotate(${((i + 0.5) * 360) / n})">${L}</g>`;
  }).join('');
  const pegs = SEGS.map((_, i) => `<circle cx="${(247 * Math.sin(i * A)).toFixed(1)}" cy="${(-247 * Math.cos(i * A)).toFixed(1)}" r="5" fill="#fff6d8" stroke="#8f5512" stroke-width="1.5"/>`).join('');
  return `<svg class="wf" viewBox="-260 -260 520 520" aria-hidden="true"><defs>${defs}</defs><circle r="256" fill="url(#wrim)"/><circle r="241" fill="#2b0b13"/>${wedges}${pegs}<circle r="62" fill="url(#wrim)"/><circle r="54" fill="#7a1229"/><path d="M0 -36L10 -12.5 35.500 -10.300 16.200 6.400 22.200 31.300 0 18-22.200 31.300-16.200 6.400-35.500 -10.300-10 -12.500Z" fill="#f0bd57"/></svg>`;
})();
const wheelDisc = () => `<div class="disc"><i class="edge"></i><i class="edge e2"></i><i class="edge e3"></i><div class="spin" data-own="1">${WHEELFACE}</div><i class="gloss"></i></div><i class="ptr"></i>`;
// the letter wall: words packed into rows, centred on a grid of tiles
function wall(w, COLS, MIN) {
  const m = w?.msg || {}, words = (w?.board || '').split(' ').filter(Boolean), lines = [];
  for (const x of words) { const l = lines.at(-1); if (l && [...l.join(' ')].length + 1 + [...x].length <= COLS) l.push(x); else lines.push([x]); }
  const cols = Math.max(COLS, ...lines.map(l => [...l.join(' ')].length)), nr = Math.max(MIN, lines.length), off = Math.floor((nr - lines.length) / 2); let h = '';
  for (let r = 0; r < nr; r++) { const t = [...(lines[r - off]?.join(' ') || '')], pad = Math.floor((cols - t.length) / 2);
    for (let c = 0; c < cols; c++) { const ch = t[c - pad]; h += ch === undefined || ch === ' ' ? '<i></i>' : ch === '_' ? '<b class="h"></b>' : isAbc(ch) ? `<b class="${m.k === 'hit' && plainL(ch) === m.l ? 'new' : ''}">${E(ch)}</b>` : `<b class="p">${E(ch)}</b>`; } }
  return `<div class="wall" style="--c:${cols};--r:${nr}" role="img" aria-label="${w ? `${E(w.hint)}: ${E(w.board.replace(/_/g, 'blank '))}` : 'Letter board'}">${h}</div>`;
}
function sayW(w) {
  if (spinning(w)) return `${name(w.order[w.before.turn])} is spinning`; const m = w.msg || {}, n = name(m.i), t = name(w.order[w.turn]);
  const turn = w.phase === 'solved' || m.k === 'land' ? '' : ` ${t}’s turn.`;
  return { new: `${t} goes first.`, land: `${n}, pick a letter for ${cash(m.v)} each.`, bankrupt: `${n} went bankrupt!${turn}`, lose: `${n} loses a turn.${turn}`, hit: `${m.c > 1 ? `${m.c} ${m.l}’s` : `One ${m.l}`}!${m.v ? ` ${cash(m.v)} for ${n}.` : ''}${m.i === w.order[w.turn] ? ' Go again.' : turn}`, miss: `Sorry, no ${m.l}.${turn}`, wrong: `That’s not it.${turn}`, time: `${n} ran out of time.${turn}`, skip: `${n} was skipped.${turn}`, give: `${n} gave up on this one.${turn}`, solved: `${n} solved it! +${cash(m.v)}`, none: 'Nobody solved this one.' }[m.k] || '';
}
const clockW = w => (w.phase === 'solved' || spinning(w) ? '' : '<b class="wt" id="wt" data-own="1"></b>');
const moneyW = w => { const v = seen(w); return `<div class="cash">${w.order.map((i, k) => `<span data-k="m${i}" class="${w.phase !== 'solved' && k === v.turn ? 'on' : ''} ${w.out.includes(i) ? 'out' : ''}">${pic(i)}<em>${E(name(i))}</em><strong>${cash(v.cash[i])}</strong></span>`).join('')}</div>`; };
const usedW = w => `<div class="abc">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => `<span class="${w.letters.includes(l) ? 'u' : ''}">${l}</span>`).join('')}</div>`;
// the controls for whoever's turn it is; the host can also use them for someone without a phone
function padW(w, i, forHost) {
  const d = forHost ? `data-for="${i}"` : '', money = w.cash[i] || 0, keys = (L, no) => `<div class="keys k${L.length}">${[...L].map(l => `<button data-a="wl" data-l="${l}" ${d} ${w.letters.includes(l) || no ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
  if (spinning(w)) return '';
  if (mode === 'solve') return `<form id="solveform" ${d}><label for="guess">What’s the phrase?</label><input id="guess" data-guess="1" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="80" placeholder="Type all of it" value="${E(guess)}"><button class="btn gold">Solve it</button>${link('wmode', 'Back', 'data-m="" type="button"')}</form>`;
  if (w.phase === 'letter') return `<h3>Pick a letter for ${cash(w.value)} each</h3>${keys('BCDFGHJKLMNPQRSTVWXYZ')}`;
  if (mode === 'vowel' || w.free) return `<h3>${w.free ? 'Only vowels are left' : 'Pick a vowel for $250'}</h3>${keys('AEIOU')}<div class="two">${w.free ? '' : btn('wmode', 'Back', 'soft', 'data-m=""')}${btn('wmode', 'Solve it', 'soft', 'data-m="solve"')}</div>`;
  return `${btn('wspin', 'Spin the wheel', 'gold huge', d)}<div class="two">${btn('wmode', 'Buy a vowel<small>$250</small>', 'soft', `data-m="vowel" ${money < 250 ? 'disabled' : ''}`)}${btn('wmode', 'Solve it', 'soft', 'data-m="solve"')}</div>`;
}
function wheelMe(host) {
  const w = wheelOn(); if (!w) return `<div class="card pass"><h1>Fortune Wheel</h1><p>Watch the TV. When it’s your turn, your spin button shows up here.</p></div>`;
  const t = w.order[seen(w).turn], mine = w.phase !== 'solved' && t === me, playing = w.order.includes(me), out = w.out.includes(me), sp = spinning(w);
  if (quit && playing && !out && w.phase !== 'solved') return `<div class="card pass"><h1>Give up on this phrase?</h1><p>You keep your money and come back for the next one.</p>${btn('wgive', 'Yes, give up', 'red')}${btn('mquit', 'Keep playing', 'soft')}</div>`;
  const showWheel = sp || landing(w) || (mine && w.phase === 'spin' && !mode && !w.free);
  return `<div class="wp"><p class="hint">${E(w.hint || 'Phrase ' + w.num)}</p>${wall(w, 12, 3)}${mine && !sp ? `<p class="say you"><span>Your turn!</span> ${clockW(w)}</p>` : `<p class="say"><span>${E(sayW(w))}</span> ${clockW(w)}</p>`}
  ${showWheel ? `<div class="half ${mine && w.phase === 'spin' && !sp ? 'go' : ''}" data-k="half">${wheelDisc()}${landing(w) && !sp ? `<b class="pop">${w.msg.k === 'land' ? cash(w.msg.v) : w.msg.k === 'lose' ? 'Lose a turn' : 'Bankrupt'}</b>` : ''}</div>` : ''}
  ${mine ? `<div class="pad">${padW(w, me)}</div>` : showWheel ? '' : usedW(w)}${playing || me < 0 ? '' : '<p class="fine">You’ll join in on the next phrase.</p>'}${host ? '' : moneyW(w)}${playing && !out && w.phase !== 'solved' && !sp && !host ? link('mquit', 'Give up on this phrase') : ''}</div>`;
}
function wheelHost() {
  const w = wheelOn(); if (!w) return [`<div class="card"><h1>Fortune Wheel</h1><p>Ready when you are.</p></div>`, btn('wnext', 'Start the wheel', 'gold')];
  loadPhr(); const t = w.order[seen(w).turn], more = (phr?.length || 0) - w.num, mine = t === me, noPhone = !net.seats.includes(t), help = w.phase !== 'solved' && !mine && (noPhone || forThem) && !spinning(w);
  const body = `${wheelMe(1)}${help ? `<section class="card pad"><p class="mate">${pic(t)}<b>You’re playing for ${E(name(t))}</b></p>${padW(w, t, 1)}</section>` : ''}${moneyW(w)}
  ${w.phase === 'solved' ? '' : `<div class="tools">${btn('wskip', 'Skip turn', 'soft sm')}${btn('wreveal', 'Show the answer', 'soft sm')}${mine || noPhone ? '' : btn('wfor', forThem ? 'Stop helping' : `Play for ${E(name(t))}`, 'soft sm')}</div>`}`;
  return [body, w.phase === 'solved' ? (more > 0 ? `${btn('wnext', `Next phrase (${more} left)`, 'gold')}${link('wfinish', 'Finish the wheel now')}` : btn('wfinish', 'Show the results', 'gold')) : ''];
}

// ================= the TV: a 1920 by 1080 stage, scaled to fit the screen
const BULBS = (w, h, r) => `<svg class="bulbs" viewBox="0 0 ${w} ${h}" aria-hidden="true"><rect x="13" y="13" width="${w - 26}" height="${h - 26}" rx="${r}"/><rect x="13" y="13" width="${w - 26}" height="${h - 26}" rx="${r}" class="b2"/></svg>`;
const frame = (g, extra = '') => g === 'quiz' ? `<div class="frame"><img src="s/quiz.jpg" alt="">${BULBS(940, 860, 40)}</div>` : `<div class="frame"><video autoplay muted loop playsinline poster="s/${g}.jpg"><source src="s/${g}.webm" type="video/webm"><source src="s/${g}.mp4" type="video/mp4"></video>${BULBS(940, 860, 40)}${extra}</div>`;
const CONF = Array.from({ length: 70 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--d:${(i * 0.37) % 5}s;--t:${4 + ((i * 7) % 5)}s;--c:${['#f0bd57', '#ff5a78', '#fff4df', '#38c793', '#49b6f2'][i % 5]}"></i>`).join('');
function tvUI() { const s = step(); return `<div id="tv"><div class="stage" id="stage" data-own-style="1"><div class="tvs" data-k="t-${['ready', 'play', 'score'].includes(s) ? 'game' : s}-${s === 'lobby' || s === 'final' ? '' : cur()}">${stageTv(s)}</div></div><div class="tvx">${btn('full', 'Full screen', 'soft sm')}${btn('role', 'Exit', 'soft sm', 'data-r=""')}</div></div>`; }
const scan = () => `<div class="scan">${qr()}<p>Scan to join<b>${E(url())}</b></p></div>`;
function stageTv(s) {
  const g = cur(), x = G[g], many = P.length > 8 ? 'many' : '';
  if (s === 'lobby') return `<div class="lob"><div class="sign">${BULBS(1060, 420, 60)}<div><h1 class="${tonight().n.length > 21 ? 'long' : ''}">${E(tonight().n)}</h1>${tonight().d ? `<p>${day(tonight().d)}</p>` : ''}</div></div><div class="ticket"><div class="qr">${qr()}</div><div><h2>Scan to join</h2><p>Point your phone’s camera here, then type your name.</p><b>${E(url())}</b></div></div><div class="crowd ${many}">${P.map(i => `<span data-k="c${i}">${pic(i)}<b>${E(name(i))}</b></span>`).join('') || '<p>Who’s in first?</p>'}</div></div>`;
  if (s === 'final') { const { L, tie } = totals();
    return tie ? `<div class="duel"><h1>Tied for ${tie[0].pl === 1 ? '1st' : '2nd'}!</h1><div class="crowd">${tie.map(l => `<span>${pic(l.i)}<b>${E(name(l.i))}</b></span>`).join('')}</div><p>One last round of Straw Suck Up decides it.</p></div>` : `<div class="conf">${CONF}</div><div class="champ"><div class="sun"></div>${pic(L[0].i, 'huge')}<h1>${E(name(L[0].i))}</h1><p>wins the grand prize with ${L[0].t} points</p><div class="up2">${pic(L[1].i)}<span><b>${E(name(L[1].i))}</b> gets the runner-up gift</span></div></div><div class="panel side ${many}"><h2>Final scores</h2>${lead()}</div>`; }
  if (s === 'results') { const R = ranked(g), top = [1, 2, 3].map(p => R.filter(r => r.pl === p && r.pts)), pod = [top[1][0], top[0][0], top[2][0]].map((r, i) => r ? `<div class="pod p${r.pl}" data-k="pd${r.k}">${faces(r)}<b>${E(label(r))}</b><small>${E(words(g, r.v))}</small><div><strong>+${r.pts}</strong></div></div>` : '').join('');
    const shown = new Set([top[1][0], top[0][0], top[2][0]].filter(Boolean).map(r => r.k)), rest = R.filter(r => !shown.has(r.k));
    return `<div class="res"><h1>${x.n}</h1><div class="pods">${pod}</div>${rest.length ? `<div class="rest ${rest.length > 6 ? 'many' : ''}">${rest.map(r => `<span data-k="r${r.k}">${faces(r)}<b>${E(label(r))}</b><em>+${r.pts}</em></span>`).join('')}</div>` : ''}</div><div class="panel side ${many}"><h2>After ${totals().n} game${totals().n > 1 ? 's' : ''}</h2>${lead()}</div>`; }
  if (s === 'wheel') return tvWheel();
  if (s === 'quiz') return tvQuiz();
  const crew = teamsOk(g) ? rows(g) : [], late = P.some(i => !net.seats.includes(i)) || P.length < 2;
  if (s === 'intro') return `<div class="intro"><p class="lab">${progress()}</p><h1>${x.n}</h1><p class="how">${x.how}</p><p class="win">${winText(g)}</p>${x.duo ? `<div class="crew ${many}">${crew.map(r => `<span data-k="${r.k}">${faces(r)}<b>${E(label(r))}</b></span>`).join('') || '<p>Drawing teams…</p>'}</div>` : ''}${scan()}</div>${x.k === WHEEL ? `<div class="wheelcam still">${wheelDisc()}</div>` : frame(g)}`;
  const ready = s === 'ready', done = s === 'score';
  return `<div class="intro game"><h1>${x.n}</h1>${ready ? `<b class="three" id="three" data-own="1" data-k="three">3</b>` : done ? `<p class="up" data-k="up">${timeUp() ? 'Time’s up!' : 'Scores, please'}</p><p class="how">Enter your score on your phone. The host checks every one.</p>` : `<div data-k="ring">${ring()}</div>`}
  <div class="crew ${crew.length > 8 ? 'many' : ''}">${crew.map(r => { const t = state(g, r.k); return `<span data-k="${r.k}" class="${t}">${faces(r)}<b>${E(label(r))}</b>${t === 'ok' ? ic('check') : t === 'give' ? '<em>gave up</em>' : ''}</span>`; }).join('')}</div></div>${frame(g)}`;
}
function tvWheel() {
  const w = wheelOn(), sp = spinning(w), ld = landing(w), v = w && seen(w), pods = (a, b) => (w ? w.order.map((i, k) => [i, k]).filter(([, k]) => k % 2 === a).map(([i, k]) => `<div data-k="q${i}" class="${w.phase !== 'solved' && k === v.turn ? 'on' : ''} ${w.out.includes(i) ? 'out' : ''} ${w.phase === 'solved' && w.msg?.k === 'solved' && w.msg.i === i ? 'on' : ''}">${pic(i)}<span><em>${E(name(i))}</em><strong>${cash(v.cash[i])}</strong></span></div>`).join('') : '');
  const n = w ? w.order.length : 0, size = n > 8 ? 's' : n > 6 ? 'm' : 'l';
  return `<div class="show ${sp || ld ? 'cam' : ''} ${w?.phase === 'solved' && w.msg?.k === 'solved' ? 'won' : ''}"><div class="beam"></div><div class="beam b"></div>
  <div class="board">${BULBS(1500, 610, 54)}${wall(w, 13, 4)}<div class="ledge"><b>${w ? E(w.hint || 'Phrase ' + w.num) : 'Fortune Wheel'}</b><span>${w ? E(sayW(w)) : 'Get ready to spin'}</span>${w ? clockW(w) : ''}</div></div>
  ${w ? usedW(w) : ''}<div class="pods2 left ${size}">${pods(0)}</div><div class="pods2 right ${size}">${pods(1)}</div>
  <div class="dim"></div><div class="wheelcam ${sp || ld ? 'near' : ''}">${wheelDisc()}</div>${ld && !sp ? `<b class="pop ${w.msg.k}">${w.msg.k === 'land' ? cash(w.msg.v) : w.msg.k === 'lose' ? 'Lose a turn' : 'Bankrupt'}</b>` : ''}${w?.phase === 'solved' && w.msg?.k === 'solved' ? `<div class="conf">${CONF}</div>` : ''}</div>`;
}

// ================= drawing: only the parts that changed are touched, so nothing jumps, blinks or loses focus
const key = n => (n.nodeType === 1 ? n.dataset.k : undefined);
function morph(a, b) {
  const want = [...b.childNodes]; let i = 0;
  for (const n of want) {
    let c = a.childNodes[i]; const k = key(n);
    if (k !== undefined) { const f = [...a.childNodes].find((x, j) => j >= i && key(x) === k && x.nodeName === n.nodeName); if (f && f !== c) { a.insertBefore(f, c || null); c = f; } }
    if (c && c.nodeName === n.nodeName && key(c) === k) {
      if (c.nodeType === 3) { if (c.data !== n.data) c.data = n.data; }
      else if (!n.dataset?.own) {
        for (const t of [...c.attributes]) if (!n.hasAttribute(t.name) && !(t.name === 'style' && n.dataset?.ownStyle)) c.removeAttribute(t.name);
        for (const t of n.attributes) if (c.getAttribute(t.name) !== t.value) c.setAttribute(t.name, t.value);
        if (c.nodeName === 'INPUT') { if (document.activeElement !== c && c.value !== n.value) c.value = n.value; } else morph(c, n);
      }
    } else if (c && k === undefined && key(c) === undefined) a.replaceChild(n, c); else a.insertBefore(n, c || null);
    i++;
  }
  while (a.childNodes.length > i) a.lastChild.remove();
}
const tpl = document.createElement('template'); let stageKey = '';
function draw() {
  if (!open) return;
  const h = role === 'tv' ? tvUI() : role === 'host' ? hostUI() : role === 'join' ? playerUI() : chooseUI();
  tpl.innerHTML = h + sheetUI() + (net.error ? `<p class="offline" role="status">${E(net.error)}</p>` : '');
  morph($('app'), tpl.content); document.body.className = `r-${role || 'none'}${sheet ? ' over' : ''}${document.body.classList.contains('idle') ? ' idle' : ''}`;
  for (const v of document.querySelectorAll('video')) if (v.paused) { v.muted = true; v.play().catch(() => {}); }
  const k = document.querySelector('main')?.dataset.k || ''; if (k !== stageKey) { stageKey = k; scrollTo(0, 0); }
  fit(); tick(); paint();
}
function fit() { const s = $('stage'); if (s) { const k = Math.min(innerWidth / 1920, innerHeight / 1080); s.style.transform = `translate(-50%,-50%) scale(${k})`; } }
addEventListener('resize', fit);

// ---------- sound
let ac = null, last = {};
function tone(f, d, v = 0.2, type = 'triangle', at = 0) { try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } catch {} }
const SND = { tick: () => tone(1500, 0.03, 0.06, 'square'), beep: () => tone(620, 0.16), go: () => { tone(930, 0.5, 0.25); tone(1395, 0.5, 0.12); }, end: () => [0, 0.22, 0.44].forEach(a => tone(300, 0.2, 0.25, 'sawtooth', a)), ding: n => { for (let i = 0; i < Math.min(n, 6); i++) { tone(1320, 0.7, 0.2, 'sine', i * 0.24); tone(2640, 0.4, 0.06, 'sine', i * 0.24); } }, buzz: () => { tone(140, 0.55, 0.25, 'sawtooth'); tone(147, 0.55, 0.2, 'sawtooth'); }, sad: () => [392, 370, 349, 294].forEach((f, i) => tone(f, 0.3, 0.2, 'sawtooth', i * 0.24)), win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.45, 0.2, 'triangle', i * 0.13)) };
const loud = () => role === 'tv' || role === 'host';

// ---------- ticking: clocks, countdowns and moments that change the step
let sigNow = '', lateFor = -1;
const lap = s => { const m = Math.floor(s / 60); return m ? `${m}:${(s % 60).toFixed(1).padStart(4, '0')}` : s.toFixed(1); };
function tick() {
  if (!open) return; const s = step(), c = clk(), w = s === 'wheel' ? wheelOn() : null, z = s === 'quiz' ? quizOn() : null, now = [s, cur(), w && spinning(w), w && landing(w), w?.n, z && [z.num, z.open, reading(z), late(z)]].join();
  if (now !== sigNow) { const was = sigNow; sigNow = now; if (was) { moment(s, w, z); draw(); return; } }
  if (c && (s === 'play' || s === 'ready')) {
    const e = el(), down = G[cur()].k === COUNT, t = $('clock'), arc = $('arc'), th = $('three');
    if (th) { const n = String(Math.min(3, Math.max(1, Math.ceil(-e)))); if (th.textContent !== n) { th.textContent = n; th.classList.remove('hit'); void th.offsetWidth; th.classList.add('hit'); if (loud()) SND.beep(); } }
    if (t) { t.textContent = down ? Math.max(0, Math.ceil(c.len - e)) : lap(Math.min(e, c.len)); const hot = c.len - e <= 10; t.parentNode.classList.toggle('hot', hot); arc?.setAttribute('stroke-dashoffset', String((100 * Math.min(e, c.len)) / c.len)); const q = Math.ceil(c.len - e); if (loud() && c.on && q <= 5 && q > 0 && last.q !== q) SND.beep(); last.q = q; }
  }
  if (z?.open) { const n = Math.min(z.sec, Math.max(0, Math.ceil(z.at / 1000 + z.sec - srv() / 1000))), e = $('qt'); if (e && e.textContent !== n + '') { e.textContent = n; e.classList.toggle('hot', n <= 5); if (role === 'tv' && n <= 5 && n > 0) SND.beep(); } }
  if (w?.deadline) { const n = Math.min(w.sec, Math.max(0, Math.ceil((w.deadline - srv()) / 1000))), e = $('wt'); if (e && e.textContent !== n + '') { e.textContent = n; e.classList.toggle('hot', n <= 5); }
    // the TV and the host's phone report a turn that ran out; other phones only step in if they don't
    if (lateFor !== w.n && srv() > w.deadline + (loud() ? 1000 : 5000)) { lateFor = w.n; net.late(w.n).then(draw).catch(() => (lateFor = -1)); } }
}
function moment(s, w, z) {
  if (z) { const k = z.num + (z.open ? (reading(z) ? 'r' : 'o') : 'x'); if (last.z !== k) { if (role === 'tv') k.endsWith('o') ? SND.go() : k.endsWith('x') ? SND.ding(2) : 0; if (role === 'join' && k.endsWith('o')) try { navigator.vibrate?.(80); } catch {} last.z = k; } }
  if (s === 'play' && last.s === 'ready' && loud()) SND.go(); if (s === 'score' && last.s === 'play' && timeUp() && loud()) { SND.end(); try { navigator.vibrate?.(300); } catch {} }
  if ((s === 'results' || s === 'final') && last.s !== s && role === 'tv') SND.win();
  if (w && role === 'tv' && !spinning(w) && last.n !== w.n) { const k = w.msg?.k; if (last.n !== undefined) k === 'hit' ? SND.ding(w.msg.c) : k === 'solved' ? SND.win() : k === 'bankrupt' ? SND.sad() : ['miss', 'wrong', 'lose', 'time'].includes(k) ? SND.buzz() : k === 'land' ? tone(880, 0.3) : 0; last.n = w.n; }
  if (w && w.order[w.turn] !== last.t) { last.t = w.order[w.turn]; mode = ''; guess = ''; forThem = false; if (last.t === me && role === 'join' && w.phase !== 'solved') try { navigator.vibrate?.([80, 60, 80]); } catch {} }
  last.s = s;
}
setInterval(tick, 100);
let peg = 0;
function paint() { const w = net.wheel; for (const e of document.querySelectorAll('.spin')) e.style.transform = `rotate(${angle(w).toFixed(2)}deg)`; }
(function loop() { const w = net.wheel; if (w?.spin?.at && srv() < w.spin.at + w.spin.dur + 200) { paint(); const k = Math.floor(angle(w) / 18); if (k !== peg) { peg = k; if (role === 'tv' || (role !== 'tv' && w.order[w.before?.turn] === me)) SND.tick(); } } requestAnimationFrame(loop); })();

// ---------- actions
let undo = null, tm = 0;
function toast(t, back) { undo = back || null; $('toast').innerHTML = `<span>${E(t)}</span>${back ? '<button data-a="undo">Undo</button>' : ''}`; $('toast').hidden = false; clearTimeout(tm); tm = setTimeout(() => ($('toast').hidden = true), back ? 6000 : 2600); }
const oops = x => { if (x.status === 403 && /signed out/.test(x.message)) keepMe(-1); if (x.status === 401) net.logout(); toast(x instanceof TypeError ? 'No internet. Try again.' : x.message); };
const guard = async fn => { if (sending) return; sending = true; draw(); try { await fn(); } catch (x) { oops(x); } sending = false; draw(); };
function setRole(r) { role = r; sheet = null; try { history.replaceState(null, '', r ? '#' + r : location.pathname); } catch {} if (r === 'tv') { try { document.documentElement.requestFullscreen?.().catch(() => {}); navigator.wakeLock?.request('screen').catch(() => {}); } catch {} } draw(); scrollTo(0, 0); }
function startGame(g) { if (!res(g).r || res(g).done) put(g, { r: fresh(), v: {} }); form = {}; put('live', { g, step: 'intro', clk: null }); if (g === 'wheel') loadPhr(); if (g === 'quiz') loadQs(); draw(); }
const run = () => live({ step: 'play', clk: { on: true, acc: 0, t0: srv() + READY, len: lenOf(cur()) } });
function drawTeams(g) {
  const key = t => [...t].sort().join(), met = LIB.filter(x => x.duo && x.id !== g).flatMap(x => res(x.id).teams || []).map(key), now = (res(g).teams || []).map(key); let best = null, low = 99;
  for (let n = 0; n < 300 && low; n++) { const a = [...P]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } const T = []; while (a.length > 1) T.push(a.splice(0, 2)); if (a.length) T.length ? T.at(-1).push(a[0]) : T.push(a); const x = T.filter(t => met.includes(key(t)) || now.includes(key(t))).length; if (x < low) { low = x; best = T; } }
  return best;
}
async function sendMine(v) { const g = cur(), k = rows(g).find(r => r.p.includes(me))?.k; if (!v || !k) return; await guard(async () => { await net.player(me, { play: { g, r: res(g).r, v } }); net.plays = { ...net.plays, [field(g, k)]: { v, by: me, back: res(g).back?.[k] || 0 } }; form = {}; quit = false; }); }
async function wact(m, i) { try { i !== undefined && i !== '' ? await net.hostWheel({ ...m, for: +i }) : await net.player(me, { wheel: m }); mode = ''; guess = ''; } catch (x) { oops(x); } draw(); }
const setOn = on => put('setup', { ...S.setup, on });
const ACT = {
  role(d) { setRole(d.r); }, close() { if (sheet?.s === 'edit') form = {}; sheet = null; av = null; nm = ''; draw(); },
  sheet(d) { sheet = { s: d.s, i: d.i }; av = null; nm = ''; ef = {}; if (d.s === 'phrases') loadPhr(); if (d.s === 'question' && d.i !== undefined) sheet.i = +d.i; draw(); document.querySelector('.sheet')?.scrollTo(0, 0); },
  face(d) { av = +d.f; draw(); },
  // a player's own score
  mquit() { quit = !quit; draw(); }, mgive() { sendMine({ give: 1 }); }, msend() { sendMine(draft(cur())); },
  mdone() { const s = Math.round(el() * 10) / 10; if (s <= 0) return; SND.ding(1); try { navigator.vibrate?.(60); } catch {} if (G[cur()].drops) { form = { s }; draw(); } else sendMine({ s, d: 0 }); },
  fn(d) { form.n = Math.max(0, Math.min(999, (+form.n || 0) + +d.d)); draw(); }, fc(d) { form.c = Math.max(0, Math.min(100, (+form.c || 0) + +d.d)); draw(); }, fd(d) { form.d = Math.max(0, (form.d || 0) + +d.d); draw(); },
  ft(d) { const i = +d.i, n = +d.n; form.t = [0, 1, 2].map(j => form.t?.[j] ?? null); if (form.t[i] === n) form.t[i] = null; else { form.t[i] = n; if (n === 5) for (let j = i + 1; j < 3; j++) form.t[j] = 5; } draw(); },
  fout() { form = { out: 1, d: form.d }; draw(); }, freset() { form = {}; draw(); },
  // running the night
  begin() { const n = nextGame(); n ? startGame(n.id) : (live({ step: 'final' }), draw()); }, next() { ACT.begin(); },
  start() { run(); draw(); }, restart() { run(); draw(); }, enter() { live({ step: 'score' }); draw(); },
  pause() { const c = clk(); live({ clk: c.on ? { ...c, on: false, acc: c.acc + srv() - c.t0 } : { ...c, on: true, t0: srv() } }); draw(); },
  skip() { const g = cur(), b = clone(S.setup), l = clone(S.live); setOn(GAMES.map(x => x.id).filter(x => x !== g)); ACT.begin(); toast(`${G[g].n} skipped`, () => { put('setup', b); put('live', l); }); },
  len(d) { const g = d.g; put('setup', { ...S.setup, len: { ...S.setup?.len, [g]: Math.max(10, Math.min(300, lenOf(g) + 5 * +d.d)) } }); draw(); },
  lap(d) { const s = Math.round(el() * 10) / 10; if (s <= 0) return; change(cur(), o => { o.v[d.k2] = { s }; }); SND.ding(1); draw(); },
  draw() { const g = cur(); pick = null; put(g, { teams: drawTeams(g), v: {}, r: fresh() }); draw(); },
  swap(d) { const p = +d.i; if (pick === null || pick === p) { pick = pick === p ? null : p; return draw(); } const a = pick; pick = null; const g = cur(); put(g, { r: fresh(), v: {}, teams: res(g).teams.map(t => t.map(x => (x === a ? p : x === p ? a : x))) }); draw(); },
  ok(d) { change(cur(), o => { o.ok ??= {}; o.ok[d.r] = sig(o.v[d.r]); }); draw(); },
  okall() { const g = cur(); change(g, o => { o.ok ??= {}; for (const r of rows(g)) if (state(g, r.k) === 'sent') o.ok[r.k] = sig(o.v[r.k]); }); draw(); },
  back(d) { const g = cur(), k = d.r, b = clone(res(g)), r = rows(g).find(r => r.k === k), phone = r.p.some(i => net.seats.includes(i)); change(g, o => { delete o.v[k]; delete o.ok?.[k]; o.back ??= {}; o.back[k] = (o.back[k] || 0) + 1; }); draw(); toast(phone ? `${label(r)} can enter it again` : 'Cleared', () => put(g, b)); },
  restout() { const g = cur(), b = clone(res(g)); change(g, o => { for (const r of rows(g)) if (state(g, r.k) === 'wait') o.v[r.k] = { out: 1 }; }); draw(); toast('Marked as didn’t finish', () => put(g, b)); },
  edit(d) { const v = clone(val(cur(), d.r)); form = v; sheet = { s: 'edit', k: d.r }; draw(); }, egive() { form = { give: 1 }; draw(); },
  esave() { const g = cur(), k = sheet.k, v = draft(g); if (!v) return; change(g, o => { o.v[k] = v; o.ok ??= {}; o.ok[k] = sig(v); }); sheet = null; form = {}; draw(); },
  finish() { const g = cur(); if (!cleared(g) || !ranked(g)) return; change(g, o => { o.done = true; o.who = [...P]; }); live({ step: 'results', clk: null }); draw(); },
  fix() { const g = cur(); change(g, o => { delete o.done; delete o.who; }); live({ step: ['wheel', 'quiz'].includes(g) ? 'play' : 'score', clk: null }); draw(); },
  tb(d) { put('tiebreak', { order: [...(S.tiebreak?.order || []), +d.i] }); draw(); }, untb() { put('tiebreak', { order: [] }); draw(); },
  // games
  cat(d) { cat = d.c; draw(); }, gon(d) { setOn([...GAMES.map(g => g.id), d.g]); if (S.live?.step === 'final') live({ step: null, g: null }); draw(); toast(`${G[d.g].n} added`); },
  goff(d) { const b = clone(S.setup); setOn(GAMES.map(g => g.id).filter(x => x !== d.g)); draw(); toast(`${G[d.g].n} taken out`, () => put('setup', b)); },
  gnext(d) { const o = GAMES.map(g => g.id).filter(x => x !== d.g), busy = cur() && !points(cur()) && S.live?.step && S.live.step !== 'intro' ? cur() : null, at = busy ? o.indexOf(busy) + 1 : o.findIndex(id => !points(id)); o.splice(at < 0 ? o.length : at, 0, d.g); setOn(o); if (S.live?.step === 'intro') startGame(d.g); draw(); toast(`${G[d.g].n} is next`); },
  // game nights
  async nopen(d) { const was = net.e, e = net.events.find(e => e.id === d.i), go = async id => { await net.event({ open: id }); await net.refresh(); }; await guard(async () => { await go(d.i); sheet = null; if (e) toast(`${e.n} is open`, () => go(was).catch(oops)); }); },
  async ndrop() { const i = sheet.i; await guard(async () => { await net.event({ drop: i }); await net.refresh(); sheet = { s: 'nights' }; toast('Deleted'); }); },
  // people
  async gdrop() { const i = +sheet.i, n = name(i); await guard(async () => { await net.guest({ i, remove: 1 }); S.players = { ...S.players, off: [...(S.players.off || []), i] }; sync(); sheet = null; if (i === me) keepMe(-1); toast(`${n} removed`, () => net.guest({ i, restore: 1 }).then(net.refresh).catch(oops)); net.refresh?.(); }); },
  async gfree() { const i = +sheet.i; await guard(async () => { await net.guest({ i, free: 1 }); net.seats = net.seats.filter(x => x !== i); sheet = null; toast(`${name(i)} can join again with the same name`); }); },
  async wipe(d) { await guard(async () => { await net.reset(!!d.all); for (const id of [...LIB.map(g => g.id), 'tiebreak', 'live']) { delete S[id]; dirty.delete(id); } if (d.all) { S.players = { names: [], av: [], off: [] }; keepMe(-1); } sync(); sheet = null; net.refresh?.(); }); },
  signout() { net.logout(); setRole(''); },
  // quiz
  async qa(d) { const q = quizOn(), c = +d.c, m = q && { id: q.id, num: q.num, c }; if (!m) return; const own = d.for === undefined; if (own) { if (myPick(q) !== undefined) return; qpick = m; draw(); } try { await (own ? net.player(me, { quiz: m }) : net.hostQuiz({ ...m, for: +d.for })); net.refresh(); } catch (x) { if (own) qpick = null; oops(x); draw(); } },
  async qnext() { const q = quizOn(); await guard(async () => { live({ step: 'play' }); if (q?.open) return; await net.hostQuiz({ next: 1, id: res('quiz').r, num: q?.num, sec: lenOf('quiz') }); await net.refresh(); }); },
  async qshut() { const q = quizOn(); if (q) await guard(async () => { await net.hostQuiz({ shut: 1, id: q.id, num: q.num }); await net.refresh(); }); },
  qfinish() { const q = quizOn(); if (!q || q.open) return; change('quiz', o => { o.v = {}; for (const i of P) o.v['p' + i] = { n: rightN(q, i), ms: q.tally[i]?.ms || 0 }; o.done = true; o.who = [...P]; }); live({ step: 'results' }); draw(); },
  qidea() { const at = FAMILY.indexOf(ef.t); ef.t = FAMILY[at < 0 ? Math.floor(Math.random() * FAMILY.length) : (at + 1) % FAMILY.length]; document.activeElement?.blur?.(); draw(); },
  async qdel(d) { const b = clone(qs), l = qs.filter((_, i) => i !== +d.i); await guard(async () => { await saveQs(l); sheet = { s: 'questions' }; toast('Question deleted', () => saveQs(Object.values(b)).then(draw).catch(oops)); }); },
  // wheel
  wmode(d) { mode = d.m; draw(); if (mode === 'solve') $('guess')?.focus(); }, wspin(d) { wact({ spin: 1 }, d.for); }, wl(d) { wact({ letter: d.l }, d.for); }, wgive() { quit = false; wact({ give: 1 }); },
  async wnext() { const w = wheelOn(); mode = ''; forThem = false; if (!w) live({ step: 'play' }); try { await net.hostWheel({ next: 1, id: res('wheel').r, sec: lenOf('wheel'), order: w ? [...w.order.filter(i => P.includes(i)), ...P.filter(i => !w.order.includes(i))] : P }); } catch (x) { oops(x); } draw(); },
  async wskip() { try { await net.hostWheel({ skip: 1 }); } catch (x) { oops(x); } draw(); }, async wreveal() { try { await net.hostWheel({ reveal: 1 }); } catch (x) { oops(x); } draw(); }, wfor() { forThem = !forThem; draw(); },
  wfinish() { const w = wheelOn(); if (w?.phase !== 'solved') return; change('wheel', o => { o.v = {}; for (const i of P) o.v['p' + i] = { n: w.cash[i] || 0 }; o.done = true; o.who = [...P]; }); live({ step: 'results' }); draw(); },
  phadd() { phr = [...(phr || []), { t: '', h: '' }]; draw(); $('ph-' + (phr.length - 1))?.focus(); }, phdel(d) { const b = clone(phr); phr = phr.filter((_, i) => i !== +d.i); savePhr(); draw(); toast('Phrase deleted', () => { phr = Object.values(b); savePhr(); }); },
  full() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); } catch {} }, undo() { const f = undo; undo = null; $('toast').hidden = true; f?.(); draw(); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && (open || b.dataset.a === 'role')) ACT[b.dataset.a]?.(b.dataset); });
document.addEventListener('input', e => {
  const d = e.target.dataset, v = e.target.value;
  if (d.ef) ef[d.ef] = v; else if (d.nm) nm = v; else if (d.guess) guess = v;
  else if (d.m) { if (v === '' || +v < 0 || isNaN(+v)) delete form[d.m]; else form[d.m] = d.m === 's' ? Math.round(+v * 10) / 10 : Math.floor(+v); draw(); }
});
document.addEventListener('change', e => { const d = e.target.dataset; if (d.ph !== undefined && phr?.[d.ph]) { phr[d.ph][d.w] = e.target.value; savePhr(); } });
document.addEventListener('submit', async e => {
  e.preventDefault(); const id = e.target.id, blur = () => document.activeElement?.blur?.();
  if (id === 'solveform') { const t = guess.trim(); if (t) { blur(); wact({ solve: t }, e.target.dataset.for); } return; }
  if (id === 'joinform') { const n = $('nm').value.trim(); if (!n) { $('nm').focus(); return toast('Type your name first.'); } blur();
    const used = P.filter(i => i !== me).map(face), a = av ?? (joined() ? face(me) : [...Array(FACES).keys()].find(x => !used.includes(x)) ?? 0);
    return guard(async () => { const i = await net.join(n, a), p = clone(S.players); p.names ??= []; p.av ??= []; p.off ??= []; p.names[i] = n; p.av[i] = a; p.off = p.off.filter(x => x !== i); S.players = p; sync(); if (!net.seats.includes(i)) net.seats = [...net.seats, i]; keepMe(i); av = null; nm = ''; sheet = null; net.refresh?.(); }); }
  const say = t => { const m = $('addmsg') || $('pinmsg'); if (m) m.textContent = t; }, msg = x => (x instanceof TypeError ? 'No internet. Try again.' : x.message);
  if (id === 'pinform') { const p = $('pin').value.trim(); if (!p) return; try { await net.login(p); blur(); for (const d of dirty) push(d); draw(); } catch (x) { say(msg(x)); } }
  if (id === 'nightform') { const n = $('evn').value.trim(), d = $('evd').value, i = sheet.i; if (!n) return say('Give it a name first.'); if (!d) return say('Pick a date first.'); if (sending) return; sending = true; try { await net.event({ save: { id: i, n, d } }); blur(); await net.refresh(); sheet = { s: 'nights' }; ef = {}; toast(i ? 'Saved' : `${n} added`); } catch (x) { say(msg(x)); } sending = false; draw(); return; }
  if (id === 'questionform') {
    const more = e.submitter?.value === 'more', i = sheet.i, t = $('qf-t').value.trim(), a = [0, 1, 2, 3].map(k => $('qf-a' + k).value.trim());
    if (!qs) return say('Still loading your questions. Try again.'); if (!t) return say('Type the question first.'); if (!a[0]) return say('Type the right answer.'); if (!a.slice(1).some(Boolean)) return say('Add at least one wrong answer.');
    const all = a.filter(Boolean); if (new Set(all.map(x => x.toLowerCase())).size < all.length) return say('Two answers are the same.');
    if (qs.some((q, k) => k !== i && q.t.toLowerCase() === t.toLowerCase())) return say('You already have that question.'); if (i === undefined && qs.length >= 200) return say('That’s 200 questions. Delete an old one first.');
    if (sending) return; sending = true; const q = { t, a: all };
    try { await saveQs(i === undefined ? [q, ...qs] : qs.map((x, k) => (k === i ? q : x))); blur(); ef = {}; sheet = more ? { s: 'question' } : { s: 'questions' }; say(''); toast(i === undefined ? 'Question added' : 'Saved'); } catch (x) { say(msg(x)); }
    sending = false; draw(); if (more) $('qf-t')?.focus(); return;
  }
  if (id === 'addform') { const n = $('addnm').value.trim(); if (!n) return; try { await net.guest({ add: n }); blur(); sheet = null; net.refresh?.(); toast(`${n} added`); draw(); } catch (x) { say(msg(x)); } }
  if (id === 'nameform') { const n = $('gnm').value.trim(); try { await net.guest({ i: +sheet.i, name: n }); blur(); sheet = null; net.refresh?.(); draw(); } catch (x) { say(msg(x)); } }
});
// flick or tap the wheel on your phone to spin it
let down = null;
document.addEventListener('pointerdown', e => { if (e.target.closest('.half.go')) down = [e.clientX, e.clientY]; });
document.addEventListener('pointerup', () => { if (down) { down = null; const w = wheelOn(); if (w && w.phase === 'spin' && !spinning(w) && w.order[w.turn] === me) wact({ spin: 1 }); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet) ACT.close(); });
let idle = 0; const rest = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); }; document.addEventListener('pointermove', rest); rest();
addEventListener('hashchange', () => { const r = location.hash.slice(1); if (['join', 'host', 'tv', ''].includes(r) && r !== role) setRole(r); });

// ---------- starting up
net.onchange = () => { if (open) draw(); else if (net.error) $('app').innerHTML = `<main class="screen"><div class="card"><h1>Not connected yet</h1><p>${E(net.error)}</p></div></main>`; };
net.onlogout = () => draw(); net.onplays = () => { if (open) { takePlays(); draw(); } };
db = await window.claude.use('db');
db.collection('night').onSnapshot(q => {
  if (net.e !== evn) switchNight(); document.title = tonight().n;
  const n = {}; q.docs.forEach(d => { if (!dirty.has(d.id) && !busy.has(d.id)) n[d.id] = d.data(); }); for (const id of [...dirty, ...busy]) if (S[id]) n[id] = S[id];
  S = n; sync(); const f = res(cur()).r + ':' + cur(); if (f !== formOf) { formOf = f; if (!sheet) form = {}; quit = false; }
  if (!open) { open = true; const h = location.hash.slice(1); role = ['join', 'host', 'tv'].includes(h) ? h : net.host ? 'host' : joined() ? 'join' : ''; }
  takePlays(); draw();
});
