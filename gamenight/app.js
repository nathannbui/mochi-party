// Mochi Party. One page with three views: a player's phone, the host's phone and the TV.
// Each view shows a single step at a time; the host moves the night along and everyone else follows.
import { MAX_PLAYERS, MAX_PHRASES, drawTwoTeams, shuffled, beatIndex, distanceInches, cupBracket, validateScore, elapsed, scoreValue, rankRows, drawBalancedTeams, MATCH_CHOICES, sig, DICE_GAMES, VIDEO_SECONDS, VIDEO_SWEEP, VIDEO_ROUNDS, videoRound, videoScore, DEMO_SECONDS, demoAt } from './rules.mjs?v=20261225-71';
import { collections, collectionOf, portraitName, AVATAR_COUNT, fields, palettes, styleFields, hasFrames, hasHeadwear, normalizeLook, originalLook, portraitBase, portraitKey } from './avatars.mjs?v=20261225-71';
import { paintPortraits } from './portraits.mjs?v=20261225-71';
import { unlock, tidyCode } from './lock.mjs?v=20261225-71';
const net = window.net, $ = i => document.getElementById(i);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const COUNT = 'count', TIME = 'time', MATCH = 'match', WHEEL = 'wheel', QUIZ = 'quiz', DISTANCE = 'distance', DUEL = 'duel';
const CATS = { quick: 'Quick hands', race: 'Races', trend: 'Trending', team: 'Teams', brain: 'Brain games' };
// t: seconds on the clock, which the host can change. The ids and duo flags are repeated in api/state.mjs
const NEW_GAMES = [
  { id: 'march', c: 'trend', n: 'Marching Man', k: DISTANCE, t: 30,
    how: 'Start inside a taped square. Put on a blindfold and march in place until time runs out. Freeze where you land.',
    need: 'Floor tape, blindfolds, a tape measure and a spotter for each player', win: 'Closest to the square wins. Inside counts as 0 inches.' },
  { id: 'crush', c: 'race', n: 'Crush the Cup', k: DUEL,
    how: 'Two players put on blindfolds. Set one upside-down paper cup in front of each. On “Go”, find and flatten your cup with your palm.',
    need: 'Two blindfolds, paper cups and separate, clear table spaces', win: 'First to crush their cup advances. Win the final to take first place.' },
  { id: 'candles', c: 'trend', n: 'Merry Christmas Candles', k: COUNT, u: 'candles',
    how: 'Take turns at the same mark. Shout “Merry Christmas!” once, then count the candles you blew out. Reset the row for the next player.',
    need: 'A row of candles on a heatproof tray, a safe distance and adult supervision', win: 'Most candles out in one shout wins.' },
  { id: 'fry', c: 'race', n: 'Fry the Fish', k: TIME, t: 60,
    how: 'Everyone plays at once. Flap a paper plate in each hand to fan your paper fish into a pan on the floor. No touching the fish!',
    need: 'Two paper plates, a paper fish and a cold frying pan per player', win: 'Fastest fish in the pan wins.' },
  { id: 'snowblower', c: 'quick', n: 'Snowblower', k: COUNT, u: 'snowballs', t: 30,
    how: 'Use suction to hold one snowball against the tip of your straw. Move it to your plate and release. No hands!',
    need: 'One straw and plate each, plus large pom-poms wider than the straws' },
];
const OLYMPICS=[
  {id:'vietnamese',n:'Test Your Vietnamese',c:'brain',k:'translate',format:'Your own phrases',how:'Translate each phrase into English out loud. The host reveals the answer, then marks everyone who got it right.',need:'A host to check answers. Add your own phrases before you start.',win:'Most correct translations wins.'},
  {id:'onbeat',n:'Say the Word on Beat!',c:'brain',k:'beat',format:'8 beats',how:'Take turns. Say each word as its card lights up. The host counts how many you get right on the beat.',need:'A clear view of the TV or phone',win:'Most words on beat out of eight wins.'},
  {id:'shiver',n:'Brr! I’m Shivering!',c:'quick',k:COUNT,t:60,u:'sticky notes',how:'Stick the same number of notes on each player’s clothes. Shake them off without using your hands. Count the ones that fall before time runs out.',need:'An equal stack of sticky notes per player',win:'Most sticky notes shaken off wins.'},
  {id:'icefish',n:'Ice Fishing',c:'team',k:'race',duo:1,format:'First to finish',how:'Give each team the same number of paper fish. Flap sheets of paper to fan the fish across the floor into your pan. No touching the fish!',need:'Two pans, paper fish and sheets of paper',win:'First team with every fish in its pan wins.'},
  {id:'relay',n:'Candy Cane/Cup Relay',c:'team',k:'race',duo:1,format:'First to finish',how:'Take turns inflating a balloon inside a cup to lift it into the master cup. Hands off the cup! Then hook the candy canes into the tower with another cane.',need:'Two sets of cups, personal balloons and candy canes',win:'First team to finish both stages wins.'},
  {id:'plow',n:'Snow Plow',c:'race',k:DUEL,how:'Face off with two equal rows of upside-down cups. Put one cotton ball on each cup. On “Go,” blow all the cotton balls off your row.',need:'Two rows of cups and cotton balls',win:'Clear your row first to advance. Win the final to take first place.'},
  {id:'snowman',n:'Do You Want to Build a Snowman?',c:'quick',k:COUNT,solo:1,t:60,u:'snowmen',how:'Take turns stacking marshmallows with chopsticks. Each standing stack of three makes one snowman. Count only complete snowmen when time runs out.',need:'Marshmallows, chopsticks and a flat table',win:'Most complete snowmen wins.'}
];
const pack=['vietnamese','onbeat','wheel','shiver','icefish','relay','plow','snowman'];
const landscape=g=>g==='quiz'||NEW_GAMES.some(x=>x.id===g)||OLYMPICS.some(x=>x.id===g);

const LIB = [
  ...OLYMPICS, ...NEW_GAMES,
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
  { id: 'mitten', c: 'quick', n: 'Mitten Unwrap', k: COUNT, one: 1, u: 'presents', format: 'Dice', win: 'Whoever opens the present wins', how: 'Put on oven mitts and unwrap the present. The next person rolls two dice. When they roll a pair, it’s their turn: pass them the mitts and the present.', need: 'A wrapped present, oven mitts and two dice', needOn: 'A wrapped present and oven mitts' },
  { id: 'cookie', c: 'race', n: 'Cookie Face', k: TIME, t: 45, how: 'Start with a cookie on your forehead. Get it into your mouth without using your hands.', need: '1 cookie each, plus spares' },
  { id: 'shake', c: 'race', n: 'Jingle Shake', k: TIME, t: 45, how: 'Tie on a tissue box full of jingle bells. Shake every bell out. No hands.', need: 'Tissue boxes on ribbon, 8 jingle bells each' },
  { id: 'hum', c: 'brain', n: 'Hum That Carol', k: COUNT, duo: 1, u: 'songs', t: 45, how: 'One partner hums Christmas songs. The other guesses the names. Skip any you get stuck on.', need: 'A list of songs to hum' },
  { id: 'wheel', c: 'brain', n: 'Fortune Wheel', k: WHEEL, t: 30, win: 'Most money wins', how: 'Spin the wheel, pick letters and solve the phrase. Take your turns on your own phone.', need: 'Just your phones and the TV' }];
const DEFAULT = ['scoop', 'stack', 'spoon', 'runway', 'straw', 'match', 'balloon', 'toss', 'candy', 'wheel'];
const G = Object.fromEntries(LIB.map(g => [g.id, g])), PTS = [5, 3, 2], MAXP = MAX_PLAYERS, FACES = AVATAR_COUNT, READY = 3400;

// ---------- state: S is the shared night; everything below it is only about this screen
let S = {}, open = false, GAMES = [], P = [];
let closetTab = 'hair', avatarTab = 'human', personalizing = false, humanDraft = null, presetDraft = {}, role = '', me = -1, sheet = null, form = {}, formOf = '', editing = '', quit = false, sending = false, pick = null, nm = null, cat = 'all', mode = '', guess = '', forThem = false, phr = null, qs = null, qpick = null, evn = null, ef = {}, drag = null, rolling = false;
// each game night remembers who you are on this phone
const meKey = () => (evn === 'main' ? 'gn3-me' : 'gn3-me:' + evn);
// another game night was opened: forget everything about the last one, so nothing carries over
function switchNight() { evn = net.e; me = -1; try { me = +(localStorage.getItem(meKey()) ?? -1); } catch {} S = {}; dirty.clear(); busy.clear(); sheet = null; form = {}; formOf = ''; quit = false; pick = null; nm = null; ef = {}; closetTab = 'hair'; avatarTab = 'human'; personalizing = false; humanDraft = null; presetDraft = {}; mode = ''; guess = ''; forThem = false; phr = null; qs = null; qpick = null; undo = null; $('toast').hidden = true; }
const keepMe = i => { me = i; try { i < 0 ? localStorage.removeItem(meKey()) : localStorage.setItem(meKey(), i); } catch {} };
const clone = o => JSON.parse(JSON.stringify(o ?? {})), has = x => x !== undefined && x !== null && x !== '';
const srv = () => Date.now() + net.off, fresh = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const name = i => S.players?.names?.[i] || 'Player', face = i => S.players?.av?.[i] ?? i % FACES;
const res = g => S[g] || {}, val = (g, k) => res(g).v?.[k] || {};
const listed = a => (a.length > 2 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a.join(' and '));
const label = r => r.team || listed(r.p.map(name));
const lenOf = g => (g === 'final' ? 30 : S.setup?.len?.[g] || G[g]?.t || 0);
// the beat game plays either word cards or your own video, and reads differently for each
const videoMode = () => S.setup?.beatvideo !== false;
const BEAT_TEXT = [
  { how: 'Take turns. Say each word as its card lights up. The host counts how many you get right on the beat.', need: 'A clear view of the TV or phone', win: 'Most words on beat out of eight wins.', format: '8 beats' },
  { how: 'Take turns. Say each name on the beat as its photo lights up. The host taps Missed when someone slips, and the video keeps score.', need: 'Your family code, typed once on the TV screen', win: 'Most rounds said on the beat wins.', format: '15 rounds' },
];
function sync() {
  Object.assign(G.onbeat, BEAT_TEXT[+videoMode()]);
  const on = (S.setup?.on || DEFAULT).filter(id => G[id]), done = LIB.filter(g => S[g.id]?.done && !on.includes(g.id)).map(g => g.id);
  GAMES = [...done, ...on].map(id => G[id]);
  P = (S.players?.names || []).map((_, i) => i).filter(i => !S.players.off?.includes(i));
}
const who = g => res(g).who || P;
// Fortune Wheel can be played solo or in up to four teams
const WTEAMS = ['Team Holly', 'Team Pine', 'Team Star', 'Team Frost'];
const teamed = g => !!G[g]?.duo || (g === 'wheel' && !!res(g).teams);
const rows = g => (teamed(g) ? (res(g).teams || []).map((t, i) => ({ k: 't' + i, p: t, ...(g === 'wheel' ? { team: WTEAMS[res(g).names?.[i] ?? i] } : {}) })) : who(g).map(i => ({ k: 'p' + i, p: [i] })));
const teamsOk = g => !teamed(g) || (!!res(g).teams && (G[g].k!=='race'||res(g).teams.length===2) && (!!res(g).done || res(g).teams.flat().sort((a, b) => a - b).join() === [...who(g)].sort((a,b)=>a-b).join()));

// ---------- the clock runs on server time, so every screen shows the same second
const clk = () => S.live?.clk;
const el = () => elapsed(clk(), srv());
// lobby, intro, ready (3-2-1), play, score, results, wheel, final
function step() {
  const l = S.live || {}, g = G[l.g];
  if (l.step === 'final') return P.length ? 'final' : 'lobby';
  if (!g || !l.step || !who(g.id).length) return 'lobby';
  if (points(g.id)) return 'results';
  if (g.k === QUIZ && l.step !== 'intro') return 'quiz';
  if (l.step === 'dice' && !diceOn(g.id)) return 'intro'; // switched off part way through
  if (g.k === WHEEL && !['intro','score','results'].includes(l.step)) return 'wheel';
  if (g.k === DUEL && l.step === 'duel') return l.goAt > srv() ? 'duelReady' : 'duel';
  if (l.step === 'play') { const c = clk(); return !c ? 'intro' : c.on && el() < 0 ? 'ready' : el() >= c.len ? 'score' : 'play'; }
  return l.step;
}
const timeUp = () => S.live?.step === 'play' && step() === 'score';
const cur = () => S.live?.g;
// real dice unless the host turns the on-screen pair on
const diceOn = g => DICE_GAMES.has(g) && !!S.setup?.vdice;
const needOf = g => (diceOn(g) ? G[g].needOn : G[g].need);
function diceLine(g) {
  if (!DICE_GAMES.has(g)) return '';
  const on = diceOn(g);
  return `<button class="switch" role="switch" aria-checked="${on}" data-a="vdice"><span><b>Virtual dice</b><small>${on ? 'Rolled on phones and shown on the TV' : 'Off, so use your real dice'}</small></span><i></i></button>`;
}

// ---------- scores
const field = (g, k) => `${g}:${res(g).r}:${k}`;
const cash = n => '$' + Number(n || 0).toLocaleString('en-US');
// higher is better; null means still missing
const score = scoreValue;
const one = (n, u) => (n === 1 ? u.replace(/(ch)?es$/, (m, c) => (c ? 'ch' : 'e')).replace(/s$/, '') : u);
function words(g, v) {
  const t = G[g].k, x = score(g, v); if (x === null) return '';
  if (v.give) return 'Gave up';
  if (G[g].one) return x ? 'Opened the present' : 'Played along'; // one present, one winner
  if (t === DISTANCE) return x ? -x + (x === -1 ? ' inch away' : ' inches away') : 'Inside, 0 inches';
  if(t==='race')return v.place===1?'Winners':'Runners-up';
  if(t==='translate'||t==='beat')return v.n+(t==='translate'?` / ${v.of||5} correct`:v.of===VIDEO_ROUNDS.length?` / ${v.of} rounds`:' / 8 on beat');
  if (t === DUEL) return v.place === 1 ? 'Champion' : v.place === 2 ? 'Finalist' : v.place === 3 ? 'Semifinalist' : ord(v.place) + ' place';
  if (t === QUIZ) return `${v.n} right`; if (t === WHEEL) return cash(x); if (t === COUNT) return `${x} ${one(x, G[g].u)}`; if (t === MATCH) return `${x} right`;
  if (v.out) return G[g].cups ? `Didn’t finish, ${v.c} cup${v.c === 1 ? '' : 's'}` : 'Didn’t finish';
  return (-x).toFixed(1) + ' sec' + (v.d ? `, ${v.d} drop${v.d > 1 ? 's' : ''}` : '');
}
// wait: nothing yet. sent: a player's entry the host hasn't looked at. ok: approved, or typed in by the host
function state(g, k) { const d = res(g), v = val(g, k), x = sig(v); if (score(g, v) === null) return 'wait'; if (v.give) return 'give'; if (d.ok?.[k] === x) return 'ok'; return d.got?.[k] === x + (d.back?.[k] || 0) ? 'sent' : 'ok'; }
const activeSolo = g => G[g]?.solo ? rows(g).find(r=>r.k===S.live?.solo) : null;
const nextSolo = g => rows(g).find(r=>state(g,r.k)==='wait' && r.k!==S.live?.solo);
const cleared = g => rows(g).length > 0 && teamsOk(g) && rows(g).every(r => ['ok', 'give'].includes(state(g, r.k)));
function ranked(g) { return rankRows(g, rows(g).map(r=>({...r,v:val(g,r.k)}))); }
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
const roundDetails = g => {
  const x = G[g];
  const mode = x.k==='beat'?'Taking turns':x.k==='race'?'Two teams':x.k === DUEL ? 'Head to head' : teamed(g) ? 'Team game' : g === 'candles' || x.solo || x.one ? 'Taking turns' : g === 'fry' ? 'Everyone at once' : 'Individual';
  const limit = x.format || (x.t ? lenOf(g) + ' sec' + (x.k === WHEEL ? ' a turn' : x.k === QUIZ ? ' a question' : '') : x.k === DUEL ? '2 at a time' : g === 'candles' ? '1 shout' : '3 tries');
  return `<div class="round-details"><span>${mode}</span><span>${limit}</span></div>`;
};

const nextGame = () => GAMES.find(g => !points(g.id));

// ---------- saving (host only): newest value wins, one write at a time per document
const dirty = new Set(), busy = new Set(); let db = null, pumping = false, saveTimer;
async function push() {
  if (!db || !net.host || pumping) return;
  pumping = true;
  clearTimeout(saveTimer);
  try {
    while(dirty.size && net.host) {
      const at=evn, id=dirty.values().next().value; dirty.delete(id); busy.add(id);
      try { await db.doc('night/'+id).set(clone(S[id])); }
      catch { if (at !== evn) continue; dirty.add(id); saveTimer=setTimeout(push,2000); break; }
      finally { busy.delete(id); }
    }
  } finally {pumping=false;}
}
async function flush() {
  const deadline=Date.now()+8000;
  push();
  while((pumping||dirty.size)&&Date.now()<deadline) await new Promise(r=>setTimeout(r,50));
  if(pumping||dirty.size) throw new Error('Still saving. Check your connection and try again.');
}
function put(id, o) { if (!net.host) return; S = { ...S, [id]: o }; sync(); dirty.add(id); push(id); }
function change(g, fn) { const o = clone(res(g)); o.v ??= {}; fn(o); put(g, o); }
const live = o => put('live', { ...S.live, ...o });
// bring in what players sent; an entry the host already took in is not taken twice
function takePlays() {
  if (!net.host || !open || role !== 'host') return; const g = cur(), d = res(g); if (!G[g] || d.done || !d.r) return;
  const n = rows(g).filter(r => { const p = net.plays[field(g, r.k)]; return p && untouched(d, r.k, val(g, r.k)) && (p.back || 0) === (d.back?.[r.k] || 0) && sig(p.v) + (p.back || 0) !== d.got?.[r.k]; });
  if (n.length) change(g, o => { o.got ??= {}; for (const r of n) { const p = net.plays[field(g, r.k)]; o.v[r.k] = clone(p.v); o.got[r.k] = sig(p.v) + (p.back || 0); } });
}
const rowsSafe=()=>G[cur()]?rows(cur()).find(r=>r.p.includes(me))?.k:undefined;
// (val() gives {} for no score yet)
const untouched = (d, k, v) => !v || !Object.keys(v).length || (d.got?.[k] === sig(v) + (d.back?.[k] || 0) && d.ok?.[k] !== sig(v));
const mineNow = (g, k) => { const d = res(g), p = net.plays[field(g, k)]; if (!untouched(d, k, val(g, k))) return val(g,k); if (p && (p.back || 0) === (d.back?.[k] || 0) && sig(p.v) + (p.back || 0) !== d.got?.[k]) return p.v; return score(g, val(g, k)) === null ? null : val(g, k); };

