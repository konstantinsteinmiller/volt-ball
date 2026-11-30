// playlog.js — a tester's session on record (open the game with ?playlog=1). Kept on the device only; nothing is sent
// anywhere. It answers what a script cannot: where a person dies, how long a stage holds them, where they give up.
// A small "log" button (or F9) downloads it as JSON.

const KEY = 'volt_playlog';
const MAX = 2000;

export const playlogOn = (search) => new URLSearchParams(search || '').get('playlog') === '1';

export const createPlaylog = (store = globalThis.localStorage, now = () => Date.now()) => {
  let events = [];
  try { events = JSON.parse(store?.getItem(KEY) || '[]'); } catch { events = []; }
  const save = () => { try { store?.setItem(KEY, JSON.stringify(events)); } catch { /* storage full or blocked: keep in memory */ } };
  const t0 = now();
  const add = (type, data = {}) => {
    events.push({ type, at: Math.round((now() - t0) / 1000), session: t0, ...data });
    if (events.length > MAX) events.splice(0, events.length - MAX);
    save();
  };
  add('session', { w: globalThis.innerWidth, h: globalThis.innerHeight, touch: !!globalThis.matchMedia?.('(pointer: coarse)').matches });
  return {
    add,
    get events() { return events; },
    clear() { events = []; save(); },
    /** Per stage: how often entered, cleared and died, and seconds spent — the quit points at a glance. */
    summary() {
      const out = {};
      for (const e of events) {
        if (e.stage == null) continue;
        const s = (out[e.stage] ||= { entered: 0, cleared: 0, deaths: 0, seconds: 0, quitHere: 0 });
        if (e.type === 'stage') s.entered++;
        if (e.type === 'clear') { s.cleared++; s.seconds += e.time || 0; }
        if (e.type === 'death') s.deaths++;
        if (e.type === 'quit') s.quitHere++;
      }
      return out;
    }
  };
};

/** Hook a log onto the running engine, with the download button. Dev / tester tool: no translated UI. */
export const attachPlaylog = (game) => {
  const log = createPlaylog();
  const stage = () => (game.prism_state.currentLevel | 0) + 1;
  const wrap = (name, before) => { const f = game[name].bind(game); game[name] = (...a) => { before(...a); return f(...a); }; };
  wrap('loadLevel', (i) => log.add('stage', { stage: (i | 0) + 1 }));
  wrap('_die', () => { if (game.phase === 'playing') log.add('death', { stage: stage(), x: Math.round(game.player.x), time: Math.round(game.time), boss: game.world.boss ? game.world.boss.armor : undefined, aboard: !!game.player.ride }); });
  wrap('_win', () => { if (game.phase === 'playing') log.add('clear', { stage: stage(), time: Math.round(game.time), volt: Math.round(game.player.volt), hits: game.stats.hits }); });
  const quit = () => log.add('quit', { stage: stage(), x: Math.round(game.player.x), time: Math.round(game.time) });
  addEventListener('pagehide', quit);
  const download = () => {
    const blob = new Blob([JSON.stringify({ summary: log.summary(), events: log.events }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `volt-playlog-${Date.now()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  addEventListener('keydown', (e) => { if (e.code === 'F9') { e.preventDefault(); download(); } });
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = 'log ⬇';
  b.style.cssText = 'position:fixed;left:6px;top:50%;z-index:2000;min-width:44px;min-height:44px;opacity:.55;font:12px system-ui;background:#10182a;color:#f4ecd6;border:1px solid #2f4270;border-radius:8px';
  b.addEventListener('click', download);
  document.body.appendChild(b);
  return log;
};
