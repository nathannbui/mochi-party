// Shared scores for the game night. Anyone can read. Players send only their own result,
// and everything else, including approving scores, needs the host PIN.
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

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
// everything about a game night lives in one hash, and each refresh costs a single database command
const ROOT = 'gamenight3', EVENTS = ROOT + ':events'; // EVENTS holds the list of game nights and which one is open
// each game night has its own hash; the first one keeps the original key, so nothing saved before is lost
const FIRST = 'main', keyOf = id => (id === FIRST ? ROOT : `${ROOT}:e:${id}`);
const night = new AsyncLocalStorage(), key = () => night.getStore(); // the game night this request is about
import {MAX_PLAYERS, MAX_PHRASES, DUO, GAMES, HOST_SCORED, DICE_GAMES, validateScore, canSubmit, normalizePhrase as plain, sig} from '../rules.mjs';
import {AVATAR_COUNT, collectionOf, normalizeLook, portraitBase, portraitKey} from '../avatars.mjs';
const IDS = new Set(['players','tiebreak','live','setup','marquee',...GAMES]);
const SLOTS = 90; // places ever handed out in one game night, people who left included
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
const pairs = flat => { const out = {}; for (let i = 0; i < (flat || []).length; i += 2) out[flat[i]] = flat[i + 1]; return out; };
const readAll = async () => pairs(await redis('HGETALL', key()));
const get = async (...f) => (await redis('HMGET', key(), ...f)).map(parse);

function rowOf(g,game,i){
  if (game.who && !game.who.includes(i)) return '';
  if (!DUO.has(g)) return 'p'+i;
  const j=(game.teams||[]).findIndex(t=>t.includes(i));
  return j<0?'':'t'+j;
}

