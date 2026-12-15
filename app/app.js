// sorsi · app
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm';
import { SUPABASE_URL, SUPABASE_KEY, VAPID_PUBLIC_KEY } from './config.js';
import { level, computeBadges, wrapData, nightOf } from './badges.js';

const configured = !SUPABASE_URL.includes('XXXX') && !SUPABASE_KEY.startsWith('INCOLLA');
const sb = configured ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

// ---------- dati fissi ----------
const ICON = {
  birra: 'M8 9h13v16a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2zM21 12h3a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3M8 13h13M12 17v6M16 17v6',
  vino: 'M10 5h12c0 7-2 11-6 11s-6-4-6-11zM16 16v10M11 27h10M10.5 10h11',
  pirlo: 'M9 7h14c1 8-2 12-7 12s-8-4-7-12zM16 19v7M11 27h10M10 12h12M20 4.5a3 3 0 0 1 4.5 2.5',
  digestivo: 'M12 7h8c0 6-1.5 9-4 9s-4-3-4-9zM16 16v8M12.5 26h7M12.3 10.5h7.4',
  spirito: 'M8 9h16l-2 17H10zM12 15h4v4h-4zM17 18h3v3h-3zM9 13h14',
  shot: 'M10 10h12l-2 16h-8zM11 16h10',
  camparino: 'M14 4h4l4 22a1 1 0 0 1-1 1H11a1 1 0 0 1-1-1zM12.4 16h7.2',
  drink: 'M6 7h20L16 18zM16 18v8M11 27h10M22 4l-3 6M9.5 10.5h13',
  acqua: 'M10 6h12l-2 21h-8zM10.6 13c2 1.2 3.6-1 5.4 0s3.4 1.2 5.4 0',
  other: 'M10 6h12l-2 20h-8zM10.5 12h11',
};
const COL = { birra: '#f5c542', vino: '#c77dff', pirlo: '#ff8a3d', digestivo: '#c8935a', spirito: '#e7a95b', shot: '#7fe9dc', camparino: '#ff5a5f', drink: '#ff7ab0', acqua: '#7cc4ff', other: '#cfc6bb' };
const GLYPH = {
  Inizi: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  Compagnia: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .8 3 2.8 3 6',
  Classifica: 'M4 8l4 4 4-7 4 7 4-4-2 11H6z',
  Abitudini: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  Pause: 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7',
  auto: 'M3 13l2-5h14l2 5v5H3zM7 18v2M17 18v2M6.5 14.5h1M16.5 14.5h1',
  acqua: 'M12 3c3 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 3-6.5 6-11z',
  Feste: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  pin: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
};
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const MESI_L = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const GIORNI = ['la domenica', 'il lunedì', 'il martedì', 'il mercoledì', 'il giovedì', 'il venerdì', 'il sabato'];
const MI = ['G', 'F', 'M', 'A', 'M', 'G', 'L', 'A', 'S', 'O', 'N', 'D'];
const BAND = { pranzo: 'da pranzo lungo', aperitivo: 'da aperitivo', dopocena: 'da dopocena', notte: 'da ore piccole', giorno: 'da pomeriggio' };
const CATS = ['Bevande', 'Inizi', 'Compagnia', 'Classifica', 'Abitudini', 'Pause', 'Feste'];
const QKEY = 'sorsi-queue';

// ---------- stato ----------
const S = {
  session: null, me: null, group: null, viewGroup: null, isAdmin: false,
  types: [], tmap: {}, profiles: {}, drinks: [], drivers: [], reactions: [], events: [],
  groups: [], members: [], adminGroup: null,
  year: new Date().getFullYear(), view: 'home', rankBy: 'points', period: 'year',
  sel: 'birra', qty: 1, when: '', place: '', price: '', det: false,
  editId: null, friendId: null, eventId: null,
  authMode: 'login', err: '', busy: false, unseen: false, push: 'checking', authFlow: false,
  wrap: null, wrapYear: null,
};

// ---------- utilità ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ptl = (n) => (n === 1 ? 'punto' : 'punti');
const col = (k) => COL[k] || COL.other;
const ico = (k, size) => `<svg viewBox="0 0 32 32" aria-hidden="true" style="stroke:${col(k)}${size ? `;width:${size}px;height:${size}px` : ''}"><path d="${ICON[k] || ICON.other}"/></svg>`;
const gly = (k, size = 20) => `<svg viewBox="0 0 24 24" aria-hidden="true" style="width:${size}px;height:${size}px"><path d="${GLYPH[k]}"/></svg>`;
const label = (k) => S.tmap[k]?.label || k;
const isAlc = (k) => S.tmap[k]?.alcohol !== false;
const nick = (id) => S.profiles[id]?.nickname || 'Qualcuno';
const initials = (n) => String(n || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const what = (d) => (d.qty > 1 ? `${d.qty} ${S.tmap[d.kind]?.many || label(d.kind).toLowerCase()}` : S.tmap[d.kind]?.one || label(d.kind).toLowerCase());
const sumP = (a) => a.reduce((s, d) => s + (d.points || 0), 0);
const sumQ = (a) => a.reduce((s, d) => s + (isAlc(d.kind) ? d.qty || 1 : 0), 0);
const euro = (n) => `${Number(n).toLocaleString('it-IT', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} €`;
const mine = () => S.drinks.filter((d) => d.user_id === S.me?.id);
const byDate = (a, b) => new Date(b.drunk_at) - new Date(a.drunk_at);
const hhmm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
const toLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${hhmm(d)}`;
const localNow = () => toLocal(new Date());
const tonight = () => nightOf(new Date().toISOString());
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const viewingOther = () => S.isAdmin && S.viewGroup && S.viewGroup !== S.group;
const groupName = (id) => S.groups.find((g) => g.id === id)?.name || 'Gruppo';
function dayLabel(d) {
  const t = new Date();
  const diff = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return diff === 0 ? 'Oggi' : diff === 1 ? 'Ieri' : `${d.getDate()} ${MESI[d.getMonth()]}`;
}
const fmtWhen = (d) => `${dayLabel(d)}, ${hhmm(d)}`;
function b64ToU8(s) {
  const b = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
let tt;
function toast(msg, action, actionLabel = 'Annulla', ms) {
  const el = $('#toast');
  el.innerHTML = `<span></span>${action ? '<button type="button"></button>' : ''}`;
  el.firstChild.textContent = msg;
  if (action) { const b = el.querySelector('button'); b.textContent = actionLabel; b.onclick = () => { el.hidden = true; action(); }; }
  el.hidden = false;
  clearTimeout(tt);
  tt = setTimeout(() => { el.hidden = true; }, ms || (action ? 5000 : 3500));
}
function ranking(period = 'year', list = S.drinks) {
  const m = {};
  const month = new Date().getMonth();
  for (const id in S.profiles) m[id] = { id, nick: S.profiles[id].nickname, p: 0, q: 0, yp: 0 };
  for (const d of S.drinks) { const r = m[d.user_id]; if (r) r.yp += d.points || 0; }
  for (const d of list) {
    const r = m[d.user_id] || (m[d.user_id] = { id: d.user_id, nick: nick(d.user_id), p: 0, q: 0, yp: 0 });
    if (period === 'month' && new Date(d.drunk_at).getMonth() !== month) continue;
    r.p += d.points || 0; if (isAlc(d.kind)) r.q += d.qty || 1;
  }
  const k = S.rankBy === 'points' ? 'p' : 'q';
  return Object.values(m).sort((a, b) => b[k] - a[k] || b.p - a.p || a.nick.localeCompare(b.nick));
}
function byKind(list, field) {
  const o = {};
  for (const d of list) {
    if (field !== 'points' && !isAlc(d.kind)) continue;
    o[d.kind] = (o[d.kind] || 0) + (field === 'points' ? d.points || 0 : d.qty || 1);
  }
  return o;
}
function topPlaces(list, n = 5) {
  const o = {};
  for (const d of list) if (d.place) { const k = d.place.trim(); if (k) o[k] = (o[k] || 0) + (d.qty || 1); }
  return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
}
const spent = (list) => list.reduce((s, d) => s + (Number(d.price) || 0), 0);
const ctx = () => ({ year: S.year, types: S.tmap, members: Object.keys(S.profiles).length, now: new Date() });
const badgesOf = (uid) => computeBadges(uid, S.drinks, S.drivers, ctx());
const myBadges = () => badgesOf(S.me.id);
const doneIds = () => new Set(myBadges().filter((b) => b.done).map((b) => b.id));
const activeEvents = () => { const now = Date.now(); return S.events.filter((e) => new Date(e.starts_at) <= now && new Date(e.ends_at) > now); };
const eventDrinks = (e) => S.drinks.filter((d) => new Date(d.drunk_at) >= new Date(e.starts_at) && new Date(d.drunk_at) < new Date(e.ends_at));

// ---------- dati ----------
async function fetchAll(table, cols, y, field) {
  const from = new Date(y, 0, 1).toISOString(); const to = new Date(y + 1, 0, 1).toISOString();
  let out = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb.from(table).select(cols).eq('group_id', S.viewGroup).gte(field, from).lt(field, to)
      .order(field, { ascending: false }).range(i, i + 999);
    if (error) throw error;
    out = out.concat(data);
    if (data.length < 1000) break;
  }
  return out;
}
const DCOLS = 'id,user_id,group_id,kind,qty,points,drunk_at,place,price,created_at';
const fetchYear = (y) => fetchAll('drinks', DCOLS, y, 'drunk_at');
async function loadProfiles() {
  const { data } = await sb.from('profiles').select('id,nickname,group_id').eq('group_id', S.viewGroup);
  S.profiles = Object.fromEntries((data || []).map((p) => [p.id, p]));
}
async function loadSide() {
  const [drv, rx, ev] = await Promise.all([
    fetchAll('drivers', 'user_id,night,created_at', S.year, 'created_at'),
    fetchAll('reactions', 'drink_id,user_id,kind', S.year, 'created_at'),
    fetchAll('events', 'id,name,starts_at,ends_at,created_by', S.year, 'starts_at'),
  ]);
  S.drivers = drv; S.reactions = rx; S.events = ev;
}
async function loadAdmin() {
  if (!S.isAdmin) return;
  const [g, m] = await Promise.all([sb.rpc('admin_groups'), sb.rpc('admin_members')]);
  S.groups = g.data || []; S.members = m.data || [];
}
async function loadAll() {
  const [t] = await Promise.all([sb.from('drink_types').select('*').order('sort'), loadProfiles(), loadAdmin()]);
  S.types = t.data || [];
  S.tmap = Object.fromEntries(S.types.map((x) => [x.kind, x]));
  if (!S.tmap[S.sel] && S.types[0]) S.sel = S.types[0].kind;
  const [dr] = await Promise.all([fetchYear(S.year), loadSide()]);
  S.drinks = dr;
}

let chan;
function subscribeRealtime() {
  if (chan) sb.removeChannel(chan);
  const refreshSide = async () => { try { await loadSide(); render(); } catch {} };
  chan = sb.channel('sorsi-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'drinks' }, async (pl) => {
      if (pl.eventType === 'INSERT') {
        const d = pl.new;
        if (d.group_id !== S.viewGroup) return;
        if (new Date(d.drunk_at).getFullYear() === S.year && !S.drinks.some((x) => x.id === d.id)) { S.drinks.push(d); S.drinks.sort(byDate); }
        if (d.user_id !== S.me?.id) {
          if (!S.profiles[d.user_id]) await loadProfiles();
          if (isAlc(d.kind)) toast(`${nick(d.user_id)} ha bevuto ${what(d)} · +${d.points}`);
          if (S.view !== 'attivita') S.unseen = true;
        }
      } else if (pl.eventType === 'DELETE') S.drinks = S.drinks.filter((x) => x.id !== pl.old.id);
      else if (pl.eventType === 'UPDATE') { if (pl.new.group_id !== S.viewGroup) S.drinks = S.drinks.filter((x) => x.id !== pl.new.id); else S.drinks = S.drinks.map((x) => (x.id === pl.new.id ? pl.new : x)).sort(byDate); }
      render();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'drivers' }, refreshSide)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'reactions' }, refreshSide)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, refreshSide)
    .subscribe();
}

// ---------- bevute (con coda offline) ----------
const isNetErr = (e) => !navigator.onLine || /fetch|network|load failed|timeout/i.test(String(e?.message || e));
const readQ = () => { try { return JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch { return []; } };
const writeQ = (q) => { try { localStorage.setItem(QKEY, JSON.stringify(q)); } catch {} };
let flushing = false;
async function flushQueue() {
  if (flushing || !S.me || !navigator.onLine) return;
  const q = readQ(); if (!q.length) return;
  flushing = true;
  const left = []; let ok = 0;
  for (const row of q) {
    const { data, error } = await sb.from('drinks').insert(row).select(DCOLS).single();
    if (error) { left.push(row); continue; }
    ok++;
    if (data.group_id === S.viewGroup && new Date(data.drunk_at).getFullYear() === S.year && !S.drinks.some((x) => x.id === data.id)) S.drinks.push(data);
    sb.functions.invoke('notify', { body: { drink_id: data.id } }).catch(() => {});
  }
  writeQ(left); flushing = false;
  if (ok) { S.drinks.sort(byDate); render(); toast(`${ok} ${ok === 1 ? 'bevuta inviata' : 'bevute inviate'} ora che c'è campo`); }
}

