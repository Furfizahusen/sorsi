// sorsi · funzione "notify"
// Manda le notifiche push al gruppo:
//  - quando qualcuno segna una bevuta (messaggi a rotazione, con un po' di sfottò)
//  - a chi viene superato in classifica
//  - a tutti quando c'è un nuovo primo in classifica
//  - quando qualcuno dice "Stasera guido io"
//  - quando qualcuno reagisce a una tua bevuta o crea una serata
// Le notifiche restano dentro il gruppo di chi le manda. L'acqua non manda notifiche.
// Niente notifiche dall'1 alle 9 (ora italiana) e una sola notifica se uno segna più bevute in 10 minuti.
// Segreti richiesti (Edge Functions > Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

// ---------- testi (modificali pure) ----------
// {n} = nome, {w} = cosa ha bevuto ("una birra", "3 birre"), {p} = punti, {pos} = posizione
const DRINK = [
  "{n} ha bevuto {w}. Il podio trema.",
  "{n} ha bevuto {w}: +{p}. Qualcuno avvisi il secondo posto.",
  "{n} ha preso {w}. Prendete appunti.",
  "Notizia dell'ultima ora: {n} ha bevuto {w}.",
  "{n} ha bevuto {w}. La classifica prende nota.",
  "{n} ordina {w}. Il bancone ringrazia.",
  "{n} ha bevuto {w}. Grande stile, zero vergogna.",
  "Avvistamento: {n} con {w} in mano.",
  "{n} ha appena ordinato {w}. Il barista si commuove.",
  "{n}: {w}, +{p}. Ma chi si crede di essere?",
  "{n} ha bevuto {w}. Qualcuno avvisi l'Unesco.",
  "Ultim'ora dal bancone: {n} ha bevuto {w}.",
  "{n} ha bevuto {w}. Classifica aggiornata, ego pure.",
  "{n} ha bevuto {w}. Lo scriveranno nei libri di storia. Forse.",
  "{n} ha bevuto {w}. Tutto sotto controllo. Più o meno.",
  "{n} ha bevuto {w}. Applausi dal fondo della sala.",
  "{n} ha bevuto {w}. Non scherza mai, eh.",
  "{n} ha bevuto {w}. Fonti attendibili confermano.",
  "Breaking: {n} ha alzato il gomito con {w}.",
  "{n} ha bevuto {w}. Il gruppo è stato avvisato.",
  "{n}: {w}. Meritato? Discutibile.",
  "{n} ha bevuto {w}. Da oggi si parla con rispetto.",
  "Cin cin a distanza: {n} ha bevuto {w}.",
  "{n} ha bevuto {w}. Il bar sotto casa ha un nuovo idolo.",
  "{n} ha bevuto {w}. Il gomito ringrazia per l'allenamento.",
  "{n} ha bevuto {w}. Intanto, in classifica, qualcuno suda.",
];
const LEADER = [
  "Cambio al vertice: {n} è primo in classifica.",
  "{n} si prende la vetta. Gli altri inseguono.",
  "Nuovo re del bancone: {n} passa in testa.",
  "{n} è in testa alla classifica. Inchinatevi.",
  "Colpo di scena: {n} è primo.",
];
const DETHRONED = [
  "{n} ti ha tolto il primo posto. Il trono scotta.",
  "Addio vetta: {n} ti ha superato ed è primo.",
  "{n} ti ha detronizzato. Ora sei {pos}°.",
];
const OVERTAKEN = [
  "{n} ti ha appena superato in classifica. Ora sei {pos}°.",
  "Sorpasso! {n} ti è passato davanti: sei {pos}°.",
  "{n} ti ha messo la freccia. Scendi al {pos}° posto.",
  "Occhio allo specchietto: {n} ti ha sorpassato. Sei {pos}°.",
];
const DRIVER = [
  "{n} stasera guida. Rispetto.",
  "{n} stasera fa l'autista. Ditegli grazie.",
  "Stasera guida {n}. Eroe silenzioso.",
  "{n} ha le chiavi della macchina stasera. Stima.",
];