// ---- Fortune Wheel. The phrase stays here: phones only ever get the letters found so far.
const SEGS = [500, 900, 700, 'bankrupt', 650, 300, 800, 'lose', 550, 350, 1000, 450, 600, 750, 'bankrupt', 400, 850, 250, 700, 950]; // same list as dev/wheel.py; render the wheel again after a change
const SPIN_MS = 5200, VOWEL = 250, BONUS = 500;
const PHRASES = [
  { t: 'What’s the plan?', h: 'Question' },
  { t: 'Lam vay', h: 'Vietnamese' },
  { t: 'Party fffff', h: 'Party' },
  { t: 'Muon di', h: 'Vietnamese' },
  { t: 'Twin River', h: 'Place' },
];
const isVowel = l => 'AEIOU'.includes(l);
const base = c => c.replace(/[đĐ]/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const isLetter = c => /^[A-Z]$/.test(base(c));
// accents, spaces, punctuation and repeated letters don't matter when solving
// w.order holds player ids, or team numbers when w.teams is set; a team shares its money and its turn
const sideOf = (w, i) => (w.teams ? w.teams.findIndex(t => t.includes(i)) : i);
const cash = (w, i) => (w.money[i] || 0) + (w.round[i] || 0);
const allCash = w => Object.fromEntries(w.order.map(i => [i, cash(w, i)]));
const left = w => [...new Set([...w.phrase].filter(isLetter).map(base))].filter(l => !w.letters.includes(l));
function shown(w) {
  if (!w) return null;
  const { phrase, money, round, used, ...o } = w, open = w.phase === 'solved';
  return { ...o, board: [...phrase].map(c => (isLetter(c) && !open && !w.letters.includes(base(c)) ? '_' : c.toUpperCase())).join(''), cash: allCash(w), free: !left(w).some(l => !isVowel(l)) };
}
function endPhrase(w, now, msg) {
  for (const i of w.order) w.money[i] = cash(w, i);
  w.round = {}; w.phase = 'solved'; w.msg = msg; w.deadline = 0; w.settle = now;
}
function pass(w, from) {
  const n = w.order.length;
  for (let k = 1; k <= n; k++) { const t = (w.turn + k) % n; if (!w.out.includes(w.order[t])) { w.turn = t; w.phase = 'spin'; w.value = 0; w.deadline = from + w.sec * 1000; return true; } }
  return false;
}
function nextTurn(w, now, from = now) { if (!pass(w, from)) endPhrase(w, now, { k: 'none' }); }
// returns an error message, or nothing when the move counted
function move(w, i, m, now) {
  if (m.id !== w.id || m.version !== w.n) return 'The wheel changed. Try again.';
  if (w.phase === 'solved') return 'This phrase is finished.';
  if (m.give) { // sit out the rest of this phrase, on any turn
    if (w.out.includes(i)) return;
    if (now < w.settle - 300) return 'Wait for the wheel to stop.';
    w.out.push(i); w.msg = { k: 'give', i };
    if (w.order[w.turn] === i) nextTurn(w, now); else if (w.order.every(x => w.out.includes(x))) endPhrase(w, now, { k: 'none' });
    return;
  }
  if (w.order[w.turn] !== i) return 'It’s not your turn.';
  if (now < w.settle - 300) return 'Wait for the wheel to stop.';
  const free = !left(w).some(l => !isVowel(l));
  if (m.spin) {
    if (w.phase !== 'spin') return 'Pick a letter first.';
    if (free) return 'Only vowels are left. Pick one or solve it.';
    const seg = randomInt(SEGS.length), step = 360 / SEGS.length, at = w.spin?.to || 0;
    const aim = ((360 - (seg + 0.5) * step + (randomInt(61) - 30) / 100 * step) % 360 + 360) % 360;
    w.before = { turn: w.turn, cash: allCash(w) };
    w.spin = { from: at % 360, to: 360 * (4 + randomInt(2)) + aim, at: now, dur: SPIN_MS, seg };
    w.settle = now + SPIN_MS + 500;
    const hit = SEGS[seg];
    if (hit === 'bankrupt') { w.round[i] = 0; w.msg = { k: 'bankrupt', i }; nextTurn(w, now, w.settle); }
    else if (hit === 'lose') { w.msg = { k: 'lose', i }; nextTurn(w, now, w.settle); }
    else { w.phase = 'letter'; w.value = hit; w.msg = { k: 'land', i, v: hit }; w.deadline = w.settle + w.sec * 1000; }
    return;
  }
  if (m.letter) {
    const l = String(m.letter).toUpperCase(), v = isVowel(l);
    if (!/^[A-Z]$/.test(l)) return 'Pick a letter.';
    if (w.letters.includes(l)) return `${l} was already picked.`;
    if (v && w.phase !== 'spin') return 'Pick a consonant.';
    if (!v && w.phase !== 'letter') return 'Spin first.';
    if (v && !free) {
      if (cash(w, i) < VOWEL) return `A vowel costs $${VOWEL}.`;
      const r = Math.min(w.round[i] || 0, VOWEL); w.round[i] = (w.round[i] || 0) - r; w.money[i] = (w.money[i] || 0) - (VOWEL - r);
    }
    const c = [...w.phrase].filter(x => base(x) === l).length, won = v ? 0 : c * w.value;
    w.letters += l; w.round[i] = (w.round[i] || 0) + won; w.settle = now;
    w.msg = { k: c ? 'hit' : 'miss', i, l, c, v: won };
    if (!left(w).length) { w.round[i] += BONUS; return endPhrase(w, now, { k: 'solved', i, v: BONUS }); }
    if (c) { w.phase = 'spin'; w.value = 0; w.deadline = now + w.sec * 1000; } else nextTurn(w, now);
    return;
  }
  if (typeof m.solve === 'string') {
    if (!plain(m.solve)) return 'Type the whole phrase.';
    if (plain(m.solve) === plain(w.phrase)) { w.round[i] = (w.round[i] || 0) + BONUS; endPhrase(w, now, { k: 'solved', i, v: BONUS }); }
    else { w.msg = { k: 'wrong', i }; w.settle = now; nextTurn(w, now); }
    return;
  }
  return 'Bad move';
}
const pause = ms => new Promise(r => setTimeout(r, ms));
// one change at a time, so two taps can't both count. A big party all taps at once, so wait in line a good while.
const LOCK_WAIT = 7000; // ms: thirty taps in a row take a few seconds, and Vercel stops a request at ten or more
async function locked(fn) {
  for (const until = Date.now() + LOCK_WAIT; ; ) {
    if (await redis('SET', key() + ':lock', '1', 'NX', 'PX', '3000')) break;
    if (Date.now() > until) throw new Setup('Lots of people are tapping at once. Try again.');
    await pause(60 + randomInt(100));
  }
  try { return await fn(); } finally { await redis('DEL', key() + ':lock').catch(() => {}); }
}
const withWheel = fn => locked(async () => {
  const [w, list] = await get('wheel', 'phrases');
  const out = await fn(w, list || PHRASES);
  if (out.error) return out;
  if (out.w) { out.w.n = (w?.n || 0) + 1; await redis('HSET', key(), 'wheel', JSON.stringify(out.w)); }
  return { wheel: shown(out.w || w) };
});
// ---- on-screen dice, when the host turns them on. Rolled here, so every screen shows the same numbers.
const PAIR_HOLD = 2500; // a pair stays up long enough to hand things over
const rollDice = by => locked(async () => { // by: the player, or -1 when the host rolls for someone
  const [live, players, old, setup] = await get('live', 'players', 'dice', 'setup');
  if (!setup?.vdice || !DICE_GAMES.has(live?.g) || live.step !== 'dice') return { error: 'The dice aren’t in play right now.' };
  const [game] = await get(live.g), now = Date.now();
  if (by >= 0 && !(players && here(players).includes(by) && (!game?.who || game.who.includes(by)))) return { error: 'You’ll join in on the next game.' };
  const last = old?.g === live.g && old.r === game?.r ? old : null;
  if (by >= 0 && last?.holder === by) return { error: 'You have it. Unwrap!' };
  if (last?.pair && now - last.at < PAIR_HOLD) return { error: 'Hold on, a pair was just rolled.' };
  const d = [randomInt(1, 7), randomInt(1, 7)], pair = d[0] === d[1];
  const dice = { g: live.g, r: game?.r, n: (last?.n || 0) + 1, d, by, at: now, pair, holder: pair ? (by >= 0 ? by : null) : last?.holder ?? null };
  await redis('HSET', key(), 'dice', JSON.stringify(dice));
  return { dice };
});
// ---- the guest list. names[i], av[i] (character) and off (people who left) stay in step.
const tidyName = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 18);
const here = p => p.names.map((_, i) => i).filter(i => !p.off.includes(i));
// People may share a human character, since names are never the same. Mascots stay one of a kind.
function face(p,want,i){
  const used=new Set(here(p).filter(x=>x!==i).map(x=>portraitKey(p.av[x])));
  const a=Number.isInteger(want)&&want>=0&&want<AVATAR_COUNT ? want : normalizeLook(want);
  if (a!=null && (collectionOf(portraitBase(a))==='human' || !used.has(portraitKey(a))))return a;
  for(let n=0;n<AVATAR_COUNT;n++)if(!used.has(String(n)))return n;
  return 0;
}
const guests = fn => locked(async () => {
  const all = await readAll(), p = { names: [], av: [], off: [], ...parse(all.players) };
  const out = await fn(p, all);
  if (!out.error) await redis('HSET', key(), 'players', JSON.stringify(p));
  return out;
});
function addGuest(p, name, want) {
  if (here(p).length >= MAX_PLAYERS || p.names.length >= SLOTS) return -1;
  const i = p.names.length; p.names.push(name); p.av.push(0); p.av[i] = face(p, want, i); return i;
}
const join = (token, { name, av }) => guests(async (p, all) => {
  name = tidyName(name); if (!name) return { error: 'Type your name first.' };
  const mine = here(p).find(i => all['s:' + i] === sha(token));
  const same = here(p).find(i => i !== mine && p.names[i].toLowerCase() === name.toLowerCase());
  if (same !== undefined && (mine !== undefined || all['s:' + same])) return { error: `Someone is already called ${name}. If that’s you, ask the host to tap your name, then “They’re on a new phone”. If not, add a letter or two.` };
  let i = mine ?? same;
  if (i === undefined) { i = addGuest(p, name, av); if (i < 0) return { error: `The party is full (${MAX_PLAYERS} players).` }; }
  p.names[i] = name; p.av[i] = face(p, av ?? p.av[i], i);
  await redis('HSET', key(), 's:' + i, sha(token));
  return { i, av:p.av[i] };
});
// side: the host plays for a whole team or a person; otherwise i is the player who tapped
const act = (i, m, side = false) => withWheel(w => { if (!w) return { error: 'The wheel hasn’t started.' }; if (!side) i = sideOf(w, i); if (!w.order.includes(i)) return { error: 'You’ll join in on the next phrase.' }; const error = move(w, i, m, Date.now()); return error ? { error } : { w }; });