async function addDrink(kind, qty, at, extra = {}, notify = true) {
  if (viewingOther()) { toast(`Stai guardando «${groupName(S.viewGroup)}»: torna al tuo gruppo per segnare`); return null; }
  const before = doneIds();
  const row = { kind, qty, drunk_at: (at || new Date()).toISOString(), place: extra.place || null, price: extra.price ?? null };
  let res;
  try { res = await sb.from('drinks').insert(row).select(DCOLS).single(); } catch (e) { res = { error: e }; }
  if (res.error) {
    if (isNetErr(res.error)) {
      writeQ([...readQ(), row]);
      toast('Niente campo: la segno appena torna la connessione');
      return { offline: true, points: (S.tmap[kind]?.points || 0) * qty, kind, qty };
    }
    toast('Non salvato: ' + res.error.message); return null;
  }
  const data = res.data;
  if (new Date(data.drunk_at).getFullYear() === S.year && !S.drinks.some((x) => x.id === data.id)) { S.drinks.push(data); S.drinks.sort(byDate); }
  render();
  if (notify) sb.functions.invoke('notify', { body: { drink_id: data.id } }).catch(() => {});
  const fresh = myBadges().filter((b) => b.done && !before.has(b.id));
  if (fresh.length) setTimeout(() => toast(`Riconoscimento sbloccato: ${fresh.map((b) => b.name).join(', ')}`, () => go('premi'), 'Vedi', 6000), 2600);
  return data;
}
async function saveDrink(id, patch) {
  const { data, error } = await sb.from('drinks').update(patch).eq('id', id).select(DCOLS).single();
  if (error) { toast('Non salvato: ' + error.message); return false; }
  S.drinks = S.drinks.map((x) => (x.id === id ? data : x)).sort(byDate);
  toast('Bevuta aggiornata');
  return true;
}
async function delDrink(id, silent) {
  const old = S.drinks.find((x) => x.id === id);
  const { error } = await sb.from('drinks').delete().eq('id', id);
  if (error) { toast('Non riesco a eliminarla: ' + error.message); return; }
  S.drinks = S.drinks.filter((x) => x.id !== id);
  render();
  if (!silent && old && old.user_id === S.me.id) toast('Bevuta eliminata', () => addDrink(old.kind, old.qty, new Date(old.drunk_at), { place: old.place, price: old.price }, false));
}
async function toggleReaction(drinkId, kind) {
  const mineR = S.reactions.find((r) => r.drink_id === drinkId && r.user_id === S.me.id && r.kind === kind);
  if (mineR) {
    S.reactions = S.reactions.filter((r) => r !== mineR); render();
    await sb.from('reactions').delete().eq('drink_id', drinkId).eq('user_id', S.me.id).eq('kind', kind);
  } else {
    S.reactions.push({ drink_id: drinkId, user_id: S.me.id, kind }); render();
    const { error } = await sb.from('reactions').insert({ drink_id: drinkId, kind });
    if (error) { S.reactions = S.reactions.filter((r) => !(r.drink_id === drinkId && r.user_id === S.me.id && r.kind === kind)); render(); toast('Non riesco: ' + error.message); return; }
    sb.functions.invoke('notify', { body: { type: 'reaction', drink_id: drinkId, kind } }).catch(() => {});
  }
}
const drivingTonight = (uid) => S.drivers.some((r) => r.user_id === uid && r.night === tonight());
async function setDriver(on) {
  if (on) {
    const { error } = await sb.from('drivers').insert({ night: tonight() });
    if (error) { toast('Non salvato: ' + error.message); return; }
    S.drivers.push({ user_id: S.me.id, night: tonight(), created_at: new Date().toISOString() });
    sb.functions.invoke('notify', { body: { type: 'driver' } }).catch(() => {});
    toast('Stasera guidi tu. Rispetto.');
  } else {
    await sb.from('drivers').delete().eq('user_id', S.me.id).eq('night', tonight());
    S.drivers = S.drivers.filter((r) => !(r.user_id === S.me.id && r.night === tonight()));
  }
  render();
}

// ---------- notifiche push ----------
async function checkPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    S.push = isIOS() && !isStandalone() ? 'install' : 'unsupported';
  } else if (Notification.permission === 'denied') S.push = 'denied';
  else {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub && Notification.permission === 'granted') {
        S.push = 'on';
        const j = sub.toJSON();
        sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: S.me.id }).then(() => {});
      } else S.push = 'off';
    } catch { S.push = 'off'; }
  }
  if (S.view === 'attivita') render();
}
async function pushOn() {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { S.push = perm === 'denied' ? 'denied' : 'off'; render(); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(VAPID_PUBLIC_KEY) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: S.me.id });
    if (error) throw error;
    S.push = 'on'; toast('Notifiche attive');
  } catch (e) { toast('Non riesco ad attivare le notifiche: ' + (e.message || e)); }
  render();
}
async function pushOff(quiet) {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
  } catch {}
  S.push = 'off';
  if (!quiet) render();
}

// ---------- pezzi grafici ----------
const closeBtn = '<button class="round glass" data-act="back" aria-label="Chiudi"><svg viewBox="0 0 24 24" style="width:20px;height:20px"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
const head = (title, right = '') => `
${viewingOther() ? `<button class="glass viewing" data-act="view-group" data-v="${S.group}">${gly('Compagnia', 18)}<span>Stai guardando <b>${esc(groupName(S.viewGroup))}</b></span><span class="acc">Torna al tuo</span></button>` : ''}
<header class="hd">
  <div><p class="mut" style="font-size:13px"><span class="logo">sorsi<span>.</span></span>${S.me ? ' · ' + esc(S.me.nickname) : ''}</p><h1>${title}</h1></div>
  ${right}
</header>`;
const avatarBtn = () => `<button class="avatar" data-act="go" data-v="profilo" aria-label="Profilo">${esc(initials(S.me.nickname))}</button>`;
const av = (id, cls = 'sm') => `<button class="avatar ${cls}" data-act="friend" data-id="${esc(id)}" aria-label="Profilo di ${esc(nick(id))}">${esc(initials(nick(id)))}</button>`;

