// Shared, deterministic game rules. Used by both the UI and the score endpoint.
export { AVATAR_COUNT } from './avatars.mjs';
export const MAX_PLAYERS = 30;
export const MAX_COUNT = 999;
export const MATCH_CHOICES = [0, 1, 2, 3, 5]; // a unique five-item permutation can't have exactly four matches
export const RACES = new Set(['icefish','relay']);
export const DUELS = new Set(['crush','plow']);
export const MAX_PHRASES = 50; // Vietnamese phrases in one game
// Say the Word on Beat with a video: the second each round's highlight starts, and how long it lasts
export const VIDEO_SECONDS = 93.43, VIDEO_SWEEP = 78 / 30;
export const VIDEO_ROUNDS = [191, 348, 505, 662, 821, 1135, 1292, 1449, 1606, 1765, 2081, 2238, 2395, 2552, 2711].map(f => f / 30);
// the round being said at second t (a late tap still counts while the next one loads); -1 before the first
export const videoRound = t => VIDEO_ROUNDS.filter(at => at <= t).length - 1;
// rounds said on the beat by second t
export const videoScore = (missed, t) => VIDEO_ROUNDS.filter((at, r) => at + VIDEO_SWEEP <= t && !missed.includes(r)).length;
// the practice round before the beat game, at the video's speed (30 frames a second): two boards, then a last word
const DEMO_LEAD = 1.8, DEMO_ROUND = 157 / 30, DEMO_LAST = 5, DEMO_SWEEP_AT = 78 / 30;
const DEMO_POPS = [0, 9, 18, 27, 39, 48, 57, 66].map(f => f / 30);
export const DEMO_SECONDS = DEMO_LEAD + 2 * DEMO_ROUND + DEMO_LAST;
// at second t: the part that is on, the board, how many pictures are up and which one is lit (-1 for none)
export function demoAt(t) {
  if (t < DEMO_LEAD) return { part: 'intro', round: 0, shown: 0, lit: -1 };
  const round = Math.floor((t - DEMO_LEAD) / DEMO_ROUND), u = t - DEMO_LEAD - round * DEMO_ROUND;
  if (round > 1) return { part: t < DEMO_SECONDS ? 'end' : 'over', round: 1, shown: 8, lit: -1 };
  const lit = u >= DEMO_SWEEP_AT && u < DEMO_SWEEP_AT + VIDEO_SWEEP ? Math.floor((u - DEMO_SWEEP_AT) / (VIDEO_SWEEP / 8)) : -1;
  return { part: 'round', round, shown: DEMO_POPS.filter(p => p <= u).length, lit };
}
export const DICE_GAMES = new Set(['mitten']); // the host can swap real dice for on-screen ones
export const HOST_SCORED = new Set([...RACES,...DUELS,'vietnamese','onbeat','quiz','mitten']);
export const DUO = new Set([...RACES,'toss', 'candy', 'pants', 'hum']);
export const COUNT_GAMES = new Set(['shiver','snowman','snowblower', 'candles', 'scoop', 'spoon', 'straw', 'fish', 'bells', 'wrap', 'mitten', 'toss', 'pants', 'hum']);
export const TIME_GAMES = new Set(['fry', 'stack', 'runway', 'balloon', 'candy', 'cookie', 'shake']);
export const CUP_GAMES = new Set(['stack', 'balloon']);
export const DROP_GAMES = new Set(['stack']);
export const GAMES = new Set([...COUNT_GAMES, ...TIME_GAMES, 'match', 'wheel', 'march', ...HOST_SCORED]);
const finite = (x, min, max) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const integer = (x, min, max) => Number.isInteger(x) && finite(x, min, max);

// Old rounds and phones may still submit whole centimeters. Rank in the
// same hundredths of an inch shown on the scoreboard and in the edit form.
export function distanceInches(v) {
  if (v?.inches !== undefined) {
    const n = v.inches;
    return v.cm === undefined && finite(n, 0, 9999) && Number(n.toFixed(2)) === n ? n : null;
  }
  return integer(v?.cm, 0, 9999) ? Number((v.cm / 2.54).toFixed(2)) : null;
}