// ---- Christmas Quiz. The right answer stays here until the question closes.
// a: the choices, right one first. They are shuffled each time a question is asked.
const QUESTIONS = [
  { t: 'Which reindeer has a glowing red nose?', a: ['Rudolph', 'Dasher', 'Comet', 'Blitzen'] },
  { t: 'What is Frosty the Snowman’s nose made of?', a: ['A button', 'A carrot', 'A candy cane', 'A cherry'] },
  { t: 'Which ballet has the Sugar Plum Fairy?', a: ['The Nutcracker', 'Swan Lake', 'Giselle', 'Coppélia'] },
  { t: 'What did my true love give me on the fifth day of Christmas?', a: ['Gold rings', 'French hens', 'Swans a-swimming', 'Lords a-leaping'] },
  { t: 'Where does the Grinch try to steal Christmas?', a: ['Whoville', 'Bedford Falls', 'Halloween Town', 'The North Pole'] },
  { t: 'In Home Alone, which city does Kevin’s family fly to?', a: ['Paris', 'London', 'Rome', 'Miami'] },
  { t: 'What language is “Feliz Navidad”?', a: ['Spanish', 'Italian', 'French', 'Portuguese'] },
  { t: 'How do you say Merry Christmas in Vietnamese?', a: ['Giáng Sinh vui vẻ', 'Chúc mừng năm mới', 'Chúc ngủ ngon', 'Cảm ơn'] },
];
// Built-in harder questions: medium, hard, very hard. Each is the question, the right answer, three wrong ones.
const LEVELS = [
  [ // medium
    ['In “A Christmas Carol”, what is Scrooge’s first name?', 'Ebenezer', 'Ezekiel', 'Elijah', 'Nathaniel'],
    ['What is the Grinch’s dog called?', 'Max', 'Rex', 'Buddy', 'Rusty'],
    ['Which reindeer’s name is the German word for thunder?', 'Donner', 'Blitzen', 'Vixen', 'Comet'],
    ['In “The Polar Express”, what gift does the boy ask Santa for?', 'A sleigh bell', 'A toy train', 'A snow globe', 'A pair of skates'],
    ['In “It’s a Wonderful Life”, what happens every time a bell rings?', 'An angel gets its wings', 'A wish comes true', 'It starts to snow', 'A star falls'],
    ['Who is the Pumpkin King in “The Nightmare Before Christmas”?', 'Jack Skellington', 'Oogie Boogie', 'Jack Frost', 'Victor Frankenstein'],
    ['Which Christmas plant with red leaves comes from Mexico?', 'Poinsettia', 'Holly', 'Amaryllis', 'Mistletoe'],
    ['What color are mistletoe berries?', 'White', 'Red', 'Black', 'Orange'],
    ['In “The Twelve Days of Christmas”, how many pipers are piping?', 'Eleven', 'Nine', 'Ten', 'Twelve'],
    ['In which country is KFC a famous Christmas dinner?', 'Japan', 'South Korea', 'Australia', 'The Philippines'],
    ['Which drink company’s ads helped make Santa’s red suit famous?', 'Coca-Cola', 'Pepsi', 'Dr Pepper', 'Canada Dry'],
    ['In “Elf”, which of these is one of the elves’ four main food groups?', 'Syrup', 'Gingerbread', 'Marshmallows', 'Chocolate'],
    ['In “The Muppet Christmas Carol”, who plays Bob Cratchit?', 'Kermit the Frog', 'Gonzo', 'Fozzie Bear', 'Rizzo the Rat'],
    ['In “Home Alone”, how old is Kevin?', '8', '6', '7', '10'],
    ['Which country sends London its Trafalgar Square tree each year?', 'Norway', 'Sweden', 'Finland', 'Canada'],
    ['What was the name of Scrooge’s dead business partner?', 'Jacob Marley', 'Bob Cratchit', 'Mr. Fezziwig', 'Tiny Tim'],
    ['In “A Christmas Story”, what does Ralphie want for Christmas?', 'A BB gun', 'A bicycle', 'A puppy', 'A train set'],
    ['Saint Nicholas was a bishop in what is now which country?', 'Turkey', 'Greece', 'Italy', 'The Netherlands'],
    ['Which tall, sweet Italian bread is eaten at Christmas?', 'Panettone', 'Stollen', 'Babka', 'Brioche'],
    ['In which month is Epiphany, when many remember the wise men?', 'January', 'December', 'February', 'March'],
  ], [ // hard
    ['In what year was “A Christmas Carol” first published?', '1843', '1823', '1867', '1901'],
    ['Which store first published the story of Rudolph?', 'Montgomery Ward', 'Sears', 'Macy’s', 'Woolworth’s'],
    ['Who wrote the music for “Silent Night”?', 'Franz Gruber', 'Joseph Mohr', 'Franz Schubert', 'Johann Strauss'],
    ['In “Elf”, which department store does Buddy work in?', 'Gimbels', 'Macy’s', 'Bloomingdale’s', 'Sears'],
    ['Whose feast day is December 26?', 'Saint Stephen', 'Saint John', 'Saint Nicholas', 'Saint Lucy'],
    ['According to Guinness, what is the best-selling single of all time?', '“White Christmas”', '“Last Christmas”', '“Jingle Bell Rock”', '“All I Want for Christmas Is You”'],
    ['In 1965, which song did astronauts play in space on a harmonica?', '“Jingle Bells”', '“Silent Night”', '“White Christmas”', '“Deck the Halls”'],
    ['How many Yule Lads visit children in Iceland?', '13', '7', '9', '12'],
    ['In Alpine folklore, which horned creature punishes naughty children?', 'Krampus', 'Belsnickel', 'Knecht Ruprecht', 'Jack Frost'],
    ['Who helped make Christmas trees popular in Britain?', 'Prince Albert', 'Charles Dickens', 'King George V', 'Oliver Cromwell'],
    ['In “It’s a Wonderful Life”, what is George Bailey’s hometown?', 'Bedford Falls', 'Cedar Falls', 'Mayberry', 'Stars Hollow'],
    ['What is the name of the skyscraper in “Die Hard”?', 'Nakatomi Plaza', 'Sears Tower', 'Stark Tower', 'Wayne Tower'],
    ['Which land did Good King Wenceslas rule?', 'Bohemia', 'Bavaria', 'Norway', 'Poland'],
    ['In what year did “A Charlie Brown Christmas” first air?', '1965', '1959', '1971', '1976'],
    ['What is the top prize in Spain’s big Christmas lottery called?', 'El Gordo', 'El Grande', 'El Niño', 'La Suerte'],
    ['In Italy, who brings children gifts on the eve of Epiphany?', 'La Befana', 'La Strega', 'La Nonna', 'Santa Lucia'],
    ['In the Philippines, what are star-shaped Christmas lanterns called?', 'Parol', 'Bibingka', 'Simbang Gabi', 'Noche Buena'],
    ['What does the “X” in “Xmas” stand for?', 'The Greek letter that starts “Christ”', 'The Roman number ten', 'A kiss', 'A cross on a map'],
    ['In which city did “The Nutcracker” ballet premiere?', 'Saint Petersburg', 'Moscow', 'Vienna', 'Paris'],
    ['Which Gospel tells the story of the wise men?', 'Matthew', 'Mark', 'Luke', 'John'],
  ], [ // very hard
    ['In “The Twelve Days of Christmas”, how many gifts are given in total?', '364', '78', '144', '365'],
    ['According to the Bible, how many wise men visited Jesus?', 'It doesn’t say', 'Two', 'Three', 'Twelve'],
    ['Who wrote “Jingle Bells”?', 'James Lord Pierpont', 'Stephen Foster', 'Irving Berlin', 'John Philip Sousa'],
    ['What was “Jingle Bells” first called?', '“One Horse Open Sleigh”', '“Sleigh Ride”', '“Dashing Through the Snow”', '“Winter Bells”'],
    ['Who designed the first commercial Christmas card, in 1843?', 'John Callcott Horsley', 'Henry Cole', 'George Cruikshank', 'John Leech'],
    ['Who is credited with inventing the Christmas cracker?', 'Tom Smith', 'Joseph Fry', 'John Cadbury', 'William Lever'],
    ['Who first put electric lights on a Christmas tree, in 1882?', 'Edward H. Johnson', 'Thomas Edison', 'Nikola Tesla', 'George Westinghouse'],
    ['In the 1823 printing of “A Visit from St. Nicholas”, what is Donner called?', 'Dunder', 'Donder', 'Dander', 'Thunder'],
    ['Which other name did Rudolph’s creator seriously consider?', 'Reginald', 'Randolph', 'Rupert', 'Ronald'],
    ['What is the gangster movie that Kevin watches in “Home Alone”?', '“Angels with Filthy Souls”', '“Angels with Dirty Faces”', '“Filthy Animals”', '“Keep the Change”'],
    ['In Sweden, what do many families watch at 3 p.m. on Christmas Eve?', 'Donald Duck cartoons', 'The Sound of Music', 'Mr. Bean', 'Tom and Jerry'],
    ['In Ukraine, which decoration on a Christmas tree brings good luck?', 'A spider web', 'A tiny shoe', 'A paper fish', 'A little key'],
    ['In Caracas, what is the traditional way to go to early Christmas Mass?', 'On roller skates', 'On bicycles', 'In horse carts', 'By canoe'],
    ['Which Apollo crew read from Genesis on Christmas Eve 1968?', 'Apollo 8', 'Apollo 7', 'Apollo 10', 'Apollo 11'],
    ['What was Christmas tinsel first made from?', 'Real silver', 'Aluminum foil', 'Spun glass', 'Dyed straw'],
    ['Who effectively banned Christmas in England in the 1600s?', 'The Puritans', 'The Romans', 'The Tudors', 'The Victorians'],
    ['Which instrument gives the Sugar Plum Fairy’s dance its bell-like sound?', 'Celesta', 'Glockenspiel', 'Harpsichord', 'Xylophone'],
    ['Which country has a Christmas Eve “book flood” of gifted books?', 'Iceland', 'Norway', 'Finland', 'Denmark'],
    ['In Mexico, what are the nine nights of Christmas processions called?', 'Las Posadas', 'Noche Buena', 'Los Reyes', 'Las Piñatas'],
    ['In what year was the British royal Christmas message first televised?', '1957', '1932', '1953', '1969'],
  ],
];
// two of each level in turn, so even a short game gets harder as it goes
export const BANK = Array.from({ length: Math.ceil(Math.max(...LEVELS.map(l => l.length)) / 2) }, (_, r) => LEVELS.flatMap((list, l) => list.slice(r * 2, r * 2 + 2).map(([t, ...a]) => ({ t, a, l: l + 1 })))).flat();
const READ_MS = 3500, GRACE = 700; // time to read before the answers show; slack for slow phones
const quizKey = (q, i) => `a:${q.id}:${q.num}:${i}`;
// level 0 is the mix: the family's own list first, then the built-in ones. 1 to 3 is one level of built-in ones only.
const askable = (all, level) => { const l = level ? BANK.filter(q => q.l === level) : [...(all.questions ? parse(all.questions) : QUESTIONS), ...BANK]; return l.filter((q, i) => l.findIndex(x => x.t === q.t) === i); };
// everything is worked out from the saved answers, so many people can answer at the same moment
function quizNow(all, now) {
  const q = parse(all['q:state']); if (!q) return null;
  const p = { names: [], off: [], ...parse(all.players) }, wait = here(p).filter(i => q.who.includes(i)), picks = {}, tally = {};
  for (const i of here(p)) { const a = parse(all[quizKey(q, i)]); if (a) picks[i] = a.c; }
  const open = !q.shut && now < q.at + q.sec * 1000 + GRACE && !(wait.length && wait.every(i => i in picks));
  for (const [k, v] of Object.entries(all)) {
    const [a, id, n, i] = k.split(':'); if (a !== 'a' || id !== q.id || (open && +n === q.num)) continue;
    const x = parse(v); if (x.c === q.keys[n - 1]) { tally[i] ??= { n: 0, ms: 0 }; tally[i].n++; tally[i].ms += x.ms; }
  }
  const more = askable(all, q.lv).filter(x => !q.used.includes(x.t)).length;
  return { id: q.id, num: q.num, total: q.num + more, more, lv: q.lv || 0, l: q.l, sec: q.sec, at: q.at, t: q.t, a: q.a, open, picked: Object.keys(picks).map(Number), tally, ...(open ? {} : { right: q.keys[q.num - 1], picks }) };
}
async function answer(i, m) {
  const all = await readAll(), now = Date.now(), q = quizNow(all, now);
  if (!q || q.id !== m.id || q.num !== m.num || !q.open) return { error: 'Too late, that question is closed.' };
  if (now < q.at - 300) return { error: 'Wait for the answers to show.' };
  if (!Number.isInteger(m.c) || !(m.c in q.a)) return { error: 'Pick one of the answers.' };
  if (!here({ names: [], off: [], ...parse(all.players) }).includes(i)) return { error: 'That player isn’t on the list.' };
  // the first answer counts
  await redis('HSETNX', key(), quizKey(q, i), JSON.stringify({ c: m.c, ms: Math.max(0, now - q.at) }));
  return {};
}
const runQuiz = m => locked(async () => {
  const all = await readAll(), now = Date.now(), old = parse(all['q:state']), view = quizNow(all, now), same = old && old.id === m.id;
  if (m.shut) { if (same && old.num === m.num && view.open) await redis('HSET', key(), 'q:state', JSON.stringify({ ...old, shut: 1 })); return {}; }
  if (typeof m.id !== 'string' || !m.id) return { error: 'Bad quiz data' };
  if (same && old.num !== m.num) return {}; // a second tap on Next
  if (same && view.open) return { error: 'This question is still open.' };
  const who = here({ names: [], off: [], ...parse(all.players) }), used = same ? old.used : [], lv = [0, 1, 2, 3].includes(m.level) ? m.level : (same && old.lv) || 0, x = askable(all, lv).find(q => !used.includes(q.t));
  if (!who.length) return { error: 'Add players first.' };
  if (!x) return { error: 'No questions left. Add one first.' };
  if (!same) { const stale = Object.keys(all).filter(k => k.startsWith('a:')); if (stale.length) await redis('HDEL', key(), ...stale); }
  const a = [...x.a]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  await redis('HSET', key(), 'q:state', JSON.stringify({ id: m.id, num: used.length + 1, sec: Math.min(120, Math.max(10, +m.sec || 20)), at: now + READ_MS, who, t: x.t, a, l: x.l, lv, used: [...used, x.t], keys: [...(same ? old.keys : []), a.indexOf(x.a[0])] }));
  return {};
});
const line = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
function cleanQuestions(l) {
  return l.slice(0, 200).map(q => ({ t: line(q?.t, 120), a: (Array.isArray(q?.a) ? q.a : []).map(x => line(x, 40)).filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 4) })).filter(q => q.t && q.a.length > 1);
}