function glass(pct, size = 92) {
  const top = 26, bottom = 62;
  const y = bottom - (bottom - top) * Math.max(0.04, Math.min(1, pct));
  return `<svg class="cup" viewBox="0 0 80 100" width="${size * 0.8}" height="${size}" aria-hidden="true">
  <defs><clipPath id="bowl"><path d="M10 22h60c0 26-12 42-30 42S10 48 10 22z"/></clipPath>
  <linearGradient id="liq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dfa8"/><stop offset="1" stop-color="#c9973f"/></linearGradient></defs>
  <g clip-path="url(#bowl)">
    <path class="wave" d="M-20 ${y} q10 -4 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V90 H-20z" fill="url(#liq)" opacity=".92"/>
    <circle class="bub b1" cx="30" cy="60" r="1.6" fill="#fff8e6"/><circle class="bub b2" cx="46" cy="60" r="1.2" fill="#fff8e6"/><circle class="bub b3" cx="38" cy="60" r="1" fill="#fff8e6"/>
  </g>
  <path d="M10 22h60c0 26-12 42-30 42S10 48 10 22zM40 64v22M26 90h28" fill="none" stroke="#ecd09a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M16 28c2 10 6 18 12 22" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-linecap="round"/>
</svg>`;
}
function medal(b) {
  const isDrink = b.cat === 'Bevande';
  const c = isDrink ? col(b.icon) : b.icon === 'acqua' ? COL.acqua : '#ecd09a';
  const inner = isDrink ? ico(b.icon, 26) : gly(GLYPH[b.icon] ? b.icon : b.cat, 22);
  return `<span class="medal ${b.done ? 'on' : ''}" style="--c:${c}">${inner}</span>`;
}
function badgeTile(b) {
  return `<div class="badge glass ${b.done ? 'on' : ''}">
  ${medal(b)}
  <p class="bn">${esc(b.name)}</p>
  <p class="bd">${esc(b.desc)}</p>
  ${!b.done && b.target > 1 ? `<div class="hbar"><i style="width:${Math.round((b.cur / b.target) * 100)}%;background:var(--acc)"></i></div><p class="bd">${b.cur}/${b.target}</p>` : ''}
</div>`;
}
function reactBar(d) {
  const rs = S.reactions.filter((r) => r.drink_id === d.id);
  const n = (k) => rs.filter((r) => r.kind === k).length;
  const on = (k) => rs.some((r) => r.kind === k && r.user_id === S.me.id);
  if (d.user_id === S.me.id || viewingOther()) {
    return n('cin') || n('lol') ? `<p class="rx-ro">${n('cin') ? `${gly('star', 13)} ${n('cin')} cin cin` : ''}${n('cin') && n('lol') ? ' · ' : ''}${n('lol') ? `${n('lol')} ${n('lol') === 1 ? 'risata' : 'risate'}` : ''}</p>` : '';
  }
  return `<div class="rx">
    <button data-act="react" data-id="${d.id}" data-k="cin" aria-pressed="${on('cin')}">Cin cin${n('cin') ? ` · ${n('cin')}` : ''}</button>
    <button data-act="react" data-id="${d.id}" data-k="lol" aria-pressed="${on('lol')}">Ahah${n('lol') ? ` · ${n('lol')}` : ''}</button>
  </div>`;
}
function feedRow(d) {
  const dt = new Date(d.drunk_at);
  const meDid = d.user_id === S.me.id;
  const canEdit = meDid || S.isAdmin;
  return `<div class="row frow">
    ${av(d.user_id)}
    <div class="grow">
      <p style="font-size:14px"><b>${meDid ? 'Tu' : esc(nick(d.user_id))}</b> ${meDid ? 'hai' : 'ha'} bevuto ${esc(what(d))}</p>
      <p class="mut" style="font-size:12px">${isAlc(d.kind) ? `+${d.points} ${ptl(d.points)} · ` : ''}${hhmm(dt)}${d.place ? ` · ${esc(d.place)}` : ''}${meDid && d.price ? ` · ${euro(d.price)}` : ''}</p>
      ${reactBar(d)}
    </div>
    ${ico(d.kind)}
    ${canEdit ? `<button class="del" data-act="edit" data-id="${d.id}" aria-label="Modifica"><svg viewBox="0 0 24 24" style="width:18px;height:18px"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg></button>` : ''}
  </div>`;
}
function feed(list, empty = 'Ancora niente dal gruppo.') {
  let last = ''; let html = '';
  for (const d of list) {
    const lab = dayLabel(new Date(d.drunk_at));
    if (lab !== last) { html += `<p class="day">${lab}</p>`; last = lab; }
    html += feedRow(d);
  }
  return html || `<p class="mut" style="padding:8px 0">${empty}</p>`;
}
function drinkForm(t, { place, price, det }) {
  const places = topPlaces(S.drinks, 12).map(([p]) => `<option value="${esc(p)}"></option>`).join('');
  return `
<section class="glass sel-hero" style="--c:${col(t.kind)}">
  <span class="ic">${ico(t.kind)}</span>
  <div><p style="font-size:26px;font-family:var(--serif);font-style:italic">${esc(t.label)}</p><p class="mut" style="font-size:13px">${t.alcohol === false ? 'Non conta nei punti, ma fa bene' : `${t.points} ${ptl(t.points)} a bicchiere`}</p></div>
</section>
<div class="grid3 sm">${S.types.map((x) => `<button class="tile sm ${x.kind === t.kind ? 'sel' : ''}" style="--c:${col(x.kind)}" data-act="sel" data-k="${esc(x.kind)}" aria-pressed="${x.kind === t.kind}">${ico(x.kind)}<span>${esc(x.label)}</span></button>`).join('')}</div>
<section class="glass card hd">
  <div><p class="mut" style="font-size:13px">Quanti</p><p class="faint" style="font-size:12px">bicchieri</p></div>
  <div style="display:flex;align-items:center;gap:14px">
    <button class="round glass" data-act="qty" data-v="-1" aria-label="Uno in meno">−</button>
    <span style="font-size:30px;font-weight:300;width:32px;text-align:center" aria-live="polite">${S.qty}</span>
    <button class="round glass" data-act="qty" data-v="1" aria-label="Uno in più">+</button>
  </div>
</section>
<label class="glass card field" style="color:var(--mut)">Quando
  <input type="datetime-local" id="when" value="${esc(S.when)}" max="${localNow()}">
</label>
${det ? `<section class="glass card" style="display:grid;gap:12px">
  <label class="field">Dove<input id="place" list="places" maxlength="60" placeholder="Nome del locale" value="${esc(place)}" autocomplete="off"><datalist id="places">${places}</datalist></label>
  <label class="field">Prezzo totale<input id="price" type="number" inputmode="decimal" min="0" step="0.5" placeholder="€" value="${esc(price)}"></label>
  <p class="faint" style="font-size:12px">Facoltativi. Il prezzo lo vedi solo tu e finisce nel tuo riepilogo di fine anno.</p>
</section>` : '<button class="link" data-act="details" style="align-self:flex-start;margin-top:-6px">+ Aggiungi dove e quanto hai speso</button>'}`;
}
const keepForm = () => {
  S.when = $('#when')?.value || S.when;
  if ($('#place')) S.place = $('#place').value;
  if ($('#price')) S.price = $('#price').value;
};

// ---------- viste ----------
function vGroupOverview() {
  const rk = ranking(); const ev = activeEvents()[0];
  return `
${head(esc(groupName(S.viewGroup)))}
${ev ? `<button class="glass evban" data-act="event" data-id="${ev.id}"><span class="live"></span><span style="flex:1;text-align:left"><span class="faint" style="display:block;font-size:12px">In corso</span><span style="font-family:var(--serif);font-style:italic;font-size:20px">${esc(ev.name)}</span></span><span class="mut" style="font-size:13px">${sumQ(eventDrinks(ev))} bevute</span></button>` : ''}
<div class="kpis">
  <div class="glass"><b>${Object.keys(S.profiles).length}</b><span>persone</span></div>
  <div class="glass"><b>${sumQ(S.drinks)}</b><span>bevute nel ${S.year}</span></div>
  <div class="glass"><b>${sumP(S.drinks)}</b><span>punti</span></div>
</div>
<section class="glass card" style="padding:6px 16px">
  <div class="hd" style="padding-top:8px"><p class="label">Classifica</p><button class="link" data-act="go" data-v="gruppo">Dettagli</button></div>
  ${rk.map((r, i) => `<div class="row"><span class="pos">${i + 1}</span>${av(r.id)}<button class="grow linkrow" data-act="friend" data-id="${esc(r.id)}">${esc(r.nick)}</button><b>${r.p}</b></div>`).join('') || '<p class="mut" style="padding:8px 0">Nessuno ancora.</p>'}
</section>
<p class="label">Ultime bevute</p>
<section class="glass card feed" style="padding:8px 16px 10px">${feed(S.drinks.slice(0, 10))}</section>`;
}

