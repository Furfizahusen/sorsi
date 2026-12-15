# sorsi. — contesto del progetto

Leggi questo file prima di fare qualsiasi cosa. Riassume tutto quello che è stato deciso e costruito in una chat con Claude (13–14 dicembre 2026), così si riparte da qui senza rispiegare niente.

## Chi e cosa

- **Lorenzo Farfaglia**: progetto **personale**, non di lavoro. È anche una prova generale per futuri applicativi aziendali.
- **sorsi.** è una web app installabile (PWA) per segnare le bevute dell'anno con gli amici: punti, classifica, livelli, riconoscimenti, notifiche push, riepilogo di fine anno.
- **Lancio: martedì 22 dicembre 2026.** La locandina è già pronta e condivisa (`materiali/locandina-22-dicembre.jpg`).
- Si risponde e si scrive in **italiano**.

## Stato attuale

- **Online dal 15 dicembre 2026:** https://furfizahusen.github.io/sorsi/
  - GitHub (account personale `Furfizahusen`): https://github.com/Furfizahusen/sorsi. Pages si pubblica con GitHub Actions a ogni push su `main`.
  - Supabase: organizzazione "sorsi", progetto `sorsi`, ref `bqgklfnxdkbypxrvhemp`, regione eu-central-1. Lo schema v3 è eseguito, la funzione `notify` è pubblicata con `--no-verify-jwt`, i secrets VAPID sono impostati e "Confirm email" è disattivata.
  - La password del database è in `NON-CARICARE-password-db.txt`, locale e in `.gitignore`.
  - CLI: `npx supabase@latest … --remote=bqgklfnxdkbypxrvhemp`, ad esempio `db query`; per le sole letture usa `--read-only`.
  - Lorenzo è super amministratore (profilo "Furfizahusen"). Il primo gruppo è stato rinominato "25035 Boyz" e ha un codice nuovo, non più `CAMBIAMI`.
- Lorenzo ha già creato gli account **GitHub** e **Supabase**, con la sua **mail personale**. Vuole tenere separati gli account personali e quelli aziendali: in futuro farà un account GitHub aziendale a parte. Non usare credenziali o organizzazioni aziendali per questo progetto.
- **Notifiche push provate il 15/12 su due iPhone** (Lorenzo e Paul), anche a telefono bloccato: bevuta, reazioni, autista. Ancora da provare: sorpasso e nuovo primo come banner, serata, ore di silenzio (1–9) e coda offline.

## Scelte già fatte (non rimetterle in discussione senza chiedere)