// ---------- the game nights, each with its own date, players and scores
const tonight = () => net.events.find(e => e.id === net.e) || { n: 'Christmas Game Night', d: '' };
const ymd = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
function day(d) { if (!d) return ''; const t = new Date(d + 'T12:00'); return t.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', ...(t.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }); }
const shortDay = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

// ---------- small pieces
function avatarPic(a,c=''){
  const base=portraitBase(a), key=portraitKey(a);
  if(collectionOf(base)!=='human'){
    const art=base<16?'mascots':base<48?'doomsday':'doomsday-extra';
    const rows=base<48?4:3;
    const x=(base%4)*100/3, y=Math.floor((base%16)/4)*100/(rows-1);
    return `<span class="pic preset ${c}" style="background-image:url(${art}.webp);background-size:400% ${rows*100}%;background-position:${x}% ${y}%"></span>`;
  }
  const canvas=key===String(base)?'':`<canvas width="312" height="312" data-k="portrait-${key}" data-portrait="${key}" data-own="1" aria-hidden="true"></canvas>`;
  return `<span class="pic human ${c}" style="--avatar-x:${(base%4)*100/3}%;--avatar-y:${Math.floor((base-16)/4)*100/3}%">${canvas}</span>`;
}
const pic = (i,c='')=>avatarPic(face(i),c);
const avatarChoices = (tab=avatarTab) => {
  const {start,count}=collections[tab];
  return Array.from({length:count},(_,i)=>start+i);
};
const usedAvatars = () => P.filter(i=>i!==me).map(i=>portraitKey(face(i)));
// People may share a human character. Mascots stay one of a kind.
const avatarTaken = a => collectionOf(portraitBase(a))!=='human'&&usedAvatars().includes(portraitKey(a));
function selectedAvatar(){
  const used=usedAvatars();
  if(avatarTab!=='human'){
    const draft=presetDraft[avatarTab];
    return draft!==undefined&&!used.includes(String(draft))?draft:avatarChoices().find(x=>!used.includes(String(x)))??null;
  }
  if(humanDraft)return portraitKey(humanDraft)===String(humanDraft.base)?humanDraft.base:humanDraft;
  return avatarChoices().find(x=>!used.includes(String(x)))??16;
}
function openPicker(edit){
  const previous=edit ? face(me) : null, base=portraitBase(previous);
  avatarTab=collectionOf(base);
  humanDraft=edit&&avatarTab==='human'?normalizeLook(previous)||originalLook(base):null;
  presetDraft=edit&&avatarTab!=='human'?{[avatarTab]:base}:{};
  personalizing=false;closetTab='hair';nm=null;
}
const colorLabels={skin:'Skin tone',hair:'Hair color',knit:'Sweater',backdrop:'Background'};
const wardrobeTabs={hair:'Hair',extras:'Accessories',colors:'Colors'};
function swatches(look,k){
  const values=[['Original',null],...palettes[k]];
  return `<div role="group" aria-label="${colorLabels[k]}"><div class="color-label">${colorLabels[k]}<small>${values[look[k]][0]}</small></div><div class="swatches">${values.map(([name,color],i)=>`<button type="button" data-a="tint" data-field="${k}" data-value="${i}" aria-pressed="${look[k]===i}" aria-label="${colorLabels[k]}: ${name}" title="${name}"><span ${color?`style="background:${color}"`:'class="original-swatch"'}></span></button>`).join('')}</div></div>`;
}
function styleChoices(look,k,label,options){
  const locked=look.cut===0 && ((k==='eyewear'&&hasFrames(look.base))||(k==='head'&&hasHeadwear(look.base)));
  if(locked)return `<div class="fixed-item"><b>${label}</b><button type="button" data-a="closet" data-panel="hair">Pick a new hairstyle to change ${k==='eyewear'?'built-in glasses':'headwear'}</button></div>`;
  return `<div role="group" aria-label="${label}"><div class="color-label">${label}<small>${options[look[k]]}</small></div>
    <div class="styles ${k}">${options.map((name,i)=>{
      const prop=({eyewear:0,head:3,neck:9})[k]+i-1;
      const thumbnail=k==='cut'?avatarPic(normalizeLook({...look,cut:i,head:0})):
        i===0?'<span class="prop-none" aria-hidden="true"></span>':
        `<span class="prop-icon" aria-hidden="true" style="background-position:${prop%3*50}% ${Math.floor(prop/3)*100/3}%"></span>`;
      return `<button type="button" aria-label="${label}: ${name}" aria-pressed="${look[k]===i}" data-a="styleOption" data-field="${k}" data-value="${i}">${thumbnail}<small>${name}</small></button>`;
    }).join('')}</div></div>`;
}
function wardrobe(a){
  const look=normalizeLook(a)||originalLook(a);
  const haircuts=['Original','Short','Long','Curls',look.base%2?'Braids':'Topknot'];
  const panel=closetTab==='hair'
    ? styleChoices(look,'cut','Hairstyle',haircuts)+(look.base===21&&!look.cut?'':swatches(look,'hair'))
    : closetTab==='extras'
      ? styleChoices(look,'eyewear','Glasses',['None','Round','Gold','Shades'])+
        styleChoices(look,'head','Headwear',['None','Bow','Holly','Star','Crown','Santa','Antlers'])+
        styleChoices(look,'neck','Neckwear',['None','Bow tie','Scarf','Bell'])
      : ['skin','knit','backdrop'].map(k=>swatches(look,k)).join('');
  return `<div class="portrait-colors" data-k="wardrobe">
    <div class="closet-tabs" role="group" aria-label="Customize your character">${Object.entries(wardrobeTabs).map(([id,label])=>`<button type="button" data-a="closet" data-panel="${id}" aria-pressed="${closetTab===id}">${label}</button>`).join('')}</div>
    <div class="closet-panel" data-k="section-${closetTab}">${panel}</div>
    <div class="closet-actions"><button type="button" data-a="flipLook" aria-pressed="${!!look.flip}">Mirror portrait</button><button type="button" data-a="restoreColors">Reset look</button></div></div>`;
}
// the reindeer band under every header; once the games start it colors in as the night goes on
const roundProgress = () => {const i=GAMES.findIndex(g=>g.id===cur()), total=GAMES.length; return i<0||step()==='lobby'?'<i class="yoke trim"></i>':`<div class="round-progress" role="progressbar" aria-label="Game night progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${i+1}"><span style="width:${(i+1)*100/total}%"></span></div>`;};

// people on the TV as an even grid: face above name, one row or two equal ones
const cast = (items, one = 5, lines = 2) => { const n = items.length, cols = n > one ? Math.ceil(n / lines) : n;
  // --w is a name's longest word, so long names get smaller instead of breaking
  const fit = h => h.replace(/<b>([^<]*)<\/b>/, (_, t) => `<b style="--w:${Math.max(...t.replace(/&[^;]+;/g, '.').split(/\s+/).map(w => w.length))}">${t}</b>`);
  return n ? `<div class="cast ${n > one ? lines > 2 ? 'two rows3' : 'two' : ''} ${cols > 6 && one < 9 ? 'tight' : ''}" style="--n:${cols}">${items.map(fit).join('')}</div>` : ''; };
const faces = r => `<span class="faces n${r.p.length}">${r.p.map(i => pic(i)).join('')}</span>`;
const ICON = { check: '<path d="M5 13l5 5L20 7"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', pencil: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>', tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6"/>', crown: '<path d="M4 18h16M4 15l-1-8 5 4 4-6 4 6 5-4-1 8z"/>', flag: '<path d="M6 21V4h11l-2 4 2 4H6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>' };
Object.assign(ICON,{
 home:'<path d="M3 10l9-7 9 7v11h-6v-7H9v7H3z"/>',
 star:'<path d="M12 2l3 7 7 .6-5.5 5 1.8 7L12 18l-6.3 3.6 1.8-7-5.5-5L9 9z"/>',
 gear:'<path d="M4 7h4m6 0h6M4 17h10m5 0h1"/><circle cx="11" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>',
 people:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M16 4a4 4 0 0 1 0 8m2 3q4 1 4 6"/>',
 cup:'<path d="M6 3h12v5a6 6 0 0 1-12 0zM5 5H2v2q0 5 5 5m12-7h3v2q0 5-5 5m-5 2v6m-5 1h10"/>'
});
Object.assign(ICON, {
  right:'<path d="M9 5l7 7-7 7"/>', up:'<path d="M5 15l7-7 7 7"/>', down:'<path d="M5 9l7 7 7-7"/>',
  games:'<path d="M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/>',
  reset:'<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>'
});
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const btn = (a, t, c = '', d = '') => `<button class="btn ${c}" data-a="${a}" ${d}>${t}</button>`;
const link = (a, t, d = '') => `<button class="link" data-a="${a}" ${d}>${t}</button>`;
const stepper = (a, v, t, d = '') => `<div class="stepper"><button data-a="${a}" data-d="-1" ${d} aria-label="Less">${ic('minus')}</button><b>${v}${t ? `<small>${t}</small>` : ''}</b><button data-a="${a}" data-d="1" ${d} aria-label="More">${ic('plus')}</button></div>`;
const progress = () => { const g = G[cur()], i = GAMES.indexOf(g); return `Game ${i + 1} of ${GAMES.length}`; };
const url = () => net.link.replace(/^https?:\/\//, '');
function qr() { try { const c = qrcode(0, 'M'); c.addData(net.link + '/#join'); c.make(); return c.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); } catch { return ''; } }
const ring = () => `<div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle r="88" cx="100" cy="100"/><circle id="arc" class="arc" data-own="1" r="88" cx="100" cy="100" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/></svg><b id="clock" data-own="1" role="timer">0</b></div>`;
const lead = (max = 99) => { const { L, n } = totals(); return `<ol class="lead" style="--r:${Math.ceil(Math.min(L.length, max) / 2)}">${L.slice(0, max).map(l => `<li class="${n && l.pl === 1 ? 'first' : ''} ${l.i === me && role !== 'tv' ? 'me' : ''}" data-k="l${l.i}"><i>${n ? l.pl : ''}</i>${pic(l.i)}<span>${E(name(l.i))}</span><b>${l.t}</b></li>`).join('')}</ol>`; };
const rankList = (g, R) => `<ol class="rank">${R.map(r => `<li data-k="${r.k}" class="${r.pl === 1 && r.pts ? 'first' : ''}"><i>${r.pl ? ord(r.pl) : '—'}</i>${faces(r)}<span>${E(label(r))}<small>${E(words(g, r.v))}</small></span><b>+${r.pts}</b></li>`).join('')}</ol>`;
const demo = (g, motion=true) => `<picture class="demo-pic">${motion?`<source media="(prefers-reduced-motion: reduce)" srcset="art/${g}.jpg"><img src="art/${g}.webp" alt="Animated example of ${E(G[g]?.n || 'the Christmas party')}" data-fallback="art/${g}.jpg">`:`<img src="art/${g}.jpg" alt="Example of ${E(G[g]?.n || 'the Christmas party')}" loading="lazy">`}</picture>`;
const art = (g, c = '', motion=true) => g==='wheel' ? `<div class="art wheel-preview">${wheelDisc()}</div>` : `<div class="art ${c} ${landscape(g)?'wide-demo':''} ${motion?'animated-art':''}">${demo(g,motion)}</div>`;

// ---------- entering a score: the same controls on a player's phone and in the host's edit sheet
function entry(g, noStop) {
  const x = G[g], f = form;
  if (x.k === DISTANCE) return `<h3>Distance from the square</h3>
    <p class="fine">Measure in inches from the nearest foot to the closest edge. If a foot touches the square, enter 0.</p>
    <div class="secs"><input id="f-inches" data-m="inches" type="number" inputmode="decimal" step="0.01" min="0" max="9999" value="${E(f.inches)}" placeholder="?" aria-label="Distance in inches"><span>inches</span></div>
    ${btn('inside','Inside the square (0 inches)','soft')}`;
  if (x.k === WHEEL) return `<h3>Wheel winnings</h3><div class="secs"><input id="f-n" data-m="n" type="number" min="0" max="1000000000" inputmode="numeric" value="${E(f.n)}" aria-label="Winnings"><span>dollars</span></div>`;
  if (x.k === COUNT) return `<h3>How many ${x.u}?</h3><div class="bigstep"><button data-a="fn" data-d="-1" aria-label="One less">${ic('minus')}</button><input id="f-n" data-m="n" type="number" inputmode="numeric" min="0" max="999" value="${E(f.n)}" placeholder="?" aria-label="How many ${x.u}"><button data-a="fn" data-d="1" aria-label="One more">${ic('plus')}</button></div>`;
  if (x.k === MATCH) return `<h3>How many were right?</h3>${[0, 1, 2].map(i => `<div class="try"><span>Try ${i + 1}</span>${MATCH_CHOICES.map(n => `<button data-a="ft" data-i="${i}" data-n="${n}" ${f.t?.slice(0,i).includes(5)?'disabled':''} aria-pressed="${f.t?.[i] === n}" aria-label="Try ${i + 1}: ${n} right">${n}</button>`).join('')}</div>`).join('')}`;
  const drops = x.drops ? `<div class="line"><span>Times it dropped<small>+5 seconds each</small></span>${stepper('fd', f.d || 0)}</div>` : '';
  if (f.out) return `<h3>Didn’t finish</h3>${x.cups ? `<p>How many cups did ${noStop ? 'they' : 'you'} stack?</p><div class="bigstep"><button data-a="fc" data-d="-1" aria-label="One less">${ic('minus')}</button><input id="f-c" data-m="c" type="number" inputmode="numeric" min="0" max="100" value="${E(f.c)}" placeholder="0" aria-label="Cups stacked"><button data-a="fc" data-d="1" aria-label="One more">${ic('plus')}</button></div>` : ''}${link('freset', 'Change')}`;
  return `<h3>${noStop ? 'Finished in' : 'Your time'}</h3><div class="secs"><input id="f-s" data-m="s" type="number" inputmode="decimal" step="0.1" min="0.1" max="${lenOf(g)}" value="${E(f.s)}" placeholder="?" aria-label="Seconds"><span>seconds</span></div>${drops}<button class="btn soft" data-a="fout">${noStop ? 'They' : 'I'} didn’t finish</button>`;
}
function draft(g) {
  if (!G[g]) return null;
  return validateScore(g, form, lenOf(g) || 300);
}

// ================= choosing what this screen is
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
// the picture shows first, and the film fades in over it once it really plays
addEventListener('playing', e => e.target.classList?.add('on'), true);
function chooseUI() {
  const { n, d } = tonight(), way = (r, i, t, s) => `<button class="way" data-a="role" data-r="${r}">${ic(i)}<span><b>${t}</b><small>${s}</small></span></button>`;
  return `<main class="choose" data-k="choose"><div class="scene"><i role="img" aria-label="A tower of red cups with a gold star on top">${STILL ? '' : '<video data-k="cups" data-own="1" src="bg/cups.mp4" muted playsinline loop autoplay disablepictureinpicture tabindex="-1" aria-hidden="true"></video>'}</i></div>
  <div class="door"><h1 class="${n.length > 22 ? 'long' : ''}">${E(n)}</h1>${d ? `<p class="day">${day(d)}</p>` : ''}
  <button class="enter" data-a="role" data-r="join"><span><b>I’m playing</b><small>${P.length ? `${P.length === 1 ? '1 person is' : `${P.length} people are`} in` : 'Join on this phone'}</small></span><span class="stack">${P.slice(0, 3).map(i => pic(i)).join('')}</span>${ic('right')}</button>
  <div class="ways">${way('host', 'crown', 'I’m the host', 'Run the games')}${way('tv', 'tv', 'This is the TV', 'Show the game')}</div>
  ${mochi()}</div></main>`;
}
// ================= a player's phone
const joined = () => me >= 0 && P.includes(me) && net.seats.includes(me);
let noName = false;
function joinUI(edit) {
  const used=usedAvatars(), a=selectedAvatar(), human=avatarTab==='human', base=portraitBase(a);
  const taken=a!==null&&avatarTaken(a);
  return `<div class="card join">${edit ? '' : `<p class="lab">${E(tonight().n)}${tonight().d ? `<br>${day(tonight().d)}` : ''}</p>`}<h1>${edit?'Change your look':'Join the party'}</h1><form id="joinform"><label for="nm">Your name</label><input id="nm" data-nm="1" maxlength="18" autocomplete="given-name" enterkeyhint="done" placeholder="Type your name" value="${E(nm ?? (edit ? name(me) : ''))}" aria-describedby="nmerr" aria-invalid="${noName}"><p class="err" id="nmerr" role="alert">${noName ? 'Type your name first.' : ''}</p>
  <div class="looks">
  <div class="avatar-tabs" role="group" aria-label="Character type">${Object.entries(collections).map(([key,{title:label}])=>`<button type="button" data-a="avatarTab" data-tab="${key}" aria-pressed="${avatarTab===key}">${label}</button>`).join('')}</div>
  <div class="avatar-preview${personalizing||!human?' stay':''}">${a!==null?`<div class="art">${avatarPic(a)}</div>`:''}<div class="about"><div class="words" aria-live="polite">${human||a===null?'':'<small>You’re playing as</small>'}<b>${human?'Your character':a===null?'All taken':E(portraitName(base).split(' · ')[0])}</b>${!human&&a!==null&&portraitName(base).includes(' · ')?`<small>${E(portraitName(base).split(' · ')[1])}</small>`:''}${human?`<button type="button" class="customize" data-a="colors" aria-expanded="${personalizing}">${personalizing?ic('check')+' Done':ic('pencil')+' Customize'}</button>`:a===null?'<small>Try another collection</small>':''}</div><i class="yoke trim"></i></div></div>
  ${human&&personalizing?wardrobe(a):`<div class="picks" role="group" aria-label="Characters" data-k="choices-${avatarTab}">${avatarChoices().map(x => `<button type="button" data-a="face" data-f="${x}" aria-pressed="${a!==null&&x===base}" aria-label="${E(portraitName(x))}" ${!human&&used.includes(String(x))?'disabled':''}>${avatarPic(x===base&&a!==null?a:x)}</button>`).join('')}</div>`}
  ${taken?'<p class="err" role="status">That look is taken. Try another one.</p>':''}</div>
  <button class="btn gold" ${sending || taken || a===null ? 'disabled' : ''}>${edit ? 'Save character' : 'I’m in'}</button></form>${edit ? '' : link('role', 'Go back', 'data-r=""')}</div>`;
}
function playerUI() {
  if (!joined()) return `<i class="yoke trim"></i><main class="screen" data-k="join">${joinUI()}${mochi()}</main>`;
  const { L, n } = totals(), l = L.find(l => l.i === me), s = step();
  const head = `<header><button class="who" data-a="sheet" data-s="look" aria-label="${E(name(me))}. Change name or look">${pic(me)}<b>${E(name(me))}</b>${ic('pencil')}</button><button class="pts" data-a="sheet" data-s="scores">${n ? `<b>${l.t}</b> point${l.t === 1 ? '' : 's'}, ${ord(l.pl)}` : 'Scores'}</button></header>`;
  return `${head}${roundProgress()}<main class="screen" data-k="${s === 'score' && timeUp() ? 'score' : s}-${cur() || ''}">${stageMe(s, l, n)}</main>`;
}
const RULES = '1st place gets 5 points, 2nd gets 3, 3rd gets 2 and everyone else gets 1. Most points at the end wins the grand prize.';
const teamName=i=>WTEAMS[i];
const special=s=>['race','translate','beat','video','review'].includes(s);
const stageBox=html=>`<section class="${role==='tv'?'olympic-tv':'card pass olympic-card'}">${html}</section>`;
function teamBoard(g,winner=-1){
  return `<div class="race-teams n${(res(g).teams||[]).length}">${(res(g).teams||[]).map((team,i)=>`<section><h3>${teamName(i)}${winner===i?' wins':''}</h3>${team.map(p=>`<div>${pic(p)}<span>${E(name(p))}</span></div>`).join('')}</section>`).join('')}</div>`;
}
function phraseEditor(){
  const list=sheet.pairs;
  return `<h1>Vietnamese phrases</h1><p class="fine">Add as many as you like, up to ${MAX_PHRASES}. The game goes through them in this order.</p><form id="translateform" novalidate>${list.map((pair,i)=>`<fieldset class="pair" data-k="pair${pair.k}"><legend>Phrase ${i+1}</legend>${list.length>1?`<button type="button" class="drop" data-a="dropPhrase" data-i="${i}" aria-label="Delete phrase ${i+1}">${ic('trash')}</button>`:''}${['vi','en'].map(lang=>`<label>${lang==='vi'?'Vietnamese':'English'}<input lang="${lang}" maxlength="60" autocomplete="off" data-pair="${i}" data-lang="${lang}" value="${E(pair[lang])}"></label>`).join('')}</fieldset>`).join('')}
  ${list.length<MAX_PHRASES?`<button type="button" class="btn soft" data-a="addPhrase">${ic('plus')} Add a phrase</button>`:`<p class="fine">That’s the most you can have. Delete one to add another.</p>`}<p class="err" role="alert">${E(sheet.err||'')}</p><button class="btn gold" ${sending?'disabled':''}>Save phrases</button></form>`;
}
let pairKey=0;
const withKeys=pairs=>pairs.map(p=>({...p,k:pairKey++}));
function phraseAction(fn){
  const at=net.e,g=cur(),s=step();
  return guard(async()=>{const pairs=await net.translations();if(at===net.e&&g===cur()&&step()===s)fn(pairs);});
}
const beatWords=[['gift','Gift'],['bell','Bell'],['spark','Star'],['tree','Tree']];
const beatNow=()=>beatIndex(S.live.goAt,srv(),S.live.interval);
const raceNow=()=>Math.max(0,Math.ceil((S.live.goAt-srv())/1000));
function playBeat(turn,counts,cards=shuffled([0,1,2,3,0,1,2,3])){
  live({step:'beat',turn,counts,count:null,cards,interval:S.live.interval||750,goAt:srv()+READY});
  draw();
}
function showOlympic(values){
  change(cur(),o=>{o.v=values;o.done=true;});
  live({step:'results',clk:null});draw();
}
function olympicIntro(g){
  if(g==='vietnamese')return btn('editPhrases','Edit Vietnamese phrases','soft',sending?'disabled':'');
  if(g!=='onbeat')return '';
  const choose=(a,list,now)=>`<div class="steps-three ${list.length<3?'halves':''}">${list.map(([n,l])=>`<button data-a="${a}" data-i="${n}" aria-pressed="${now===n}">${l}</button>`).join('')}</div>`;
  const demo=demoNow()?btn('stopdemo','Stop the demo','soft'):btn('playdemo',`${ic('tv')} Play a demo on the TV`,'soft');
  const how=`${demo}${net.tv?'':'<p class="fine">Open the TV screen first, so everyone can watch.</p>'}<h3>Play with</h3>${choose('vmode',[[1,'Your video'],[0,'Word cards']],+videoMode())}`;
  if(videoMode())return `${how}<h3>Misses allowed</h3>${choose('vlives',[[1,'1'],[3,'3'],[0,'No limit']],maxMisses())}<p class="fine">A turn ends on the last miss. On the TV screen, tap <b>Add video</b> once and type your family code.</p>`;
  return `${how}<h3>Beat speed</h3>${choose('tempo',[[1000,'Slow'],[750,'Normal'],[500,'Fast']],S.live.interval||750)}`;
}

// ---------- the beat game with your own video. The TV keeps its own copy: opened with the family code, or picked from the device.
const maxMisses = () => S.setup?.lives ?? 3; // 0: no limit
const videoAt = () => (S.live?.goAt ? (srv() - S.live.goAt) / 1000 : null);
// the second this turn ended, or null while it is still going
const videoEnd = () => { const t = videoAt(); return t === null ? null : S.live.stop ?? (t >= VIDEO_SECONDS ? VIDEO_SECONDS : null); };
const videoPhase = () => (!S.live?.goAt ? 'wait' : videoEnd() !== null ? 'over' : videoAt() < 0 ? 'count' : 'play');
const videoPoints = () => S.live.count ?? videoScore(S.live.missed || [], videoEnd() ?? videoAt() ?? 0);
const videoDots = t => `<span class="vdots" aria-hidden="true">${VIDEO_ROUNDS.map((at, r) => `<i class="${S.live.missed?.includes(r) ? 'miss' : at + VIDEO_SWEEP <= t ? 'got' : ''}"></i>`).join('')}</span>`;
function hearts() {
  const all = maxMisses(), left = Math.max(0, all - (S.live.missed?.length || 0));
  return all ? `<span class="lives" role="img" aria-label="${left} of ${all} misses left">${Array.from({ length: all }, (_, k) => `<i class="${k < left ? '' : 'gone'}">♥\uFE0E</i>`).join('')}</span>` : '';
}
// turns go by player, not by place in the list, so someone leaving or joining never skips anyone
const videoLeft = counts => who(cur()).filter(i => !counts?.['p' + i]);
const videoNth = () => `Turn ${who(cur()).length - videoLeft(S.live.counts).length + 1} of ${who(cur()).length}`;
function videoTurn(p, counts) { live({ step: 'video', p, counts, goAt: 0, missed: [], stop: null, count: null }); draw(); }
function videoDone(n) {
  const counts = { ...S.live.counts, ['p' + S.live.p]: { n, of: VIDEO_ROUNDS.length } }, left = videoLeft(counts);
  if (left.length) videoTurn(left[0], counts); else showOlympic(counts);
}

// the video element lives on through redraws; the file is kept in this browser so it is only added once
const movie = Object.assign(document.createElement('video'), { id: 'movie', playsInline: true, preload: 'auto' });
movie.setAttribute('playsinline', '');
let movieStuck = false, movieAsked = false, movieSought = 0;
const movieDb = (mode, run) => new Promise((ok, no) => {
  const req = indexedDB.open('mochi-video', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('f');
  req.onerror = () => no(req.error);
  req.onsuccess = () => { const db = req.result, tx = db.transaction('f', mode), r = run(tx.objectStore('f')); tx.oncomplete = () => { db.close(); ok(r.result); }; tx.onabort = () => { db.close(); no(tx.error); }; };
});
function useMovie(file) { if (movie.src) URL.revokeObjectURL(movie.src); movie.src = URL.createObjectURL(file); movieStuck = false; }
function recallMovie() {
  if (movieAsked) return; movieAsked = true;
  movieDb('readonly', s => s.get('beat')).then(file => { if (file && !movie.src) { useMovie(file); draw(); } }).catch(() => {});
}
const picker = Object.assign(document.createElement('input'), { type: 'file', accept: 'video/*', hidden: true, id: 'videofile' });
document.body.append(picker);
picker.addEventListener('change', () => {
  const file = picker.files[0]; picker.value = ''; if (!file) return;
  // only this video's rounds line up with the scoring, so check its length first
  const probe = document.createElement('video'), url = URL.createObjectURL(file), done = msg => { URL.revokeObjectURL(url); if (msg) toast(msg); };
  probe.preload = 'metadata';
  probe.onerror = () => done('That file didn’t open. Choose the video file (MP4).');
  probe.onloadedmetadata = () => {
    if (Math.abs(probe.duration - VIDEO_SECONDS) > 2) return done('That’s a different video. Choose the one that’s 1 minute 33 seconds long.');
    done(); useMovie(file); movieDb('readwrite', s => s.put(file, 'beat')).catch(() => toast('Added. If this screen reloads, add it again.')); draw();
  };
  probe.src = url; probe.load();
});
// the locked copy on the website: the code is typed once on the TV screen, then this browser keeps the video
const LOCKED = 'v/beat.bin';
let opening = false, locked = null; // the download is kept for a second try at the code
const locker = Object.assign(document.createElement('dialog'), { id: 'locker' });
locker.setAttribute('aria-labelledby', 'locker-title');
locker.innerHTML = `<form id="unlockform" novalidate><h2 id="locker-title">Open the family video</h2><p>Type your family code. This screen only asks once.</p>
  <input id="familycode" aria-label="Family code" placeholder="xxxx-xxxx-xxxx" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
  <p class="oops" role="alert"></p><button class="btn gold">Open the video</button>
  <div class="quiet-links">${link('pickvideo', 'Use a video file instead', 'type="button"')}${link('shutlocker', 'Close', 'type="button"')}</div></form>`;
document.body.append(locker);
async function openFamilyVideo() {
  if (opening) return;
  const input = locker.querySelector('input'), oops = locker.querySelector('.oops'), go = locker.querySelector('.btn');
  if (!tidyCode(input.value)) { oops.textContent = 'Type the code first.'; return input.focus(); }
  opening = true; oops.textContent = ''; go.disabled = true; go.textContent = 'Opening…';
  movie.load(); // this tap is what lets Safari play it with sound later
  try {
    if (!locked) { const got = await fetch(LOCKED); if (!got.ok) throw new Error('missing'); locked = await got.arrayBuffer(); }
    let bytes;
    try { bytes = await unlock(locked, input.value); } catch { oops.textContent = 'That code didn’t work. Check it and try again.'; return; }
    const file = new Blob([bytes], { type: 'video/mp4' });
    useMovie(file); locked = null; input.value = ''; locker.close(); draw(); toast('Video ready on this screen');
    movieDb('readwrite', s => s.put(file, 'beat')).catch(() => toast('Opened. If this screen reloads, type the code again.'));
  } catch { oops.textContent = 'The video didn’t download. Check the internet and try again.'; }
  finally { opening = false; go.disabled = false; go.textContent = 'Open the video'; }
}
// follow the host's clock, so the TV and the scoring are on the same round
function syncMovie() {
  const on = role === 'tv' && step() === 'video' && movie.src, phase = on ? videoPhase() : '';
  if (phase !== 'play') { if (!movie.paused) movie.pause(); if ((phase === 'wait' || phase === 'count') && movie.currentTime > 0.05) movie.currentTime = 0; return; }
  const t = videoAt();
  if (movie.seeking || t >= movie.duration) return;
  if (Math.abs(movie.currentTime - t) > 0.75 && Date.now() - movieSought > 2500) { movieSought = Date.now(); movie.currentTime = t; }
  else if (movie.ended) return;
  if (movie.paused && !movieStuck) movie.play().catch(e => { if (e.name === 'NotAllowedError') { movieStuck = true; draw(); } });
}
// Safari only plays a video with sound after a tap has touched it
document.addEventListener('click', () => { if (role === 'tv' && movie.src && movie.paused && !(step() === 'video' && videoPhase() !== 'wait')) movie.load(); }, true);
const videoReady = () => (movie.src ? `<p class="vready">${ic('check')} Video ready on this screen</p>` : btn('unlockvideo', 'Open the family video', 'gold vadd'));

// ---------- a practice round on the TV before the beat game: random mascots at the video's speed, nothing of the family's
const DEMO_CAST = [[0,'snow'],[1,'deer'],[4,'bear'],[5,'tree'],[6,'cat'],[7,'fox'],[8,'bun'],[10,'frog'],[11,'duck'],[12,'owl'],[14,'pig']];
let tvDemo = null, demoSkipped = 0, demoFrame = 0;
// the demo that is running, started from the host's phone or on the TV itself
function demoNow() {
  if (step() !== 'intro' || cur() !== 'onbeat') return null;
  return [S.live?.demo, tvDemo].filter(d => d && d.at > demoSkipped && srv() - d.at < DEMO_SECONDS * 1000).sort((a, b) => b.at - a.at)[0] || null;
}
const newDemo = wait => ({ at: Math.round(srv()) + wait, seed: Math.floor(Math.random() * 1e6) });
// two names, one board in tidy rows and one mixed up: the same every time for one seed
function demoDeal(seed) {
  let x = seed + 1; const roll = n => (x = (x * 48271) % 2147483647) % n;
  const a = roll(DEMO_CAST.length), b = (a + 1 + roll(DEMO_CAST.length - 1)) % DEMO_CAST.length;
  const tidy = [0,0,0,0,1,1,1,1], mixed = [...tidy];
  for (let i = 7; i > 0; i--) { const j = roll(i + 1); [mixed[i], mixed[j]] = [mixed[j], mixed[i]]; }
  if (mixed.join() === tidy.join()) mixed.reverse();
  return { pair: [DEMO_CAST[a], DEMO_CAST[b]], boards: [tidy, mixed] };
}
const demoLast = () => !videoMode() ? 'Say the most words on the beat to win.' : `Every round you say on the beat counts.${maxMisses() ? ` ${maxMisses() === 1 ? 'One miss' : `${maxMisses()} misses`} and your turn ends.` : ''}`;
function demoStage(d) {
  const { pair, boards } = demoDeal(d.seed);
  const tile = k => `<figure class="demo-tile"><i style="background-position:${pair[k][0] % 4 * 100 / 3}% ${Math.floor(pair[k][0] / 4) * 100 / 3}%"></i><figcaption>${pair[k][1]}</figcaption></figure>`;
  return `<div class="demo" data-own="1" data-k="demo-${d.at}" data-part="intro"><p class="demo-tag">Demo</p><p class="demo-count"></p>
    ${boards.map((b, r) => `<div class="demo-grid" data-r="${r}" ${r ? 'hidden' : ''}>${b.map(tile).join('')}</div>`).join('')}
    <p class="demo-say"></p><p class="demo-line"></p>
    <div class="demo-card first"><h2>Watch how it works</h2><p>Say each name on the beat, as its box turns green.</p></div>
    <div class="demo-card last"><h2>Got it?</h2><p>${demoLast()}</p></div></div>`;
}
// moves the demo along, one beat at a time
function playDemo() {
  demoFrame = 0;
  const el = document.querySelector('#tv .demo'), d = demoNow();
  if (!el || !d) return;
  const s = demoAt((srv() - d.at) / 1000), now = [s.part, s.round, s.shown, s.lit].join();
  if (now !== el.dataset.now) { el.dataset.now = now; showDemo(el, s); }
  demoFrame = requestAnimationFrame(playDemo);
}
function showDemo(el, s) {
  const grids = el.querySelectorAll('.demo-grid'), tiles = [...grids[s.round].children], line = el.querySelector('.demo-line'), say = el.querySelector('.demo-say');
  el.dataset.part = s.part;
  grids.forEach((g, r) => (g.hidden = r !== s.round));
  el.querySelector('.demo-count').textContent = s.part === 'round' ? `${s.round + 1}/2` : '';
  tiles.forEach((t, i) => { t.classList.toggle('up', i < s.shown); t.classList.toggle('lit', i === s.lit); });
  if (s.round === 1 && s.lit >= 5) tiles[5].classList.add('missed'); // the second board shows one slip
  say.textContent = s.lit >= 0 ? `${tiles[s.lit].textContent}!` : '';
  say.classList.remove('pop'); void say.offsetWidth; say.classList.add('pop');
  if (s.part !== 'round') line.textContent = '';
  else if (s.lit < 0) { if (s.shown < 8) line.textContent = s.round ? 'Next round, mixed up. Say it with us!' : 'Each picture has a name.'; }
  else line.textContent = !s.round ? 'Say each name as its box turns green.' : s.lit < 5 ? 'Say it with us!' : videoMode() ? 'Slip up? The host taps Missed.' : 'Stay on the beat!';
  if (!gestured && !navigator.userActivation?.hasBeenActive) return;
  if (s.lit >= 0) { tone(s.lit % 4 ? 300 : 200, 0.14, 0.3, 'sine'); tone(1300, 0.04, 0.07, 'square'); }
  else if (s.part === 'round' && s.shown) tone(520, 0.06, 0.12);
}

function videoTv() {
  const p = S.live.p, phase = videoPhase(), on = phase === 'count' || phase === 'play';
  const film = `<div class="vwrap ${on && movie.src ? '' : 'off'}" data-k="vwrap"><div class="vbox" data-k="vbox" data-own="1"></div></div>`;
  if (!on || !movie.src) return `${film}<div class="vcard" data-k="vcard"><p class="lab">${phase === 'over' ? G[cur()].n : videoNth()}</p>${pic(p, 'huge')}<h1>${phase === 'over' ? `${videoPoints()} of ${VIDEO_ROUNDS.length}` : `${E(name(p))}, you’re up`}</h1><p>${phase === 'over' ? `Rounds ${E(name(p))} said on the beat` : 'Say each name as its photo lights up.'}</p>${phase === 'over' ? videoDots(videoEnd()) : videoReady()}</div>`;
  return `${film}${phase === 'count' ? `<b class="vcount" data-k="vcount">${Math.min(3, Math.ceil(-videoAt()))}</b>` : ''}${movieStuck ? btn('moviego', 'Tap to start the video', 'gold vstuck') : ''}<div class="vbar" data-k="vbar">${pic(p)}<b>${E(name(p))}</b>${hearts()}${videoDots(videoAt())}<strong>${videoPoints()}</strong></div>`;
}
function videoHost() {
  const p = S.live.p, phase = videoPhase(), missed = S.live.missed || [], next = videoLeft(S.live.counts).find(i => i !== p);
  const card = body => `<section class="card pass olympic-card"><p class="lab">${videoNth()}</p><div class="beat-player">${pic(p)}<b>${E(name(p))}</b></div>${body}</section>`;
  if (phase === 'wait') return [`${card('<h2>Ready when they are</h2><p class="fine">Check the TV shows their name. It needs your family code typed there once.</p>')}<div class="quiet-links">${link('vskip', 'Skip their turn')}</div>`, btn('vplay', 'Play the video', 'gold')];
  if (phase === 'over') return [`${card(`<p class="lab">Rounds said on the beat</p>${stepper('vadjust', videoPoints(), ` / ${VIDEO_ROUNDS.length}`)}${videoDots(videoEnd())}<p class="fine">Judged one wrong? Change the number.</p>`)}<div class="quiet-links">${link('vretry', 'Replay this turn')}</div>`,
    btn('vnext', next === undefined ? 'Show the results' : `Next: ${E(name(next))}`, 'gold')];
  const t = videoAt(), r = videoRound(t), marked = missed.includes(r);
  return [`${card(`<h2 aria-live="polite">${phase === 'count' ? `Starting in ${Math.min(3, Math.ceil(-t))}` : r < 0 ? 'Get ready' : `Level ${Math.floor(r / 5) + 1}, round ${r % 5 + 1}`}</h2>${videoDots(t)}<p class="vtally"><b>${videoPoints()}</b> on the beat ${hearts()}</p>`)}<div class="quiet-links">${missed.length ? link('vunmiss', 'Undo the last miss') : ''}${phase === 'count' ? link('vretry', 'Cancel') : link('vstop', 'End their turn now')}</div>`,
    btn('vmiss', marked ? 'Marked as missed' : 'Missed this round', 'red vmiss', phase === 'play' && r >= 0 && !marked ? '' : 'disabled')];
}
function videoMe() {
  const p = S.live.p, over = videoPhase() === 'over', mine = p === me;
  return `<div class="card pass"><div class="big">${pic(p)}</div><p class="lab">${G[cur()].n}</p><h1>${over ? `${mine ? 'You' : E(name(p))} got ${videoPoints()} of ${VIDEO_ROUNDS.length}` : mine ? 'Your turn!' : `${E(name(p))} is playing`}</h1><p>${mine && !over ? 'Watch the TV and say each name as its photo lights up.' : 'Watch the TV.'}</p></div>`;
}
function olympicStage(s,host=false){
  const g=cur(),l=S.live,players=who(g);
  if(s==='video')return host?videoHost():role==='tv'?videoTv():videoMe();
  if(s==='race'){
    const seconds=raceNow();
    const h=stageBox(`<p class="lab">${G[g].n}</p><h1>${seconds||'Go!'}</h1><p>${G[g].win}</p>${teamBoard(g)}`);
    return host?[h,seconds?'':`<div class="two">${[0,1].map(i=>btn('raceWin',teamName(i)+' wins',i?'green':'red',`data-i="${i}"`)).join('')}</div>`]:h;
  }
  if(s==='review'){
    if(!host)return stageBox(`<h1>${G[g].n}</h1><p>The host is checking the scores.</p>`);
    return [`<section class="card"><h2>Check scores</h2>${rows(g).map(r=>`<div class="line">${pic(r.p[0])}<span>${E(label(r))}</span>${stepper('adjustSpoken',val(g,r.k).n,` / ${val(g,r.k).of||(g==='onbeat'?8:5)}`,`data-r="${r.k}"`)}</div>`).join('')}</section>`,btn('finish','Show the results','gold')];
  }
  if(s==='translate'){
    const {card,phrase,answer,marks}=l;
    const h=stageBox(`<p class="lab">Phrase ${card+1} of ${marks.length}. Translate it into English.</p><h1 lang="vi">${E(phrase)}</h1>${answer?`<h2>${E(answer)}</h2>`:'<p>Say your answer out loud.</p>'}`);
    if(!host)return h;
    if(!answer)return [h,btn('revealPhrase','Reveal answer','gold',sending?'disabled':'')];
    const selected=marks[card];
    return [h+`<section class="card"><h2>Who got it right?</h2><p class="fine">Select all correct players. Tap again to undo.</p><div class="judge-list">${players.map(i=>`<button data-a="correctPhrase" data-i="${i}" aria-pressed="${selected.includes(i)}">${pic(i)}<b>${E(name(i))}</b>${selected.includes(i)?ic('check'):''}</button>`).join('')}</div></section>${card<marks.length-1?link('endPhrases','End here and show the results'):''}`,btn('advancePhrase',card===marks.length-1?'Show the results':'Next phrase','gold',sending?'disabled':'')];
  }
  const {turn,cards,count}=l,b=beatNow(),p=players[turn];
  const h=stageBox(`<p class="lab">Turn ${turn+1} of ${players.length}</p><div class="beat-player">${pic(p)}<b>${E(name(p))}</b></div><h2>${b<0?'Get ready, '+(-b):b===8?'Turn complete':`Beat ${b+1} of 8`}</h2><div class="beat-grid">${cards.map((id,i)=>`<div class="${i===b?'lit':i<b?'past':''}"><span class="knit ${beatWords[id][0]}"></span>${beatWords[id][1]}</div>`).join('')}</div>`);
  if(!host)return h;
  const judge=b!==8?'':`<section class="card"><h2>Words on beat</h2><div class="steps-three">${Array.from({length:9},(_,i)=>`<button data-a="beatMark" data-i="${i}" aria-pressed="${count===i}">${i}</button>`).join('')}</div></section>`;
  return [h+judge+link('beatRetry','Replay this turn'),b!==8?'':btn('beatNext',turn+1===players.length?'Show the results':'Start next turn','gold',count==null?'disabled':'')];
}

// Screens replay the same draw and winner history, including after a reload.
function cupView(host = false) {
  const plow=cur()==='plow', gameName=G[cur()].n;
  const { order, winners, goAt } = S.live;
  const { pair, round, index, champion, scores } = cupBracket(order, winners);
  const last = winners.at(-1);
  const undoPick = host && index ? link('cupUndo', 'Undo last winner') : '';
  if (champion !== undefined) {
    return `<div class="cup-stage card pass"><p class="lab">${gameName}</p><div class="big">${pic(champion)}</div>
      <h1>${E(name(champion))} wins!</h1>${undoPick}</div>`;
  }
  const ready = goAt > srv(), playing = goAt && !ready;
  const message = host ? plow ? 'Set up two rows of cups with a cotton ball on each.' : 'Blindfold both players and clear their spaces.' : pair.includes(me) && role === 'join' ? 'You’re up! Wait for the host to say “Go”.' : scores['p'+me] && role === 'join' ? 'Your match is over. Cheer on the next pair!' : 'Next pair up';
  const title = ready ? '<span id="cup-count" data-own="1">3</span>' : playing ? 'Go!' : gameName;
  const versus = pair.map(i=>`<div data-k="cup${i}">${pic(i)}<strong>${E(name(i))}</strong></div>`).join('<em>vs</em>');
  return `<section class="cup-stage card pass">
    <p class="lab">${round}, match ${index+1} of ${order.length-1}</p>
    <h1 aria-live="polite">${title}</h1><div class="cup-pair">${versus}</div>
    <p>${playing ? plow ? host ? 'Tap who cleared their row first.' : 'Blow every cotton ball off your row!' : host ? 'Tap the player who crushed their cup first.' : 'First to flatten their cup wins!' : ready ? 'Hands ready…' : message}</p>
    ${!goAt && index ? `<p class="fine">${E(name(last))} won the last match.</p>` : ''}
    ${host && playing ? pair.map(i=>btn('cupWin',pic(i)+E(name(i))+' wins','gold wide',`data-i="${i}" data-index="${index}"`)).join('') : ''}
    ${host && goAt ? link('cupReset','Restart this match') : undoPick}
  </section>`;
}
function cupHost() {
  const { order, winners, goAt } = S.live;
  const over = winners.length === order.length - 1;
  return [cupView(true), over ? btn('cupFinish','Show the results','gold') : goAt ? '' : btn('cupGo','Start countdown','gold')];
}

function stageMe(s, l) {
  const g = cur(), x = G[g];
  if (s === 'lobby') return `<div class="card pass"><div class="big">${pic(me)}</div><h1>You’re in, ${E(name(me))}!</h1><p>Keep this page open. The first game will show up here when the host starts.</p><div class="tear"></div><p class="fine">${RULES}</p></div>${link('sheet', 'Change my name or look', 'data-s="look"')}${mochi()}`;
  if (s === 'final') return `<div class="card pass"><div class="big">${pic(me)}</div><h1>${l.pl === 1 ? 'You won game night!' : `You came ${ord(l.pl)}`}</h1><p>${l.pl === 1 ? 'The grand prize is yours.' : l.pl === 2 ? 'You get the runner-up gift.' : 'Thanks for playing!'}</p><b class="tot">${l.t} points</b></div>${lead()}`;
  if (s === 'results') { const R = ranked(g), r = R.find(r => r.p.includes(me)); return r ? `<div class="card pass"><p class="lab">${x.n}</p><h1>${r.v.give ? 'You gave up' : !r.pl ? 'Round complete' : `You came ${ord(r.pl)}`}</h1><b class="tot">+${r.pts} point${r.pts === 1 ? '' : 's'}</b><p>${E(words(g, r.v))}</p></div><p class="after">Next game coming up. You have ${l.t} point${l.t === 1 ? '' : 's'} so far.</p>` : `<div class="card pass"><h1>You’re in for the next one</h1></div>`; }
  if (!who(g).includes(me)) return `<div class="card pass"><div class="big">${pic(me)}</div><h1>You're up next!</h1><p>This round is already underway. You’ll play when the next game begins.</p></div>`;
  if(special(s))return olympicStage(s);
  if (s === 'wheel') return wheelMe();
  if (s === 'quiz') return quizMe();
  if (s === 'dice') return diceMe();
  if (s === 'duel' || s === 'duelReady') return cupView();
  const mine = teamsOk(g) ? rows(g).find(r => r.p.includes(me)) : null, mates = mine?.p.filter(i => i !== me) || [];
  if(s==='intro'&&(x.k==='race'||teamed(g)&&g==='wheel'))return `${art(g)}<section class="card"><h1>${x.n}</h1><p>${x.how}</p><p class="win">${winText(g)}</p><h2>${mine?`You’re on ${teamName(+mine.k[1])}`:'Drawing teams…'}</h2>${mine?teamBoard(g):''}</section>`;
  if (s === 'intro') return `${art(g)}<div class="card"><p class="lab">${progress()}</p><h1>${x.n}</h1><p>${x.how}</p><p class="win">${winText(g)}</p>${roundDetails(g)}${x.duo ? `<p class="mate">${mates.length ? `${mates.map(i => pic(i)).join('')}<b>You’re with ${E(listed(mates.map(name)))}</b>` : 'The host is drawing teams.'}</p>` : ''}</div><p class="after">${x.one && !diceOn(g) ? 'Play with the real dice. The host will pick the winner.' : `Get ready. The host will start ${x.t ? 'the timer' : 'soon'}.`}</p>`;
  if (!mine) return `<div class="card"><h1>${x.n}</h1><p>The host is drawing new teams.</p></div>`;
  const v = mineNow(g, mine.k), team = mates.length ? 'your team' : 'you';
  const active = activeSolo(g);
  if (active && mine.k!==active.k && !v) return `<div class="card pass"><div class="big">${faces(active)}</div><p class="lab">${x.n}</p><h1>${E(label(active))} is playing</h1><p>Your turn is coming up. Keep this screen open.</p></div>`;

  if (!v && stopping?.g === g) return `<div class="card pass held"><p class="lab">${x.n}</p><h1>${E(words(g, stopping.v))}</h1><p>Sending your time…</p><div class="hold-bar" data-own="1"><span></span></div>${btn('sendnow', 'Send it now', 'gold')}${btn('unstop', 'Oops, I’m not done', 'soft')}</div>`;
  if (v && !(redoing?.g === g && redoing.k === mine.k)) { const st = v.give ? 'give' : sig(v) === sig(val(g, mine.k)) ? state(g, mine.k) : 'sent';
    const mineToFix = (st === 'sent' || st === 'give') && untouched(res(g), mine.k, val(g, mine.k)) && net.plays[field(g, mine.k)]?.by === me;
    return `<div class="card pass ${st}"><p class="lab">${x.n}</p><h1>${v.give ? 'You gave up' : E(words(g, v))}</h1><div class="tear"></div><p>${st === 'give' ? `No points for this one.${mineToFix ? '' : ' Changed your mind? Ask the host.'}` : st === 'ok' ? `<b class="yes">${ic('check')} Approved</b>` : 'Sent! The host is checking it.'}</p>${mineToFix ? btn('redo', st === 'give' ? 'Changed your mind? Play on' : `${ic('pencil')} Made a mistake? Fix it`, 'soft') : ''}</div><p class="after">Waiting for everyone else.</p>`; }
  if (quit) return `<div class="card pass"><h1>Give up on this game?</h1><p>${mates.length ? 'Your whole team gets' : 'You’ll get'} 0 points for it.</p>${btn('mgive', 'Yes, give up', 'red')}${btn('mquit', 'Keep playing', 'soft')}</div>`;
  const give = link('mquit', 'Give up on this game');
  if (s === 'ready') return `<div class="card pass count"><p class="lab">${x.n}</p><h1>Get ready</h1><b class="three" id="three" data-own="1">3</b></div>`;
  if (s === 'play' && clk() && !clk().on && !has(form.s) && !form.out) return `<div class="card pass"><p class="lab">${x.n}</p><h1>Paused</h1>${ring()}<p>Wait for the host to resume.</p></div>`;
  const back = res(g).back?.[mine.k] ? '<p class="note">The host sent your score back. Please check it and send it again.</p>' : '';
  if (s === 'play' && x.k === TIME && !has(form.s) && !form.out) return `<div class="card pass">${ring()}<button class="slam" data-a="mdone">I’m done!</button><p class="fine">${mates.length ? 'Tap the second your team finishes.' : 'Tap it the second you finish.'}</p></div>${give}`;
  if (s === 'play' && [COUNT,DISTANCE].includes(x.k)) return `<div class="card pass">${ring()}<h2>Go!</h2><p>${x.how}</p><p class="fine">You’ll enter your score when time runs out.</p></div>${give}`;
  const wait = g === 'candles' ? '<p class="note">Wait for your turn. Shout “Merry Christmas!” once, then count the candles you put out.</p>' : x.solo ? '<p class="note">Your turn is complete. Enter your count below.</p>' : '';
  const ready = draft(g), hint = ready ? '' : x.k === COUNT ? 'Tap + or type your number. Got none? Tap −.' : x.k === MATCH ? 'Tap a number for each try.' : x.k === DISTANCE ? 'Type the inches, or tap “Inside the square”.' : x.k === TIME ? 'Type your time, or tap “I didn’t finish”.' : '';
  return `<div class="card">${timeUp() ? '<p class="up">Time’s up!</p>' : ''}${back || wait}${mates.length ? `<p class="fine">Only one person on ${team} needs to send this.</p>` : ''}${entry(g)}${btn('msend', sending ? 'Sending…' : !ready ? 'Send my score' : ready.out ? 'Send “didn’t finish”' : `Send ${E(words(g, ready))}`, 'gold', ready && !sending ? '' : 'disabled')}${hint ? `<p class="fine tip">${hint}</p>` : ''}</div>${redoing ? link('keepit', 'Keep what I sent') : give}`;
}

// ================= the host's phone
// where the game on screen is up to, so the host knows what comes next
function phases(g, s) {
  const x = G[g];
  if (!x || !['intro', 'ready', 'play', 'dice', 'score', 'results'].includes(s) || [WHEEL, QUIZ, DUEL, 'race', 'translate', 'beat'].includes(x.k)) return '';
  const list = ['Rules', ...(diceOn(g) ? ['Dice'] : x.t ? ['Timer'] : []), ...(x.one ? [] : ['Scores']), 'Results'], at = s === 'intro' ? 0 : ['ready', 'play', 'dice'].includes(s) ? 1 : s === 'score' ? list.indexOf('Scores') : list.length - 1;
  return `<ol class="phases" data-k="phases">${list.map((n, i) => `<li class="${i < at ? 'done' : ''}" ${i === at ? 'aria-current="step"' : ''}>${i < at ? ic('check') : ''}<span>${n}</span></li>`).join('')}</ol>`;
}
function hostUI() {
  if (!net.host) return `<i class="yoke trim"></i><main class="screen" data-k="pin"><div class="card"><h1>Host sign-in</h1><form id="pinform"><label for="pin">Host PIN</label><input id="pin" type="password" autocomplete="off" placeholder="PIN"><p class="err" id="pinmsg" role="alert" data-own="1" data-k="err-pinform"></p><button class="btn gold">Sign in</button></form><p class="fine tip">Only the person running the games needs the PIN.</p>${btn('role', 'I’m playing, not hosting', 'soft', 'data-r="join"')}${link('role', 'Go back', 'data-r=""')}</div></main>`;
  const s = step(), [body, dock] = stageHost(s);
  if(mainTab())return hostBar(s)+roundProgress();
  return `${hostBar(s)}${s==='lobby'?'':roundProgress()}<main class="screen host ${s==='lobby'?'dashboard':''}" data-k="h-${s}-${cur()||''}">${phases(cur(), s)}${body}</main>${dock?`<footer class="dock">${dock}</footer>`:''}`;
}
const guestTile = i => `<button class="guest" data-k="g${i}" data-a="sheet" data-s="guest" data-i="${i}">${pic(i)}<b>${E(name(i))}</b><small>${i === me ? 'You' : net.seats.includes(i) ? '' : 'No phone'}</small></button>`;
// the usual seconds, when the host has moved a game's timer away from them
const usualTime = g => (G[g]?.t && S.setup?.len?.[g] && S.setup.len[g] !== G[g].t ? G[g].t : 0);
function timeLine(g) {
  if (!G[g].t) return '';
  const usual = usualTime(g);
  return `<div class="line timer-line"><span>${G[g].k === WHEEL ? 'Seconds per turn' : G[g].k === QUIZ ? 'Seconds per question' : 'Timer'}${usual ? `<small class="usual">Usually ${usual} <button data-a="lenreset" data-g="${g}">Reset</button></small>` : ''}</span>${stepper('len', lenOf(g), '', `data-g="${g}"`)}</div>`;
}
// Host setup and TV title
const titleForTV = () => S.marquee?.title || tonight().n;
const tidyTitle = value => value.trim().replace(/\s+/g, ' ');
function signContents(title) {
  return `<div class="sign-content"><h1 data-own-style="1">${E(title)}</h1>${tonight().d ? `<p>${day(tonight().d)}</p>` : ''}</div>`;
}
// ---------- the TV's look. Saved with the game list, so new game nights start with it too.
const TVLOOK = {
  l: ['Starting screen', { big: 'Big title', center: 'Code in the middle', code: 'Big code', wall: 'Family wall' }],
  s: ['Texture', { glass: 'Glass', soft: 'Soft 3D', knit: 'Knitted' }],
  c: ['Colors', { pine: 'Pine', ruby: 'Ruby', night: 'Midnight', cocoa: 'Cocoa', snow: 'Snow' }],
  t: ['Border', { deer: 'Reindeer', flakes: 'Snowflakes', none: 'None' }],
  b: ['Background', { tree: 'Christmas tree', cabin: 'Snowy cabin', table: 'Ornaments', snow: 'White Christmas', lights: 'Lights', fall: 'Falling snow', knit: 'Knit', plain: 'Plain' }],
  g: ['Color gradient', { off: 'Off', on: 'On' }],
};
const DESIGNS = [
  ['Christmas tree', { s: 'glass', c: 'pine', t: 'deer', b: 'tree', l: 'big' }],
  ['Snowy cabin', { s: 'glass', c: 'night', t: 'flakes', b: 'cabin', l: 'center' }],
  ['Red and gold', { s: 'glass', c: 'ruby', t: 'deer', b: 'table', l: 'code' }],
  ['White Christmas', { s: 'glass', c: 'snow', t: 'deer', b: 'snow', l: 'center' }],
  ['Cozy cocoa', { s: 'glass', c: 'cocoa', t: 'none', b: 'table', l: 'wall' }],
  ['Midnight snowfall', { s: 'glass', c: 'night', t: 'none', b: 'fall', l: 'code' }],
  ['Soft snow', { s: 'soft', c: 'snow', t: 'flakes', b: 'plain', l: 'big' }],
  ['Soft ruby', { s: 'soft', c: 'ruby', t: 'none', b: 'plain', l: 'center' }],
  ['Soft cocoa', { s: 'soft', c: 'cocoa', t: 'deer', b: 'plain', l: 'code' }],
  ['Soft pine', { s: 'soft', c: 'pine', t: 'flakes', b: 'plain', l: 'wall' }],
  ['Family sweater', { s: 'knit', c: 'pine', t: 'deer', b: 'knit', l: 'wall' }],
  ['Pine glow', { s: 'glass', c: 'pine', t: 'deer', b: 'lights', l: 'big', g: 'on' }],
].map(([n, o]) => [n, { g: 'off', ...o }]);
const PHOTOS = ['tree', 'cabin', 'table', 'snow'];
const mochi = (light = false) => `<p class="mochi"><img src="k/powered-by-mochi${light ? '-dark' : ''}.webp" alt="Powered by Mochi" width="720" height="290"></p>`;
const tvLook = (l = S.setup?.tv) => Object.fromEntries(Object.entries(TVLOOK).map(([k, [, o]]) => [k, Object.hasOwn(o, l?.[k]) ? l[k] : DESIGNS[0][1][k]]));
const lookAttrs = l => Object.entries(tvLook(l)).map(([k, v]) => `data-${k}="${v}"`).join(' ');
const SAMPLES = { lobby: 'Welcome', game: 'Game', scores: 'Scores' };
function tvSample(view) {
  const g = (nextGame() || LIB.find(x => x.id === 'scoop')).id === 'wheel' ? 'scoop' : (nextGame()?.id || 'scoop');
  if (view === 'game') return `<div class="intro game"><h1>${G[g].n}</h1><div class="ring"><svg viewBox="0 0 200 200"><circle r="88" cx="100" cy="100"/><circle class="arc" r="88" cx="100" cy="100" pathLength="100" stroke-dasharray="100" stroke-dashoffset="28"/></svg><b>32</b></div>${cast(P.map(i => `<span>${pic(i)}<b>${E(name(i))}</b></span>`))}</div><div class="frame ${landscape(g) ? 'landscape' : ''}">${demo(g, false)}</div>`;
  if (view === 'scores') return `<div class="res"><h1>${G[g].n}</h1><div class="pods">${[[2, 3], [1, 5], [3, 2]].map(([p, n]) => `<div class="pod p${p}">${pic(P[p - 1] ?? p)}<b>${E(P[p - 1] === undefined ? ord(p) + ' place' : name(P[p - 1]))}</b><div><strong>+${n}</strong></div></div>`).join('')}</div></div><div class="panel side"><h2>Scores</h2>${P.length ? lead(8) : '<p>Players show up here.</p>'}</div>`;
  return stageTv('lobby');
}
// each screen has its own look: Welcome is kept in tv itself, Game and Scores in tv.game and tv.scores (until changed they match Welcome)
const screenLook = (v = 'lobby') => tvLook({ ...S.setup?.tv, ...(v === 'lobby' ? {} : S.setup?.tv?.[v]) });
const screenOf = s => (s === 'lobby' ? 'lobby' : ['results', 'final'].includes(s) ? 'scores' : 'game');
const saveLooks = o => put('setup', { ...S.setup, tv: { ...o.lobby, game: o.game, scores: o.scores } });
const allLooks = () => Object.fromEntries(Object.keys(SAMPLES).map(v => [v, screenLook(v)]));
const designView = () => (SAMPLES[sheet?.view] ? sheet.view : 'lobby');
const sameLook = (o, l, v) => Object.keys(o).every(k => (k === 'l' && v !== 'lobby') || o[k] === l[k]);
function designUI() {
  const v = designView(), l = screenLook(v), welcome = v === 'lobby';
  const mini = (o, inside = '<i class="yoke"></i><i class="chip"></i><i class="chip"></i>', c = '') => `<span class="tvp mini ${c}" ${lookAttrs({ ...l, ...o })} data-v="${v}" aria-hidden="true"><i class="sky"></i>${inside}</span>`;
  const pick = (k, title, cls, art) => { const o = TVLOOK[k][1]; return `<section class="pick ${cls}" data-k="pick-${k}"><h2 id="pick-${k}">${title}<small>${o[l[k]]}</small></h2><div role="group" aria-labelledby="pick-${k}">${Object.entries(o).map(([x, n]) => `<button data-a="tvset" data-k2="${k}" data-v="${x}" aria-pressed="${l[k] === x}">${art(x)}<b>${n}</b></button>`).join('')}</div></section>`; };
  return `<h1>TV design</h1>
    <div class="studio"><div class="split tri" role="group" aria-label="Screen to design">${Object.entries(SAMPLES).map(([k, t]) => `<button data-a="tvview" data-v="${k}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>
    <div class="tvp" ${lookAttrs(l)} aria-label="Preview of the ${SAMPLES[v]} screen" role="img"><i class="sky"></i><div class="stage" data-own-style="1"><div class="tvs" data-k="pv-${v}">${tvSample(v)}</div></div>${welcome ? '' : '<div class="round-progress"><span style="width:40%"></span></div>'}</div></div>
    <p class="fine">${{ lobby: 'What everyone sees while people join. Phones use this background too.', game: 'What the TV shows while a game is on.', scores: 'What the TV shows after each game and at the end.' }[v]}</p>
    ${welcome ? `<div class="setup-list">${setupRow('title', 'pencil', 'Title', titleForTV())}</div>` : ''}
    <section class="pick ready" data-k="ready-${v}"><h2 id="pick-ready">Ready-made<small>${DESIGNS.find(([, o]) => sameLook(o, l, v))?.[0] || 'Your own mix'}</small></h2><div role="group" aria-labelledby="pick-ready">${DESIGNS.map(([n, o], i) => `<button data-a="tvdesign" data-i="${i}" aria-pressed="${sameLook(o, l, v)}">${mini(o)}<b>${n}</b></button>`).join('')}</div></section>
    ${welcome ? pick('l', 'Layout', 'of2', x => mini({ l: x })) : ''}
    ${pick('b', 'Background', 'of4', x => mini({ b: x }, ''))}
    ${pick('s', 'Cards', 'of3', x => mini({ s: x }, '<i class="chip"></i>', 'solo-chip'))}
    ${pick('c', 'Colors', 'dots', x => `<i class="dot" data-c="${x}"></i>`)}
    ${pick('t', welcome ? 'Top border' : 'Progress bar', 'of3 strips', x => `<span class="strip" data-t="${x}" aria-hidden="true"></span>`)}
    <button class="switch" role="switch" aria-checked="${l.g === 'on'}" data-a="tvset" data-k2="g" data-v="${l.g === 'on' ? 'off' : 'on'}"><span><b>Color gradient</b><small>A soft blend of color over the background</small></span><i></i></button>
    ${btn('tvall', 'Use this look on all three screens', 'soft')}`;
}
function titleEditor() {
  const value = ef.title ?? S.marquee?.title ?? '';
  return `<h1>TV opening title</h1>
    <div class="sign sign-preview tvp" ${lookAttrs()} aria-label="Opening screen preview"><i class="yoke"></i>${signContents(tidyTitle(value)||tonight().n)}</div>
    <form id="titleform">
      <label for="tvtitle">Title on the TV</label>
      <input id="tvtitle" data-ef="title" maxlength="48" placeholder="${E(tonight().n)}" value="${E(value)}" autocomplete="off" aria-describedby="titlehint">
      <div class="title-hint"><span id="titlehint">Only shown on this night’s TV welcome screen.</span><span>${value.length}/48</span></div>
      <button type="button" class="title-clear" data-a="defaultTitle">${ic('reset')} Use game night name</button>
      <button class="btn gold" ${sending?'disabled':''}>${sending?'Saving…':'Save TV title'}</button>
    </form>`;
}
// Fit the sign to its actual typeface, including long names and unbroken words.
const signSizes = new WeakMap();
function fitSign() {
  const box = document.querySelector('.sign-content');
  if (!box || !box.clientHeight) return;
  const signature = [box.clientWidth, box.clientHeight, box.textContent].join('|');
  if (signSizes.get(box) === signature) return;
  signSizes.set(box, signature);
  const title = box.querySelector('h1');
  let lo = 9, hi = Math.round(box.clientWidth * .16);
  while (lo < hi) {
    const mid = Math.ceil((lo+hi)/2);
    title.style.fontSize = mid + 'px';
    if (box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth) hi = mid-1;
    else lo = mid;
  }
  title.style.fontSize = lo + 'px';
}
function setupRow(target,icon,label,detail) {
  return `<button data-a="sheet" data-s="${target}" class="setup-row"><span class="setup-icon">${ic(icon)}</span><span><b>${label}</b><small>${E(detail)}</small></span>${ic('right')}</button>`;
}

const tabs=[['home','Tonight','home'],['games','Games','games'],['players','Players','people'],['scores','Scores','cup'],['settings','Settings','gear']];
const mainTab=()=>role==='host'&&net.host&&tabs.some(([key])=>key===sheet?.s);
function hostBar(s){
  const active=mainTab()?sheet.s:'home';
  const state=s==='lobby'?(tonight().d?shortDay(tonight().d):'No date yet'):s==='final'?'Final scores':progress();
  const nav=tabs.map(([id,title,icon])=>`<button data-a="${id==='home'?'close':'sheet'}" data-s="${id}" ${id===active?'aria-current="page"':''}>${ic(icon)}<span>${id==='home'&&s!=='lobby'?'Live':title}</span></button>`).join('');
  return `<div class="hostbar"><div class="mast">
    <button class="night-name" data-a="sheet" data-s="nights"><span><b>${E(tonight().n)}</b><small>${state}</small></span>${ic('down')}</button>
    <button class="launch ${net.tv ? 'on' : ''}" data-a="sheet" data-s="tvhelp">${ic('tv')}<span><b>TV screen</b><small>${net.tv ? 'Connected' : 'Not connected'}</small></span></button>
    </div><nav class="hostnav" aria-label="Host controls">${nav}</nav></div>`;
}
function hostSetup(n){
  const next=GAMES.filter(g=>!points(g.id)), room=P.length<MAXP;
  const roster=P.map(guestTile).join('')+(room?`<button class="guest add" data-a="sheet" data-s="add">${ic('plus')}<b>Add player</b></button>`:'')+(!joined()&&room?`<button class="guest add" data-a="sheet" data-s="self">${ic('people')}<b>I’m playing too</b></button>`:'');
  // before anyone arrives, the card shows the empty seats and the two other ways in
  const empty=`<div class="seats" aria-hidden="true">${'<i></i>'.repeat(8)}</div><p class="empty-note">Seats fill up as people scan the code with their phone’s camera. No phone? Add them by name.</p><div class="empty-do">${btn('sheet',`${ic('plus')} Add by name`,'soft','data-s="add"')}${btn('sheet',`${ic('people')} I’m playing too`,'soft','data-s="self"')}</div>`;
  const first=next[0];
  return `<div class="host-grid">
    <div class="poster">
      <div class="poster-copy"><h1>${E(titleForTV())}</h1>
      ${tonight().d?`<p>${day(tonight().d)}</p>`:''}
      <div class="poster-do"><button data-a="sheet" data-s="night" data-i="${net.e}" data-from="lobby">${ic('pencil')} Edit night</button><button data-a="sheet" data-s="design">${ic('tv')} TV design</button></div></div>
    </div>
    <section class="panel invite-block"><button class="invite-row" data-a="sheet" data-s="invite">
      <div class="qr">${qr()}</div><span><b>Scan to join</b><small>With your phone’s camera</small><em>${ic('expand')} Show it bigger</em></span>
    </button></section>
    <section class="panel roster"><div class="panel-head"><h2>Players <small>${P.length} of ${MAXP}</small></h2>${P.length?`<button data-a="sheet" data-s="players">Manage ${ic('right')}</button>`:''}</div>
      ${P.length?`<div class="guests">${roster}</div>`:empty}
    </section>
    <section class="panel queue"><div class="panel-head"><h2>Up next <small>${next.length} ${next.length===1?'game':'games'} to play</small></h2><button data-a="sheet" data-s="games">Edit games ${ic('right')}</button></div>
      ${first?`<button class="upnext" data-a="sheet" data-s="games" data-g="${first.id}">${art(first.id,'',false)}<span><b>${first.n}</b><small>${gameSummary(first)}</small>${usualTime(first.id)?`<small class="usual">Timer changed from ${usualTime(first.id)} sec</small>`:''}</span>${ic('right')}</button>`:'<p class="empty-note">Every game has been played.</p>'}
      ${next.slice(1,5).map((g,i)=>`<button class="peek ${i?'more':''}" data-a="sheet" data-s="games" data-g="${g.id}">${art(g.id,'',false)}<span><b>${g.n}</b><small>${gameSummary(g)}</small></span>${ic('right')}</button>`).join('')}
      <button class="browse" data-a="sheet" data-s="games" data-view="library">${ic('plus')} Add games</button>
    </section>
  </div>${mochi()}`;
}
// the bar under Tonight: what is ready, and the one next thing to do
function nextBar(n){
  const short=P.length<2, left=GAMES.filter(g=>!points(g.id)).length;
  const chip=(ok,icon,text,to)=>`<button class="check-chip ${ok?'ok':'todo'}" data-a="sheet" data-s="${to}">${ic(ok?'check':icon)}<span>${text}</span></button>`;
  const go=short?btn('sheet','Show the join code','gold','data-s="invite"'):btn('begin',!n?'See who won':totals().n?`Continue with ${n.n}`:'Start game night','gold');
  return `<div class="next-bar"><div class="checks">${chip(net.tv,'tv',net.tv?'TV connected':'Connect the TV','tvhelp')}${chip(!short,'people',short?`${P.length} of 2 players`:`${P.length} players`,short?'add':'players')}${chip(left>0,'games',left?`${left} ${left===1?'game':'games'}`:'No games left','games')}</div>${go}</div>`;
}
function hostSettings(){
  const setting=(target,icon,label,detail)=>setupRow(target,icon,label,detail);
  return `<h1>Settings</h1><div class="settings-grid">
    <section class="panel"><h2>Game night</h2>
      ${setting('nights','calendar','Game nights','Add, open, edit or delete')}
      ${setting('design','tv','TV design','Welcome, game and score screens')}
      ${setting('title','pencil','TV opening title',titleForTV())}
      ${setting('tvhelp','expand','Put it on the TV',net.tv?'TV connected':'No TV connected yet')}
      ${setting('invite','people','Join QR code',url())}
    </section>
    <section class="panel"><h2>Games</h2>
      ${setting('games','games','Lineup & timers','Order, games and time limits')}
      ${setting('questions','pencil','Quiz questions','Edit questions and answers')}
      ${setting('phrases','star','Fortune Wheel','Edit the phrases and hints')}
      ${step()==='translate'?'<p>Finish the current round to edit translations.</p>':`<button class="setup-row" data-a="editPhrases"><span class="setup-icon">${ic('pencil')}</span><span><b>Vietnamese phrases</b><small>Add, edit or delete phrases</small></span>${ic('right')}</button>`}
      ${setting('reset','reset','Start over','Clear the scores, or everyone too')}
    </section>
    </div><button class="link" data-a="signout">Sign out as host</button>${mochi()}`;
}

function stageHost(s) {
  const g = cur(), x = G[g];
  if (s === 'lobby') { const n = nextGame(); return [hostSetup(n), nextBar(n)]; }
  if (s === 'final') { const { L, tie } = totals();
    return [(tie ? `<div class="card"><h1>It’s a tie for ${tie[0].pl === 1 ? '1st' : '2nd'}</h1><p>Play one last quick round of Straw Suck Up. Then tap who won it.</p>${tie.map(l => btn('tb', `${pic(l.i)}${E(name(l.i))}`, 'soft wide', `data-i="${l.i}"`)).join('')}</div>` : `<div class="card pass"><p class="lab">Grand prize</p><div class="big">${pic(L[0].i)}</div><h1>${E(name(L[0].i))}</h1><div class="tear"></div><p class="lab">Runner-up gift</p>${L[1]?`<p class="mate">${pic(L[1].i)}<b>${E(name(L[1].i))}</b></p>`:' <p>No runner-up</p>'}</div>`) + lead() + (S.tiebreak?.order?.length ? link('untb', 'Undo the tie-break') : '') + btn('sheet', 'Add another game', 'soft', 'data-s="games"') + btn('sheet', 'Play again with the same people', 'soft', 'data-s="reset"') + link('sheet', 'Start a new game night', 'data-s="night"'), '']; }
  if (s === 'results') { const R = ranked(g), n = nextGame(); return [`<div class="card"><div class="res-head"><div><p class="lab">Results</p><h1>${x.n}</h1></div>${btn('fix', `${ic('pencil')} ${x.k===DUEL||x.k==='race'||x.one?'Change winner':'Fix a score'}`, 'soft sm')}</div>${x.k==='race'?teamBoard(g,+R[0].k[1]):rankList(g,R)}</div>`, btn('next', n ? `Next: ${n.n}` : 'See who won', 'gold')]; }
  if(special(s))return olympicStage(s,true);
  if (s === 'wheel') return wheelHost();
  if (s === 'quiz') return quizHost();
  if (s === 'dice') return diceHost();
  if (s === 'duel' || s === 'duelReady') return cupHost();
  if (s === 'intro') { const ok = teamsOk(g);
    const split = g === 'wheel' ? `<div class="split" role="group" aria-label="How to play">${[0, 2, 3, 4].map(n => `<button data-a="split" data-n="${n}" aria-pressed="${(res(g).teams?.length || 0) === n}" ${n && who(g).length < n ? 'disabled' : ''}>${n ? n + ' teams' : 'Solo'}</button>`).join('')}</div>` : '';
    const teams = g === 'wheel' && !teamed(g) ? `<section class="card"><h2>Who plays together</h2>${split}<p class="fine">Everyone takes their own turn and keeps their own money.</p></section>` : teamed(g) ? `<section class="card"><h2>${split ? 'Who plays together' : 'Teams'}</h2>${split}${ok ? `<p class="fine">${pick === null ? 'To swap two people, tap one and then the other.' : `Now tap who trades places with ${E(name(pick))}.`}</p><div class="teams">${res(g).teams.map((t, j) => `<div data-k="tm${j}">${x.k==='race'||split?`<b class="race-label">${teamName(j)}</b>`:''}${t.map(i => `<button data-a="swap" data-i="${i}" aria-pressed="${pick === i}">${pic(i)}${E(name(i))}</button>`).join('')}</div>`).join('')}</div>${btn('draw', 'Shuffle teams', 'soft')}` : `<p>${x.k==='race'?'Split everyone into two balanced teams.':P.length % 2 ? 'Pairs, plus one team of three.' : 'Everyone gets a random partner.'}</p>${btn('draw', 'Draw teams', 'gold')}`}</section>` : '';
    return [`${art(g)}${x.k === QUIZ ? levelPick() : ''}<section class="card"><h1>${x.n}</h1><p>${x.how}</p><p class="need"><b>You need</b> ${needOf(g)}</p><p class="win">${winText(g)}</p>${olympicIntro(g)}${timeLine(g)}${diceLine(g)}${x.k === WHEEL ? `<button class="line" data-a="sheet" data-s="phrases"><span>Phrases</span><em>${phr ? phr.length + ' ready. ' : ''}See or add</em></button>` : ''}${x.k === QUIZ ? `<button class="line" data-a="sheet" data-s="questions"><span>Your questions</span><em>${qs ? qs.length + ' ready. ' : ''}See or add</em></button>` : ''}</section>${teams}<div class="quiet-links">${link('lobby', 'Back to Tonight')}${GAMES.filter(g => !points(g.id)).length > 1 ? link('skip', 'Skip this game') : ''}</div>`,
    x.k==='race'?btn('startRace','Start team race','gold',ok?'':'disabled'):
    x.k==='translate'?btn('firstPhrase','Show first phrase','gold',sending?'disabled':''):
    x.k==='beat'?btn('firstBeat','Start first turn','gold'):
    x.k === DUEL ? btn('cupDraw', who(g).length >= 2 ? 'Draw the first pair' : 'Waiting for 2 players', 'gold', who(g).length >= 2 ? '' : 'disabled') :
    diceOn(g) ? btn('dstart', who(g).length >= 2 ? 'Start rolling' : 'Waiting for 2 players', 'gold', who(g).length >= 2 ? '' : 'disabled') :
    x.one ? btn('sheet', 'The present is open', 'gold', 'data-s="opened"') :
    x.k === WHEEL ? btn('wnext', 'Start the wheel', 'gold') : x.k === QUIZ ? btn('qnext', 'Start the quiz', 'gold') : x.t ? btn('start', 'Start the timer', 'gold', ok ? '' : 'disabled') : btn('enter', g==='candles' ? 'Start taking turns' : 'Everyone’s done. Enter scores', 'gold', ok ? '' : 'disabled')]; }
  if (s === 'ready' || s === 'play') {
    const R = rows(g), stop = x.k === TIME && s === 'play' ? `<section class="card"><h2>Tap when they finish</h2><p class="fine">Players can also tap “I’m done” on their own phone.</p>${R.map(r => { const v = val(g, r.k); return `<div class="line" data-k="${r.k}">${faces(r)}<span>${E(label(r))}</span>${score(g, v) === null ? `<button ${clk().on?'':'disabled'} class="btn red sm" data-a="lap" data-k2="${r.k}">Stop</button>` : `<em>${E(words(g, v))}</em>`}</div>`; }).join('')}</section>` : '';
    return [`<div class="card pass"><p class="lab">${x.n}</p>${activeSolo(g)?`<div class="solo-turn">${faces(activeSolo(g))}<div><small>Now playing</small><b>${E(label(activeSolo(g)))}</b></div></div>`:''}${s === 'ready' ? '<h1>Get ready</h1><b class="three" id="three" data-own="1">3</b>' : ring()}${s === 'play' ? `<p class="fine">${x.k === TIME ? 'Stop each person as they finish, or let them tap “I’m done” on their phone.' : 'When time runs out, everyone types their score on their phone.'}</p>` : ''}<div class="two">${s === 'play' ? btn('pause', clk().on ? 'Pause' : 'Keep going', 'soft') : ''}${btn('restart', 'Restart timer', 'soft')}</div></div>${stop}`, btn('enter', x.k === TIME ? 'Everyone’s done' : 'End the round now', x.k === TIME ? 'gold' : 'soft')]; }
  // checking scores
  const R = rows(g), active=activeSolo(g), by = t => R.filter(r => t.includes(state(g, r.k))), sent = by(['sent']), allWait = by(['wait']), wait = active ? allWait.filter(r=>r.k===active.k) : allWait, ok = by(['ok', 'give']), upcoming=active?allWait.filter(r=>r.k!==active.k):[];
  const next=active && ['ok','give'].includes(state(g,active.k)) && nextSolo(g);

  if (!teamsOk(g)) return [`<section class="card"><h1>Someone joined or left</h1><p>Draw the teams again to carry on.</p>${btn('draw', 'Draw teams', 'gold')}</section>`, ''];
  const primary = sent.length ? btn('okall', `${ic('check')} ${sent.length === 1 ? `Approve ${E(label(sent[0]))}’s score` : sent.length === 2 ? 'Approve both' : `Approve all ${sent.length}`}`, 'gold')
    : next ? btn('nextsolo', `Next turn: ${E(label(next))}`, 'gold')
    : cleared(g) ? btn('finish', 'Show the results', 'gold')
    : btn('finish', wait.length === 1 ? `Waiting for ${E(label(wait[0]))}` : `Waiting for ${wait.length} scores`, 'gold', 'disabled');
  const without = !sent.length && !next && !cleared(g) && wait.length && !(x.k === TIME && !x.cups) ? link('skipwait', wait.length === 1 ? `Finish without ${E(label(wait[0]))}` : `Finish without the ${wait.length} missing`) : '';
  return [`${timeUp() ? '<p class="up">Time’s up!</p>' : ''}<section class="score-summary"><h1>${sent.length ? 'Check the scores' : wait.length ? 'Waiting for scores' : 'All scores are in'}</h1><div class="score-metrics"><div><b>${ok.length}</b><small>Approved</small></div><div><b>${sent.length}</b><small>To check</small></div><div><b>${allWait.length}</b><small>Missing</small></div></div><div class="score-meter"><span style="width:${R.length?ok.length/R.length*100:0}%"></span></div></section>
  ${g === 'candles' && wait.length ? '<p class="after">One shout per player. Reset the candles between turns.</p>' : ''}
  <div class="review ${sent.length ? '' : 'solo'}">
  ${sent.length ? `<div class="review-main">${sent.map(r => `<section class="card check" data-k="c${r.k}"><div>${faces(r)}<span>${E(label(r))}<b>${E(words(g, val(g, r.k)))}</b></span></div><div class="two">${btn('back', 'Ask again', 'soft', `data-r="${r.k}"`)}${btn('ok', `${ic('check')} Approve`, 'green', `data-r="${r.k}"`)}</div></section>`).join('')}</div>` : ''}
  <div class="review-side">
  ${wait.length ? `<section class="card"><h2>Still to come</h2>${wait.map(r => `<div class="line" data-k="w${r.k}">${faces(r)}<span>${E(label(r))}</span>${btn('edit', 'Add score', 'soft sm', `data-r="${r.k}"`)}</div>`).join('')}${x.k === TIME && !x.cups && wait.length > 1 ? btn('restout', 'Mark all “didn’t finish”', 'soft') : ''}</section>` : ''}
  ${upcoming.length ? `<section class="card queue"><h2>Coming up</h2>${upcoming.map(r=>`<div class="line">${faces(r)}<span>${E(label(r))}</span><small>Next turns</small></div>`).join('')}</section>` : ''}
  ${ok.length ? `<section class="card"><h2>Approved</h2>${ok.map(r => `<button class="line" data-k="o${r.k}" data-a="edit" data-r="${r.k}">${faces(r)}<span>${E(label(r))}</span><em>${E(words(g, val(g, r.k)))} ${ic('pencil')}</em></button>`).join('')}</section>` : ''}
  ${x.t && (!x.solo || (active && state(g,active.k)==='wait')) ? link('restart', x.solo ? 'Retry this turn' : x.k === TIME ? 'Run the timer for the next group' : 'Run the timer again') : ''}
  </div></div>`,
  `${primary}${without}`];
}

// ================= sheets that slide up over the page
function sheetUI() {
  if (!sheet) return ''; const s = sheet.s; let h = '';
  if (s === 'settings') h=hostSettings();
  if (s === 'translations') h=phraseEditor();
  if (s === 'opened') { const held = diceOn(cur()) ? net.dice?.holder : null; h = `<h1>Who opened it?</h1><p class="fine">They win this game.</p>${[...who(cur())].sort((a, b) => (b === held) - (a === held)).map(i => btn('winner', `${pic(i)}${E(name(i))}`, i === held ? 'gold wide' : 'soft wide', `data-i="${i}"`)).join('')}`; }
  if (s === 'title') h = titleEditor();
  if (s === 'design') h = designUI();
  if (s === 'invite') h = `<h1>Scan to join</h1><div class="qr join-large">${qr()}</div><p class="url">${E(url())}</p><p class="fine">Scan with your phone’s camera and enter your name.</p>`;
  if (s === 'tvhelp') h = `<h1>Put it on the TV</h1><p class="tv-state ${net.tv ? 'on' : ''}" role="status"><i></i>${net.tv ? 'The TV is connected' : 'No TV connected yet'}</p><ol class="steps"><li>On the TV’s web browser, or on a laptop plugged into the TV, go to <b>${E(url())}</b></li><li>Choose <b>This is the TV</b></li><li>Turn the sound up. The TV follows along by itself.</li></ol>${btn('copylink', `${ic('copy')} Copy the link`, 'soft')}${btn('sheet', `${ic('tv')} Change how the TV looks`, 'soft', 'data-s="design"')}<a class="link" href="#tv" target="_blank" rel="noopener">Is this device plugged into the TV? Open the TV screen here</a>`;
  if (s === 'players') h = `<h1>Players</h1><div class="people"><div class="panel"><div class="guests">${P.map(guestTile).join('')}${P.length < MAXP ? `<button class="guest add" data-a="sheet" data-s="add">${ic('plus')}<b>Add</b><small>No phone needed</small></button>` : ''}</div></div><div class="join-box"><div class="qr sm">${qr()}</div><p class="url">${E(url())}</p></div></div>`;
  if (s === 'add') h = `<h1>Add someone without a phone</h1><p>You’ll type in their scores for them.</p><form id="addform"><label for="addnm">Their name</label><input id="addnm" maxlength="18" autocomplete="off" placeholder="Name"><p class="err" id="addmsg" role="alert" data-own="1" data-k="err-addform"></p><button class="btn gold">Add them</button></form>${sheet.added?.length ? `<p class="added" role="status">${ic('check')}<span>Added ${E(listed(sheet.added))}</span></p>${btn('close', 'Done', 'soft')}` : ''}`;
  if (s === 'guest') { const i = +sheet.i; h = P.includes(i) ? `<div class="big">${pic(i)}</div><form id="nameform"><label for="gnm">Name</label><input id="gnm" maxlength="18" autocomplete="off" value="${E(name(i))}"><p class="err" id="addmsg" role="alert" data-own="1" data-k="err-nameform"></p><button class="btn gold">Save name</button></form>${net.seats.includes(i) && i !== me ? `${btn('gfree', 'They’re on a new phone', 'soft')}<p class="fine">Lets them join again as ${E(name(i))} and keep their score.</p>` : ''}${btn('gdrop', `Remove ${E(name(i))}`, 'soft')}` : '<h1>They left the party</h1>'; }
  if (s === 'look' || s === 'self') h = joinUI(joined());
  if (s === 'scores') { const t = totals(); h = `<h1>${t.n ? `After ${t.n} game${t.n > 1 ? 's' : ''}` : 'Scores'}</h1>${lead()}<p class="fine">${t.n ? '' : 'No points yet. Scores show up after the first game. '}${RULES}</p>${t.n ? `<div class="tbl"><table><thead><tr><th>Game</th>${P.map(i => `<th>${pic(i)}</th>`).join('')}</tr></thead><tbody>${GAMES.filter(g => points(g.id)).map(g => { const p = points(g.id); return `<tr><td>${g.n}</td>${P.map(i => `<td>${p[i] ?? ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>` : ''}`; }
  if (s === 'edit') { const r = G[cur()] && rows(cur()).find(r => r.k === sheet.k); h = r ? `<div class="mate">${faces(r)}<b>${E(label(r))}</b></div>${form.give ? `<h3>Gave up, 0 points</h3>${link('freset', 'Change')}` : entry(cur(), 1)}${btn('esave', 'Save score', 'gold', draft(cur()) ? '' : 'disabled')}${form.give ? '' : link('egive', 'They gave up')}` : ''; }
  if (s === 'reset') h = `<h1>Start over?</h1><p>Clearing can’t be undone. To keep these scores, start a new game night instead.</p>${btn('sheet', 'New game night', 'gold', 'data-s="night"')}${btn('wipe', 'Clear scores, keep players', 'soft')}${btn('wipe', 'Clear everything', 'red', 'data-all="1"')}`;
  if (s === 'phrases') h = phrasesUI();
  if (s === 'games') h = gamesUI();
  if (s === 'questions') h = questionsUI();
  if (s === 'question') h = questionUI(sheet.i);
  if (s === 'nights') h = nightsUI();
  if (s === 'night') h = nightUI(sheet.i);
  if (s === 'ndel') { const e = net.events.find(e => e.id === sheet.i); h = e ? `<h1>Delete ${E(e.n)}?</h1><p>Its players and scores go too. This can’t be undone.</p>${e.id !== net.e ? '' : `<p class="note">This one is open now. ${net.events.length > 1 ? 'The TV and phones will switch to your next game night.' : 'You’ll get a new, empty game night with the same games and questions.'}</p>`}${btn('ndrop', 'Delete it', 'red')}${btn('sheet', 'Keep it', 'soft', 'data-s="nights"')}` : '<h1>Already deleted</h1>'; }
  if(mainTab())return `<main class="sheet hub-sheet" data-k="hub-${s}">${step()!=='lobby'?btn('close','Return to '+(G[cur()]?.n||'live game'),'green sm'):''}${h}</main>`;
  return `<div class="shade" data-a="shade"></div><section class="sheet" role="dialog" aria-modal="true" data-k="s-${s}${sheet.i ?? ''}${sheet.k ?? ''}"><button class="x" data-a="close" aria-label="Close">${ic('x')}</button>${h}</section>`;
}
function nightsUI() {
  const now = ymd(), by = (a, b) => a.d.localeCompare(b.d), next = net.events.filter(e => !e.d || e.d >= now).sort(by), past = net.events.filter(e => e.d && e.d < now).sort((a, b) => by(b, a));
  const list = l => `<ol class="order nights">${l.map(e => `<li data-k="n${e.id}"><span>${E(e.n)}<small>${e.d === now ? 'Today, ' : ''}${day(e.d) || 'No date yet'}</small></span>${e.id === net.e ? '<em>Open now</em>' : `<button class="btn soft sm" data-a="nopen" data-i="${e.id}">Open</button>`}<button class="x2" data-a="sheet" data-s="night" data-i="${e.id}" aria-label="Edit ${E(e.n)}">${ic('pencil')}</button><button class="x2" data-a="sheet" data-s="ndel" data-i="${e.id}" aria-label="Delete ${E(e.n)}">${ic('trash')}</button></li>`).join('')}</ol>`;
  return `<h1>Game nights</h1><p>Each one has its own players and scores. The TV and every phone follow the one that’s open.</p>${next.length ? list(next) : ''}${past.length ? `<h2>Past</h2>${list(past)}` : ''}${btn('sheet', `${ic('plus')} Add a game night`, 'gold', 'data-s="night"')}`;
}
function nightUI(id) {
  const e = net.events.find(e => e.id === id); if (id && !e) return '<h1>That game night was deleted</h1>';
  return `<h1>${e ? 'Edit game night' : 'Add a game night'}</h1><form id="nightform"><label for="evn">Name</label><input id="evn" data-ef="n" maxlength="32" autocomplete="off" placeholder="Like New Year’s Eve" value="${E(ef.n ?? e?.n ?? '')}"><label for="evd">Date</label><input id="evd" data-ef="d" type="date" value="${E(ef.d ?? e?.d ?? '')}"><p class="err" id="addmsg" role="alert" data-own="1" data-k="err-nightform"></p><button class="btn gold">${e ? 'Save' : 'Add it'}</button></form>${e && e.id === net.e ? link('sheet', 'Show a different title on the TV', 'data-s="title"') : ''}${e ? btn('sheet', 'Delete this game night', 'soft', `data-s="ndel" data-i="${e.id}"`) : '<p class="fine">It starts with the same games, wheel phrases and quiz questions as the one that’s open now.</p>'}`;
}
function gameSummary(g) {
  const time = g.format || (g.t ? lenOf(g.id) + ' sec' + (g.k===QUIZ?' each':g.k===WHEEL?' a turn':'') : g.k===DUEL?'Head to head':g.id==='candles'?'One shout':'3 tries');
  return CATS[g.c]+', '+time;
}
function gameDetails(g) {
  return `<div class="game-details">${art(g.id)}<p>${g.how}</p><p><b>To win:</b> ${winText(g.id)}</p><p class="fine"><b>You need:</b> ${needOf(g.id)}</p>${GAMES.includes(g)&&!points(g.id)&&(!activeGame()||activeGame()!==g.id||step()==='intro')?timeLine(g.id):''}${GAMES.includes(g)&&!points(g.id)?diceLine(g.id):''}</div>`;
}
const activeGame = () => S.live?.step && cur() && !points(cur()) ? cur() : null;
const canMove = g => !points(g.id) && (activeGame() !== g.id || S.live?.step==='intro');
const wideGames = matchMedia('(min-width:1000px)');
wideGames.addEventListener('change', () => draw());
function lineupUI() {
  const pending = GAMES.filter(g=>!points(g.id));
  const movable = GAMES.filter(canMove), next = pending.find(g => g.id !== activeGame());
  return `<p class="tip">${movable.length > 1 ? `Drag ${ic('menu')} to change the order. Tap a game to play it next or remove it.` : 'Tap a game for rules and options.'}</p>
    <ol class="order lineup">${GAMES.map((g,i)=>{
      const done = !!points(g.id), current = activeGame() === g.id;
      const at = movable.indexOf(g), expanded = sheet.detail === g.id;
      const status = done ? 'Played' : current ? 'Now' : next===g ? 'Next' : '';
      const step = (d, label) => btn('shiftGame', ic(d<0?'up':'down'), 'soft sm nudge', `data-g="${g.id}" data-d="${d}" aria-label="${label} ${g.n}" ${movable[at+d]?'':'disabled'}`);
      return `<li data-k="o${g.id}" data-g="${g.id}" class="${done?'played':next===g?'next':''}${sheet.added===g.id?' added':''}">
        <div class="lineup-row">
          <i>${i+1}</i>
          <button class="game-name" data-a="detail" data-g="${g.id}" aria-expanded="${expanded}">
            ${art(g.id,'',false)}<span><b>${g.n}</b><small>${status?`<strong>${status}</strong> `:''}${gameSummary(g)}</small></span>
          </button>
          ${at>=0 && movable.length>1 ? `<button class="grip" data-grip="${g.id}" aria-label="Move ${g.n}. Drag, or press the up and down arrow keys.">${ic('menu')}</button>` : `<span class="grip fixed">${done?ic('check'):''}</span>`}
        </div>
        ${expanded ? `<div class="lineup-more">
          ${!done && !current ? `<div class="lineup-actions">${next!==g ? btn('gnext','Play next','soft sm',`data-g="${g.id}"`):''}${at>=0 && movable.length>1 ? step(-1,'Move up')+step(1,'Move down') : ''}${pending.length>1 ? btn('goff','Remove','soft sm',`data-g="${g.id}" aria-label="Take out ${g.n}"`):''}</div>`:''}
          ${gameDetails(g)}</div>` : ''}
      </li>`;
    }).join('')}</ol>
    ${wideGames.matches ? '' : btn('gameTab','Add games','soft','data-view="library"')}`;
}
function libraryUI() {
  const missing = NEW_GAMES.filter(g => !GAMES.includes(g));
  const packGames=pack.map(id=>G[id]), remaining=packGames.filter(g=>!GAMES.includes(g));
  const query = (sheet.search||'').trim().toLowerCase();
  const matches=(cat==='olympics'?packGames:LIB).filter(g=>(cat==='all'||cat==='olympics'||cat===g.c)&&(g.n.toLowerCase().includes(query)||(query==='olympics'&&packGames.includes(g))||(g.id==='wheel'&&'wheel of fortune'.includes(query))));
  return `<input type="search" id="game-search" aria-label="Search games" placeholder="Search ${LIB.length} games" value="${E(sheet.search)}" autocomplete="off">
    <div class="chips" role="group" aria-label="Categories">${[['all','All'],['olympics','Olympics'],...Object.entries(CATS)].map(([k,v])=>`<button data-a="cat" data-c="${k}" aria-pressed="${cat===k}">${v}</button>`).join('')}</div>
    ${!query&&['all','olympics'].includes(cat)?`<div class="party-batch olympic-batch"><span><b>Christmas Olympics</b><small>${8-remaining.length} of 8 in lineup</small></span>${remaining.length?btn('addNew',remaining.length===8?'Add all 8':'Add '+remaining.length+' more','gold sm','data-pack="olympics"'):ic('check')}</div>`:''}
    ${!query && cat==='all' && missing.length ? `<div class="party-batch"><span><b>New party games</b><small>${missing.length} to add</small></span>${btn('addNew', missing.length===1?'Add last one':'Add all '+missing.length,'gold sm')}</div>`:''}
    <div class="catalog">${matches.map(g=>{
      const added = GAMES.includes(g), expanded = sheet.detail === 'lib:'+g.id;
      return `<article data-k="a${g.id}"><div class="catalog-row">
        <button data-a="detail" data-g="lib:${g.id}" aria-expanded="${expanded}" class="catalog-game">
          ${art(g.id,'',false)}<span><b>${g.n}</b><small>${gameSummary(g)}</small></span>
        </button>
        ${added ? `<span class="in-lineup">${ic('check')} Added</span>` : btn('gon','Add','soft sm',`data-g="${g.id}" aria-label="Add ${g.n}"`)}
      </div>${expanded?gameDetails(g):''}</article>`;
    }).join('') || `<p class="fine">No games match. ${link('clearSearch','Clear filters')}</p>`}</div>`;
}
function gamesUI() {
  // room for both: tonight's order on the left, the library on the right
  if (wideGames.matches) return `<h1>Games and order</h1>
    <div class="game-cols" data-k="cols">
      <section class="game-pane lineup-pane" data-k="lineup" aria-label="Tonight’s order"><h2>Tonight’s order <small>${GAMES.length}</small></h2>${lineupUI()}</section>
      <section class="game-pane library-pane" data-k="library" aria-label="Add games"><h2>Add games <small>${LIB.length}</small></h2>${libraryUI()}</section>
    </div>`;
  const library = sheet.view === 'library';
  return `<h1>Games and order</h1>
    <div class="game-tabs" role="group" aria-label="Game list">
      <button data-a="gameTab" data-view="lineup" aria-pressed="${!library}">Lineup <small>${GAMES.length}</small></button>
      <button data-a="gameTab" data-view="library" aria-pressed="${library}">Library <small>${LIB.length}</small></button>
    </div>
    <div class="game-pane" data-k="${library?'library':'lineup'}">${library?libraryUI():lineupUI()}</div>`;
}

let phrBusy = false;
function loadPhr() { if (phrBusy || phr || !net.host) return; phrBusy = true; net.phrases().then(l => { phr = l; draw(); }).catch(() => {}).finally(() => setTimeout(() => (phrBusy = false), 3000)); }
async function savePhr() { try { await net.phrases(phr.filter(p => p.t.trim())); } catch (x) { oops(x); } }
function phrasesUI() { loadPhr(); return `<h1>Phrases</h1><p>They play in this order. Accents and punctuation are fine.</p>${(phr || []).map((p, i) => `<div class="ph" data-k="ph${i}"><input id="ph-${i}" data-ph="${i}" data-w="t" maxlength="60" placeholder="Phrase" aria-label="Phrase ${i + 1}" value="${E(p.t)}"><input id="phh-${i}" data-ph="${i}" data-w="h" maxlength="30" placeholder="Hint, like Place" aria-label="Hint for phrase ${i + 1}" value="${E(p.h)}"><button class="x2" data-a="phdel" data-i="${i}" aria-label="Delete phrase ${i + 1}">${ic('x')}</button></div>`).join('')}${btn('phadd', `${ic('plus')} Add a phrase`, 'soft')}`; }

// ================= Christmas Quiz. The server keeps the right answer until the question closes.
const FAMILY = ['Who takes the longest to open presents?', 'Who always falls asleep first on Christmas?', 'What is Mom’s favorite Christmas song?', 'Where did we spend Christmas last year?', 'Who once broke an ornament?', 'What dish does Dad always go back for?', 'Who still believed in Santa the longest?', 'What was the best family trip we ever took?'];
let qsBusy = false, qlv = null;
const LEVELS = ['Mix', 'Medium', 'Hard', 'Very hard'];
const levelTag = q => (q.l ? `<b class="qlv">${LEVELS[q.l]}</b>` : '');
function levelPick() { const at = qlv ?? quizOn()?.lv ?? 0; return `<section class="card"><h2>How hard?</h2><div class="split" role="group" aria-label="How hard">${LEVELS.map((t, n) => `<button data-a="qlevel" data-n="${n}" aria-pressed="${at === n}">${t}</button>`).join('')}</div><p class="fine">${at ? `20 built-in ${LEVELS[at].toLowerCase()} questions.` : 'Your questions first, then built-in ones from medium to very hard.'}</p></section>`; }
function loadQs() { if (qsBusy || qs || !net.host) return; qsBusy = true; net.questions().then(l => { qs = l; draw(); }).catch(() => {}).finally(() => setTimeout(() => (qsBusy = false), 3000)); }
async function saveQs(list) { const l = await net.questions(list); qs = l; }
function questionsUI() { loadQs(); return `<h1>Quiz questions</h1><p>In a Mix game, yours are asked first, newest at the top. The quiz also has 60 built-in questions, medium to very hard: choose how hard when you start.</p><p>This list shows the right answers, so keep it to yourself.</p>${btn('sheet', `${ic('plus')} Add a question`, 'gold', 'data-s="question"')}${qs ? `<ol class="order">${qs.map((q, i) => `<li data-k="qq${i}"><span>${E(q.t)}<small>${E(q.a[0])}</small></span><button class="x2" data-a="sheet" data-s="question" data-i="${i}" aria-label="Edit question ${i + 1}">${ic('pencil')}</button></li>`).join('') || '<li><span>No questions yet</span></li>'}</ol>` : '<p>Loading…</p>'}`; }
function questionUI(i) {
  loadQs(); const q = i === undefined ? null : qs?.[i]; if (i !== undefined && !q) return '<h1>That question was deleted</h1>';
  const f = (k, t, v, max, ph) => `<label for="qf-${k}">${t}</label><input id="qf-${k}" data-ef="${k}" maxlength="${max}" autocomplete="off" placeholder="${ph}" value="${E(ef[k] ?? v ?? '')}">`;
  return `<h1>${q ? 'Edit question' : 'Add a question'}</h1><form id="questionform">${f('t', 'Question', q?.t, 120, 'Who burned the cookies?')}${q ? '' : link('qidea', 'Give me a family idea', 'type="button"')}${f('a0', 'Right answer', q?.a[0], 40, 'Uncle Joe')}${f('a1', 'Wrong answers', q?.a[1], 40, 'Grandma')}${[2, 3].map(k => `<input id="qf-a${k}" data-ef="a${k}" maxlength="40" autocomplete="off" aria-label="Wrong answer ${k}" placeholder="Another one (optional)" value="${E(ef['a' + k] ?? q?.a[k] ?? '')}">`).join('')}<p class="fine">The answers get shuffled when it’s asked.</p><p class="err" id="addmsg" role="alert" data-own="1" data-k="err-questionform"></p><button class="btn gold">${q ? 'Save' : 'Add it'}</button>${q ? '' : '<button class="btn soft" value="more">Add it and write another</button>'}</form>${q ? btn('qdel', 'Delete this question', 'soft', `data-i="${i}"`) : ''}`;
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
  const mine = myPick(q), playing = joined(), done = mine !== undefined || q.picked.includes(me), head = `<div class="qhead"><p class="hint">Question ${q.num} of ${q.total}</p>${levelTag(q)}${clockQ(q)}</div><h1 class="ask">${E(q.t)}</h1>`;
  if (reading(q)) return `<div class="wp">${head}<p class="say">Answers in a moment…</p></div>`;
  if (q.open) return `<div class="wp">${head}${playing && !done ? tiles(q, { a: 'qa' }) : tiles(q, { mine })}<p class="say">${late(q) ? 'Time’s up!' : !playing ? `${q.picked.length} of ${P.length} answered` : done ? 'Locked in. Waiting for everyone else.' : 'Tap your answer. You only get one try.'}</p></div>`;
  return `<div class="wp">${head}${playing ? `<p class="verdict ${mine === q.right ? 'yep' : ''}">${mine === q.right ? 'You got it!' : mine === undefined ? 'No answer' : 'Not this time'}</p>` : ''}${tiles(q)}${playing ? `<p class="say">You have ${rightN(q, me)} right so far.</p>` : ''}</div>`;
}
const quizLead = q => `<div class="cash">${[...P].sort((a, b) => rightN(q, b) - rightN(q, a) || (q.tally[a]?.ms || 0) - (q.tally[b]?.ms || 0) || a - b).map(i => `<span data-k="qz${i}">${pic(i)}<em>${E(name(i))}</em><strong>${rightN(q, i)} right</strong></span>`).join('')}</div>`;
function quizHost() {
  loadQs(); const q = quizOn(); if (!q) return [`<div class="card"><h1>Christmas Quiz</h1><p>Ready when you are.</p></div>${levelPick()}`, btn('qnext', 'Start the quiz', 'gold')];
  const need = q.open && !reading(q) && !late(q) ? P.filter(i => !net.seats.includes(i) && !q.picked.includes(i)) : [];
  const body = `${quizMe(1)}${need.map(i => `<section class="card" data-k="qh${i}"><p class="mate">${pic(i)}<b>Answer for ${E(name(i))}</b></p>${tiles(q, { a: 'qa', d: `data-for="${i}"` })}</section>`).join('')}${q.open ? '' : quizLead(q)}`;
  if (q.open) return [body, btn('qshut', 'Show the answer', 'soft')];
  return [body, q.more ? `${btn('qnext', `Next question (${q.more} left)`, 'gold')}${link('qfinish', 'Finish the quiz now')}` : btn('qfinish', 'Show the results', 'gold')];
}
function tvQuiz() {
  const q = quizOn(); if (!q) return `<div class="quiz"><h1>Christmas Quiz</h1><p class="how">Phones ready!</p></div>`;
  return `<div class="quiz" data-k="qn${q.num}"><div class="qhead"><p class="lab">Question ${q.num} of ${q.total}</p>${levelTag(q)}${clockQ(q)}</div><h1 class="${q.t.length > 60 ? 'long' : ''}">${E(q.t)}</h1>${reading(q) ? '<p class="how">Get your phone ready…</p>' : tiles(q, { faces: 1 })}${cast(P.map(i => `<span data-k="qc${i}" class="${q.open ? (q.picked.includes(i) ? 'ok' : '') : q.picks[i] === q.right ? 'ok' : ''}">${pic(i)}<b>${E(name(i))}</b>${q.open ? '' : `<em class="tally">${rightN(q, i)}</em>`}</span>`), 16)}</div>`;
}

// ================= Fortune Wheel. The server deals the letters; these only draw what it sends.
const wheelOn = () => { const w = net.wheel; return w && w.id === res('wheel').r ? w : null; };
const spinning = w => !!w?.spin?.at && srv() < w.settle;
const landing = w => !!w?.spin?.at && srv() >= w.settle - 500 && srv() < w.settle + 1500 && ['land', 'bankrupt', 'lose'].includes(w.msg?.k);
const angle = w => { const s = w?.spin; if (!s) return 0; const t = s.at ? Math.min(1, Math.max(0, (srv() - s.at) / s.dur)) : 1; return s.from + (s.to - s.from) * (1 - (1 - t) ** 3.2); };
// while it spins, keep showing the turn and money from before, so nothing gives the result away
const seen = w => (spinning(w) ? w.before : { turn: w.turn, cash: w.cash });
const plainL = c => c.replace(/[đĐ]/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(), isAbc = c => /^[A-Z]$/.test(plainL(c));
const wheelDisc = () => `<div class="disc"><i class="edge"></i><i class="edge e2"></i><i class="edge e3"></i><div class="spin" data-own="1"><i class="face"></i><i class="blur"></i></div><i class="shine"></i></div><i class="ptr" data-own="1"></i>`;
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
  if (spinning(w)) return `${sideName(w, w.order[w.before.turn])} is spinning`; const m = w.msg || {}, n = m.i === undefined ? '' : sideName(w, m.i), t = sideName(w, w.order[w.turn]);
  const turn = w.phase === 'solved' || m.k === 'land' ? '' : ` ${t}’s turn.`;
  return { new: `${t} goes first.`, land: `${n}, pick a letter for ${cash(m.v)} each.`, bankrupt: `${n} went bankrupt!${turn}`, lose: `${n} loses a turn.${turn}`, hit: `${m.c > 1 ? `${m.c} ${m.l}’s` : `One ${m.l}`}!${m.v ? ` ${cash(m.v)} for ${n}.` : ''}${m.i === w.order[w.turn] ? ' Go again.' : turn}`, miss: `Sorry, no ${m.l}.${turn}`, wrong: `That’s not it.${turn}`, time: `${n} ran out of time.${turn}`, skip: `${n} was skipped.${turn}`, give: `${n} gave up on this one.${turn}`, solved: `${n} solved it! +${cash(m.v)}`, none: 'Nobody solved this one.' }[m.k] || '';
}
const side = (w, i) => (w.teams ? w.teams.findIndex(t => t.includes(i)) : i); // the player, or the team they are on
const sideName = (w, i) => (w.teams ? WTEAMS[i] : name(i));
const sideFaces = (w, i) => (w.teams ? `<span class="faces n${Math.min(w.teams[i].length, 5)}">${w.teams[i].map(p => pic(p)).join('')}</span>` : pic(i));
const clockW = w => (w.phase === 'solved' || spinning(w) ? '' : '<b class="wt" id="wt" data-own="1"></b>');
const moneyW = w => { const v = seen(w); return `<div class="cash ${w.teams ? 'by-team' : ''}">${w.order.map((i, k) => `<span data-k="m${i}" class="${w.phase !== 'solved' && k === v.turn ? 'on' : ''} ${w.out.includes(i) ? 'out' : ''}">${sideFaces(w, i)}<em>${E(sideName(w, i))}</em><strong>${cash(v.cash[i])}</strong></span>`).join('')}</div>`; };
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
  const my = side(w, me), t = w.order[seen(w).turn], mine = w.phase !== 'solved' && t === my, playing = w.order.includes(my), out = w.out.includes(my), sp = spinning(w);
  if (quit && playing && !out && w.phase !== 'solved') return `<div class="card pass"><h1>Give up on this phrase?</h1><p>${w.teams ? `All of ${WTEAMS[my]} sits this one out. You keep` : 'You keep'} your money and come back for the next one.</p>${btn('wgive', 'Yes, give up', 'red')}${btn('mquit', 'Keep playing', 'soft')}</div>`;
  const showWheel = sp || landing(w) || (mine && w.phase === 'spin' && !mode && !w.free);
  return `<div class="wp"><p class="hint">${E(w.hint || 'Phrase ' + w.num)}</p>${wall(w, 12, 3)}${mine && !sp ? `<p class="say you"><span>${w.teams ? 'Your team’s turn!' : 'Your turn!'}</span> ${clockW(w)}</p>${w.teams ? `<p class="after">Decide together. Anyone on ${WTEAMS[my]} can tap.</p>` : ''}` : `<p class="say"><span>${E(sayW(w))}</span> ${clockW(w)}</p>`}
  ${showWheel ? `<div class="half ${mine && w.phase === 'spin' && !sp ? 'go' : ''}" data-k="half">${wheelDisc()}${landing(w) && !sp ? `<b class="pop">${w.msg.k === 'land' ? cash(w.msg.v) : w.msg.k === 'lose' ? 'Lose a turn' : 'Bankrupt'}</b>` : ''}</div>` : ''}
  ${mine ? `<div class="pad">${padW(w, my)}</div>` : showWheel ? '' : usedW(w)}${playing || me < 0 ? '' : '<p class="fine">You’ll join in on the next phrase.</p>'}${host ? '' : moneyW(w)}${playing && !out && w.phase !== 'solved' && !sp && !host ? link('mquit', 'Give up on this phrase') : ''}</div>`;
}
function wheelHost() {
  const w = wheelOn(); if (!w) return [`<div class="card"><h1>Fortune Wheel</h1><p>Ready when you are.</p></div>`, btn('wnext', 'Start the wheel', 'gold')];
  loadPhr(); const t = w.order[seen(w).turn], more = (phr?.length || 0) - w.num, mine = t === side(w, me), noPhone = !(w.teams ? w.teams[t] : [t]).some(i => net.seats.includes(i)), help = w.phase !== 'solved' && !mine && (noPhone || forThem) && !spinning(w);
  const body = `${wheelMe(1)}${help ? `<section class="card pad"><p class="mate">${sideFaces(w, t)}<b>You’re playing for ${E(sideName(w, t))}</b></p>${padW(w, t, 1)}</section>` : ''}${moneyW(w)}
  ${w.phase === 'solved' ? '' : `<div class="tools">${btn('wskip', 'Skip turn', 'soft sm')}${btn('wreveal', 'Show the answer', 'soft sm')}${mine || noPhone ? '' : btn('wfor', forThem ? 'Stop helping' : `Play for ${E(sideName(w, t))}`, 'soft sm')}</div>`}`;
  return [body, w.phase === 'solved' ? (more > 0 ? `${btn('wnext', `Next phrase (${more} left)`, 'gold')}${link('wfinish', 'Finish the wheel now')}` : btn('wfinish', 'Show the results', 'gold')) : ''];
}

// ================= the TV: a 1920 by 1080 stage, scaled to fit the screen
const BULBS = (w, h, r) => `<svg class="bulbs" viewBox="0 0 ${w} ${h}" aria-hidden="true"><rect x="13" y="13" width="${w - 26}" height="${h - 26}" rx="${r}"/><rect x="13" y="13" width="${w - 26}" height="${h - 26}" rx="${r}" class="b2"/></svg>`;
const frame = (g, extra = '') => `<div class="frame game-demo${landscape(g)?' landscape':''}">${demo(g)}${extra}</div>`;
const CONF = Array.from({ length: 70 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--d:${(i * 0.37) % 5}s;--t:${4 + ((i * 7) % 5)}s;--c:${['#ffc63d', '#e8405a', '#f6faf5', '#3fb98a', '#8fd0e8'][i % 5]}"></i>`).join('');
let gestured = false, tvAnyway = false;
function tvUI() {
  if (innerWidth < innerHeight && innerWidth < 700 && !tvAnyway) return `<i class="yoke trim"></i><main class="screen" data-k="tvphone"><div class="card pass"><h1>This looks like a phone</h1><p>The TV screen is made for a TV, or a laptop plugged into one.</p>${btn('role', 'Join the game instead', 'gold', 'data-r="join"')}${btn('tvanyway', 'Show the TV screen anyway', 'soft')}</div></main>`;
  const s = step(); return `<div id="tv" ${lookAttrs(screenLook(screenOf(s)))}><i class="sky"></i><div class="stage" id="stage" data-own-style="1"><div class="tvs" data-k="t-${['ready', 'play', 'score'].includes(s) ? 'game' : s}-${s === 'lobby' || s === 'final' ? '' : cur()}">${stageTv(s)}</div></div>${['lobby', 'wheel', 'video'].includes(s) || demoNow() ? '' : roundProgress()}<div class="tvx">${demoNow() ? btn('skipdemo', 'Skip demo', 'soft sm') : ''}${videoMode() && GAMES.some(x => x.id === 'onbeat') ? btn(movie.src ? 'pickvideo' : 'unlockvideo', movie.src ? 'Change video' : 'Add video', 'soft sm') : ''}${btn('full', 'Full screen', 'soft sm')}${btn('role', 'Exit', 'soft sm', 'data-r=""')}</div>${gestured || navigator.userActivation?.hasBeenActive ? '' : `<button class="sound-hint" data-a="sound">${ic('sound')} Tap or press any key for sound</button>`}</div>`; }
function stageTv(s) {
  const g = cur(), x = G[g], many = P.length > 8 ? 'many' : '';
  if (s === 'lobby') return `<div class="lob"><i class="yoke"></i><div class="sign">${signContents(titleForTV())}</div><div class="ticket"><div class="qr">${qr()}</div><h2>Scan to join</h2></div><div class="crowd shelf ${P.length > 8 ? 'many' : ''}">${P.map((i, k) => `<span data-k="c${i}" style="--k:${k}" class="${role === 'tv' && (entering?.i === i || waiting.includes(i)) ? 'wait' : ''}">${pic(i)}<b>${E(name(i))}</b></span>`).join('') || '<p>Who’s in first?</p>'}</div>${mochi(tvLook().c === 'snow')}${role === 'tv' && entering ? `<div class="entrance" data-k="en${entering.i}"><i class="yoke"></i>${pic(entering.i)}<h2>${E(name(entering.i))}</h2><p>is in!</p></div>` : ''}</div>`;
  if (s === 'final') { const { L, tie } = totals();
    return tie ? `<div class="duel"><h1>Tied for ${tie[0].pl === 1 ? '1st' : '2nd'}!</h1><div class="crowd">${tie.map(l => `<span>${pic(l.i)}<b>${E(name(l.i))}</b></span>`).join('')}</div><p>One last round of Straw Suck Up decides it.</p></div>` : `<div class="conf">${CONF}</div><div class="champ">${pic(L[0].i, 'huge')}<h1>${E(name(L[0].i))}</h1><p>wins the grand prize with ${L[0].t} points</p>${L[1]?`<div class="up2">${pic(L[1].i)}<span><b>${E(name(L[1].i))}</b> gets the runner-up gift</span></div>`:''}</div><div class="panel side ${many}"><h2>Final scores</h2>${lead()}</div>`; }
  if(s==='results'&&x.k==='race')return stageBox(`<p class="lab">${x.n}</p><h1>${teamName(+ranked(g)[0].k[1])} wins!</h1>${teamBoard(g)}`);
  if (s === 'results') { const R = ranked(g), top = [1, 2, 3].map(p => R.filter(r => r.pl === p && r.pts)), pod = [top[1][0], top[0][0], top[2][0]].map((r, i) => r ? `<div class="pod p${r.pl}" data-k="pd${r.k}">${faces(r)}<b>${E(label(r))}</b><small>${E(words(g, r.v))}</small><div><strong>+${r.pts}</strong></div></div>` : '').join('');
    const shown = new Set([top[1][0], top[0][0], top[2][0]].filter(Boolean).map(r => r.k)), rest = R.filter(r => !shown.has(r.k));
    return `<div class="res"><h1>${x.n}</h1><div class="pods">${pod || '<p>No winner this time. Everyone gets a point.</p>'}</div>${rest.length ? cast(rest.map(r => `<span data-k="r${r.k}">${faces(r)}<b>${E(label(r))}</b><em class="tally">+${r.pts}</em></span>`), 7, rest.length > 18 ? 3 : 2) : ''}</div><div class="panel side ${many}"><h2>After ${totals().n} game${totals().n > 1 ? 's' : ''}</h2>${lead()}</div>`; }
  if(special(s))return olympicStage(s);
  if (s === 'wheel') return tvWheel();
  if (s === 'quiz') return tvQuiz();
  if (s === 'dice') return diceTv();
  if (s === 'duel' || s === 'duelReady') return `<div class='intro cup-tv'>${cupView()}</div>${frame(g)}`;
  const crew = teamsOk(g) ? rows(g) : [];
  if (s === 'intro') return g === 'onbeat' && role === 'tv' && demoNow() ? demoStage(demoNow()) : briefTv(g);
  const ready = s === 'ready', done = s === 'score';
  return `<div class="intro game ${done ? 'scoring' : ''}"><h1>${x.n}</h1>${activeSolo(g)?`<div class="solo-turn">${faces(activeSolo(g))}<div><small>Now playing</small><b>${E(label(activeSolo(g)))}</b></div></div>`:''}${ready ? `<b class="three" id="three" data-own="1" data-k="three">3</b>` : done ? `<p class="up" data-k="up">${timeUp() ? 'Time’s up!' : 'Scores, please'}</p><p class="how">${g==='candles'?'Take turns. Count the candles you blew out with one shout.':g==='march'?'Freeze and measure your distance in inches. Inside counts as 0 inches.':'Enter your score on your phone. The host checks every one.'}</p>` : `<div data-k="ring">${ring()}</div>`}
  ${cast(crew.map(r => { const t = state(g, r.k); return `<span data-k="${r.k}" class="${t}">${faces(r)}<b>${E(label(r))}</b>${t === 'ok' ? ic('check') : t === 'sent' ? '<em>sent</em>' : t === 'give' ? '<em>gave up</em>' : ''}</span>`; }), 5, P.length > 16 ? 3 : 2)}</div>${frame(g)}`;
}
// the TV before each game: what it is, the steps, how to win, who's playing and how to join
function briefTv(g) {
  const x = G[g], boards = x.k === 'race' || (g === 'wheel' && teamed(g)), teams = boards || teamed(g), drawn = teams && !!res(g).teams && teamsOk(g), square = !landscape(g);
  const steps = x.how.split(/(?<=[.!?])\s+(?=[A-Z“])/), words = x.n.split(' ');
  // size the name to sit on two lines; very long names get three
  const two = Math.min(...words.map((_, i) => Math.max(words.slice(0, i + 1).join(' ').length, words.slice(i + 1).join(' ').length)));
  const w = two <= 13 ? two : Math.max(...words.map(t => t.length), Math.ceil(x.n.length / 3));
  const pairs = () => { const R = rows(g); return `<div class="brief-pairs ${R.length < 4 ? 'roomy' : ''}" style="--n:${R.length > 8 ? Math.ceil(R.length / 3) : R.length > 4 ? Math.ceil(R.length / 2) : R.length}">${R.map(r => `<div data-k="${r.k}">${faces(r)}${r.p.map(i => `<b>${E(name(i))}</b>`).join('')}</div>`).join('')}</div>`; };
  const n = who(g).length, list = drawn ? (boards ? teamBoard(g) : pairs()) : teams ? '' : cast(who(g).map(i => `<span data-k="p${i}">${pic(i)}<b>${E(name(i))}</b></span>`), square ? 8 : 5, n > 16 || (!square && n > 12) ? 3 : 2);
  return `<div class="brief ${who(g).length > 16 ? 'lots' : ''} ${x.how.length > 110 || x.n.length > 18 ? 'long' : x.how.length < 96 ? 'short' : ''} ${square ? 'square' : 'wide'} ${drawn ? 'drawn' : ''} ${drawn && boards && res(g).teams.every(t => t.length < 5) ? 'few' : ''}">
    <section class="brief-info"><div class="brief-meta"><p>${progress()}</p>${roundDetails(g)}</div><h1 style="--w:${w}">${x.n}</h1>
      ${steps.length > 1 ? `<ol class="brief-how">${steps.map(t => `<li>${t}</li>`).join('')}</ol>` : `<p class="brief-how">${x.how}</p>`}
      <p class="brief-win">${ic('cup')}<span>${winText(g)}</span></p>${g === 'onbeat' ? `<div class="brief-acts">${videoMode() ? videoReady() : ''}${btn('tvdemo', 'Watch a demo', 'soft vdemo')}</div>` : ''}</section>
    <div class="brief-art">${x.k === WHEEL ? `<div class="wheelcam still">${wheelDisc()}</div>` : frame(g)}</div>
    <section class="brief-who"><h2>${teams ? 'Teams' : 'Playing'}</h2>${list || '<p>Drawing teams…</p>'}</section>
    <section class="brief-join">${qr()}<p><b>Scan to join</b>Late players welcome</p></section>
  </div>`;
}
function tvWheel() {
  const w = wheelOn(), sp = spinning(w), ld = landing(w), v = w && seen(w), pods = (a, b) => (w ? w.order.map((i, k) => [i, k]).filter(([, k]) => k % 2 === a).map(([i, k]) => `<div data-k="q${i}" class="${w.phase !== 'solved' && k === v.turn ? 'on' : ''} ${w.out.includes(i) ? 'out' : ''} ${w.phase === 'solved' && w.msg?.k === 'solved' && w.msg.i === i ? 'on' : ''}">${sideFaces(w, i)}<span><em>${E(sideName(w, i))}</em><strong>${cash(v.cash[i])}</strong></span></div>`).join('') : '');
  const n = w ? w.order.length : 0, size = w?.teams ? 'team' : n > 16 ? 's xs' : n > 8 ? 's' : n > 6 ? 'm' : 'l';
  return `<div class="show ${sp || ld ? 'cam' : ''} ${w?.phase === 'solved' && w.msg?.k === 'solved' ? 'won' : ''}">
  <div class="board">${BULBS(1500, 610, 54)}${wall(w, 13, 4)}<div class="ledge"><b>${w ? E(w.hint || 'Phrase ' + w.num) : 'Fortune Wheel'}</b><span>${w ? E(sayW(w)) : 'Get ready to spin'}</span>${w ? clockW(w) : ''}</div></div>
  ${w ? usedW(w) : ''}<div class="pods2 left ${size}">${pods(0)}</div><div class="pods2 right ${size}">${pods(1)}</div>
  <div class="dim"></div><div class="wheelcam ${sp || ld ? 'near' : ''}">${wheelDisc()}</div>${ld && !sp ? `<b class="pop ${w.msg.k}">${w.msg.k === 'land' ? cash(w.msg.v) : w.msg.k === 'lose' ? 'Lose a turn' : 'Bankrupt'}</b>` : ''}${w?.phase === 'solved' && w.msg?.k === 'solved' ? `<div class="conf">${CONF}</div>` : ''}</div>`;
}

// ================= on-screen dice, when the host turns them on
const PIPS = [1, 2, 3, 4, 5, 6].map(f => `<i class="f${f}">${'<b></b>'.repeat(f)}</i>`).join('');
const FACE_UP = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
// every roll adds whole turns, so a die tumbles even when its number stays the same
const cube = (v, n, k) => { const [x, y] = FACE_UP[v]; return `<span class="die" data-k="die${k}"><span class="cube" data-k="cube" style="transform:rotateX(${x + 360 * n}deg) rotateY(${y + 360 * n * (k ? -1 : 1)}deg)">${PIPS}</span></span>`; };
const diceShow = d => { const [a, b] = d?.d || [5, 2], n = d?.n || 0; return `<div class="dice" data-k="dice" role="img" aria-label="${n ? `The dice show ${a} and ${b}` : 'Two dice'}">${cube(a, n, 0)}${cube(b, n, 1)}</div>`; };
const diceSaid = d => {
  if (!d?.n) return 'Roll for a pair';
  const by = d.by >= 0 ? (role === 'join' && d.by === me ? 'You' : name(d.by)) : ''; // '' when the host rolled for someone
  if (d.pair) return by ? `${by} rolled a pair!` : 'It’s a pair!';
  return `${by ? `${by} rolled` : 'Rolled'} ${d.d[0]} and ${d.d[1]}`;
};
const PRIZE = 'the mitts and the present';
const PAIR_HOLD = 2500; // the server refuses a roll this soon after a pair
async function rollWith(send) { if (rolling) return; rolling = true; draw(); try { await send(); } catch (x) { oops(x); } rolling = false; draw(); }
function diceHost() {
  const g = cur(), x = G[g], d = net.dice, held = d?.holder;
  return [`<div class="card pass dicebox ${d?.pair ? 'pair' : ''}" data-k="dicebox"><p class="lab">${x.n}</p>${diceShow(d)}<h2 aria-live="polite">${E(diceSaid(d))}</h2><p>${held != null ? `<b>${E(name(held))}</b> has ${PRIZE}. ` : ''}The next person in the circle rolls on their phone until they get a pair.</p>${btn('hostroll', 'Roll for someone without a phone', 'soft', rolling ? 'disabled' : '')}</div><div class="quiet-links">${link('dback', 'Back to the rules')}</div>`,
    btn('sheet', 'The present is open', 'gold', 'data-s="opened"')];
}
function diceMe() {
  const g = cur(), x = G[g], d = net.dice, mine = d?.holder === me, held = d?.pair && srv() - d.at < PAIR_HOLD;
  return `<div class="card pass dicebox ${d?.pair ? 'pair' : ''}" data-k="dicebox"><p class="lab">${x.n}</p>${diceShow(d)}<h2 aria-live="polite">${E(diceSaid(d))}</h2>${mine ? `<p class="note"><b>Your turn!</b> Mitts on and unwrap the present. Keep going until someone else rolls a pair.</p>` : `<button class="btn gold roll" data-a="roll" ${rolling || held ? 'disabled' : ''}>Roll the dice</button><p class="fine">Next in the circle? Roll until you get a pair, then take ${PRIZE}.</p>`}</div>`;
}
function diceTv() {
  const g = cur(), x = G[g], d = net.dice, held = d?.holder;
  return `<div class="intro game dicetv ${d?.pair ? 'pair' : ''}" data-k="dicetv"><h1>${x.n}</h1>${diceShow(d)}<h2 data-k="said">${E(diceSaid(d))}</h2><p class="how">${held != null ? `${E(name(held))} is unwrapping. ` : ''}Next in the circle: roll a pair to take ${PRIZE}.</p></div>${frame(g)}`;
}
// the TV rattles on each roll, and cheers a pair once the dice have landed
let heardRoll = null;
function rattle() {
  const d = step() === 'dice' ? net.dice : null; if (!d) { heardRoll = null; return; }
  if (heardRoll !== null && d.n > heardRoll && role === 'tv') {
    for (const at of [0, .08, .17]) tone(120 + Math.random() * 90, .05, .12, 'square', at);
    if (d.pair) [523, 659, 784, 1047].forEach((f, k) => tone(f, .22, .2, 'triangle', .7 + k * .09));
  }
  heardRoll = d.n;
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
// ---------- entrances: on the TV's starting screen everyone who joins gets a moment of their own, one after another
let greeted = null, greetedFor, waiting = [], entering = null;
const still = matchMedia('(prefers-reduced-motion: reduce)');
function greet() {
  if (role !== 'tv' || step() !== 'lobby') { greeted = null; waiting = []; entering = null; return; }
  if (!greeted || greetedFor !== net.e) { greeted = new Set(P); greetedFor = net.e; waiting = []; entering = null; return; }   // already here when the TV opened
  for (const i of P) if (!greeted.has(i)) { greeted.add(i); waiting.push(i); }
  waiting = waiting.filter(i => P.includes(i));
  if (entering && !P.includes(entering.i)) entering = null;
  if (!entering && waiting.length) enter();
}
function enter() {
  const me_ = entering = { i: waiting.shift() }; SND.join();
  setTimeout(async () => {   // a crowd at the door goes faster
    if (entering !== me_) return;
    const from = document.querySelector('.entrance .pic'), to = document.querySelector(`.crowd [data-k="c${me_.i}"] .pic`);
    if (from && to && !still.matches) {
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), k = a.width / from.offsetWidth, x = (b.x + b.width / 2 - a.x - a.width / 2) / k, y = (b.y + b.height / 2 - a.y - a.height / 2) / k;
      from.closest('.entrance').classList.add('leave');
      await from.animate([{ transform: 'none' }, { transform: `translate(${x * .45}px,${y * .3 - 60}px) scale(${(1 + b.width / a.width) / 2})`, offset: .45 }, { transform: `translate(${x}px,${y}px) scale(${b.width / a.width})` }], { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished.catch(() => {});
    }
    if (entering === me_) { entering = null; draw(); }
  }, Math.max(1100, 2500 - waiting.length * 350));
}
// the TV and the host stay awake all night, players while a game is on
let wake = null, waking = false, wakeFailed = 0;
function keepAwake() {
  const want = role === 'tv' || (role === 'host' && net.host) || (role === 'join' && joined() && !['lobby', 'final'].includes(step()));
  if (!want) { wake?.release().catch(() => {}); wake = null; return; }
  if (wake || waking || document.hidden || !navigator.wakeLock || Date.now() - wakeFailed < 30000) return;
  waking = true;
  navigator.wakeLock.request('screen').then(l => { wake = l; l.addEventListener('release', () => { if (wake === l) wake = null; }); }, () => (wakeFailed = Date.now())).finally(() => (waking = false));
}
function draw() {
  if (!open || drag) return;
  greet();
  const h = role === 'tv' ? tvUI() : role === 'host' ? hostUI() : role === 'join' ? playerUI() : chooseUI();
  tpl.innerHTML = h + sheetUI() + (net.error ? `<p class="offline" role="status">${E(net.error)}</p>` : '');
  morph($('app'), tpl.content); paintPortraits(); document.body.className = `r-${role || 'none'}${sheet && !mainTab() ? ' over' : ''}${document.body.classList.contains('idle') ? ' idle' : ''}`;
  const look = tvLook(); document.body.dataset.photo = PHOTOS.includes(look.b) ? look.b : ''; document.body.dataset.glow = role === 'join' && !joined() ? 'off' : look.g;
  document.documentElement.classList.toggle('deep', !role); document.querySelector('meta[name=theme-color]').content = role ? '#0b3b33' : '#07130f';
  for (const v of document.querySelectorAll('video:not(#movie)')) if (v.paused) { v.muted = true; v.play().catch(() => {}); }
  if (role === 'tv') { recallMovie(); const box = document.querySelector('#tv .vbox'); if (box && movie.parentNode !== box) box.append(movie); if (!demoFrame && document.querySelector('#tv .demo')) demoFrame = requestAnimationFrame(playDemo); }
  const k = document.querySelector('main')?.dataset.k || ''; if (k !== stageKey) { stageKey = k; scrollTo(0, 0); }
  net.screen = role === 'tv' ? 'tv' : ''; keepAwake(); fit(); tick(); paint(); rattle();
}
function fit() { const s = $('stage'); if (s) { const k = Math.min(innerWidth / 1920, innerHeight / 1080); s.style.transform = `translate(-50%,-50%) scale(${k})`; } for (const p of document.querySelectorAll('.tvp>.stage')) p.style.transform = `translate(-50%,-50%) scale(${p.parentNode.clientWidth / 1920})`; fitSign(); }
document.fonts?.addEventListener('loadingdone', () => {
  const box = document.querySelector('.sign-content');
  if (box) { signSizes.delete(box); fitSign(); }
});
addEventListener('resize', () => (role === 'tv' ? draw() : fit()));   // turning a phone changes what the TV page shows

// ---------- sound
let ac = null, last = {};
function tone(f, d, v = 0.2, type = 'triangle', at = 0) { try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } catch {} }
const SND = { join: () => [659, 880, 1319].forEach((f, i) => tone(f, 0.5, 0.16, 'triangle', i * 0.11)), tick: () => tone(1500, 0.03, 0.06, 'square'), beep: () => tone(620, 0.16), go: () => { tone(930, 0.5, 0.25); tone(1395, 0.5, 0.12); }, end: () => [0, 0.22, 0.44].forEach(a => tone(300, 0.2, 0.25, 'sawtooth', a)), ding: n => { for (let i = 0; i < Math.min(n, 6); i++) { tone(1320, 0.7, 0.2, 'sine', i * 0.24); tone(2640, 0.4, 0.06, 'sine', i * 0.24); } }, buzz: () => { tone(140, 0.55, 0.25, 'sawtooth'); tone(147, 0.55, 0.2, 'sawtooth'); }, sad: () => [392, 370, 349, 294].forEach((f, i) => tone(f, 0.3, 0.2, 'sawtooth', i * 0.24)), win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.45, 0.2, 'triangle', i * 0.13)) };
const loud = () => role === 'tv' || role === 'host';

// ---------- ticking: clocks, countdowns and moments that change the step
let sigNow = '', lateFor = -1;
const lap = s => { const m = Math.floor(s / 60); return m ? `${m}:${(s % 60).toFixed(1).padStart(4, '0')}` : s.toFixed(1); };
function tick() {
  if (!open) return; syncMovie(); const s = step(), c = clk(), w = s === 'wheel' ? wheelOn() : null, z = s === 'quiz' ? quizOn() : null, now = [s, cur(), s==='beat' && beatNow(), s==='video' && [videoPhase(), videoPhase()==='count' && Math.ceil(-videoAt()), videoRound(videoAt() ?? 0), videoPoints()], s==='race' && raceNow(), s==='intro' && demoNow()?.at, w && spinning(w), w && landing(w), w?.n, z && [z.num, z.open, reading(z), late(z)]].join();
  if (now !== sigNow) { const was = sigNow; sigNow = now; if (was) { moment(s, w, z); draw(); return; } }
  if (s === 'duelReady' && $('cup-count')) $('cup-count').textContent = String(Math.max(1,Math.min(3,Math.ceil((S.live.goAt-srv())/1000))));
  if (c && (s === 'play' || s === 'ready')) {
    const e = el(), down = [COUNT,DISTANCE].includes(G[cur()].k), t = $('clock'), arc = $('arc'), th = $('three');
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
  if (w && w.order[w.turn] !== last.t) { last.t = w.order[w.turn]; mode = ''; guess = ''; forThem = false; if (last.t === side(w, me) && role === 'join' && w.phase !== 'solved') try { navigator.vibrate?.([80, 60, 80]); } catch {} }
  last.s = s;
}
setInterval(tick, 100);
let peg = 0;
// how fast it turns, in degrees a second: fast enough and the face blurs
const speed = w => { const s = w?.spin; if (!s?.at) return 0; const t = (srv() - s.at) / s.dur; return t < 0 || t >= 1 ? 0 : (s.to - s.from) * 3.2 * (1 - t) ** 2.2 / (s.dur / 1000); };
// each peg pushes the flipper aside, then it snaps back
function flick(a, v) { if (v > 500) return -13 + 3 * Math.sin(a); const f = (a / 18 + 0.12) % 1; return f < 0.24 ? -f / 0.24 * 17 : f < 0.31 ? -17 * (0.31 - f) / 0.07 : 0; }
function paint() {
  const w = net.wheel, a = angle(w), v = speed(w), blur = Math.min(1, Math.max(0, (v - 260) / 300)).toFixed(2), tip = `${(w?.spin?.at ? flick(a, v) : 0).toFixed(1)}deg`;
  for (const e of document.querySelectorAll('.spin')) { e.style.transform = `rotate(${a.toFixed(2)}deg)`; e.lastChild.style.opacity = blur; }
  for (const e of document.querySelectorAll('.ptr')) e.style.rotate = tip;
}
(function loop() { const w = net.wheel; if (w?.spin?.at && srv() < w.spin.at + w.spin.dur + 200) { paint(); const k = Math.floor(angle(w) / 18); if (k !== peg) { peg = k; if (role === 'tv' || (role !== 'tv' && w.order[w.before?.turn] === side(w, me))) SND.tick(); } } requestAnimationFrame(loop); })();

// ---------- actions
let undo = null, tm = 0;
function toast(t, back) { undo = back || null; $('toast').innerHTML = `<span>${E(t)}</span>${back ? '<button data-a="undo">Undo</button>' : ''}`; $('toast').hidden = false; clearTimeout(tm); tm = setTimeout(() => ($('toast').hidden = true), back ? 6000 : 2600); }
const oops = x => { if (x.status === 403 && /signed out/.test(x.message)) keepMe(-1); if (x.status === 401) net.logout(); toast(x instanceof TypeError ? 'No internet. Try again.' : x.message); };
const guard = async fn => { if (sending) return; sending = true; draw(); try { await fn(); } catch (x) { oops(x); } sending = false; draw(); };
function setRole(r) { if(r==='join'&&!joined())openPicker(false); role = r; sheet = null; try { history.replaceState(null, '', r ? '#' + r : location.pathname); } catch {} if (r === 'tv') { try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch {} } else tvAnyway = false; draw(); scrollTo(0, 0); }
function startGame(g) { if (!res(g).r || res(g).done || (!Object.keys(res(g).v||{}).length && cur()!==g)) put(g, { r: fresh(), v: {}, who: [...P] }); if (g === 'wheel' && !res(g).done && !wheelOn()) { const n = S.setup?.split ?? (P.length > 3 ? 2 : 0); put(g, { ...res(g), teams: n && P.length >= n ? splitTeams(n) : null }); } form = {}; put('live', { g, step: 'intro', clk: null, solo:null }); if (g === 'wheel') loadPhr(); if (g === 'quiz') loadQs(); draw(); }
const run = (solo) => { const g=cur(), active = G[g]?.solo ? (solo || activeSolo(g)?.k || rows(g).find(r=>state(g,r.k)==='wait')?.k) : null;
  if(G[g]?.solo && !active) return;
  live({ step: 'play', solo:active, roundLen: lenOf(g), clk: { on: true, acc: 0, t0: srv() + READY, len: lenOf(g) } });
};
const splitTeams = n => { const t = Array.from({ length: n }, () => []); shuffled(who('wheel')).forEach((i, k) => t[k % n].push(i)); return t; };
// people who left come off their team, and people who just joined go to the smallest one
function fitTeams() { const t = res('wheel').teams?.map(x => x.filter(i => P.includes(i))); if (!t) return null; for (const i of P) if (!t.flat().includes(i)) t.reduce((a, b) => (b.length < a.length ? b : a)).push(i); return t; }
function drawTeams(g) {
  if (g === 'wheel') return splitTeams(res(g).teams.length);
  if (G[g].k === 'race') return drawTwoTeams(who(g));
  return drawBalancedTeams(who(g), LIB.filter(x=>x.duo).flatMap(x=>res(x.id).teams||[]));
}
async function sendMine(v) { const g = cur(), k = rows(g).find(r => r.p.includes(me))?.k; if (!v || !k) return; await guard(async () => { await net.player(me, { play: { g, r: res(g).r, v } }); net.plays = { ...net.plays, [field(g, k)]: { v, by: me, back: res(g).back?.[k] || 0 } }; form = {}; quit = false; redoing = null; }); }
// “I’m done!” is easy to hit by accident, so the time is held for a moment before it goes
let stopping = null, redoing = null;
function sendStop() {
  const st = stopping; if (!st) return; clearTimeout(st.tm); stopping = null;
  const k = st.g === cur() && st.r === res(st.g).r ? rows(st.g).find(r => r.p.includes(me))?.k : null;
  if (!k || mineNow(st.g, k)) return draw();   // the round moved on, or a teammate or the host got there first
  form = { s: st.v.s }; sendMine(st.v);        // if it can't be sent, the time stays in the box
}
document.addEventListener('visibilitychange', () => { if (document.hidden) sendStop(); });
addEventListener('pagehide', sendStop);
async function wact(m, i) { if(sending)return; const w=wheelOn(); if(!w)return; await guard(async()=>{const move={...m, id:w.id, version:w.n}; i !== undefined && i !== '' ? await net.hostWheel({ ...move, for: +i }) : await net.player(me, { wheel: move }); mode=''; guess='';}); }
const setOn = on => put('setup', { ...S.setup, on });
const ACT = {
  role(d) { noName = false; setRole(d.r); }, close() { if (sheet?.s === 'edit') form = {}; sheet = sheet?.parent || null; nm = null; noName = false; draw(); },
  sheet(d) {
    const parent = mainTab() && !tabs.some(([key])=>key===d.s) ? sheet : null;
    sheet = { s:d.s,i:d.i,view:d.view,detail:d.g,from:d.from,parent }; nm = null; ef = {}; if (d.s === 'games') cat = 'all'; if (d.s === 'phrases') loadPhr(); if (d.s === 'question' && d.i !== undefined) sheet.i = +d.i; if (d.s==='look' || d.s==='self') openPicker(joined()); draw(); document.querySelector('.sheet')?.scrollTo(0, 0); },
  avatarTab(d) { if(!Object.hasOwn(collections,d.tab))return; avatarTab=d.tab; personalizing=false;draw(); },
  face(d) {
    const base=+d.f;
    if(!avatarChoices().includes(base))return;
    if(avatarTab!=='human')presetDraft[avatarTab]=base;
    else {
      humanDraft=normalizeLook({...originalLook(base),...humanDraft,base});
    }
    draw();
  },
  colors(){humanDraft??=originalLook(selectedAvatar());personalizing=!personalizing;draw();},
  closet(d){if(Object.hasOwn(wardrobeTabs,d.panel)){closetTab=d.panel;draw();}},
  styleOption(d){
    if(!humanDraft||!styleFields.includes(d.field))return;
    humanDraft=normalizeLook({...humanDraft,[d.field]:+d.value})||humanDraft;
    draw();
  },
  flipLook(){if(humanDraft){humanDraft.flip=1-humanDraft.flip;draw();}},
  tint(d){
    if(!humanDraft||!fields.includes(d.field))return;
    humanDraft=normalizeLook({...humanDraft,[d.field]:+d.value})||humanDraft;draw();
  },
  restoreColors(){humanDraft=originalLook(portraitBase(selectedAvatar()));draw();},
  // a player's own score
  mquit() { quit = !quit; draw(); }, mgive() { sendMine({ give: 1 }); }, msend() { sendMine(draft(cur())); },
  mdone() { const s = Math.min(lenOf(cur()), Math.round(el() * 10) / 10); if (stopping || s <= 0 || !clk()?.on || step()!=='play') return; SND.ding(1); try { navigator.vibrate?.(60); } catch {} if (G[cur()].drops) form = { s }; else stopping = { g: cur(), r: res(cur()).r, v: { s, d: 0 }, tm: setTimeout(sendStop, 3500) }; draw(); },
  sendnow() { sendStop(); }, unstop() { clearTimeout(stopping?.tm); stopping = null; draw(); },
  redo() { const g = cur(), k = rows(g).find(r => r.p.includes(me))?.k, v = k && mineNow(g, k); if (!v) return; redoing = { g, k }; form = v.give ? {} : g === 'march' && v.cm !== undefined ? { inches: distanceInches(v) } : clone(v); draw(); },
  keepit() { redoing = null; form = {}; draw(); },
  inside() { form = { inches: 0 }; draw(); },
  fn(d) { form.n = Math.max(0, Math.min(999, (+form.n || 0) + +d.d)); draw(); }, fc(d) { form.c = Math.max(0, Math.min(100, (+form.c || 0) + +d.d)); draw(); }, fd(d) { form.d = Math.max(0, Math.min(100,(form.d || 0) + +d.d)); draw(); },
  ft(d) { const i = +d.i, n = +d.n; form.t = [0, 1, 2].map(j => form.t?.[j] ?? null); if (form.t.slice(0,i).includes(5)) return; if (form.t[i] === n) form.t[i] = null; else { form.t[i] = n; if (n === 5) for (let j = i + 1; j < 3; j++) form.t[j] = 5; else for(let j=i+1;j<3;j++) if(form.t[j]===5) form.t[j]=null; } draw(); },
  fout() { form = { out: 1, d: form.d }; draw(); }, freset() { form = {}; draw(); },
  editPhrases(){return phraseAction(pairs=>{sheet={s:'translations',pairs:withKeys(pairs),parent:mainTab()?sheet:null};});},
  firstPhrase(){return phraseAction(pairs=>live({step:'translate',card:0,phrase:pairs[0].vi,answer:null,marks:pairs.map(()=>[])}));},
  revealPhrase(){return phraseAction(pairs=>live({answer:pairs[S.live.card].en}));},
  correctPhrase(d){
    const {card,marks}=S.live,id=+d.i;
    live({marks:marks.map((a,i)=>i!==card?a:a.includes(id)?a.filter(p=>p!==id):[...a,id])});draw();
  },
  advancePhrase(){
    const {card,marks}=S.live;
    if(card<marks.length-1)return phraseAction(pairs=>pairs[card+1]?live({card:card+1,phrase:pairs[card+1].vi,answer:null}):ACT.endPhrases());
    ACT.endPhrases();
  },
  endPhrases(){
    const {card,marks}=S.live;if(step()!=='translate')return;
    showOlympic(Object.fromEntries(who(cur()).map(i=>['p'+i,{n:marks.filter(a=>a.includes(i)).length,of:card+1}])));
  },
  addPhrase(){
    sheet.pairs.push(...withKeys([{vi:'',en:''}]));sheet.err='';draw();
    const box=document.querySelector(`[data-pair="${sheet.pairs.length-1}"]`);box?.focus();box?.closest('.pair').scrollIntoView({block:'center'});
  },
  dropPhrase(d){
    const list=sheet.pairs,i=+d.i,[gone]=list.splice(i,1);sheet.err='';draw();
    if(gone.vi||gone.en)toast('Phrase deleted',()=>{if(sheet?.pairs===list)list.splice(i,0,gone);});
  },
  tempo(d){live({interval:+d.i});draw();},
  firstBeat(){if(videoMode())videoTurn(who(cur())[0],{});else playBeat(0,{});},
  vmode(d){put('setup',{...S.setup,beatvideo:d.i==='1'});draw();},
  vlives(d){put('setup',{...S.setup,lives:+d.i});draw();},
  pickvideo(){locker.close();movie.load();picker.click();},
  playdemo(){live({demo:newDemo(1200)});draw();},
  stopdemo(){live({demo:null});draw();},
  tvdemo(){tvDemo=newDemo(200);draw();},
  skipdemo(){demoSkipped=Math.max(S.live?.demo?.at||0,tvDemo?.at||0);draw();},
  unlockvideo(){locker.querySelector('.oops').textContent='';locker.showModal();locker.querySelector('input').focus();},
  shutlocker(){locker.close();},
  moviego(){movieStuck=false;syncMovie();draw();},
  vplay(){if(step()==='video'&&videoPhase()==='wait'){live({goAt:srv()+READY});draw();}},
  vmiss(){
    if(step()!=='video'||videoPhase()!=='play')return;
    const t=videoAt(),r=videoRound(t),missed=S.live.missed||[];
    if(r<0||missed.includes(r))return;
    const next=[...missed,r];
    live({missed:next,stop:maxMisses()&&next.length>=maxMisses()?t:null});draw();
  },
  vunmiss(){if(step()==='video'&&videoPhase()==='play'){live({missed:(S.live.missed||[]).slice(0,-1)});draw();}},
  vstop(){if(step()==='video'&&videoPhase()==='play'){live({stop:videoAt()});draw();}},
  vretry(){if(step()==='video')videoTurn(S.live.p,S.live.counts);},
  vadjust(d){if(step()==='video'&&videoPhase()==='over'){live({count:Math.max(0,Math.min(VIDEO_ROUNDS.length,videoPoints()+ +d.d))});draw();}},
  vnext(){if(step()==='video'&&videoPhase()==='over')videoDone(videoPoints());},
  vskip(){if(step()==='video'&&videoPhase()==='wait')videoDone(0);},
  beatRetry(){playBeat(S.live.turn,S.live.counts,S.live.cards);},
  beatMark(d){if(step()==='beat'&&beatNow()===8){live({count:+d.i});draw();}},
  beatNext(){
    const {turn,count,counts}=S.live;
    if(step()!=='beat'||beatNow()!==8||count==null)return;
    const order=who(cur()),next={...counts,['p'+order[turn]]:{n:count}};
    if(turn+1===order.length)showOlympic(next);else playBeat(turn+1,next);
  },
  startRace(){if(teamsOk(cur())){live({step:'race',goAt:srv()+READY});draw();}},
  raceWin(d){if(step()==='race'&&!raceNow())showOlympic({t0:{place:+d.i===0?1:2},t1:{place:+d.i===1?1:2}});},
  adjustSpoken(d){
    const g=cur(),v=val(g,d.r),n=v.n + Number(d.d);
    if(step()==='review'&&score(g,{n})!==null&&n<=(v.of||(g==='onbeat'?8:5))){change(g,o=>{o.v[d.r]={...v,n};});draw();}
  },

  cupDraw() {
    if (G[cur()]?.k !== DUEL || step() !== 'intro') return;
    const order = who(cur()).filter(i=>P.includes(i));
    if (order.length < 2) return;
    for (let j=order.length-1; j>0; j--) {
      const i=Math.floor(Math.random()*(j+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    live({step:'duel', order, winners:[], goAt:0, clk:null}); draw();
  },
  cupGo() {
    if (step() !== 'duel' || S.live.goAt) return;
    live({goAt:srv()+READY}); draw();
  },
  cupReset() { live({goAt:0}); draw(); },
  cupWin(d) {
    const {order,winners,goAt} = S.live;
    if (step() !== 'duel' || !goAt || winners.length !== +d.index) return;
    if (!cupBracket(order,winners).pair.includes(+d.i)) return;
    live({winners:[...winners,+d.i],goAt:0}); draw();
  },
  cupUndo() { live({winners:S.live.winners.slice(0,-1),goAt:0}); draw(); },
  cupFinish() {
    const {order,winners} = S.live;
    const {champion,scores} = cupBracket(order,winners);
    if (champion === undefined || step() !== 'duel') return;
    change(cur(), o => {o.v=scores; o.done=true; o.who=[...order];});
    live({step:'results',clk:null}); draw();
  },
  // running the night
  begin() { const n = nextGame(); n ? startGame(n.id) : (live({ step: 'final' }), draw()); }, next() { ACT.begin(); },
  start() { run(); draw(); }, nextsolo() {const n=nextSolo(cur());if(n){run(n.k);draw();}}, restart() { if(step()==='play' && !confirm('Restart this timer? Saved scores will stay.'))return; run(); draw(); }, enter() { if((step()==='ready'||step()==='play') && !confirm('End the timer and collect scores now?'))return; live({ step: 'score', clk: null }); draw(); },
  pause() { const c = clk(); live({ clk: c.on ? { ...c, on: false, acc: c.acc + srv() - c.t0 } : { ...c, on: true, t0: srv() } }); draw(); },
  skip() { const g = cur(), b = clone(S.setup), l = clone(S.live); setOn(GAMES.map(x => x.id).filter(x => x !== g)); ACT.begin(); toast(`${G[g].n} skipped`, () => { put('setup', b); put('live', l); }); },
  len(d) { const g = d.g; put('setup', { ...S.setup, len: { ...S.setup?.len, [g]: Math.max(10, Math.min(['quiz','wheel'].includes(g)?120:300, lenOf(g) + 5 * +d.d)) } }); draw(); },
  lap(d) { const s = Math.min(lenOf(cur()), Math.round(el() * 10) / 10); if (s <= 0 || !clk()?.on || step()!=='play') return; change(cur(), o => { o.v[d.k2] = { s }; o.ok??={};o.ok[d.k2]=sig(o.v[d.k2]); }); SND.ding(1); draw(); },
  tvview(d) { sheet.view = d.v; draw(); }, tvdesign(d) { const v = designView(), all = allLooks(), o = DESIGNS[+d.i][1]; all[v] = { ...all[v], ...o, ...(v === 'lobby' ? {} : { l: all[v].l }) }; saveLooks(all); draw(); },
  tvset(d) { const v = designView(), all = allLooks(); all[v][d.k2] = d.v; saveLooks(all); draw(); },
  tvall() { const old = clone(S.setup), all = allLooks(), { l, ...look } = all[designView()]; for (const v in all) all[v] = { ...all[v], ...look }; saveLooks(all); draw(); toast('All three screens match', () => put('setup', old)); },
  split(d) { const n = +d.n; pick = null; put('setup', { ...S.setup, split: n }); put('wheel', { ...res('wheel'), r: fresh(), v: {}, who: [...P], teams: n ? splitTeams(n) : null }); draw(); },
  draw() { const g = cur(); pick = null; put(g, { ...res(g), teams: drawTeams(g), v: {}, r: fresh(), who: [...who(g)] }); draw(); },
  swap(d) { const p = +d.i; if (pick === null || pick === p) { pick = pick === p ? null : p; return draw(); } const a = pick; pick = null; const g = cur(); put(g, { ...res(g), r: fresh(), v: {}, teams: res(g).teams.map(t => t.map(x => (x === a ? p : x === p ? a : x))) }); draw(); },
  ok(d) { change(cur(), o => { o.ok ??= {}; o.ok[d.r] = sig(o.v[d.r]); }); draw(); },
  okall() { const g = cur(); change(g, o => { o.ok ??= {}; for (const r of rows(g)) if (state(g, r.k) === 'sent') o.ok[r.k] = sig(o.v[r.k]); }); draw(); },
  back(d) { const g = cur(), k = d.r, b = clone(res(g)), r = rows(g).find(r => r.k === k), phone = r.p.some(i => net.seats.includes(i)); change(g, o => { delete o.v[k]; delete o.ok?.[k]; o.back ??= {}; o.back[k] = (o.back[k] || 0) + 1; }); draw(); toast(phone ? `${label(r)} can enter it again` : 'Cleared', () => put(g, b)); },
  skipwait() { const g = cur(), b = clone(res(g)), only = activeSolo(g)?.k, ws = rows(g).filter(r => state(g, r.k) === 'wait' && (!only || r.k === only)); if (!ws.length) return; change(g, o => { for (const r of ws) o.v[r.k] = { give: 1 }; }); draw(); toast(ws.length === 1 ? `${label(ws[0])} gets 0 points` : `${ws.length} missing scores count as 0`, () => put(g, b)); },
  lobby() { live({ step: null, g: null, clk: null, solo: null }); draw(); },
  lenreset(d) { const len = { ...S.setup?.len }; delete len[d.g]; put('setup', { ...S.setup, len }); draw(); },
  copylink() { const said = () => toast('Link copied'), show = () => toast(url()); navigator.clipboard ? navigator.clipboard.writeText(net.link).then(said, show) : show(); },
  sound() {}, tvanyway() { tvAnyway = true; draw(); },
  shade() { if (sheet?.dirty) toast('Tap × to close without saving'); else ACT.close(); },
  restout() { const g = cur(), b = clone(res(g)); change(g, o => { for (const r of rows(g)) if (state(g, r.k) === 'wait') o.v[r.k] = { out: 1 }; }); draw(); toast('Marked as didn’t finish', () => put(g, b)); },
  edit(d) { const v = clone(val(cur(), d.r)); form = cur() === 'march' && v.cm !== undefined ? { inches: distanceInches(v) } : v; sheet = { s: 'edit', k: d.r }; draw(); }, egive() { form = { give: 1 }; draw(); },
  esave() { const g = cur(), k = sheet.k, v = draft(g); if (!v) return; change(g, o => { o.v[k] = v; o.ok ??= {}; o.ok[k] = sig(v); }); sheet = null; form = {}; draw(); },
  finish() { const g = cur(); if (!cleared(g) || !ranked(g)) return; change(g, o => { o.done = true; o.who = [...who(g)]; }); live({ step: 'results', clk: null }); draw(); },
  fix() { const g = cur(); if(S.tiebreak?.order?.length)put('tiebreak',{order:[]}); change(g, o => { delete o.done; }); if (G[g].k === DUEL) live({ step:'duel', goAt:0, winners:S.live.winners.slice(0,-1) });
    else if(G[g].k==='race')live({step:'race',goAt:0});
    else if(['translate','beat'].includes(G[g].k))live({step:'review'});
    else if(G[g].one){live({step:diceOn(g)?'dice':'intro'});sheet={s:'opened'};}
    else live({ step: g==='quiz'?'play':'score', clk: null });
    draw();
  },
  tb(d) { put('tiebreak', { order: [...(S.tiebreak?.order || []), +d.i] }); draw(); }, untb() { put('tiebreak', { order: [] }); draw(); },
  // games
  defaultTitle() { ef.title = ''; $('tvtitle').value = ''; draw(); },
  gameTab(d) { sheet.view = d.view; sheet.detail = null; draw(); scrollTo(0,0); },
  detail(d) { sheet.detail = sheet.detail === d.g ? null : d.g; draw(); },
  clearSearch() { sheet.search = ''; cat = 'all'; draw(); },
  shiftGame(d) {
    const movable = GAMES.filter(canMove), at = movable.indexOf(G[d.g]);
    const other = movable[at + Number(d.d)];
    if (at < 0 || !other) return;
    const ids = GAMES.map(g => g.id), a = ids.indexOf(d.g), b = ids.indexOf(other.id);
    [ids[a], ids[b]] = [ids[b], ids[a]];
    setOn(ids);
    if (S.live?.step === 'intro' && (cur() === d.g || cur() === other.id)) startGame(nextGame().id);
    else draw();
  },
  addNew(d) {
    const old = clone(S.setup), oldLive = clone(S.live), oldTie = clone(S.tiebreak);
    const missing = (d.pack==='olympics'?pack.map(id=>G[id]):NEW_GAMES).filter(g => !GAMES.includes(g)).map(g => g.id);
    if (!missing.length) return;
    setOn([...GAMES.map(g => g.id), ...missing]);
    if (S.tiebreak?.order?.length) put('tiebreak',{order:[]});
    if (S.live?.step === 'final') live({step:null,g:null});
    draw(); toast('Added to tonight’s games', () => { put('setup', old); if (oldLive.step === 'final') put('live',oldLive); if(oldTie.order?.length) put('tiebreak',oldTie); });
  },
  winner(d) { const g = cur(), i = +d.i; if (!G[g]?.one || !who(g).includes(i)) return; change(g, o => { o.v = Object.fromEntries(rows(g).map(r => [r.k, { n: r.p.includes(i) ? 1 : 0 }])); o.done = true; o.who = [...who(g)]; }); sheet = null; live({ step: 'results', clk: null }); draw(); },
  // on-screen dice
  vdice() { put('setup', { ...S.setup, vdice: !S.setup?.vdice }); draw(); },
  dstart() { const g = cur(); if (!diceOn(g) || step() !== 'intro' || who(g).length < 2) return; live({ step: 'dice', clk: null, solo: null }); draw(); },
  dback() { live({ step: 'intro' }); draw(); },
  async roll() { await rollWith(() => net.player(me, { roll: 1 })); if (net.dice?.by === me) navigator.vibrate?.(net.dice.pair ? [120, 60, 120] : 30); },
  async hostroll() { await rollWith(net.hostRoll); },
  cat(d) { cat = d.c; sheet.detail = null; draw(); }, gon(d) { sheet.added = d.g; setOn([...new Set([...GAMES.map(g=>g.id),d.g])]); if(S.tiebreak?.order?.length)put('tiebreak',{order:[]}); if (S.live?.step === 'final') live({ step: null, g: null }); draw(); document.querySelector(`.lineup li[data-g="${d.g}"]`)?.scrollIntoView({ block: 'nearest' }); toast(`${G[d.g].n} added`); },
  goff(d) { if (d.g === activeGame() || points(d.g) || GAMES.filter(g=>!points(g.id)).length <= 1) return; const b = clone(S.setup); setOn(GAMES.map(g => g.id).filter(x => x !== d.g)); draw(); toast(`${G[d.g].n} taken out`, () => put('setup', b)); },
  gnext(d) { const o = GAMES.map(g => g.id).filter(x => x !== d.g), busy = cur() && !points(cur()) && S.live?.step && S.live.step !== 'intro' ? cur() : null, at = busy ? o.indexOf(busy) + 1 : o.findIndex(id => !points(id)); o.splice(at < 0 ? o.length : at, 0, d.g); setOn(o); if (S.live?.step === 'intro') startGame(d.g); draw(); toast(`${G[d.g].n} is next`); },
  // game nights
  async nopen(d) { const was = net.e, e = net.events.find(e => e.id === d.i), go = async id => { await flush(); await net.event({ open: id }); await net.refresh(); }; await guard(async () => { await go(d.i); sheet = null; if (e) toast(`${e.n} is open`, () => go(was).catch(oops)); }); },
  async ndrop() { const i = sheet.i; await guard(async () => { if (i === net.e) await flush(); await net.event({ drop: i }); await net.refresh(); sheet = { s: 'nights' }; toast('Deleted'); }); },
  // people
  async gdrop() { const i = +sheet.i, n = name(i); await guard(async () => { await net.guest({ i, remove: 1 }); S.players = { ...S.players, off: [...(S.players.off || []), i] }; sync(); const game=cur(); if(G[game] && !res(game).done && step()==='intro'){change(game,o=>{o.who=who(game).filter(j=>j!==i);if(G[game].duo)delete o.teams;else if(o.teams)o.teams=o.teams.map(t=>t.filter(j=>j!==i));});} else if(G[game] && !res(game).done && game!=='wheel' && game!=='crush') { const abandoned=rows(game).filter(r=>r.p.every(j=>!P.includes(j))&&score(game,val(game,r.k))===null); if(abandoned.length) change(game,o=>{for(const r of abandoned)o.v[r.k]={give:1};}); } sheet = sheet?.parent || null; if (i === me) {net.me=-1;keepMe(-1);} toast(`${n} removed`, () => net.guest({ i, restore: 1 }).then(net.refresh).catch(oops)); net.refresh?.(); }); },
  async gfree() { const i = +sheet.i; await guard(async () => { await net.guest({ i, free: 1 }); net.seats = net.seats.filter(x => x !== i); sheet = sheet?.parent || null; toast(`${name(i)} can join again with the same name`); }); },
  async wipe(d) { await guard(async () => { await flush(); await net.reset(!!d.all); for (const id of [...LIB.map(g => g.id), 'tiebreak', 'live']) { delete S[id]; dirty.delete(id); } if (d.all) { S.players = { names: [], av: [], off: [] }; net.me=-1; keepMe(-1); } sync(); sheet = null; net.refresh?.(); }); },
  signout() { net.logout(); setRole(''); },
  // quiz
  async qa(d) { const q = quizOn(), c = +d.c, m = q && { id: q.id, num: q.num, c }; if (!m) return; const own = d.for === undefined; if (own) { if (myPick(q) !== undefined) return; qpick = m; draw(); } try { await (own ? net.player(me, { quiz: m }) : net.hostQuiz({ ...m, for: +d.for })); net.refresh(); } catch (x) { if (own) qpick = null; oops(x); draw(); } },
  async qnext() { const q = quizOn(); await guard(async () => { live({ step: 'play' }); if (q?.open) return; await flush(); await net.hostQuiz({ next: 1, id: res('quiz').r, num: q?.num, sec: lenOf('quiz'), ...(qlv === null ? {} : { level: qlv }) }); await net.refresh(); }); },
  qlevel(d) { qlv = +d.n; draw(); },
  async qshut() { const q = quizOn(); if (q) await guard(async () => { await net.hostQuiz({ shut: 1, id: q.id, num: q.num }); await net.refresh(); }); },
  qfinish() { const q = quizOn(); if (!q || q.open) return; change('quiz', o => { o.v = {}; for (const i of P) o.v['p' + i] = { n: rightN(q, i), ms: q.tally[i]?.ms || 0 }; o.done = true; o.who = [...P]; }); live({ step: 'results' }); draw(); },
  qidea() { const at = FAMILY.indexOf(ef.t); ef.t = FAMILY[at < 0 ? Math.floor(Math.random() * FAMILY.length) : (at + 1) % FAMILY.length]; document.activeElement?.blur?.(); draw(); },
  async qdel(d) { const b = clone(qs), l = qs.filter((_, i) => i !== +d.i); await guard(async () => { await saveQs(l); sheet = { s: 'questions' }; toast('Question deleted', () => saveQs(Object.values(b)).then(draw).catch(oops)); }); },
  // wheel
  wmode(d) { mode = d.m; draw(); if (mode === 'solve') $('guess')?.focus(); }, wspin(d) { wact({ spin: 1 }, d.for); }, wl(d) { wact({ letter: d.l }, d.for); }, wgive() { quit = false; wact({ give: 1 }); },
  async wnext() { const w = wheelOn(); mode = ''; forThem = false; if(sending)return; const teams = fitTeams(); if (teams && teams.flat().length) change('wheel', o => { o.teams = teams; o.who = [...P]; }); if (!w) live({ step: 'play' }); try { await flush(); await net.hostWheel({ next: 1, id: res('wheel').r, sec: lenOf('wheel'), order: who('wheel').filter(i=>P.includes(i)), ...(teams ? { teams } : {}) }); } catch (x) { oops(x); if(!w)live({step:'intro'}); } draw(); },
  async wskip() { try { await net.hostWheel({ skip: 1 }); } catch (x) { oops(x); } draw(); }, async wreveal() { try { await net.hostWheel({ reveal: 1 }); } catch (x) { oops(x); } draw(); }, wfor() { forThem = !forThem; draw(); },
  wfinish() { const w = wheelOn(); if (w?.phase !== 'solved') return; change('wheel', o => { o.v = {}; if (w.teams) { const live = w.teams.map((t, i) => [t, i]).filter(([t]) => t.length); o.teams = live.map(([t]) => t); live.forEach(([, i], k) => (o.v['t' + k] = { n: w.cash[i] || 0 })); o.names = live.map(([, i]) => i); } else for (const i of who('wheel')) o.v['p' + i] = { n: w.cash[i] || 0 }; o.done = true; o.who = [...who('wheel')]; }); live({ step: 'results' }); draw(); },
  phadd() { phr = [...(phr || []), { t: '', h: '' }]; draw(); $('ph-' + (phr.length - 1))?.focus(); }, phdel(d) { const b = clone(phr); phr = phr.filter((_, i) => i !== +d.i); savePhr(); draw(); toast('Phrase deleted', () => { phr = Object.values(b); savePhr(); }); },
  full() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); } catch {} }, undo() { const f = undo; undo = null; $('toast').hidden = true; f?.(); draw(); },
};
document.addEventListener('error',e=>{const el=e.target;if(el?.dataset?.fallback){const fallback=el.dataset.fallback;el.removeAttribute('data-fallback');el.closest('picture')?.querySelector('source')?.remove();el.src=fallback;}},true);
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && (open || b.dataset.a === 'role')) ACT[b.dataset.a]?.(b.dataset); });
document.addEventListener('input', e => {
  const d = e.target.dataset, v = e.target.value;
  if (sheet && sheet.s !== 'phrases' && e.target.closest('.sheet:not(.hub-sheet)')) sheet.dirty = true;   // phrases save as they go
  if (e.target.id === 'game-search') { sheet.search = v; sheet.detail = null; draw(); return; }
  if(d.pair!==undefined){sheet.pairs[+d.pair][d.lang]=v;return;}
  if (d.ef) { ef[d.ef] = v; if (d.ef === 'title') draw(); } else if (d.nm) { nm = v; if (noName && v.trim()) { noName = false; draw(); } } else if (d.guess) guess = v;
  else if (d.m) { if (v === '' || +v < 0 || isNaN(+v)) delete form[d.m]; else form[d.m] = d.m === 'inches' ? +v : d.m === 's' ? Math.round(+v * 10) / 10 : Math.floor(+v); draw(); }
});
document.addEventListener('change', e => { const d = e.target.dataset; if (d.ph !== undefined && phr?.[d.ph]) { phr[d.ph][d.w] = e.target.value; savePhr(); } });
document.addEventListener('submit', async e => {
  e.preventDefault(); const id = e.target.id, blur = () => document.activeElement?.blur?.();
  if(id==='unlockform') return openFamilyVideo();
  if(id==='translateform'){
    const editor=sheet;
    const list=editor.pairs.map(p=>({vi:p.vi.trim(),en:p.en.trim()})).filter(p=>p.vi||p.en), half=list.find(p=>!p.vi||!p.en);
    editor.err=!list.length?'Add at least one phrase.':half?`Add the ${half.vi?'English':'Vietnamese'} for “${half.vi||half.en}”.`:'';
    if(editor.err)return draw();
    return guard(async()=>{await net.translations(list);if(sheet===editor){sheet=editor.parent||null;toast('Vietnamese phrases saved');}});
  }
  if (id === 'titleform') {
    const title = tidyTitle($('tvtitle').value), night = net.e, editor = sheet;
    blur();
    return guard(async () => {
      await db.doc('night/marquee').set({title});
      if (net.e !== night) return;
      S.marquee = {title};
      if (sheet === editor) { sheet = editor.parent || null; ef = {}; }
      toast('TV title saved');
    });
  }
  if (id === 'solveform') { const t = guess.trim(); if (t) { blur(); wact({ solve: t }, e.target.dataset.for); } return; }
  if (id === 'joinform') { const n = $('nm').value.trim(); if (!n) { noName = true; draw(); return $('nm').focus(); } blur();
    const a=selectedAvatar();if(a===null||avatarTaken(a))return toast('Choose an available look first.');
    return guard(async () => { const joinedPlayer = await net.join(n, a), i=joinedPlayer.i, p = clone(S.players); p.names ??= []; p.av ??= []; p.off ??= []; p.names[i] = n; p.av[i] = joinedPlayer.av ?? a; p.off = p.off.filter(x => x !== i); S.players = p; sync(); if (!net.seats.includes(i)) net.seats = [...net.seats, i]; net.me=i; keepMe(i); nm = null; sheet = null; net.refresh?.(); }); }
  const say = t => { const m = $('addmsg') || $('pinmsg'); if (m) m.textContent = t; }, msg = x => (x instanceof TypeError ? 'No internet. Try again.' : x.message);
  if (id === 'pinform') { const p = $('pin').value.trim(); if (!p) return; try { await net.login(p); blur(); push(); draw(); } catch (x) { say(msg(x)); } }
  if (id === 'nightform') { const n = $('evn').value.trim(), d = $('evd').value, i = sheet.i; if (!n) return say('Give it a name first.'); if (!d) return say('Pick a date first.'); if (!i && net.events.some(x => x.d === d && x.n.trim().toLowerCase() === n.toLowerCase())) return say(`You already have “${n}” on that day. Open it from the list, or use another name.`); if (sending) return; sending = true; const from = sheet.from; try { await net.event({ save: { id: i, n, d } }); blur(); await net.refresh(); sheet = from === 'lobby' ? null : { s: 'nights' }; ef = {}; toast(i ? 'Saved' : `${n} added`); } catch (x) { say(msg(x)); } sending = false; draw(); return; }
  if (id === 'questionform') {
    const more = e.submitter?.value === 'more', i = sheet.i, t = $('qf-t').value.trim(), a = [0, 1, 2, 3].map(k => $('qf-a' + k).value.trim());
    if (!qs) return say('Still loading your questions. Try again.'); if (!t) return say('Type the question first.'); if (!a[0]) return say('Type the right answer.'); if (!a.slice(1).some(Boolean)) return say('Add at least one wrong answer.');
    const all = a.filter(Boolean); if (new Set(all.map(x => x.toLowerCase())).size < all.length) return say('Two answers are the same.');
    if (qs.some((q, k) => k !== i && q.t.toLowerCase() === t.toLowerCase())) return say('You already have that question.'); if (i === undefined && qs.length >= 200) return say('That’s 200 questions. Delete an old one first.');
    if (sending) return; sending = true; const q = { t, a: all };
    try { await saveQs(i === undefined ? [q, ...qs] : qs.map((x, k) => (k === i ? q : x))); blur(); ef = {}; sheet = more ? { s: 'question' } : { s: 'questions' }; say(''); toast(i === undefined ? 'Question added' : 'Saved'); } catch (x) { say(msg(x)); }
    sending = false; draw(); if (more) $('qf-t')?.focus(); return;
  }
  if (id === 'addform') { const n = $('addnm').value.trim(); if (!n) return say('Type a name first.'); if (sending) return; sending = true; const box = sheet; try { await net.guest({ add: n }); (box.added ??= []).push(n); box.dirty = false; if ($('addnm')) $('addnm').value = ''; say(''); net.refresh?.(); } catch (x) { say(msg(x)); } sending = false; draw(); $('addnm')?.focus(); return; }
  if (id === 'nameform') { const n = $('gnm').value.trim(); try { await net.guest({ i: +sheet.i, name: n }); blur(); sheet = sheet?.parent || null; net.refresh?.(); draw(); } catch (x) { say(msg(x)); } }
});
// flick or tap the wheel on your phone to spin it
let down = null;
document.addEventListener('pointerdown', e => { if (e.target.closest('.half.go')) down = [e.clientX, e.clientY]; });
// the button moves once the keyboard closes, so keep the keyboard open until the tap has counted
document.addEventListener('mousedown', e => { if (e.target.closest('#joinform > .btn')) e.preventDefault(); });
document.addEventListener('pointerup', () => { if (down) { down = null; const w = wheelOn(); if (w && w.phase === 'spin' && !spinning(w) && w.order[w.turn] === side(w, me)) wact({ spin: 1 }); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (drag) dropGame(true); else if (sheet) ACT.close(); } });

// ---------- dragging tonight's order by the handle: the row follows the finger and the others make room
// pointer height inside the list, in the list's own pixels (phones and the host are zoomed)
const zoomed = () => parseFloat(getComputedStyle(document.body).zoom) || 1;
const localY = (el, y) => { const r = el.getBoundingClientRect(); return y / zoomed() - r.top / (r.height / el.offsetHeight || 1); };
const renumber = list => [...list.children].forEach((li, i) => (li.querySelector('.lineup-row > i').textContent = i + 1));
function place() {
  const { li, list, grab, y } = drag, top = localY(list, y) - grab, mid = top + li.offsetHeight / 2;
  const others = [...list.children].filter(x => x !== li && x.querySelector('[data-grip]'));
  const to = others.filter(x => mid > x.offsetTop + x.offsetHeight / 2).length;
  const now = [...list.children].filter(x => x.querySelector('[data-grip]')).indexOf(li);
  if (to !== now) {
    const was = others.map(x => x.offsetTop);
    list.insertBefore(li, to < others.length ? others[to] : others.at(-1).nextSibling);
    others.forEach((x, i) => { const d = was[i] - x.offsetTop; if (d) x.animate?.([{ transform: `translateY(${d}px)` }, { transform: 'none' }], 160); });
    renumber(list);
  }
  li.style.transform = `translateY(${localY(list, y) - grab - li.offsetTop}px)`;
}
function edgeScroll() {   // holding a game near the top or bottom scrolls the list
  if (!drag) return;
  const pane = drag.list.closest('.lineup-pane'), inner = pane && pane.scrollHeight > pane.clientHeight + 2;
  let top = 0, bottom = innerHeight;
  if (inner) { const r = pane.getBoundingClientRect(), k = zoomed() / (r.height / pane.offsetHeight || 1); top = Math.max(0, r.top * k); bottom = Math.min(innerHeight, r.bottom * k); }
  const y = drag.y, over = y < top + 80 ? y - top - 80 : y > bottom - 100 ? y - bottom + 100 : 0;
  const more = inner && (over > 0 ? pane.scrollTop + pane.clientHeight < pane.scrollHeight - 1 : pane.scrollTop > 0);   // then the page
  if (over && drag.moved) { (more ? pane : window).scrollBy({ top: Math.sign(over) * Math.min(14, 2 + Math.abs(over) / 6), behavior: 'instant' }); place(); }
  drag.raf = requestAnimationFrame(edgeScroll);
}
document.addEventListener('pointerdown', e => {
  const grip = e.target.closest('[data-grip]'); if (!grip || drag || e.button) return;
  e.preventDefault();
  const li = grip.closest('li'), list = li.parentNode, grab = localY(list, e.clientY) - li.offsetTop;
  list.classList.add('sorting'); li.classList.add('lifted');
  drag = { id: e.pointerId, li, list, grab, y: e.clientY, y0: e.clientY, moved: false, start: [...list.children].map(x => x.dataset.g).join() };
  grip.setPointerCapture?.(e.pointerId);
  drag.raf = requestAnimationFrame(edgeScroll);
});
document.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; drag.y = e.clientY; drag.moved ||= Math.abs(e.clientY - drag.y0) > 4; if (drag.moved) place(); });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, e => { if (drag && e.pointerId === drag.id) dropGame(t === 'pointercancel'); });
function dropGame(cancel) {
  const { li, list, start, raf, moved } = drag; drag = null; cancelAnimationFrame(raf);
  list.classList.remove('sorting'); li.classList.remove('lifted'); li.style.transform = '';
  const order = [...list.children].map(x => x.dataset.g);
  if (moved) sheet.detail = null;
  if (!cancel && order.join() !== start) reorder(order); else draw();
}
function reorder(order) {   // games already played or being played keep their places
  const movable = new Set(GAMES.filter(canMove).map(g => g.id)), seq = order.filter(id => movable.has(id));
  if (seq.length !== movable.size) return draw();
  let i = 0;
  const before = clone(S.setup), first = nextGame()?.id, onIntro = S.live?.step === 'intro' && cur() === first;
  setOn(GAMES.map(g => (movable.has(g.id) ? seq[i++] : g.id)));
  const now = nextGame()?.id, changed = now && now !== first;
  if (onIntro && changed) startGame(now); else draw();
  toast(changed ? `${G[now].n} is up next` : 'Order changed', () => { put('setup', before); if (onIntro && changed) startGame(first); });
}
document.addEventListener('keydown', e => {
  const g = e.target.closest?.('[data-grip]')?.dataset.grip, d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!g || !d) return;
  e.preventDefault(); ACT.shiftGame({ g, d }); document.querySelector(`[data-grip="${g}"]`)?.focus();
});
let idle = 0; const rest = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); }; for (const t of ['pointermove', 'pointerdown', 'keydown']) document.addEventListener(t, rest); rest();
const heard = () => { if (gestured) return; gestured = true; if (role && loud()) { try { ac ??= new AudioContext(); ac.resume(); } catch {} } if (role === 'tv') draw(); };
document.addEventListener('keydown', heard); document.addEventListener('click', heard);
addEventListener('hashchange', () => { const r = location.hash.slice(1); if (['join', 'host', 'tv', ''].includes(r) && r !== role) setRole(r); });