function vHome() {
  if (viewingOther()) return vGroupOverview();
  const m = mine(); const p = sumP(m); const q = sumQ(m);
  const rk = ranking(); const pos = rk.findIndex((r) => r.id === S.me.id) + 1;
  const lv = level(p);
  const bk = byKind(m, 'points');
  const ks = Object.keys(bk).filter((k) => bk[k] > 0).sort((a, b) => bk[b] - bk[a]);
  const stack = ks.map((k) => `<i style="flex:${bk[k]};background:${col(k)}"></i>`).join('');
  const install = !isStandalone() ? `
<section class="glass card"><p style="font-weight:600">Installa sorsi</p><p class="mut" style="font-size:13px">${isIOS() ? 'In Safari tocca Condividi, poi «Aggiungi alla schermata Home». Le notifiche funzionano solo dall\'icona.' : 'Dal menu del browser scegli «Installa app» o «Aggiungi a schermata Home».'}</p></section>` : '';
  const others = Object.keys(S.profiles).filter((id) => id !== S.me.id && drivingTonight(id)).map(nick);
  const meDrive = drivingTonight(S.me.id);
  const ev = activeEvents()[0];
  const queued = readQ().length;
  return `
${head(`Il tuo ${S.year}`, avatarBtn())}
${install}
${queued ? `<section class="glass card" style="border-color:rgba(124,196,255,.4)"><p style="font-size:13px">${queued} ${queued === 1 ? 'bevuta in attesa' : 'bevute in attesa'} di campo: le invio appena torna la connessione.</p></section>` : ''}
${ev ? `<button class="glass evban" data-act="event" data-id="${ev.id}"><span class="live"></span><span style="flex:1;text-align:left"><span class="faint" style="display:block;font-size:12px">In corso</span><span style="font-family:var(--serif);font-style:italic;font-size:20px">${esc(ev.name)}</span></span><span class="mut" style="font-size:13px">${sumQ(eventDrinks(ev))} bevute</span></button>` : ''}
<section class="glass hero">
  <div class="hd" style="align-items:flex-start">
    <div style="flex:1">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><p class="mut" style="font-size:13px">Punti totali</p>${pos && p ? `<span class="pill">${pos}° nel gruppo</span>` : ''}</div>
      <div class="big">${p}</div>
      <p class="mut" style="font-size:14px">${q} ${q === 1 ? 'bevuta' : 'bevute'}</p>
    </div>
    <button class="cupbtn" data-act="go" data-v="stats" aria-label="Il tuo livello">${glass(lv.pct)}</button>
  </div>
  <p class="lvl"><b>Livello ${lv.n} · ${esc(lv.name)}</b>${lv.next ? `<span class="mut"> · ancora ${lv.missing} ${ptl(lv.missing)} per ${esc(lv.next)}</span>` : '<span class="mut"> · livello massimo</span>'}</p>
  <div class="stack">${stack}</div>
</section>
<section class="glass drive ${meDrive ? 'on' : ''}">
  ${gly('auto', 26)}
  <div style="flex:1"><p style="font-weight:600;font-size:14px">${meDrive ? 'Stasera guidi tu' : 'Stasera guido io'}</p>
  <p class="mut" style="font-size:12px">${others.length ? `Stasera guida: ${esc(others.join(', '))}` : meDrive ? 'Il gruppo lo sa. Rispetto.' : 'Fallo sapere al gruppo'}</p></div>
  <button class="chip" data-act="driver" data-v="${meDrive ? 'off' : 'on'}">${meDrive ? 'Annulla' : 'Guido io'}</button>
</section>
<p class="label" style="margin:4px 0 -6px">Segna al volo</p>
<div class="grid3">${S.types.map((t) => `<button class="tile" style="--c:${col(t.kind)}" data-act="quick" data-k="${esc(t.kind)}" aria-label="Segna ${esc(t.label)}">${ico(t.kind)}<span>${esc(t.label)}</span><small>${t.alcohol === false ? 'idratati' : `+${t.points}`}</small></button>`).join('')}</div>
<section class="glass card">
  <div class="hd"><p class="label">Classifica</p><button class="link" data-act="go" data-v="gruppo">Vedi tutti</button></div>
  ${rk.slice(0, 3).map((r, i) => `<div class="row"><span class="pos">${i + 1}</span><button class="grow linkrow" data-act="friend" data-id="${esc(r.id)}">${r.id === S.me.id ? 'Tu' : esc(r.nick)}</button><b>${r.p}</b></div>`).join('') || '<p class="mut">Ancora nessuno.</p>'}
</section>`;
}

function vGruppo() {
  const rk = ranking(S.period); const k = S.rankBy === 'points' ? 'p' : 'q'; const unit = S.rankBy === 'points' ? 'punti' : 'bevute';
  const name = (r) => (r.id === S.me.id ? 'Tu' : esc(r.nick));
  const pod = (r, h, first) => r ? `
<button class="${first ? 'first' : ''}" data-act="friend" data-id="${esc(r.id)}">
  ${first ? `<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPH.Classifica}"/></svg>` : ''}
  <span class="avatar">${esc(initials(r.nick))}</span>
  <span class="name">${name(r)}</span>
  <span class="faint" style="margin-top:-6px">${esc(level(r.yp).name)}</span>
  <span class="base glass" style="height:${h}px"><b>${r[k]}</b><span class="faint">${unit}</span></span>
</button>` : '<div></div>';
  const now = Date.now();
  const evs = [...S.events].sort((a, b) => new Date(b.starts_at) - new Date(a.starts_at)).slice(0, 6);
  const places = topPlaces(S.drinks);
  return `
${head('Classifica', `<span class="pill plain">${S.period === 'year' ? S.year : MESI_L[new Date().getMonth()]}</span>`)}
<div class="seg glass" role="group" aria-label="Periodo">
  <button data-act="period" data-v="year" aria-pressed="${S.period === 'year'}">Anno</button>
  <button data-act="period" data-v="month" aria-pressed="${S.period === 'month'}">Questo mese</button>
</div>
<div class="chips" role="group" aria-label="Ordina per">
  <button class="chip" data-act="rank" data-v="points" aria-pressed="${S.rankBy === 'points'}">Punti</button>
  <button class="chip" data-act="rank" data-v="qty" aria-pressed="${S.rankBy === 'qty'}">Bevute</button>
</div>
<div class="podium">${pod(rk[1], 100)}${pod(rk[0], 132, true)}${pod(rk[2], 76)}</div>
${rk.length > 3 ? `<section class="glass card" style="padding:6px 16px">${rk.slice(3).map((r, i) => `
  <div class="row" style="min-height:58px"><span class="pos">${i + 4}</span>${av(r.id)}
  <button class="grow linkrow" data-act="friend" data-id="${esc(r.id)}"><span style="display:block;font-weight:600">${name(r)}</span><span class="mut" style="font-size:12px">${esc(level(r.yp).name)} · ${S.rankBy === 'points' ? r.q + ' bevute' : r.p + ' punti'}</span></button><b>${r[k]}</b></div>`).join('')}</section>` : ''}

<div class="hd" style="margin-top:8px"><h2>Serate</h2><button class="chip" data-act="go" data-v="serata-nuova" ${viewingOther() ? 'disabled' : ''}>+ Nuova serata</button></div>
<section class="glass card" style="padding:6px 16px">
${evs.map((e) => { const live = new Date(e.starts_at) <= now && new Date(e.ends_at) > now; const ed = eventDrinks(e); return `
  <button class="row linkrow" data-act="event" data-id="${e.id}" style="min-height:58px;width:100%">
    ${live ? '<span class="live"></span>' : gly('Feste', 18)}
    <span class="grow"><span style="display:block;font-weight:600">${esc(e.name)}</span><span class="mut" style="font-size:12px">${live ? 'In corso · ' : ''}${dayLabel(new Date(e.starts_at))} · ${sumQ(ed)} bevute</span></span>
    <svg viewBox="0 0 24 24" style="width:18px;height:18px;color:var(--faint)"><path d="M9 6l6 6-6 6"/></svg>
  </button>`; }).join('') || '<p class="mut" style="padding:10px 0;font-size:13px">Compleanni, addii al celibato, partite: crea una serata e le bevute di quelle ore finiscono lì, con la sua classifica.</p>'}
</section>

${places.length ? `<h2 style="margin-top:8px">Locali del gruppo</h2>
<section class="glass card" style="padding:6px 16px">${places.map(([pl, n], i) => `<div class="row"><span class="pos">${i + 1}</span>${gly('pin', 18)}<span class="grow">${esc(pl)}</span><b>${n}</b></div>`).join('')}</section>` : ''}
<p class="faint">Invita gli amici: mandagli il link di sorsi e il codice del gruppo.</p>`;
}

function vNuova() {
  const t = S.tmap[S.sel] || S.types[0] || { kind: 'other', label: '—', points: 0 };
  const tot = t.points * S.qty;
  return `
<header class="hd"><h1>Nuova bevuta</h1>${closeBtn}</header>
${drinkForm(t, S)}
<div class="footer">
  <p class="mut" style="font-size:13px">${t.alcohol === false ? 'Brava scelta. Non conta nei punti.' : `Totale <b class="acc">+${tot} ${ptl(tot)}</b> · lo vedranno i tuoi amici`}</p>
  <button class="btn" data-act="save">Segna ${esc(S.qty > 1 ? `${S.qty} ${t.many || t.label}` : t.one || t.label)}</button>
</div>`;
}

function vModifica() {
  const d = S.drinks.find((x) => x.id === S.editId);
  if (!d) return `<header class="hd"><h1>Bevuta non trovata</h1>${closeBtn}</header>`;
  const t = S.tmap[S.sel] || S.types[0];
  const other = d.user_id !== S.me.id;
  return `
<header class="hd"><div>${other ? `<p class="mut" style="font-size:13px">Bevuta di ${esc(nick(d.user_id))} · come amministratore</p>` : ''}<h1>Modifica</h1></div>${closeBtn}</header>
${drinkForm(t, { place: S.place, price: S.price, det: true })}
<div class="footer">
  <button class="btn" data-act="save-edit">Salva</button>
  <button class="btn ghost danger" data-act="del" data-id="${d.id}">Elimina bevuta</button>
</div>`;
}

function wrapBanner() {
  const m = new Date().getMonth();
  const y = m === 11 ? S.year : m === 0 ? S.year - 1 : null;
  if (y === null) return '';
  return `<button class="glass wrapban" data-act="wrapped" data-v="${y}">
  <span><span class="faint" style="display:block;font-size:12px">È arrivato</span><span style="font-family:var(--serif);font-style:italic;font-size:22px">Il tuo ${y} in sorsi.</span></span>
  <svg viewBox="0 0 24 24" aria-hidden="true" style="width:22px;height:22px"><path d="M9 6l6 6-6 6"/></svg></button>`;
}

function statsBody(uid, isMe) {
  const m = S.drinks.filter((d) => d.user_id === uid); const p = sumP(m); const q = sumQ(m);
  const lv = level(p);
  const bq = byKind(m, 'qty'); const ks = Object.keys(bq).sort((a, b) => bq[b] - bq[a]);
  const fav = ks[0] ? label(ks[0]) : '—';
  const B = badgesOf(uid); const done = B.filter((b) => b.done);
  const showcase = [...done.filter((b) => b.cat === 'Bevande').reverse().filter((b, i, arr) => arr.findIndex((x) => x.icon === b.icon) === i), ...done.filter((b) => b.cat !== 'Bevande')].slice(0, 5);
  return `
