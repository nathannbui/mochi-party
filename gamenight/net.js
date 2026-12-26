// Shared score client. Polls never overlap; writes invalidate earlier snapshots.
{
  const API = '/api/state', PK = 'gamenight-pin';
  let pin = ''; try { pin = localStorage.getItem(PK) || ''; } catch {}
  let writes = 0, inflight = 0, seen = 0, refresh = () => {}; // seen: how many of our own changes the last answer covered
  const net = (window.net = { host: !!pin, error: '', onchange() {}, onlogout() {}, onplays() {}, plays: {}, seats: [], me: null, quiz: null, dice: null, e: undefined, events: [], wheel: null, off: 0, tv: false, screen: '', link: location.origin, login, logout });
  const setError = e => { if (net.error !== e) { net.error = e; net.onchange(); } };
  async function post(body, p) {
    writes++; inflight++;
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-pin': encodeURIComponent(p) }, body: JSON.stringify({ e: net.e, ...body }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error || 'Couldn’t reach the scoreboard.'), { status: r.status });
      if (j.wheel) { net.wheel = j.wheel; if (j.now) net.off = j.now - Date.now(); net.onplays(); }
      if (j.dice) { net.dice = j.dice; if (j.now) net.off = j.now - Date.now(); net.onplays(); }
      return j;
    } finally { writes++; inflight--; refresh(); }
  }
  let token = ''; try { token = localStorage.getItem('gamenight-token') || ''; } catch {}
  if (!token) { token = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem('gamenight-token', token); } catch {} }
  net.player = (i, what) => post({ player: { i, token, ...what } }, '');
  net.late = n => post({ late: n }, '');
  net.hostWheel = m => post({ wheel: m }, pin);
  net.translations = list => post({translations:list||true},pin).then(j=>j.translations);
  net.phrases = list => post({ phrases: list || true }, pin).then(j => j.phrases);
  net.hostQuiz = m => post({ quiz: m }, pin);
  net.hostRoll = () => post({ roll: 1 }, pin);
  net.questions = list => post({ questions: list || true }, pin).then(j => j.questions);
  net.join = (name, av) => post({ player: { token, join: { name, av } } }, '');
  net.guest = g => post({ guest: g }, pin);
  net.event = m => post({ event: m }, pin).then(j => j.id);
  net.reset = all => post({ reset: all ? 'all' : 'scores' }, pin);
  async function login(p) { await post({ check: true }, p); pin = p; net.host = true; try { localStorage.setItem(PK, p); } catch {} }
  function logout() { pin = ''; net.host = false; try { localStorage.removeItem(PK); } catch {} }
  const db = {
    doc: path => ({ async set(data) {
      try { await post({ id: path.split('/')[1], data }, pin); setError(''); }
      catch (e) { if (e.status === 401) { logout(); net.onlogout(); } setError(e.message); throw e; }
    } }),
    collection: () => ({ onSnapshot(cb) {
      let last = '', timer, had = null, polling = false, queued = false;
      async function poll() {
        if (polling) { queued = true; return; }
        clearTimeout(timer); polling = true;
        const at = writes, sent = Date.now();
        try {
          if (document.hidden && had) return;
          // after our own change, ask the server to read the database again rather than share a recent copy
          const q = [had && 'h=' + had.h, writes !== seen && 'fresh=1'].filter(Boolean).join('&');
          const r = await fetch(API + (q ? '?' + q : ''), { cache: 'no-store', headers:{'x-player-token':token, ...(net.screen === 'tv' ? { 'x-screen': 'tv' } : {})} });
          let j = await r.json().catch(() => ({}));
          if (j.same && had) j = { ...had, now: j.now };
          if (!r.ok || !j.docs) throw new Error(j.error || 'Can’t reach the scoreboard. Trying again…');
          setError(''); net.off = j.now - (sent + Date.now()) / 2;
          if (j.site) net.link = 'https://' + j.site;
          if (at !== writes || inflight) { had = null; queued = true; return; }
          seen = at; had = j; net.e = j.e; net.events = j.events || [];
          // Update the complete snapshot before notifying either subscriber.
          net.plays = j.plays || {}; net.seats = j.seats || []; net.tv = !!j.tv; net.me=Number.isInteger(j.me)?j.me:null;
          net.wheel = j.wheel || null; net.quiz = j.quiz || null; net.dice = j.dice || null;
          const text = JSON.stringify([j.e, j.events, j.docs]);
          if (text !== last || !last) { last = text; cb({ metadata: { fromCache: false }, docs: Object.entries(j.docs).map(([id, d]) => ({ id, data: () => d })) }); }
          net.onplays();
        } catch (e) { setError(e instanceof TypeError ? 'Connection lost. Reconnecting…' : e.message); }
        finally {
          polling = false; clearTimeout(timer);
          const soon = queued; queued = false;
          timer = setTimeout(poll, soon ? 60 : net.wheel || net.quiz || net.dice ? 900 : 1500);
        }
      }
      refresh = net.refresh = () => { clearTimeout(timer); timer = setTimeout(poll, 40); };
      document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
      poll();
    } }),
  };
  window.claude = { use: async n => (n === 'db' ? db : null) };
}
