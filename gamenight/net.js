// Talks to /api/state: everyone polls for scores, and the host saves with the PIN.
{
  const API = '/api/state', PK = 'gamenight-pin';
  let pin = ''; try { pin = localStorage.getItem(PK) || ''; } catch {}
  let writes = 0, inflight = 0;
  const net = (window.net = { host: !!pin, error: '', onchange() {}, onlogout() {}, onplays() {}, plays: {}, seats: [], wheel: null, quiz: null, e: undefined, events: [], off: 0, link: location.origin, login, logout });
  const setError = e => { if (net.error !== e) { net.error = e; net.onchange(); } };
  async function post(body, p) {
    writes++; // a refresh already on its way is now out of date
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-pin': encodeURIComponent(p) }, body: JSON.stringify({ e: net.e, ...body }) });
    const j = await r.json().catch(() => ({}));
    writes++;
    if (!r.ok) throw Object.assign(new Error(j.error || 'Couldn’t reach the scoreboard.'), { status: r.status });
    if (j.wheel) { net.wheel = j.wheel; if (j.now) net.off = j.now - Date.now(); net.onplays(); }
    return j;
  }
  // each phone gets its own secret, so nobody else can send scores under that name
  let token = ''; try { token = localStorage.getItem('gamenight-token') || ''; } catch {}
  if (!token) { token = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem('gamenight-token', token); } catch {} }
  net.player = (i, what) => post({ player: { i, token, ...what } }, '');
  net.late = n => post({ late: n }, '');
  net.hostWheel = m => post({ wheel: m }, pin);
  net.phrases = list => post({ phrases: list || true }, pin).then(j => j.phrases);
  net.hostQuiz = m => post({ quiz: m }, pin);
  net.questions = list => post({ questions: list || true }, pin).then(j => j.questions);
  net.join = (name, av) => post({ player: { token, join: { name, av } } }, '').then(j => j.i);
  net.guest = g => post({ guest: g }, pin).then(j => j.i);
  net.event = m => post({ event: m }, pin).then(j => j.id);
  net.reset = all => post({ reset: all ? 'all' : 'scores' }, pin);
  async function login(p) { await post({ check: true }, p); pin = p; net.host = true; try { localStorage.setItem(PK, p); } catch {} }
  function logout() { pin = ''; net.host = false; try { localStorage.removeItem(PK); } catch {} }
  const db = {
    doc: path => ({ async set(data) {
      inflight++; writes++;
      try { await post({ id: path.split('/')[1], data }, pin); setError(''); }
      catch (e) { if (e.status === 401) { logout(); net.onlogout(); } setError(e.message); throw e; }
      finally { inflight--; writes++; }
    } }),
    collection: () => ({ onSnapshot(cb) {
      let last = '', timer, had = null;
      async function poll() {
        clearTimeout(timer);
        const at = writes, sent = Date.now();
        if (!document.hidden || !last) try {
          const r = await fetch(API + (had ? '?h=' + had.h : ''), { cache: 'no-store' });
          let j = await r.json().catch(() => ({}));
          if (j.same && had) j = { ...had, now: j.now }; else if (j.docs) had = j;
          if (!r.ok || !j.docs) throw new Error(j.error || 'Can’t reach the scoreboard. Trying again…');
          setError('');
          const text = JSON.stringify([j.e, j.events, j.docs]);
          net.off = j.now - (sent + Date.now()) / 2;
          if (j.site) net.link = 'https://' + j.site;
          // skip an answer that was already on its way when a score was saved
          if (at === writes && !inflight) { if (text !== last || !last) { last = text; if (j.e !== net.e) { net.e = j.e; net.plays = {}; net.seats = []; net.wheel = null; net.quiz = null; } net.events = j.events || []; cb({ metadata: { fromCache: false }, docs: Object.entries(j.docs).map(([id, d]) => ({ id, data: () => d })) }); } }
          else last = 'stale';
          if (last !== 'stale') { net.plays = j.plays || {}; net.seats = j.seats || []; net.quiz = j.quiz || null; if (!j.wheel || !net.wheel || j.wheel.id !== net.wheel.id || j.wheel.n >= net.wheel.n) net.wheel = j.wheel; net.onplays(); }
        } catch (e) { setError(e instanceof TypeError ? 'No internet. Trying again…' : e.message); }
        clearTimeout(timer); timer = setTimeout(poll, net.wheel || net.quiz ? 900 : 1500);
      }
      net.refresh = () => poll();
      document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
      poll();
    } }),
  };
  window.claude = { use: async n => (n === 'db' ? db : null) };
}