<section class="glass hero" style="display:flex;gap:16px;align-items:center">
  ${glass(lv.pct, 110)}
  <div style="flex:1">
    <p class="mut" style="font-size:12px">Livello ${lv.n} di 6</p>
    <p style="font-family:var(--serif);font-style:italic;font-size:28px;line-height:1.1">${esc(lv.name)}</p>
    <div class="hbar" style="margin-top:10px"><i style="width:${Math.round(lv.pct * 100)}%;background:var(--acc)"></i></div>
    <p class="mut" style="font-size:12px;margin-top:6px">${lv.next ? `${p} / ${lv.to} punti · poi ${esc(lv.next)}` : 'Più in alto di così non si va'}</p>
  </div>
</section>
<div class="kpis">
  <div class="glass"><b>${p}</b><span>punti</span></div>
  <div class="glass"><b>${q}</b><span>bevute</span></div>
  <div class="glass"><b style="font-size:${fav.length > 7 ? 16 : 22}px;line-height:27px">${esc(fav)}</b><span>la preferita</span></div>
</div>
<section class="glass card">
  <div class="hd"><p class="label">Riconoscimenti</p>${isMe ? '<button class="link" data-act="go" data-v="premi">Vedi tutti</button>' : ''}</div>
  <p style="margin-top:2px"><b style="font-size:28px;font-weight:300" class="acc">${done.length}</b><span class="mut"> di ${B.length} sbloccati</span></p>
  <div class="hbar" style="margin:10px 0 12px"><i style="width:${Math.round((done.length / B.length) * 100)}%;background:var(--acc)"></i></div>
  <div class="medals">${showcase.map(medal).join('') || '<p class="mut" style="font-size:13px">Il primo arriva con la prima bevuta.</p>'}</div>
</section>`;
}

function vStats() {
  const m = mine();
  const bq = byKind(m, 'qty'); const ks = Object.keys(bq).sort((a, b) => bq[b] - bq[a]);
  const months = Array(12).fill(0);
  for (const d of m) months[new Date(d.drunk_at).getMonth()] += d.points || 0;
  const mx = Math.max(1, ...months); const now = new Date(); const cur = now.getFullYear() === S.year ? now.getMonth() : -1;
  const top = Math.max(1, bq[ks[0]] || 1);
  const B = myBadges();
  const next = B.filter((b) => !b.done && b.target > 1).sort((a, b) => b.cur / b.target - a.cur / a.target).slice(0, 2);
  const sp = spent(m); const pl = topPlaces(m, 3);
  const water = m.filter((d) => !isAlc(d.kind)).reduce((s, d) => s + (d.qty || 1), 0);
  return `
${head(`Il tuo ${S.year}`)}
${wrapBanner()}
${statsBody(S.me.id, true)}
${next.length ? `<p class="faint" style="margin-top:-8px;font-size:12px;padding:0 6px">Quasi tuoi: ${next.map((b) => `${esc(b.name)} (${b.cur}/${b.target})`).join(' · ')}</p>` : ''}
<section class="glass card">
  <div class="hd"><p class="label">Punti al mese</p>${cur >= 0 ? `<span class="mut" style="font-size:12px">${MESI[cur]} <b class="acc">${months[cur]}</b></span>` : ''}</div>
  <div class="bars">${months.map((v, i) => `<div><i class="${i === cur ? 'now' : ''}" style="height:${Math.round((v / mx) * 100)}px" title="${v} punti"></i><span>${MI[i]}</span></div>`).join('')}</div>
</section>
<section class="glass card">
  <p class="label" style="margin-bottom:6px">Cosa bevi di più</p>
  ${ks.slice(0, 8).map((k) => `<div class="brk">${ico(k)}<span style="font-size:13px">${esc(label(k))}</span><div class="hbar"><i style="width:${Math.round((bq[k] / top) * 100)}%;background:${col(k)}"></i></div><b style="text-align:right;font-weight:600">${bq[k]}</b></div>`).join('') || '<p class="mut">Ancora niente da mostrare.</p>'}
  ${water ? `<p class="faint" style="margin-top:8px;font-size:12px">E ${water} ${water === 1 ? 'bicchiere' : 'bicchieri'} d'acqua. Il fegato ringrazia.</p>` : ''}
</section>
${sp || pl.length ? `<div class="kpis two">
  <div class="glass"><b>${sp ? euro(sp) : '—'}</b><span>spesi quest'anno</span></div>
  <div class="glass"><b style="font-size:${(pl[0]?.[0] || '').length > 10 ? 15 : 20}px;line-height:27px">${pl[0] ? esc(pl[0][0]) : '—'}</b><span>il tuo locale</span></div>
</div>` : ''}
<button class="btn ghost" data-act="wrapped" data-v="${S.year}">Rivivi il tuo ${S.year} finora</button>`;
}

function vAmico() {
  const id = S.friendId; const p = S.profiles[id];
  if (!p) return `<header class="hd"><h1>Non trovato</h1>${closeBtn}</header>`;
  const m = S.drinks.filter((d) => d.user_id === id);
  const rk = ranking(); const pos = rk.findIndex((r) => r.id === id) + 1;
  const pl = topPlaces(m, 1)[0];
  return `
<header class="hd"><div style="display:flex;gap:14px;align-items:center"><span class="avatar" style="width:56px;height:56px;font-size:18px">${esc(initials(p.nickname))}</span><div><p class="mut" style="font-size:13px">${pos}° in classifica${drivingTonight(id) ? ' · stasera guida' : ''}</p><h1>${id === S.me.id ? 'Tu' : esc(p.nickname)}</h1></div></div>${closeBtn}</header>
${statsBody(id, id === S.me.id)}
${pl ? `<section class="glass card" style="display:flex;gap:12px;align-items:center">${gly('pin', 20)}<p style="flex:1">Il suo locale: <b>${esc(pl[0])}</b></p><span class="mut">${pl[1]} volte</span></section>` : ''}
<p class="label">Ultime bevute</p>
<section class="glass card feed" style="padding:8px 16px 10px">${feed(m.slice(0, 8), 'Ancora niente.')}</section>`;
}

function vPremi() {
  const B = myBadges(); const done = B.filter((b) => b.done).length;
  return `
<header class="hd"><div><p class="mut" style="font-size:13px">${done} di ${B.length} sbloccati</p><h1>Riconoscimenti</h1></div>${closeBtn}</header>
<p class="mut" style="font-size:13px;margin-top:-6px">Si ripartono da zero ogni anno, come i livelli.</p>
${CATS.map((c) => {
    const list = B.filter((b) => b.cat === c);
    if (!list.length) return '';
    return `<p class="day" style="margin-top:6px">${c} · ${list.filter((b) => b.done).length}/${list.length}</p><div class="badges">${list.map(badgeTile).join('')}</div>`;
  }).join('')}`;
}

function vSerata() {
  const e = S.events.find((x) => x.id === S.eventId);
  if (!e) return `<header class="hd"><h1>Serata non trovata</h1>${closeBtn}</header>`;
  const ed = eventDrinks(e).sort(byDate);
  const rk = ranking('year', ed).filter((r) => r.p > 0 || r.q > 0);
  const live = new Date(e.starts_at) <= Date.now() && new Date(e.ends_at) > Date.now();
  const canDel = e.created_by === S.me.id || S.isAdmin;
  const ppl = new Set(ed.filter((d) => isAlc(d.kind)).map((d) => d.user_id)).size;
  return `
<header class="hd"><div><p class="mut" style="font-size:13px">${live ? '<span class="live"></span> In corso · ' : ''}${fmtWhen(new Date(e.starts_at))} → ${hhmm(new Date(e.ends_at))}</p><h1>${esc(e.name)}</h1></div>${closeBtn}</header>
<div class="kpis">
  <div class="glass"><b>${sumQ(ed)}</b><span>bevute</span></div>
  <div class="glass"><b>${sumP(ed)}</b><span>punti</span></div>
  <div class="glass"><b>${ppl}</b><span>presenti</span></div>
</div>
<section class="glass card" style="padding:6px 16px">
  <p class="label" style="padding-top:8px">Classifica della serata</p>
  ${rk.map((r, i) => `<div class="row"><span class="pos">${i + 1}</span>${av(r.id)}<span class="grow">${r.id === S.me.id ? 'Tu' : esc(r.nick)}</span><span class="mut" style="font-size:12px">${r.q} bev.</span><b style="margin-left:10px">${r.p}</b></div>`).join('') || '<p class="mut" style="padding:8px 0">Ancora nessuna bevuta in questa serata.</p>'}
</section>
<p class="label">Le bevute</p>
<section class="glass card feed" style="padding:8px 16px 10px">${feed(ed, 'Niente, per ora.')}</section>
${canDel ? `<button class="btn ghost danger" data-act="del-event" data-id="${e.id}">Elimina serata</button>` : ''}`;
}

function vSerataNuova() {
  const s = new Date(); const e = new Date(s); e.setHours(30, 0, 0, 0); // fino alle 6 del mattino dopo
  return `
<header class="hd"><h1>Nuova serata</h1>${closeBtn}</header>
<form id="f-event" class="glass card" style="display:grid;gap:14px">
  <label class="field">Nome<input name="name" maxlength="50" required placeholder="Compleanno di Ale"></label>
  <label class="field">Inizio<input name="start" type="datetime-local" required value="${toLocal(s)}"></label>
  <label class="field">Fine<input name="end" type="datetime-local" required value="${toLocal(e)}"></label>
  <p class="faint" style="font-size:12px">Le bevute del gruppo segnate tra inizio e fine finiscono nella serata. Gli altri ricevono un avviso.</p>
  <button class="btn">Crea serata</button>
