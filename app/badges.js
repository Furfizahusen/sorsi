// sorsi · livelli e riconoscimenti (calcolati dalle bevute dell'anno)

export const LEVELS = [
  [0, 'Astemio'], [25, 'Assaggiatore'], [75, 'Habitué'],
  [150, 'Veterano del bancone'], [300, 'Oste'], [500, 'Gran Maestro del brindisi'],
];

export function level(points) {
  let i = 0;
  while (i + 1 < LEVELS.length && points >= LEVELS[i + 1][0]) i++;
  const next = LEVELS[i + 1];
  return {
    n: i + 1, name: LEVELS[i][1], from: LEVELS[i][0],
    to: next ? next[0] : null, next: next ? next[1] : null,
    pct: next ? (points - LEVELS[i][0]) / (next[0] - LEVELS[i][0]) : 1,
    missing: next ? next[0] - points : 0,
  };
}

// Soglie e nomi delle stelle per bevanda
const STARS = {
  birra: [25, 50, 100], vino: [25, 50, 100], pirlo: [25, 50, 100], camparino: [20, 40, 80],
  drink: [20, 40, 80], digestivo: [10, 25, 50], spirito: [10, 25, 50], shot: [10, 25, 50],
};
const STAR_NAME = {
  birra: 'Mastro birraio', vino: 'Sommelier', pirlo: 'Bresciano DOC', digestivo: 'Ammazzacaffè',
  spirito: 'Spirito libero', shot: 'Pistolero', camparino: 'Camparista', drink: 'Mixologo',
};