export function validateScore(game, value, duration = 300) {
  if (!value || typeof value !== 'object' || !GAMES.has(game)) return null;
  if (HOST_SCORED.has(game)) return null;
  if (value.give === 1) return { give: 1 };
  if (game === 'march') {
    const inches = distanceInches(value);
    if (inches === null) return null;
    return value.cm !== undefined ? { cm: value.cm } : { inches };
  }
  if (game === 'wheel') return integer(value.n, 0, 1e9) ? { n: value.n } : null;
  if (COUNT_GAMES.has(game)) return integer(value.n, 0, MAX_COUNT) ? { n: value.n } : null;
  if (game === 'match') {
    const t = value.t;
    if (!Array.isArray(t) || t.length !== 3 || !t.every(x => MATCH_CHOICES.includes(x))) return null;
    // Solving early awards full credit for remaining attempts.
    const hit = t.indexOf(5);
    if (hit >= 0 && t.slice(hit).some(x => x !== 5)) return null;
    return { t: [...t] };
  }
  if (value.out === 1) return CUP_GAMES.has(game)
    ? (integer(value.c, 0, 100) ? { out: 1, c: value.c } : null)
    : { out: 1 };
  if (!finite(value.s, 0.1, duration)) return null;
  const d = value.d ?? 0;
  if (!integer(d, 0, DROP_GAMES.has(game) ? 100 : 0)) return null;
  return { s: Math.round(value.s * 10) / 10, d };
}
export function elapsed(clock, now) {
  return clock ? (clock.acc + (clock.on ? now - clock.t0 : 0)) / 1000 : 0;
}
// what a score looks like, so screens and the server can tell when it changed
export const sig = v => (!v ? '' : v.give ? 'g' : v.out ? 'x' + (v.c ?? '') : v.t ? v.t.join() : v.inches !== undefined ? 'in' + v.inches : v.cm !== undefined ? 'cm' + v.cm : v.place !== undefined ? 'place' + v.place : v.n !== undefined ? 'n' + v.n : `s${v.s}d${v.d || 0}`);
export function canSubmit(game, live, now, value) {
  if (HOST_SCORED.has(game) || !live || live.g !== game) return false;
  if (live.step === 'score') return true;
  if (live.step !== 'play') return false;
  const clock = live.clk;
  if (!clock || elapsed(clock, now) < 0) return false;
  if (value.give) return true;
  const e = elapsed(clock, now);
  if (e >= clock.len) return true;
  return TIME_GAMES.has(game) && value.s != null && value.s <= e + 2;
}
export function scoreValue(game, v) {
  if (!v) return null;
  if (v.give) return -1e9;
  if (RACES.has(game)) return integer(v.place,1,2) ? -v.place : null;
  if (game==='onbeat' || game==='vietnamese') return integer(v.n,0,game==='onbeat'?VIDEO_ROUNDS.length:MAX_PHRASES) ? v.n : null;
  if (DUELS.has(game)) return integer(v.place, 1, MAX_PLAYERS) ? -v.place : null;
  if (game === 'march') {
    const inches = distanceInches(v);
    return inches === null ? null : -inches;
  }
  if (game === 'quiz') return Number.isInteger(v.n) ? v.n * 1e8 - (v.ms || 0) : null;
  if (COUNT_GAMES.has(game) || game === 'wheel') return Number.isFinite(v.n) ? v.n : null;
  if (game === 'match') return Array.isArray(v.t) && v.t.length === 3 && v.t.every(Number.isFinite) ? v.t.reduce((a,b)=>a+b,0) : null;
  if (v.out) return CUP_GAMES.has(game) ? (Number.isFinite(v.c) ? -1e6 + v.c : null) : -1e6;
  return Number.isFinite(v.s) ? -Math.round((v.s + 5 * (v.d || 0)) * 10) / 10 : null;
}
export function rankRows(game, rows) {
  const r = rows.map(row => ({...row, x: scoreValue(game, row.v)}));
  if (!r.length || r.some(row => row.x === null)) return null;
  for (const row of r) {
    const eligible = !row.v.give && !(row.v.out && !CUP_GAMES.has(game)) && !(['wheel','quiz','vietnamese','onbeat','mitten'].includes(game) && !row.v.n);
    row.pl = eligible ? 1 + r.filter(other => other.x > row.x).length : null;
    row.pts = row.v.give ? 0 : !eligible ? 1 : [5,3,2][row.pl-1] ?? 1;
  }
  return r.sort((a,b)=>(a.pl ?? Infinity)-(b.pl ?? Infinity) || b.x-a.x);
}
export function drawBalancedTeams(players, previous = [], random = Math.random) {
  const key = (a,b) => [a,b].sort((x,y)=>x-y).join(':');
  const pairings = t => t.flatMap((a,i)=>t.slice(i+1).map(b=>key(a,b)));
  const history = new Map();
  for (const t of previous) for (const p of pairings(t)) history.set(p, (history.get(p)||0)+1);
  let best = [], low = Infinity;
  for (let n=0;n<400;n++) {
    const a=[...players];
    for (let i=a.length-1;i>0;i--) { const j=Math.floor(random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
    const teams=[];
    while(a.length>=2) teams.push(a.splice(0,2));
    if(a.length) (teams.at(-1) || teams[0] || (teams[0]=[])).push(a[0]);
    const cost=teams.flatMap(pairings).reduce((s,p)=>s+(history.get(p)||0),0);
    if(cost<low){low=cost;best=teams;}
    if(!low)break;
  }
  return best;
}
export const normalizePhrase = t => [...String(t).normalize('NFC')].map(c=>c.replace(/[đĐ]/g,'D').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()).join('').replace(/[^A-Z0-9]/g,'');

// Replay the host's choices to reconstruct a knockout round on any screen.
// First-round byes bring the remaining field to a power of two.
export function cupBracket(order, winners = []) {
  let field = [...order], index = 0;
  const scores = {};
  while (field.length > 1) {
    const size = 2 ** Math.ceil(Math.log2(field.length));
    const playing = 2 * field.length - size;
    const next = field.slice(playing);
    for (let j = 0; j < playing; j += 2) {
      const pair = field.slice(j, j + 2);
      const winner = winners[index];
      if (!pair.includes(winner)) {
        return { pair, index, scores, round: size === 2 ? 'Final' : size === 4 ? 'Semifinals' : size === 8 ? 'Quarterfinals' : 'First round' };
      }
      const loser = pair.find(i => i !== winner);
      scores['p'+loser] = { place: size / 2 + 1 };
      next.push(winner);
      index++;
    }
    field = next;
  }
  if (field.length) scores['p'+field[0]] = { place: 1 };
  return { pair: [], index, champion: field[0], scores, round: 'Champion' };
}

export function shuffled(items) {
  const result=[...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
export function drawTwoTeams(players) {
  if(players.length<2)return [];
  const order=shuffled(players), mid=Math.ceil(order.length/2);
  return [order.slice(0,mid),order.slice(mid)];
}
export const beatIndex=(start,now,interval)=>Math.max(-3,Math.min(8,Math.floor((now-start)/interval)));