// ---- the game nights: a name and a date each. Every screen follows the one that is open.
const MAX_EVENTS = 40;
const listEvents = all => { const l = Object.entries(all).filter(([k]) => k.startsWith('e:')).map(([k, v]) => ({ id: k.slice(2), ...parse(v) })); return l.length ? l : [{ id: FIRST, n: 'Christmas Game Night', d: '' }]; };
const readEvents = async () => { const all = pairs(await redis('HGETALL', EVENTS)); return { now: all.now || FIRST, list: listEvents(all) }; };
// the list and the open game night together, in one command
const READ = `local m = redis.call('HGETALL', KEYS[1]) local id = '${FIRST}'
for i = 1, #m, 2 do if m[i] == 'now' then id = m[i + 1] end end
return { id, m, redis.call('HGETALL', id == '${FIRST}' and ARGV[1] or ARGV[1] .. ':e:' .. id) }`;
async function readOpen() { const [e, m, all] = await redis('EVAL', READ, '1', EVENTS, ROOT); return { e, events: listEvents(pairs(m)), all: pairs(all) }; }
// A big party's phones all ask at once, so requests that arrive together share one read of the database.
// A screen that has just changed something asks for a fresh one, and any change made here drops the shared copy.
const SHARE_MS = 500; // shorter than the quickest a screen asks (900 ms), so a screen never goes back in time
let shared = null;
function readShared(fresh) {
  if (fresh || !shared || Date.now() - shared.at >= SHARE_MS) {
    const mine = (shared = { at: Date.now(), read: readOpen() });
    mine.read.catch(() => { if (shared === mine) shared = null; });
  }
  return shared.read;
}
const goodDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
async function copySetup(from, to) {
  const keep = ['setup', 'phrases', 'questions', 'translations'], had = await redis('HMGET', keyOf(from), ...keep), copy = keep.flatMap((k, i) => (had[i] ? [k, had[i]] : []));
  if (copy.length) await redis('HSET', keyOf(to), ...copy);
}
async function changeEvent(m, { now, list }) {
  const save = ({ id, n, d }) => redis('HSET', EVENTS, 'e:' + id, JSON.stringify({ n, d }));
  if (m.save) {
    const n = String(m.save.n || '').replace(/\s+/g, ' ').trim().slice(0, 32), d = String(m.save.d || ''), id = m.save.id;
    if (!n) return { error: 'Give it a name first.' };
    if (!goodDate(d)) return { error: 'Pick a date first.' };
    if (id) { if (!list.some(x => x.id === id)) return { error: 'That game night was deleted.' }; await save({ id, n, d }); return { id }; }
    if (list.length >= MAX_EVENTS) return { error: 'That’s a lot of game nights. Delete an old one first.' };
    const made = randomBytes(5).toString('hex');
    // start with the open night's game list, wheel phrases and quiz questions, but no players or scores
    await copySetup(now, made);
    if (list.length === 1) await save(list[0]); // the first one is only written down once there is a second
    await save({ id: made, n, d });
    return { id: made };
  }
  const id = m.open || m.drop;
  if (!list.some(x => x.id === id)) return { error: 'That game night was deleted.' };
  if (m.open) { await redis('HSET', EVENTS, 'now', id); return { id }; }
  if (id === now) {
    // the open one can go too: every screen moves to the next date, or the last one that passed
    const rest = list.filter(x => x.id !== id), today = new Date(Date.now() - 12 * 36e5).toISOString().slice(0, 10), key = x => x.d || '9999';
    const ahead = rest.filter(x => key(x) >= today).sort((a, b) => key(a).localeCompare(key(b)))[0], next = ahead || rest.sort((a, b) => b.d.localeCompare(a.d))[0];
    let to = next?.id;
    if (!to) { // it was the only one, so leave an empty one with the same games and questions
      to = randomBytes(5).toString('hex'); await copySetup(id, to);
      await save({ id: to, n: 'Christmas Game Night', d: '' });
    }
    await redis('HSET', EVENTS, 'now', to);
  }
  await redis('HDEL', EVENTS, 'e:' + id); await redis('DEL', keyOf(id));
  return { id };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const no = (code, error) => res.status(code).json({ error }), ok = (more = {}) => res.status(200).json({ ok: true, ...more });
  const reply = r => (r.error ? no(409, r.error) : ok({ wheel: r.wheel, dice: r.dice, now: Date.now() }));
  if (!PAIRS.length) return no(503, 'Setup: connect the Upstash database in Vercel, then redeploy.');
  try {
    if (req.method === 'GET') {
      const asked = new URL(req.url, 'http://x').searchParams;
      const { e, events, all } = await readShared(asked.has('fresh')), docs = {}, plays = {}, seats = [];
      const on = parse(all.live), live = on?.g + ':';
      for (const [k, v] of Object.entries(all)) {
        if (IDS.has(k) && k !== 'wheel') docs[k] = parse(v);
        else if (k === 'd:wheel') docs.wheel = parse(v);
        else if (k.startsWith('s:')) seats.push(+k.slice(2));
        else if (k.startsWith('p:' + live)) plays[k.slice(2)] = parse(v);
      }
      // the TV says it is there as it reads, so the host can see it is connected
      let tv = Date.now() - (+all.tvseen || 0) < 45000;
      if (req.headers['x-screen'] === 'tv') { tv = true; if (Date.now() - (+all.tvseen || 0) > 20000) await redis('HSET', keyOf(e), 'tvseen', Date.now()).catch(() => {}); }
      const reader=req.headers['x-player-token'];
      const me=typeof reader==='string' && reader.length>=16 ? seats.find(i=>all['s:'+i]===sha(reader)) : undefined;
      const last = parse(all.dice), dice = on?.step !== 'dice' ? null : last?.g === on.g && last.r === parse(all[on.g])?.r ? last : { n: 0 };
      const data = { site: SITE, e, events, docs, plays, seats, me:me??-1, tv, dice, wheel: live === 'wheel:' ? shown(parse(all.wheel)) : null, quiz: live === 'quiz:' ? quizNow(all, Date.now()) : null }, h = sha(JSON.stringify(data)).slice(0, 12);
      const had = asked.get('h');
      return res.status(200).json(had === h ? { now: Date.now(), h, same: 1 } : { now: Date.now(), h, ...data });
    }
    if (req.method !== 'POST') return no(405, 'Not allowed');
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    // a change goes to the game night that screen was showing, even if another one was just opened
    const nights = await readEvents(), id = body.e ?? nights.now;
    if (!body.event && !body.check && !nights.list.some(x => x.id === id)) return no(409, 'That game night was deleted.');
    try { return await night.run(keyOf(id), () => write(req, body, nights, { no, ok, reply })); } finally { shared = null; }
  } catch (e) {
    console.error(e.message);
    if (e instanceof Setup) return no(503, e.message);
    return no(502, 'The database didn’t answer. Trying again.');
  }
}
async function write(req, body, nights, { no, ok, reply }) {

  if (body.player) {
    const { i, token, play, wheel, quiz, join: j } = body.player;
    if (j && typeof token === 'string' && token.length >= 16 && token.length <= 80) { const r = await join(token, j); return r.error ? no(409, r.error) : ok(r); }
    if (!Number.isInteger(i) || i < 0 || i >= SLOTS || typeof token !== 'string' || token.length < 16 || token.length > 80) return no(400, 'Bad player');
    const seat = 's:' + i;
    if ((await redis('HGET', key(), seat)) !== sha(token)) return no(403, 'You were signed out. Join again.');
    if (wheel) return reply(await act(i, wheel));
    if (quiz) return reply(await answer(i, quiz));
    if (body.player.roll) return reply(await rollDice(i));
    const { g, r } = play || {};
    if (!GAMES.has(g) || g==='wheel' || HOST_SCORED.has(g))return no(400,'Bad score data');
    return locked(async()=>{
      const [game,live,players,setup]=await get(g,'live','players','setup');
      if(!players || !here(players).includes(i) || await redis('HGET',key(),seat)!==sha(token))return no(403,'Join again.');
      if(!game || !live || live.g!==g || game.done || game.r!==r)return no(409,'That game is closed.');
      const row=rowOf(g,game,i),v=validateScore(g,play.v,live.roundLen||live.clk?.len||setup?.len?.[g]||300);
      if(!row||!v)return no(400,'Enter a valid score for this game.');
      if((g==='snowman'||g==='wrap') && live.solo && live.solo!==row)return no(409,'It is not your turn yet.');
      if(!canSubmit(g,live,Date.now(),v))return no(409,'Wait until the host opens score entry.');
      const f='p:'+g+':'+r+':'+row, [old]=await get(f), back=game.back?.[row]||0;
      // whoever sent a score can correct it, until the host approves it or types over it
      const seen=game.v?.[row], mine=old&&old.by===i&&old.back===back, open=!seen||(game.got?.[row]===sig(seen)+back&&game.ok?.[row]!==sig(seen));
      if(((old&&old.back===back)||seen)&&!(mine&&open))return no(409,'Ask the host to send the score back.');
      await redis('HSET',key(),f,JSON.stringify({v,by:i,back}));
      return ok();
    });
  }
  // any screen may report that a turn ran out; it only counts when the time is really up
  if (body.late !== undefined) return reply(await withWheel(w => {
    const now = Date.now();
    if (!w || w.n !== body.late || !w.deadline || now < w.deadline + 800) return {};
    w.msg = { k: 'time', i: w.order[w.turn] }; w.settle = now; nextTurn(w, now); return { w };
  }));

  if (!PIN) return no(503, 'Setup: add HOST_PIN in Vercel, then redeploy.');
  const ip = String(req.headers['x-forwarded-for'] || 'local').split(',')[0].trim();
  const wrongKey = `${ROOT}:wrong:${ip}`;
  if (Number(await redis('GET', wrongKey)) >= MAX_WRONG) return no(429, 'Too many wrong PINs. Try again in 5 minutes.');
  if (!same(decode(req.headers['x-pin']), PIN)) {
    if ((await redis('INCR', wrongKey)) === 1) await redis('EXPIRE', wrongKey, 300);
    return no(401, 'That PIN isn’t right.');
  }
  if (body.check) return ok();
  if (body.roll) return reply(await rollDice(-1));
  if (body.event) { const r = await changeEvent(body.event, nights); return r.error ? no(409, r.error) : ok(r); }
  if (body.guest) {
    const g = body.guest, r = await guests(async (p, all) => {
      if (g.add) { const n = tidyName(g.add); if (!n) return { error: 'Type a name first.' }; if (here(p).some(i => p.names[i].toLowerCase() === n.toLowerCase())) return { error: `${n} is already on the list.` }; const i = addGuest(p, n); return i < 0 ? { error: `The party is full (${MAX_PLAYERS} players).` } : { i }; }
      if (!Number.isInteger(g.i) || !(g.i in p.names)) return { error: 'That player isn’t on the list.' };
      if (g.name !== undefined) { const n = tidyName(g.name); if (!n) return { error: 'Type a name first.' }; if (here(p).some(i=>i!==g.i && p.names[i].toLowerCase()===n.toLowerCase())) return { error: 'That name is already in use.' };
        p.names[g.i] = n;
      }
      if (g.remove && parse(all.live)?.g === 'wheel' && parse(all.live)?.step === 'play') {
        const w = parse(all.wheel);
        let side = w ? sideOf(w, g.i) : -1;
        if (w?.teams && side >= 0) { // the rest of the team plays on
          w.teams[side] = w.teams[side].filter(i => i !== g.i);
          if (w.teams[side].length) { side = -1; w.n++; await redis('HSET', key(), 'wheel', JSON.stringify(w)); }
        }
        if (w && w.phase !== 'solved' && w.order.includes(side) && !w.out.includes(side)) {
          w.out.push(side);
          if (w.order[w.turn] === side) nextTurn(w, Date.now(), Math.max(Date.now(), w.settle || 0));
          w.n++;
          await redis('HSET', key(), 'wheel', JSON.stringify(w));
        }
      }
      if (g.remove) { if (!p.off.includes(g.i)) p.off.push(g.i); await redis('HDEL', key(), 's:' + g.i); }
      if (g.restore) { p.off = p.off.filter(i => i !== g.i); p.av[g.i] = face(p, p.av[g.i], g.i); }
      if (g.free) await redis('HDEL', key(), 's:' + g.i);
      return { i: g.i };
    });
    return r.error ? no(409, r.error) : ok(r);
  }
  if (body.reset) { // scores only, or everyone too; phrases, questions and the game list stay
    const old = Object.keys(await readAll()).filter(k => !['phrases', 'questions', 'setup','marquee','translations'].includes(k) && (body.reset === 'all' || !(k === 'players' || k.startsWith('s:'))));
    if (old.length) await redis('HDEL', key(), ...old);
    return ok();
  }
  if(body.id==='marquee'){
    const title=body.data?.title;
    if(typeof title!=='string'||title.length>48)return no(400,'Use up to 48 characters.');
    await redis('HSET',key(),'marquee',JSON.stringify({title:title.trim().replace(/\s+/g,' ')}));
    return ok();
  }
  if(body.translations){
    if(body.translations!==true){
      const list=body.translations;
      if(!Array.isArray(list)||!list.length||list.length>MAX_PHRASES||!list.every(p=>[p?.vi,p?.en].every(t=>typeof t==='string'&&t.trim()&&t.length<=60)))return no(400,'Fill in both sides of every phrase.');
      await redis('HSET',key(),'translations',JSON.stringify(list.map(p=>({vi:p.vi.trim(),en:p.en.trim()}))));
    }
    return ok({translations:(await get('translations'))[0]||[
      {vi:'đầu ngu',en:'Stupid head / idiot'},
      {vi:'Giáng sinh vui vẻ',en:'Merry Christmas'},
      {vi:'Ông già Noel',en:'Santa Claus'},
      {vi:'Cây thông Noel',en:'Christmas tree'},
      {vi:'Người tuyết',en:'Snowman'}
    ]});
  }
  if (body.phrases) {
    if (Array.isArray(body.phrases)) {
      const list = body.phrases.slice(0, 60).map(p => ({ t: String(p?.t || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60), h: String(p?.h || '').trim().slice(0, 30) })).filter(p => [...p.t].some(isLetter));
      await redis('HSET', key(), 'phrases', JSON.stringify(list));
    }
    return ok({ phrases: (await get('phrases'))[0] || PHRASES });
  }
  if (body.questions) {
    if (Array.isArray(body.questions)) await redis('HSET', key(), 'questions', JSON.stringify(cleanQuestions(body.questions)));
    return ok({ questions: (await get('questions'))[0] || QUESTIONS });
  }
  if (body.quiz) return reply(await (Number.isInteger(body.quiz.for) ? answer(body.quiz.for, body.quiz) : runQuiz(body.quiz)));
  if (body.wheel) {
    const m = body.wheel;
    if (Number.isInteger(m.for)) return reply(await act(m.for, m, true)); // the host plays for someone without a phone
    return reply(await withWheel((w, list) => {
      const now = Date.now();
      if (m.next) {
        const fresh = !w || w.id !== m.id, seenIds = new Set(), real = l => (Array.isArray(l) ? l : []).filter(i => Number.isInteger(i) && i >= 0 && i < SLOTS && !seenIds.has(i) && seenIds.add(i));
        const teams = Array.isArray(m.teams) ? m.teams.slice(0, 4).map(real) : null;
        if (!fresh && (teams?.length || 0) !== (w.teams?.length || 0)) return { error: 'The teams changed. Start the wheel again.' };
        const order = teams ? teams.flatMap((t, i) => (t.length ? [i] : [])) : real(m.order);
        const used = fresh ? [] : w.used, p = list.find(p => !used.includes(p.t));
        if (!fresh && w.phase !== 'solved') return { error: 'Finish this phrase first.' };
        if (!order.length) return { error: 'Add players first.' };
        if (!p) return { error: 'No phrases left. Add one first.' };
        const sec = Math.min(120, Math.max(10, +m.sec || 30)), turn = used.length % order.length;
        return { w: { n: 0, id: m.id, sec, order, turn, out: [], money: fresh ? {} : w.money, round: {}, phrase: p.t, hint: p.h, used: [...used, p.t], num: used.length + 1, ...(teams ? { teams } : {}), letters: '', phase: 'spin', value: 0, spin: fresh ? null : { ...w.spin, at: 0 }, settle: now, deadline: now + (sec + 5) * 1000, msg: { k: 'new' } } };
      }
      if (!w) return { error: 'The wheel hasn’t started.' };
      if (m.skip && w.phase !== 'solved') { w.msg = { k: 'skip', i: w.order[w.turn] }; w.settle = now; nextTurn(w, now); }
      if (m.reveal && w.phase !== 'solved') endPhrase(w, now, { k: 'none' });
      return { w };
    }));
  }
  const text = JSON.stringify(body.data);
  if (!IDS.has(body.id) || body.id === 'players' || typeof body.data !== 'object' || !body.data || text.length > 20000) return no(400, 'Bad score data');
  await locked(()=>redis('HSET', key(), body.id === 'wheel' ? 'd:wheel' : body.id, text));
  return ok();
}