const pad = (n) => String(n).padStart(2, '0');
// La "serata" va dalle 6 del mattino alle 6 del giorno dopo
export const nightOf = (iso) => {
  const d = new Date(new Date(iso).getTime() - 6 * 36e5);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const dayNum = (night) => Math.round(Date.UTC(+night.slice(0, 4), +night.slice(5, 7) - 1, +night.slice(8, 10)) / 864e5);

/**
 * @param uid      persona di cui calcolare i riconoscimenti
 * @param drinks   tutte le bevute dell'anno del gruppo
 * @param drivers  righe "stasera guido io" dell'anno
 * @param ctx      { year, types: {kind: {many, alcohol}}, members: numero di persone, now: Date }
 */
const isAlc = (ctx, k) => ctx.types?.[k]?.alcohol !== false;
export function computeBadges(uid, drinks, drivers, ctx) {
  const T = (d) => new Date(d.drunk_at).getTime();
  const sorted = [...drinks].sort((a, b) => T(a) - T(b));
  const all = sorted.filter((d) => isAlc(ctx, d.kind));        // solo alcolici
  const waterNights = new Set(sorted.filter((d) => d.user_id === uid && !isAlc(ctx, d.kind)).map((d) => nightOf(d.drunk_at)));
  const mine = all.filter((d) => d.user_id === uid);
  const out = [];
  const add = (id, cat, name, desc, cur, target = 1, icon = cat) =>
    out.push({ id, cat, name, desc, cur: Math.min(cur, target), target, done: cur >= target, icon });

  // --- per bevanda ---
  const qty = {};
  for (const d of mine) qty[d.kind] = (qty[d.kind] || 0) + (d.qty || 1);
  for (const k of Object.keys(STARS)) {
    STARS[k].forEach((t, i) =>
      add(`${k}-${i + 1}`, 'Bevande', `${STAR_NAME[k]} ${'★'.repeat(i + 1)}`, `${t} ${ctx.types[k]?.many || k}`, qty[k] || 0, t, k));
  }

  // --- serate ---
  const nights = {};
  for (const d of all) {
    const n = nightOf(d.drunk_at);
    const o = nights[n] || (nights[n] = { users: new Set(), first: d, mine: new Set() });
    o.users.add(d.user_id);
    if (d.user_id === uid) o.mine.add(d.kind);
  }
  const myNights = Object.keys(nights).filter((n) => nights[n].mine.size).sort();
  const myNightSet = new Set(myNights);

  // --- compagnia ---
  let comp = 0, twins = 0;
  const friends = new Set();
  for (const d of mine) {
    const t = T(d);
    let c = false, tw = false;
    for (const o of all) {
      if (o.user_id === uid) continue;
      const dt = Math.abs(T(o) - t);
      if (dt <= 30 * 60e3) { c = true; friends.add(o.user_id); if (o.kind === d.kind && dt <= 15 * 60e3) tw = true; }
    }
    if (c) comp++;
    if (tw) twins++;
  }
  const opener = myNights.filter((n) => nights[n].first.user_id === uid && nights[n].users.size >= 2).length;

  // --- inizi ---
  const kinds = new Set(mine.map((d) => d.kind));
  const totalKinds = Math.max(1, Object.keys(ctx.types).filter((k) => isAlc(ctx, k)).length);
  add('primo', 'Inizi', 'Primo sorso', 'La tua prima bevuta dell\'anno', mine.length ? 1 : 0);
  add('inaugura', 'Inizi', 'Inaugurazione', 'Primo del gruppo a segnare qualcosa nell\'anno', all[0]?.user_id === uid ? 1 : 0);
  add('curioso', 'Inizi', 'Curioso', '4 bevande diverse', kinds.size, 4);
  add('esploratore', 'Inizi', 'Esploratore', 'Tutte le bevande almeno una volta', kinds.size, totalKinds);

  add('compagnia', 'Compagnia', 'In compagnia', 'Una bevuta entro mezz\'ora da un amico', comp);
  add('festa', 'Compagnia', 'Anima della festa', '10 bevute in compagnia', comp, 10);
  add('socievole', 'Compagnia', 'Socievole', 'In compagnia di 3 amici diversi', friends.size, 3);
  add('gemelli', 'Compagnia', 'Gemelli', 'La stessa bevanda di un amico, quasi insieme', twins);
  add('tavolata', 'Compagnia', 'Tavolata', 'Una serata con almeno 4 del gruppo', myNights.some((n) => nights[n].users.size >= 4) ? 1 : 0);
  add('apripista', 'Compagnia', 'Apripista', 'Il primo del gruppo a segnare in una serata', opener);
  add('apripista10', 'Compagnia', 'Apripista seriale', 'Primo della serata 10 volte', opener, 10);

  // --- classifica: ripercorro l'anno ---
  const tot = {};
  let overtook = 0, top = 0;
  for (const d of all) {
    const prev = tot[d.user_id] || 0;
    const now = prev + (d.points || 0);
    if (d.user_id === uid) {
      for (const u in tot) if (u !== uid && tot[u] > 0 && prev <= tot[u] && now > tot[u]) overtook = 1;
      const others = Object.entries(tot).filter(([u]) => u !== uid).map(([, v]) => v);
      if (ctx.members > 1 && now > Math.max(0, ...others)) top = 1;
    }
    tot[d.user_id] = now;
  }
  const nowD = ctx.now || new Date();
  const lastMonth = ctx.year < nowD.getFullYear() ? 11 : ctx.year === nowD.getFullYear() ? nowD.getMonth() - 1 : -1;
  let kingMonths = 0, podium = 0;
  for (let m = 0; m <= lastMonth; m++) {
    const mt = {};
    for (const d of all) if (new Date(d.drunk_at).getMonth() === m) mt[d.user_id] = (mt[d.user_id] || 0) + (d.points || 0);
    const vals = Object.values(mt);
    if (!vals.length || !mt[uid]) continue;
    const max = Math.max(...vals);
    if (mt[uid] === max) kingMonths++;
    if (vals.filter((v) => v > mt[uid]).length < 3) podium++;
  }
  let specialist = 0;
  for (const k of kinds) {
    const per = {};
    for (const d of all) if (d.kind === k) per[d.user_id] = (per[d.user_id] || 0) + (d.qty || 1);
    if ((per[uid] || 0) >= 5 && Object.entries(per).every(([u, v]) => u === uid || v < per[uid])) specialist = 1;
  }
  add('rimonta', 'Classifica', 'Rimonta', 'Supera qualcuno in classifica', overtook);
  add('vetta', 'Classifica', 'In vetta', 'Primo in classifica, almeno per un po\'', top);
  add('re-mese', 'Classifica', 'Re del mese', 'Chiudi un mese al primo posto', kingMonths);
  add('dinastia', 'Classifica', 'Dinastia', 'Chiudi 3 mesi al primo posto', kingMonths, 3);
  add('podio', 'Classifica', 'Podio', 'Chiudi un mese tra i primi tre', podium);
  add('specialista', 'Classifica', 'Specialista', 'Il numero uno del gruppo per una bevanda', specialist);

  // --- abitudini ---
  const hours = mine.map((d) => new Date(d.drunk_at).getHours());
  let run = 0, best = 0, last = null;
  for (const d of mine) { run = d.kind === last ? run + 1 : 1; last = d.kind; best = Math.max(best, run); }
  const months = new Set(mine.map((d) => new Date(d.drunk_at).getMonth()));
  let mrun = 0, mbest = 0;
  for (let m = 0; m < 12; m++) { mrun = months.has(m) ? mrun + 1 : 0; mbest = Math.max(mbest, mrun); }
  const weekend = myNights.some((n) => {
    if (new Date(n + 'T12:00:00').getDay() !== 5) return false;
    const d = dayNum(n);
    const s = (x) => { const t = new Date((d + x) * 864e5); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
    return myNightSet.has(s(1)) && myNightSet.has(s(2));
  });
  add('fedele', 'Abitudini', 'Fedelissimo', 'Bevute in 10 serate diverse', myNights.length, 10);
  add('aperitivo', 'Abitudini', 'Ora dell\'aperitivo', '10 bevute tra le 18 e le 21', hours.filter((h) => h >= 18 && h < 21).length, 10);
  add('pranzo', 'Abitudini', 'Pranzo lungo', 'Una bevuta tra mezzogiorno e le tre', hours.some((h) => h >= 12 && h < 15) ? 1 : 0);
  add('tradizione', 'Abitudini', 'Tradizione bresciana', 'Pirlo e digestivo nella stessa serata', myNights.some((n) => nights[n].mine.has('pirlo') && nights[n].mine.has('digestivo')) ? 1 : 0);
  add('weekend', 'Abitudini', 'Weekend lungo', 'Venerdì, sabato e domenica dello stesso weekend', weekend ? 1 : 0);
  add('abitudinario', 'Abitudini', 'Abitudinario', '10 volte di fila la stessa bevanda', best, 10);
  add('costante', 'Abitudini', 'Costante', 'Almeno una bevuta al mese per 6 mesi di fila', mbest, 6);
  add('anno', 'Abitudini', 'Tutto l\'anno', 'Almeno una bevuta in ogni mese', months.size, 12);

  // --- pause e autista ---
  const nums = myNights.map(dayNum);
  let gap = 0, back = 0;
  for (let i = 1; i < nums.length; i++) { const g = nums[i] - nums[i - 1]; gap = Math.max(gap, g); if (g >= 31) back = 1; }
  if (nums.length) gap = Math.max(gap, dayNum(nightOf(nowD.toISOString())) - nums[nums.length - 1]);
  const tonight = nightOf(nowD.toISOString());
  const drove = drivers.filter((r) => r.user_id === uid && r.night < tonight && !(nights[r.night]?.mine.size)).length;
  add('zen', 'Pause', 'Settimana zen', 'Una settimana intera senza segnare nulla', nums.length && gap >= 8 ? 1 : 0);
  add('ritorno', 'Pause', 'Il ritorno', 'Torni a segnare dopo un mese di pausa', back);
  add('autista1', 'Pause', 'Autista designato ★', 'Guidi tu e non bevi: una serata', drove, 1, 'auto');
  add('autista5', 'Pause', 'Autista designato ★★', '5 serate da autista', drove, 5, 'auto');
  add('autista10', 'Pause', 'Autista designato ★★★', '10 serate da autista', drove, 10, 'auto');
  const hydrated = myNights.filter((n) => waterNights.has(n)).length;
  add('acqua1', 'Pause', 'Idratato ★', 'Anche acqua in 5 serate', hydrated, 5, 'acqua');
  add('acqua2', 'Pause', 'Idratato ★★', 'Anche acqua in 20 serate', hydrated, 20, 'acqua');

  // --- feste ---
  const y = ctx.year;
  add('capodanno', 'Feste', 'Capodanno', 'Un brindisi la sera del 31 dicembre', myNightSet.has(`${y}-12-31`) ? 1 : 0);
  add('valentino', 'Feste', 'San Valentino', 'Un brindisi il 14 febbraio', myNightSet.has(`${y}-02-14`) ? 1 : 0);
  add('ferragosto', 'Feste', 'Ferragosto', 'Un brindisi il 15 agosto', myNightSet.has(`${y}-08-15`) ? 1 : 0);
  add('natale', 'Feste', 'Natale', 'Un brindisi il 25 dicembre', myNightSet.has(`${y}-12-25`) ? 1 : 0);

  return out;
}

// Dati per "Il tuo anno in sorsi"
export function wrapData(uid, allDrinks, ctx) {
  const mineAll = allDrinks.filter((d) => d.user_id === uid);
  const drinks = allDrinks.filter((d) => isAlc(ctx, d.kind));
  const mine = drinks.filter((d) => d.user_id === uid);
  const spent = mineAll.reduce((s, d) => s + (Number(d.price) || 0), 0);
  const pl = {};
  for (const d of mineAll) if (d.place) { const k = d.place.trim(); pl[k] = (pl[k] || 0) + 1; }
  const place = Object.entries(pl).sort((a, b) => b[1] - a[1])[0] || null;
  const water = mineAll.filter((d) => !isAlc(ctx, d.kind)).reduce((s, d) => s + (d.qty || 1), 0);
  const q = mine.reduce((s, d) => s + (d.qty || 1), 0);
  const p = mine.reduce((s, d) => s + (d.points || 0), 0);
  const perKind = {};
  for (const d of mine) perKind[d.kind] = (perKind[d.kind] || 0) + (d.qty || 1);
  const fav = Object.entries(perKind).sort((a, b) => b[1] - a[1])[0] || null;
  const months = Array(12).fill(0);
  for (const d of mine) months[new Date(d.drunk_at).getMonth()] += d.points || 0;
  const bestM = months.indexOf(Math.max(...months));
  const wd = Array(7).fill(0);
  for (const d of mine) wd[new Date(new Date(d.drunk_at).getTime() - 6 * 36e5).getDay()]++;
  const bestWd = wd.indexOf(Math.max(...wd));
  const bands = { pranzo: 0, aperitivo: 0, dopocena: 0, notte: 0, giorno: 0 };
  for (const d of mine) {
    const h = new Date(d.drunk_at).getHours();
    bands[h >= 12 && h < 15 ? 'pranzo' : h >= 17 && h < 21 ? 'aperitivo' : h >= 21 ? 'dopocena' : h < 6 ? 'notte' : 'giorno']++;
  }
  const band = Object.entries(bands).sort((a, b) => b[1] - a[1])[0][0];
  // amico più presente
  const T = (d) => new Date(d.drunk_at).getTime();
  const buddy = {};
  for (const d of mine) for (const o of drinks) if (o.user_id !== uid && Math.abs(T(o) - T(d)) <= 30 * 60e3) buddy[o.user_id] = (buddy[o.user_id] || 0) + 1;
  const bestBuddy = Object.entries(buddy).sort((a, b) => b[1] - a[1])[0] || null;
  const tot = {};
  for (const d of drinks) tot[d.user_id] = (tot[d.user_id] || 0) + (d.points || 0);
  const pos = 1 + Object.entries(tot).filter(([u, v]) => u !== uid && v > (tot[uid] || 0)).length;
  const nights = new Set(mine.map((d) => nightOf(d.drunk_at))).size;
  return { q, p, fav, months, bestM, bestWd, band, bestBuddy, pos, members: Object.keys(tot).length, nights, kinds: Object.keys(perKind).length, spent, place, places: Object.keys(pl).length, water };
}