const REACT_CIN = [
  "{n} ha fatto cin cin alla tua bevuta ({w}).",
  "Cin cin! {n} brinda con te ({w}).",
  "{n} approva la tua bevuta ({w}).",
];
const REACT_LOL = [
  "{n} ride della tua bevuta ({w}).",
  "La tua bevuta ({w}) ha fatto ridere {n}.",
  "{n} ha visto la tua bevuta ({w}) e non si è più ripreso.",
];
const EVENT = [
  "{n} ha creato la serata «{e}». Segnatevi la data.",
  "Nuova serata in arrivo: «{e}», by {n}.",
  "«{e}»: {n} ha già deciso, voi preparatevi.",
];

// ---------- utilità ----------
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const fill = (t: string, v: Record<string, unknown>) => {
  const s = t.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const rome = (d: Date) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", year: "numeric", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(d).map((x) => [x.type, x.value]),
  );
  return { year: Number(p.year), hour: Number(p.hour) };
};

// Chi viene superato e se c'è un nuovo primo, dati i totali DOPO la bevuta
export function rankEvents(after: Record<string, number>, author: string, pts: number) {
  const ids = Object.keys(after);
  const before: Record<string, number> = { ...after, [author]: (after[author] ?? 0) - pts };
  const others = ids.filter((i) => i !== author);
  const maxOthers = Math.max(0, ...others.map((i) => after[i]));
  const aB = before[author] ?? 0, aA = after[author] ?? 0;
  const leaderChange = others.length > 0 && aA > maxOthers && !(aB > maxOthers);
  const oldLeaders = leaderChange ? others.filter((i) => after[i] === maxOthers && maxOthers > 0) : [];
  const overtaken: Record<string, number> = {};
  for (const u of others) {
    if (after[u] > 0 && after[u] >= aB && after[u] < aA) overtaken[u] = 1 + ids.filter((i) => after[i] > after[u]).length;
  }
  return { leaderChange, oldLeaders, overtaken };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    // Chiave segreta: quella nuova (sb_secret_...) se c'è, altrimenti la vecchia service_role
    let secret: string | undefined;
    try {
      const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
      secret = keys.default ?? (Object.values(keys)[0] as string | undefined);
    } catch { /* niente */ }
    secret ??= Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, secret!);

    // Chi sta chiamando?
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: auth } = await admin.auth.getUser(jwt);
    const user = auth?.user;
    if (!user) return json({ error: "unauthorized" }, 401);

    // Ore di silenzio
    const now = rome(new Date());
    if (now.hour >= 1 && now.hour < 9) return json({ quiet: true });

    const body = await req.json().catch(() => ({}));
    const { data: me } = await admin.from("profiles").select("nickname, group_id").eq("id", user.id).single();
    if (!me?.group_id) return json({ skipped: "no_group" });
    const n = me.nickname ?? "Qualcuno";
    const messages: Record<string, string> = {}; // destinatario -> testo
    // Titolo per tipo di avviso: iOS aggiunge già "from sorsi." sotto il titolo
    const titles: Record<string, string> = {}; // destinatario -> titolo
    // solo le persone dello stesso gruppo
    const { data: mates } = await admin.from("profiles").select("id").eq("group_id", me.group_id).neq("id", user.id);
    const mateIds = (mates ?? []).map((m) => m.id as string);
    const { data: subs } = mateIds.length
      ? await admin.from("push_subscriptions").select("endpoint, p256dh, auth, user_id").in("user_id", mateIds)
      : { data: [] as any[] };
    const recipients = [...new Set((subs ?? []).map((s) => s.user_id as string))];
    let tag = "sorsi";

    if (body.type === "reaction") {
      const { data: d } = await admin.from("drinks").select("id, user_id, kind, group_id, drink_types(label)").eq("id", body.drink_id).single();
      const { data: r } = await admin.from("reactions").select("created_at").eq("drink_id", body.drink_id).eq("user_id", user.id).eq("kind", body.kind).maybeSingle();
      if (!d || !r || d.group_id !== me.group_id || d.user_id === user.id) return json({ skipped: true });
      const w = String((d as any).drink_types?.label ?? d.kind).toLowerCase();
      if (recipients.includes(d.user_id)) {
        messages[d.user_id] = fill(pick(body.kind === "lol" ? REACT_LOL : REACT_CIN), { n, w });
        titles[d.user_id] = body.kind === "lol" ? "Risata" : "Cin cin";
      }
      tag = `react-${d.id}`;
    } else if (body.type === "event") {
      const { data: ev } = await admin.from("events").select("id, name, created_by, created_at").eq("id", body.event_id).single();
      if (!ev || ev.created_by !== user.id || Date.now() - new Date(ev.created_at).getTime() > 5 * 60 * 1000) return json({ skipped: true });
      for (const r of recipients) { messages[r] = fill(pick(EVENT), { n, e: ev.name }); titles[r] = "Nuova serata"; }
      tag = `event-${ev.id}`;
    } else if (body.type === "driver") {
      const { data: dr } = await admin.from("drivers").select("created_at").eq("user_id", user.id)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!dr || Date.now() - new Date(dr.created_at).getTime() > 5 * 60 * 1000) return json({ skipped: true });
      for (const r of recipients) { messages[r] = fill(pick(DRIVER), { n }); titles[r] = "Stasera guida " + n; }
      tag = `driver-${user.id}`;
    } else {
      const { data: d } = await admin.from("drinks")
        .select("id, user_id, kind, qty, points, drunk_at, created_at, drink_types(one, many, alcohol)")
        .eq("id", body.drink_id).single();
      if (!d || d.user_id !== user.id) return json({ error: "not_found" }, 404);
      if (Date.now() - new Date(d.created_at).getTime() > 5 * 60 * 1000) return json({ skipped: true });
      const dt = (d as any).drink_types ?? {};
      if (dt.alcohol === false || d.points === 0) return json({ skipped: "acqua" });
      const w = d.qty > 1 ? `${d.qty} ${dt.many ?? d.kind}` : (dt.one ?? d.kind);
      const p = `${d.points} ${d.points === 1 ? "punto" : "punti"}`;
      tag = `drink-${d.id}`;

      // Più bevute in pochi minuti: una sola notifica "normale"
      const since = new Date(new Date(d.created_at).getTime() - 10 * 60 * 1000).toISOString();
      const { count } = await admin.from("drinks").select("id", { count: "exact", head: true })
        .eq("user_id", user.id).neq("id", d.id).gte("created_at", since);
      const burst = (count ?? 0) > 0;

      // Classifica dell'anno: sorpassi e nuovo primo
      const { data: tot } = await admin.rpc("year_totals", { y: rome(new Date(d.drunk_at)).year, g: me.group_id });
      const after: Record<string, number> = {};
      for (const t of tot ?? []) after[t.user_id] = Number(t.points);
      for (const id of mateIds) after[id] ??= 0;
      const ev = rankEvents(after, user.id, d.points);

      for (const r of recipients) {
        if (ev.oldLeaders.includes(r)) { messages[r] = fill(pick(DETHRONED), { n, pos: ev.overtaken[r] ?? 2 }); titles[r] = "Primo posto perso"; }
        else if (ev.overtaken[r]) { messages[r] = fill(pick(OVERTAKEN), { n, pos: ev.overtaken[r] }); titles[r] = "Sorpasso"; }
        else if (ev.leaderChange) { messages[r] = fill(pick(LEADER), { n }); titles[r] = "Nuovo primo"; }
        else if (!burst) { messages[r] = fill(pick(DRINK), { n, w, p }); titles[r] = "Nuova bevuta"; }
      }
    }

    webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);
    let sent = 0;
    await Promise.all((subs ?? []).filter((s) => messages[s.user_id]).map(async (s) => {
      const payload = JSON.stringify({ title: titles[s.user_id] ?? "sorsi.", body: messages[s.user_id], url: "./#attivita", tag });
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as any)?.statusCode;
        if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        else console.error("push error", code, (e as any)?.body ?? e);
      }
    }));
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