| Tema | Decisione |
|---|---|
| Tipo di app | PWA gratuita (niente App Store: costa 99 USD/anno). Hosting su GitHub Pages, backend Supabase (piano gratuito). |
| Grafica | Stile **"Aurora Champagne"**: fondo scuro `#0d0b0a`, aloni sfocati oro `#d8b26e` / rosa antico `#c47a8a` / petrolio `#3f8f8a`, vetro smerigliato, accento `#ecd09a`. Titoli in **Fraunces corsivo**, testo in **Sora**. Bollicine che salgono sullo sfondo, livello mostrato come calice che si riempie, pulsanti bevande con il "liquido" del loro colore. |
| Icona | Variante **A**: scritta "sorsi." in Sora bold bianca con punto oro su fondo scuro (`app/icons/`, proposte in `materiali/proposte-icona.png`). |
| Bevande | Birra 2, Vino 1, Pirlo 1, Digestivo 1, Spirito 2, Shot 1, Camparino 1, Drink 2, **Acqua 0** (non alcolica: non conta come bevuta). I punti sono provvisori: Lorenzo ci sta ancora pensando. Si cambiano nella tabella `drink_types`. |
| Livelli | Astemio 0 · Assaggiatore 25 · Habitué 75 · Veterano del bancone 150 · Oste 300 · **Gran Maestro del brindisi** 500 (punti dell'anno, ripartono ogni anno). |
| Riconoscimenti | 60, calcolati dalle bevute dell'anno (`app/badges.js`): stelle per bevanda, inizi, compagnia, classifica, abitudini, pause/autista/idratazione, feste. |
| Gruppi | Ogni compagnia è un gruppo separato con il suo codice d'invito e vede solo i propri dati. Lorenzo è **super amministratore**: vede e gestisce tutti i gruppi dall'app. Una persona sta in un solo gruppo. |
| Notifiche | Restano dentro il gruppo. 26 messaggi di sfottò a rotazione, puntati sulla **classifica e sulle persone**. Avvisi per sorpasso, nuovo primo, autista, reazioni e serate. Silenzio dall'1 alle 9, una sola notifica per le raffiche, nessuna per l'acqua. |
| Tono | Ironico sì, ma **niente testi che invitano a bere di più** (scelta concordata). In app ci sono "Stasera guido io", la conferma se l'autista prova a segnare un alcolico e "bevete responsabilmente". |
| Esclusi | **Foto**: Lorenzo non le vuole. |

## Struttura

```
sorsi/
├─ CLAUDE.md                  questo file
├─ GUIDA.md                   guida manuale passo passo (senza Claude Code)
├─ NON-CARICARE-chiavi-notifiche.txt   chiavi VAPID: SOLO nei Secrets di Supabase, mai su GitHub (.gitignore)
├─ .github/workflows/pages.yml         pubblica app/ su GitHub Pages a ogni push su main
├─ app/                       la web app (statica, niente build)
│  ├─ index.html  styles.css  app.js  badges.js  config.js  sw.js  manifest.webmanifest
│  └─ icons/                  icona A (192, 512, maskable, apple-touch)
├─ supabase/
│  ├─ schema.sql              database completo (v3, gruppi): eseguire una volta su progetto nuovo
│  └─ functions/notify/index.ts   Edge Function delle notifiche push
└─ materiali/                 locandina, proposte icona, screenshot di riferimento
```

### app/
- **Niente framework e niente build**: ES modules nel browser. `supabase-js` arriva da jsDelivr, versione fissata `2.119.2`.
- `config.js`: **da compilare** con `SUPABASE_URL` e la chiave **publishable** (o anon). La `VAPID_PUBLIC_KEY` c'è già. Non mettere mai chiavi secret o service_role.
- `app.js`: tutto lo stato in `S`. Le viste sono funzioni `vXxx()` che restituiscono HTML (i dati vanno sempre passati con `esc()`), gli eventi sono delegati con `data-act` e la navigazione usa l'hash (`#home`, `#gruppo`…).
  - **Viste:** home, gruppo (classifica anno/mese, serate, locali), nuova, modifica, stats ("Il tuo anno"), premi, amico, serata, serata-nuova, attività, wrapped, profilo, admin, auth, join.
  - **Funzioni:** coda offline in `localStorage` (`sorsi-queue`), realtime su drinks/reactions/events/drivers, iscrizione push, immagine del wrapped su canvas condivisa con Web Share.
- `sw.js`: rete prima, cache poi, più push e notificationclick. **Aumentare `CACHE`** (oggi `sorsi-v4`) a ogni rilascio.
- La "serata" va dalle 6:00 alle 6:00 del giorno dopo (`nightOf`).

### supabase/schema.sql (v3)
- **Tabelle:** `drink_types`, `groups`, `group_codes` (solo admin), `profiles` (group_id, is_admin), `drinks` (group_id, place, price), `reactions`, `events`, `drivers`, `push_subscriptions`.
- **Regole di accesso:** RLS su tutto. `can_see(group_id)` = stesso gruppo oppure admin. Gli utenti possono aggiornare solo alcune colonne: su `profiles` solo `nickname`; su `drinks` solo `kind`, `qty`, `drunk_at`, `place` e `price`. Punti e gruppo li impostano i trigger.
- **Funzioni:**
  - `join_group(code, nick)`;
  - `year_totals(y, g)`, solo service_role;
  - per l'amministratore: `admin_groups()`, `admin_members()`, `admin_save_group()`, `admin_delete_group()`, `admin_move_user()` (usa il flag `sorsi.moving`) e `admin_remove_user()`.
- Crea il primo gruppo "I miei amici" con codice `CAMBIAMI`.
- **Già provato** su un Postgres 16 locale con stub di `auth`: isolamento tra gruppi, poteri dell'admin, spostamenti, colonne bloccate, ricalcolo punti.

### supabase/functions/notify
- **Chiamata dall'app** con `functions.invoke('notify', {body})`, dove `body` è uno di questi:
  - `{drink_id}`
  - `{type:'driver'}`
  - `{type:'reaction', drink_id, kind}`
  - `{type:'event', event_id}`
- **Controlli:** verifica da sola l'utente (`auth.getUser(jwt)`), quindi la "Verify JWT" della funzione va **disattivata**. Usa `SUPABASE_SECRET_KEYS` (chiavi nuove) oppure `SUPABASE_SERVICE_ROLE_KEY`.
- **Secrets richiesti:** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (in `NON-CARICARE-chiavi-notifiche.txt`) e `VAPID_SUBJECT`. Oggi vale `https://furfizahusen.github.io/sorsi/`; va bene anche una `mailto:` con una mail **vera**. Con un valore non valido (era rimasto il segnaposto `mailto:la-tua-email`) Apple rifiuta ogni invio con `403 BadJwtToken`, mentre la funzione risponde comunque 200: per capirlo bisogna guardare i log.
- **Libreria push:** `npm:web-push@3.6.7`. Se in Deno dà problemi, l'alternativa è `jsr:@negrel/webpush`.
- La logica di sorpassi e nuovo primo (`rankEvents`) è stata provata a parte.

## Pubblicazione con Claude Code (da fare)

Chiedi a Lorenzo di fare lui i login. Non chiedergli mai password né chiavi in chat, e non scrivere segreti in file che finiscono su GitHub.

1. **Supabase:** crea il progetto `sorsi`, regione Central EU (Frankfurt).
   - Esegui `supabase/schema.sql`: con la CLI (`supabase login`, `supabase link --project-ref <ref>`, poi `psql` con la stringa di connessione) oppure facendolo incollare a Lorenzo nel SQL Editor.
   - In Authentication → Email disattiva **Confirm email**.
   - Deploy della funzione: `supabase functions deploy notify --no-verify-jwt`.
   - Secrets: `supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:…`, con i valori letti dal file locale e senza mai stamparli nell'output.
2. **App:** compila `app/config.js` con il Project URL e la publishable key.
3. **GitHub** (account **personale**): `gh repo create sorsi --public --source . --push`. Il repo pubblico serve per Pages gratis e non contiene segreti grazie al `.gitignore`. Poi Settings → Pages → Source: **GitHub Actions**. Indirizzo finale: `https://<utente>.github.io/sorsi/`. Il nome utente GitHub finisce nell'URL: cambiarlo dopo rompe le app installate.
4. **Admin:** dopo che Lorenzo si è registrato nell'app, `update public.profiles set is_admin = true where id = (select id from auth.users where email = '<sua mail>');`. Poi dal Pannello amministratore cambia il codice di "I miei amici" e crea gli altri gruppi.
5. **Prova dal vivo:** su iPhone, Safari → Aggiungi alla schermata Home → apri dall'icona → registrati → Attività → attiva le notifiche. Prova con almeno un secondo account e un secondo telefono: notifica bevuta, sorpasso, nuovo primo, reazione, serata, autista, ore di silenzio, coda offline (modalità aereo). Guarda i log della funzione in caso di problemi.

## Idee per dopo (non ancora fatte)

- Versione quadrata della locandina per un post.
- Dominio proprio (es. `sorsi.app`, a pagamento) per non dipendere dal nome utente GitHub.
- Funzioni discusse e scartate per ora: foto.
- Promemoria: con il piano gratuito Supabase mette in pausa il progetto dopo 7 giorni senza uso.

## Link utili (artifact su claude.ai, account di Lorenzo)

- Proposte grafiche e schermate in stile Champagne: https://claude.ai/artifact/ChZaD8kcaqbficPAEXDDYJ
- Locandina 22 dicembre: https://claude.ai/artifact/UZbzoEL4jKnYhpEy5f89ci