</form>`;
}

function pushCard() {
  const txt = {
    checking: ['Notifiche', 'Controllo…'],
    install: ['Notifiche', 'Per riceverle installa sorsi nella schermata Home (Condividi → «Aggiungi alla schermata Home») e aprila dall\'icona.'],
    unsupported: ['Notifiche', 'Questo browser non supporta le notifiche push.'],
    denied: ['Notifiche bloccate', 'Le hai negate: riattivale da Impostazioni → Notifiche → sorsi.'],
    off: ['Notifiche spente', 'Attivale per sapere chi beve, chi ti supera e chi passa in testa.'],
    on: ['Notifiche attive', 'In silenzio dall\'1 alle 9 di mattina.'],
  }[S.push];
  const sw = S.push === 'on' || S.push === 'off'
    ? `<button class="switch" role="switch" aria-checked="${S.push === 'on'}" aria-label="Notifiche" data-act="${S.push === 'on' ? 'push-off' : 'push-on'}"></button>` : '';
  return `<section class="glass card" style="display:flex;gap:14px;align-items:center;${S.push === 'on' ? 'background:rgba(216,178,110,.12);border-color:rgba(236,208,154,.35)' : ''}">
  <div style="flex:1"><p style="font-weight:600;font-size:14px">${txt[0]}</p><p class="mut" style="font-size:12px;margin-top:2px">${txt[1]}</p></div>${sw}</section>`;
}

function vAttivita() {
  return `
${head('Attività')}
${pushCard()}
<section class="glass card feed" style="padding:8px 16px 10px">${feed(S.drinks.slice(0, 50))}</section>`;
}

function vWrapped() {
  const w = S.wrap; const y = S.wrapYear;
  if (!w) return `<header class="hd"><h1>Un attimo…</h1>${closeBtn}</header>`;
  const favK = w.fav?.[0];
  const slides = [
    `<p class="kick">Il tuo</p><p class="huge">${y}</p><p class="kick">in sorsi<span class="acc">.</span></p><p class="mut" style="margin-top:28px">Scorri →</p>`,
    `<p class="kick">Quest'anno hai segnato</p><p class="huge acc">${w.q}</p><p class="kick">${w.q === 1 ? 'bevuta' : 'bevute'}, in ${w.nights} ${w.nights === 1 ? 'serata' : 'serate'}</p><p class="mut" style="margin-top:20px">per un totale di <b class="acc">${w.p} punti</b>.</p>${w.water ? `<p class="faint" style="margin-top:8px;font-size:13px">E ${w.water} bicchieri d'acqua, bravo.</p>` : ''}`,
    favK ? `<span class="wic" style="--c:${col(favK)}">${ico(favK, 64)}</span><p class="kick">La tua bevanda è stata</p><p class="big2">${esc(label(favK))}</p><p class="mut">${w.fav[1]} volte, il ${Math.round((w.fav[1] / Math.max(1, w.q)) * 100)}% delle tue bevute.</p><p class="faint" style="margin-top:10px;font-size:13px">E hai provato ${w.kinds} bevande diverse.</p>`
      : '<p class="kick">Nessuna bevuta</p><p class="big2">Anno zen</p>',
    `<p class="kick">Il mese più intenso</p><p class="big2">${MESI_L[w.bestM]}</p><div class="bars" style="height:140px;width:100%">${w.months.map((v, i) => `<div><i class="${i === w.bestM ? 'now' : ''}" style="height:${Math.round((v / Math.max(1, ...w.months)) * 110)}px"></i><span>${MI[i]}</span></div>`).join('')}</div>`,
    `<p class="kick">Il tuo giorno è</p><p class="big2">${GIORNI[w.bestWd]}</p><p class="mut">e sei decisamente uno ${BAND[w.band]}.</p>`,
    w.place ? `<span class="wic" style="--c:#ecd09a">${gly('pin', 56)}</span><p class="kick">Il tuo locale</p><p class="big2" style="text-transform:none">${esc(w.place[0])}</p><p class="mut">${w.place[1]} volte. Ormai ti salutano per nome.</p><p class="faint" style="margin-top:10px;font-size:13px">In tutto, ${w.places} ${w.places === 1 ? 'locale' : 'locali diversi'}.</p>` : null,
    w.spent ? `<p class="kick">Hai speso</p><p class="huge acc" style="font-size:84px">${euro(Math.round(w.spent))}</p><p class="mut" style="margin-top:12px">Investimento in relazioni sociali, diciamo.</p>` : null,
    w.bestBuddy ? `<p class="kick">Compagno di bevute</p><span class="avatar" style="width:84px;height:84px;font-size:28px;margin:10px auto">${esc(initials(nick(w.bestBuddy[0])))}</span><p class="big2">${esc(nick(w.bestBuddy[0]))}</p><p class="mut">Insieme ${w.bestBuddy[1]} volte. Una certezza.</p>`
      : '<p class="kick">Compagno di bevute</p><p class="big2">Lupo solitario</p><p class="mut">Quest\'anno hai fatto tutto da solo.</p>',
    `<p class="kick">In classifica</p><p class="huge acc">${w.pos}°</p><p class="kick">su ${w.members}</p><p class="mut" style="margin-top:16px">Livello <b>${esc(level(w.p).name)}</b> · ${w.badges} riconoscimenti</p>`,
    `<p class="kick">Mostralo al gruppo</p><p class="big2">Il mio ${y}</p><button class="btn" data-act="share-wrap" style="margin-top:24px;max-width:320px">Condividi</button><p class="faint" style="margin-top:14px;font-size:12px">Crea un'immagine da mandare dove vuoi.</p><div id="wrapimg"></div>`,
  ].filter(Boolean);
  return `
<div class="wraptop"><div class="dots">${slides.map((_, i) => `<i data-i="${i}"></i>`).join('')}</div>${closeBtn}</div>
<div class="wrap" id="wrap">${slides.map((s) => `<section class="slide"><div class="glass slidein">${s}</div></section>`).join('')}</div>`;
}

function vProfilo() {
  return `
<header class="hd"><h1>Profilo</h1>${closeBtn}</header>
<form class="glass card" id="f-nick" style="display:grid;gap:14px">
  <label class="field">Soprannome<input name="nick" maxlength="24" required value="${esc(S.me.nickname)}" autocomplete="nickname"></label>
  <button class="btn">Salva</button>
</form>
<section class="glass card"><p class="mut" style="font-size:13px">Account</p><p style="margin-top:2px">${esc(S.session?.user?.email || '')}</p></section>
${S.isAdmin ? `<button class="btn ghost" data-act="go" data-v="admin">${gly('Classifica', 18)} Pannello amministratore</button>` : ''}
<button class="btn ghost" data-act="logout">Esci</button>
<p class="faint" style="text-align:center">sorsi. · bevete responsabilmente</p>`;
}