// ---------- starting up
net.onchange = () => { if (open) draw(); else if (net.error) $('app').innerHTML = `<main class="screen"><div class="card"><h1>Not connected yet</h1><p>${E(net.error)}</p></div></main>`; };
net.onlogout = () => draw(); net.onplays = () => { if (open) { if (net.me!==null && net.me!==undefined && net.me!==me) keepMe(net.me); takePlays(); draw(); } };
db = await window.claude.use('db');
db.collection('night').onSnapshot(q => {
  if (net.e !== evn) switchNight();
  const n = {}; q.docs.forEach(d => { if (!dirty.has(d.id) && !busy.has(d.id)) n[d.id] = d.data(); }); for (const id of [...dirty, ...busy]) if (S[id]) n[id] = S[id];
  S = n; sync(); if(net.me!==null&&net.me!==undefined&&net.me!==me)keepMe(net.me); const f = res(cur()).r + ':' + cur() + ':' + (res(cur()).back?.[rowsSafe()]||0); if (f !== formOf) { formOf = f; if (!sheet) form = {}; quit = false; redoing = null; }
  if (!open) { open = true; const h = location.hash.slice(1); role = ['join', 'host', 'tv'].includes(h) ? h : net.host ? 'host' : joined() ? 'join' : ''; }
  takePlays(); draw();
});