function vAdmin() {
  const sel = S.adminGroup;
  const g = S.groups.find((x) => x.id === sel);
  const members = S.members.filter((m) => (sel === '__none' ? !m.group_id : m.group_id === sel));
  const opts = (cur) => S.groups.map((x) => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  return `
<header class="hd"><div><p class="mut" style="font-size:13px">Vedi e gestisci tutti i gruppi</p><h1>Amministratore</h1></div>${closeBtn}</header>
<section class="glass card" style="padding:6px 16px">
  ${S.groups.map((x) => `<div class="row" style="min-height:62px">
    <button class="grow linkrow" data-act="admin-group" data-id="${x.id}"><span style="display:block;font-weight:600">${esc(x.name)}${x.id === S.group ? ' <span class="faint">(il tuo)</span>' : ''}</span><span class="mut" style="font-size:12px">${x.members} ${Number(x.members) === 1 ? 'persona' : 'persone'} · codice <b class="acc">${esc(x.code || '—')}</b></span></button>
    <button class="chip" data-act="view-group" data-v="${x.id}" ${x.id === S.viewGroup ? 'aria-pressed="true"' : ''}>${x.id === S.viewGroup ? 'Lo stai guardando' : 'Guarda'}</button>
  </div>`).join('')}
  ${S.members.some((m) => !m.group_id) ? `<div class="row"><button class="grow linkrow" data-act="admin-group" data-id="__none"><span class="mut">Senza gruppo (${S.members.filter((m) => !m.group_id).length})</span></button></div>` : ''}
</section>

${sel ? `<form id="f-group" class="glass card" style="display:grid;gap:12px" data-id="${sel === '__new' ? '' : esc(sel)}">
  <p class="label">${sel === '__new' ? 'Nuovo gruppo' : sel === '__none' ? 'Persone senza gruppo' : 'Gruppo'}</p>
  ${sel !== '__none' ? `<label class="field">Nome<input name="name" maxlength="40" required value="${esc(g?.name || '')}"></label>
  <label class="field">Codice d'invito<input name="code" maxlength="40" required autocapitalize="none" value="${esc(g?.code || '')}"></label>
  <button class="btn">${sel === '__new' ? 'Crea gruppo' : 'Salva'}</button>` : ''}
</form>
${sel !== '__new' ? `<section class="glass card" style="padding:6px 16px">
  <p class="label" style="padding-top:8px">Persone</p>
  ${members.map((m) => `<div class="row adm">
    <span class="avatar sm">${esc(initials(m.nickname))}</span>
    <div class="grow"><p style="font-weight:600">${esc(m.nickname)}${m.is_admin ? ' <span class="faint">admin</span>' : ''}</p><p class="mut" style="font-size:12px;overflow-wrap:anywhere">${esc(m.email)}</p></div>
    <select data-act="move" data-id="${m.id}" aria-label="Sposta in un altro gruppo"><option value="">Sposta…</option>${opts(m.group_id)}</select>
    ${m.id !== S.me.id ? `<button class="del" data-act="remove-user" data-id="${m.id}" aria-label="Togli ${esc(m.nickname)}">×</button>` : ''}
  </div>`).join('') || '<p class="mut" style="padding:8px 0">Nessuno.</p>'}
</section>
${sel !== '__none' && g && Number(g.members) === 0 ? `<button class="btn ghost danger" data-act="del-group" data-id="${g.id}">Elimina gruppo vuoto</button>` : ''}` : ''}` : ''}
<button class="btn ghost" data-act="admin-group" data-id="__new">+ Nuovo gruppo</button>
<p class="faint">Ogni gruppo vede solo le sue bevute, classifiche e notifiche. Tu le vedi tutte: con «Guarda» entri in un gruppo, il banner in alto ti riporta al tuo. Per correggere una bevuta di qualcuno, apri il gruppo e tocca la matita nell'Attività.</p>`;
}

function vAuth() {
  const reg = S.authMode === 'register';
  return `
<div style="text-align:center;margin-top:8vh">${glass(0.6, 120)}<p class="logo xl">sorsi<span>.</span></p><p class="mut">Le bevute dell'anno, con gli amici.</p></div>
<div class="seg glass" role="group" aria-label="Accesso">
  <button data-act="auth-mode" data-v="login" aria-pressed="${!reg}">Entra</button>
  <button data-act="auth-mode" data-v="register" aria-pressed="${reg}">Registrati</button>
</div>
<form id="f-auth" class="glass card" style="display:grid;gap:14px">
  <label class="field">Email<input name="email" type="email" required autocomplete="email" inputmode="email"></label>
  <label class="field">Password<input name="password" type="password" required minlength="6" autocomplete="${reg ? 'new-password' : 'current-password'}"></label>
  ${reg ? `<label class="field">Soprannome<input name="nick" maxlength="24" required placeholder="Come ti chiamano gli amici"></label>
  <label class="field">Codice del gruppo<input name="code" required autocapitalize="none" autocomplete="off" placeholder="Te lo dà chi ti ha invitato"></label>` : ''}
  ${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}
  <button class="btn" ${S.busy ? 'disabled' : ''}>${reg ? 'Crea account' : 'Entra'}</button>
</form>`;
}

function vJoin() {
  return `
<div style="text-align:center;margin-top:8vh"><p class="logo xl">sorsi<span>.</span></p><p class="mut">Ultimo passo: entra nel tuo gruppo.</p></div>
<form id="f-join" class="glass card" style="display:grid;gap:14px">
  <label class="field">Soprannome<input name="nick" maxlength="24" required placeholder="Come ti chiamano gli amici" value="${esc(S.me?.nickname || '')}"></label>
  <label class="field">Codice del gruppo<input name="code" required autocapitalize="none" autocomplete="off"></label>
  ${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}
  <button class="btn" ${S.busy ? 'disabled' : ''}>Entra nel gruppo</button>
</form>
<button class="btn ghost" data-act="logout">Esci</button>`;
}

function vConfig() {
  return `<div style="text-align:center;margin-top:12vh;display:grid;gap:14px"><p class="logo xl">sorsi<span>.</span></p>
  <section class="glass card"><p style="font-weight:600">Quasi pronta</p><p class="mut" style="font-size:13px;margin-top:4px">Inserisci l'indirizzo e la chiave del progetto Supabase nel file config.js.</p></section></div>`;
}

const VIEWS = {
  home: vHome, gruppo: vGruppo, nuova: vNuova, modifica: vModifica, stats: vStats, premi: vPremi, amico: vAmico,
  serata: vSerata, 'serata-nuova': vSerataNuova, attivita: vAttivita, wrapped: vWrapped, profilo: vProfilo, admin: vAdmin,
  auth: vAuth, join: vJoin, config: vConfig,
};
const MODAL = new Set(['nuova', 'modifica', 'premi', 'amico', 'serata', 'serata-nuova', 'wrapped', 'profilo', 'admin', 'auth', 'join', 'config']);
const NO_HASH = new Set(['auth', 'join', 'config']);
const NEEDS_ID = new Set(['modifica', 'amico', 'serata']);
let lastView = '';

function render() {
  const v = S.view;
  const app = $('#app');
  if (v === lastView && app.contains(document.activeElement) && document.activeElement.matches('input,select')) return;
  if (v === 'wrapped' && lastView === 'wrapped' && S.wrap) return;
  app.innerHTML = (VIEWS[v] || vHome)();
  app.classList.toggle('modal', MODAL.has(v));
  app.classList.toggle('full', v === 'wrapped');
  const nav = $('#nav');
  nav.hidden = MODAL.has(v);
  const tab = { premi: 'stats' }[v] || v;
  for (const b of nav.querySelectorAll('[data-go]')) {
    if (b.dataset.go === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  nav.querySelector('.dot').hidden = !S.unseen;
  if (v !== lastView) window.scrollTo(0, 0);
  lastView = v;
  if (v === 'wrapped') bindWrap();
}

function bindWrap() {
  const w = $('#wrap'); if (!w) return;
  const dots = [...document.querySelectorAll('.dots i')];
  const upd = () => { const i = Math.round(w.scrollLeft / Math.max(1, w.clientWidth)); dots.forEach((d, j) => d.classList.toggle('on', j <= i)); };
  w.addEventListener('scroll', upd, { passive: true });
  upd();
}

function go(v, id) {
  if (!S.me && !NO_HASH.has(v)) return;
  if (v === 'nuova') { S.qty = 1; S.when = localNow(); S.place = ''; S.price = ''; S.det = false; }
  if (v === 'modifica') {
    const d = S.drinks.find((x) => x.id === id); if (!d) return;
    S.editId = id; S.sel = d.kind; S.qty = d.qty; S.when = toLocal(new Date(d.drunk_at)); S.place = d.place || ''; S.price = d.price ?? '';
  }
  if (v === 'amico') S.friendId = id;
  if (v === 'serata') S.eventId = id;
  if (v === 'attivita') { S.unseen = false; checkPush(); }
  if (v === 'admin') { loadAdmin().then(render); }
  S.view = v;
  const h = '#' + v;
  if (location.hash !== h && !NO_HASH.has(v)) history.pushState(null, '', h);
  render();
}
const back = () => { if (history.length > 1 && location.hash) history.back(); else go('home'); };

async function switchGroup(gid) {
  S.viewGroup = gid; S.period = 'year';
  try { await loadAll(); } catch (e) { toast('Errore: ' + (e.message || e)); }
  subscribeRealtime();
  toast(gid === S.group ? 'Sei tornato al tuo gruppo' : `Stai guardando «${groupName(gid)}»`);
  go('home');
}

async function openWrapped(y) {
  S.wrap = null; S.wrapYear = y; go('wrapped');
  try {
    const drinks = y === S.year ? S.drinks : await fetchYear(y);
    const drivers = y === S.year ? S.drivers : await fetchAll('drivers', 'user_id,night,created_at', y, 'created_at');
    const data = wrapData(S.me.id, drinks, ctx());
    data.badges = computeBadges(S.me.id, drinks, drivers, { ...ctx(), year: y }).filter((b) => b.done).length;
    S.wrap = data;
  } catch (e) { toast('Non riesco a preparare il riepilogo: ' + (e.message || e)); }
  lastView = ''; render();
}

async function shareWrap() {
  const w = S.wrap; const y = S.wrapYear;
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const g = c.getContext('2d');
  await document.fonts.ready;
  g.fillStyle = '#0d0b0a'; g.fillRect(0, 0, 1080, 1920);
  for (const [x, yy, r, cc, a] of [[200, 260, 700, '216,178,110', 0.55], [1000, 1100, 560, '196,122,138', 0.4], [300, 1900, 600, '63,143,138', 0.38]]) {
    const gr = g.createRadialGradient(x, yy, 0, x, yy, r); gr.addColorStop(0, `rgba(${cc},${a})`); gr.addColorStop(1, `rgba(${cc},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 1080, 1920);
  }
  const serif = getComputedStyle(document.documentElement).getPropertyValue('--serif').trim() || 'serif';
  g.fillStyle = '#f2f7f8'; g.textAlign = 'left';
  g.font = '700 54px Sora, sans-serif'; g.fillText('sorsi', 96, 170); g.fillStyle = '#ecd09a'; g.fillText('.', 96 + g.measureText('sorsi').width, 170);
  g.fillStyle = '#f2f7f8'; g.font = `italic 600 120px ${serif}`; g.fillText(`Il mio ${y}`, 96, 400);
  const rows = [
    [String(w.p), 'punti'], [String(w.q), w.q === 1 ? 'bevuta' : 'bevute'],
    [w.fav ? label(w.fav[0]) : '—', 'la mia bevanda'], [`${w.pos}° su ${w.members}`, 'in classifica'],
    [level(w.p).name, 'livello'], [String(w.badges), 'riconoscimenti'],
  ];
  let yy = 600;
  for (const [big, small] of rows) {
    g.fillStyle = '#ecd09a'; g.font = `300 ${big.length > 14 ? 76 : 110}px Sora, sans-serif`; g.fillText(big, 96, yy);
    g.fillStyle = 'rgba(242,247,248,.7)'; g.font = '400 40px Sora, sans-serif'; g.fillText(small, 100, yy + 60);
    yy += 210;
  }
  g.fillStyle = 'rgba(242,247,248,.5)'; g.font = '400 34px Sora, sans-serif'; g.fillText('Le bevute dell\'anno, con gli amici.', 96, 1840);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], `sorsi-${y}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: `Il mio ${y} in sorsi` }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const box = $('#wrapimg');
  if (box) box.innerHTML = `<img src="${url}" alt="Il mio anno in sorsi" style="width:100%;max-width:260px;border-radius:18px;margin-top:16px"><p class="faint" style="font-size:12px;margin-top:6px">Tieni premuto sull'immagine per salvarla.</p>`;
}

// ---------- eventi ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act],[data-go]');
  if (!b || b.tagName === 'SELECT') return;
  if (b.dataset.go) { go(b.dataset.go); return; }
  const a = b.dataset.act;
  if (a === 'go') go(b.dataset.v);
  else if (a === 'back') back();
  else if (a === 'quick') {
    const k = b.dataset.k;
    const doIt = async () => {
      const d = await addDrink(k, 1);
      if (d && !d.offline) toast(isAlc(k) ? `${label(k)} · +${d.points} ${ptl(d.points)}` : 'Acqua segnata. Bravo.', () => delDrink(d.id, true));
    };
    if (drivingTonight(S.me.id) && isAlc(k)) toast('Stasera guidi tu. Sicuro di volerla segnare?', doIt, 'Segna comunque', 6000);
    else doIt();
  }
  else if (a === 'rank') { S.rankBy = b.dataset.v; render(); }
  else if (a === 'period') { S.period = b.dataset.v; render(); }
  else if (a === 'sel') { keepForm(); S.sel = b.dataset.k; render(); }
  else if (a === 'qty') { keepForm(); S.qty = Math.min(20, Math.max(1, S.qty + Number(b.dataset.v))); render(); }
  else if (a === 'details') { keepForm(); S.det = true; render(); $('#place')?.focus(); }
  else if (a === 'save') {
    keepForm();
    const at = S.when ? new Date(S.when) : new Date();
    const price = S.price === '' ? null : Number(S.price);
    b.disabled = true;
    const d = await addDrink(S.sel, S.qty, isNaN(at) ? new Date() : at, { place: S.place.trim(), price: isNaN(price) ? null : price });
    if (d) { go('home'); if (!d.offline) toast(`${what(d)}${isAlc(d.kind) ? ` · +${d.points} ${ptl(d.points)}` : ''}`, () => delDrink(d.id, true)); } else b.disabled = false;
  }
  else if (a === 'save-edit') {
    keepForm();
    const at = new Date(S.when); const price = S.price === '' ? null : Number(S.price);
    b.disabled = true;
    if (await saveDrink(S.editId, { kind: S.sel, qty: S.qty, drunk_at: (isNaN(at) ? new Date() : at).toISOString(), place: S.place.trim() || null, price: isNaN(price) ? null : price })) back();
    else b.disabled = false;
  }
  else if (a === 'edit') go('modifica', Number(b.dataset.id));
  else if (a === 'del') { await delDrink(Number(b.dataset.id)); if (S.view === 'modifica') back(); }
  else if (a === 'react') toggleReaction(Number(b.dataset.id), b.dataset.k);
  else if (a === 'friend') go('amico', b.dataset.id);
  else if (a === 'event') go('serata', Number(b.dataset.id));
  else if (a === 'del-event') {
    const id = Number(b.dataset.id);
    const { error } = await sb.from('events').delete().eq('id', id);
    if (error) toast('Non riesco: ' + error.message); else { S.events = S.events.filter((x) => x.id !== id); toast('Serata eliminata'); back(); }
  }
  else if (a === 'driver') setDriver(b.dataset.v === 'on');
  else if (a === 'wrapped') openWrapped(Number(b.dataset.v));
  else if (a === 'share-wrap') shareWrap();
  else if (a === 'push-on') pushOn();
  else if (a === 'push-off') pushOff();
  else if (a === 'view-group') switchGroup(b.dataset.v);
  else if (a === 'admin-group') { S.adminGroup = S.adminGroup === b.dataset.id ? null : b.dataset.id; render(); }
  else if (a === 'remove-user') {
    const m = S.members.find((x) => x.id === b.dataset.id);
    toast(`Togliere ${m?.nickname || 'questa persona'} e cancellare le sue bevute?`, async () => {
      const r = await sb.rpc('admin_remove_user', { uid: b.dataset.id });
      if (r.error) toast('Non riesco: ' + r.error.message); else { await loadAdmin(); await loadProfiles(); render(); toast('Fatto'); }
    }, 'Togli', 7000);
  }
  else if (a === 'del-group') {
    const r = await sb.rpc('admin_delete_group', { gid: b.dataset.id });
    if (r.error) toast('Non riesco: ' + r.error.message); else { S.adminGroup = null; await loadAdmin(); render(); toast('Gruppo eliminato'); }
  }
  else if (a === 'logout') { await pushOff(true); await sb.auth.signOut(); }
  else if (a === 'auth-mode') { S.authMode = b.dataset.v; S.err = ''; render(); }
});

document.addEventListener('change', async (e) => {
  const s = e.target.closest('select[data-act="move"]');
  if (!s || !s.value) return;
  const r = await sb.rpc('admin_move_user', { uid: s.dataset.id, gid: s.value });
  if (r.error) { toast('Non riesco: ' + r.error.message); return; }
  await loadAdmin();
  if (s.dataset.id === S.me.id) { S.group = s.value; }
  await loadAll(); render(); toast(`Spostato in «${groupName(s.value)}»`);
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; const fd = new FormData(f);
  if (f.id === 'f-auth') {
    S.busy = true; S.err = ''; S.authFlow = true; render();
    const email = String(fd.get('email')).trim(); const password = String(fd.get('password'));
    try {
      if (S.authMode === 'login') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message.includes('Invalid') ? 'Email o password sbagliate.' : error.message);
      } else {
        const nickv = String(fd.get('nick')).trim(); const code = String(fd.get('code')).trim();
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw new Error(error.message.includes('registered') ? 'Questa email è già registrata: usa «Entra».' : error.message);
        if (!data.session) throw new Error('Controlla la tua email per confermare l\'account, poi entra.');
        const r = await sb.rpc('join_group', { code, nick: nickv });
        if (r.error) throw new Error(r.error.message.includes('codice_errato') ? 'Codice del gruppo sbagliato.' : r.error.message);
      }
      const { data: { session } } = await sb.auth.getSession();
      S.session = session; S.authFlow = false; S.busy = false;
      await start();
    } catch (err) {
      S.authFlow = false; S.busy = false; S.err = err.message;
      const { data: { session } } = await sb.auth.getSession();
      S.session = session;
      if (session) await start(); else render();
    }
  } else if (f.id === 'f-join') {
    S.busy = true; S.err = ''; render();
    const r = await sb.rpc('join_group', { code: String(fd.get('code')).trim(), nick: String(fd.get('nick')).trim() });
    S.busy = false;
    if (r.error) { S.err = r.error.message.includes('codice_errato') ? 'Codice del gruppo sbagliato.' : r.error.message.includes('gia_in') ? 'Sei già in un gruppo: chiedi all\'amministratore di spostarti.' : r.error.message; render(); return; }
    await start();
  } else if (f.id === 'f-nick') {
    const v = String(fd.get('nick')).trim();
    if (!v) return;
    const { error } = await sb.from('profiles').update({ nickname: v }).eq('id', S.me.id);
    if (error) { toast('Non salvato: ' + error.message); return; }
    S.me.nickname = v; if (S.profiles[S.me.id]) S.profiles[S.me.id].nickname = v;
    toast('Soprannome salvato'); go('home');
  } else if (f.id === 'f-event') {
    const name = String(fd.get('name')).trim(); const st = new Date(String(fd.get('start'))); const en = new Date(String(fd.get('end')));
    if (!(en > st)) { toast('La fine deve venire dopo l\'inizio'); return; }
    const { data, error } = await sb.from('events').insert({ name, starts_at: st.toISOString(), ends_at: en.toISOString() }).select('id,name,starts_at,ends_at,created_by').single();
    if (error) { toast('Non salvata: ' + error.message); return; }
    S.events.push(data);
    sb.functions.invoke('notify', { body: { type: 'event', event_id: data.id } }).catch(() => {});
    toast('Serata creata: il gruppo è avvisato');
    S.view = 'serata'; S.eventId = data.id; history.replaceState(null, '', '#serata'); render();
  } else if (f.id === 'f-group') {
    const id = f.dataset.id || null;
    const r = await sb.rpc('admin_save_group', { gid: id, gname: String(fd.get('name')).trim(), gcode: String(fd.get('code')).trim() });
    if (r.error) { toast(r.error.message.includes('unique') || r.error.message.includes('duplicate') ? 'Codice già usato da un altro gruppo' : 'Non salvato: ' + r.error.message); return; }
    S.adminGroup = r.data; await loadAdmin(); render(); toast('Gruppo salvato');
  }
});

addEventListener('popstate', () => {
  const v = location.hash.slice(1);
  if (!S.me) return;
  S.view = VIEWS[v] && !NO_HASH.has(v) && v !== 'wrapped' && !NEEDS_ID.has(v) ? v : (VIEWS[v] && NEEDS_ID.has(v) ? v : 'home');
  if (S.view === 'attivita') { S.unseen = false; checkPush(); }
  render();
});
addEventListener('online', () => flushQueue());
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible' && S.me && S.view !== 'wrapped') {
    flushQueue();
    try { await loadAll(); render(); } catch {}
  }
});

// ---------- avvio ----------
async function start() {
  if (!S.session) {
    if (chan) { sb.removeChannel(chan); chan = null; }
    S.me = null; S.drinks = []; S.view = 'auth'; render(); return;
  }
  const { data: me, error } = await sb.from('profiles').select('id,nickname,group_id,is_admin').eq('id', S.session.user.id).maybeSingle();
  if (error) toast('Errore: ' + error.message);
  if (!me || !me.group_id) { S.me = me; S.view = 'join'; render(); return; }
  S.me = me; S.err = ''; S.group = me.group_id; S.isAdmin = !!me.is_admin;
  if (!S.viewGroup || !S.isAdmin) S.viewGroup = S.group;
  try { await loadAll(); } catch (e) { toast('Non riesco a caricare i dati: ' + (e.message || e)); }
  subscribeRealtime();
  const v = location.hash.slice(1);
  S.view = VIEWS[v] && !MODAL.has(v) ? v : 'home';
  render();
  checkPush();
  flushQueue();
}

async function boot() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!configured) { S.view = 'config'; render(); return; }
  const { data: { session } } = await sb.auth.getSession();
  S.session = session;
  sb.auth.onAuthStateChange((_ev, s) => {
    const was = S.session?.user?.id; S.session = s;
    if (S.authFlow) return;
    if ((s?.user?.id || null) !== (was || null)) setTimeout(start, 0);
  });
  await start();
}
boot();
