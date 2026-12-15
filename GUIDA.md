# sorsi · come metterla online

> **Con Claude Code è più veloce:** apri questa cartella in Claude Code e scrivi «Leggi CLAUDE.md e mettiamo online sorsi». Fa lui quasi tutto; tu fai solo gli accessi. Questa guida serve se preferisci fare a mano.

Tempo: circa 30–45 minuti, da fare **al computer** (dal telefono è scomodo).
Ti servono: l'account Supabase, l'account GitHub e questa cartella.

## Cosa c'è nella cartella

| Cartella / file | A cosa serve | Dove va |
|---|---|---|
| `app/` | L'app vera e propria | Su GitHub |
| `supabase/schema.sql` | Il database | Nel SQL Editor di Supabase |
| `supabase/functions/notify/index.ts` | Le notifiche push | In Supabase, Edge Functions |
| `NON-CARICARE-chiavi-notifiche.txt` | Chiavi segrete delle notifiche | Solo nei Secrets di Supabase, **mai su GitHub** |

---

## Parte 1 · Supabase (il database)

**1. Crea il progetto**
- Su supabase.com → *New project*.
- Nome: `sorsi`. Regione: **Central EU (Frankfurt)**.
- Scegli una password del database e salvala da qualche parte (non servirà spesso).
- Aspetta un paio di minuti che il progetto sia pronto.

**2. Crea le tabelle**
- Menu a sinistra → *SQL Editor* → *New query*.
- Apri `supabase/schema.sql`, copia tutto, incolla e premi **Run**. Deve dire "Success".
- Lo schema crea già il primo gruppo, **"I miei amici"**, con codice d'invito `CAMBIAMI`. Nome e codice li cambi poi comodamente dall'app (Parte 5).

**3. Togli la conferma via email**
- *Authentication* → *Sign In / Providers* (o *Providers*) → *Email*.
- Disattiva **Confirm email** e salva. Così gli amici entrano subito, senza aspettare una mail.

**4. Crea la funzione delle notifiche**
- *Edge Functions* → *Deploy a new function* → *Via Editor*.
- Nome: **`notify`** (esattamente così).
- Cancella il codice di esempio, incolla tutto `supabase/functions/notify/index.ts` e premi **Deploy function**.
- Nelle impostazioni della funzione (*Details* o *Settings*) **disattiva la verifica JWT** ("Verify JWT" / "Enforce JWT verification"): la funzione controlla già da sola chi la chiama.

**5. Inserisci le chiavi delle notifiche**
- *Edge Functions* → *Secrets* (oppure *Project Settings* → *Edge Functions*).
- Aggiungi i tre valori che trovi in `NON-CARICARE-chiavi-notifiche.txt`:
  - `VAPID_PUBLIC_KEY`
  - `VAPID_PRIVATE_KEY`
  - `VAPID_SUBJECT` → scrivi `mailto:` seguito dalla tua email, per esempio `mailto:lorenzo@esempio.it`

**6. Copia indirizzo e chiave del progetto**
- *Project Settings* → *API Keys* (o *Data API*).
- Ti servono due cose:
  - **Project URL**, tipo `https://abcdefgh.supabase.co`
  - **Publishable key** (`sb_publishable_...`). Se vedi solo le chiavi vecchie, va bene anche la **anon** key.
- ⚠️ **Non usare mai** la *secret* o la *service_role* key nell'app.

---

## Parte 2 · Configura l'app

Apri `app/config.js` con un editor di testo (anche il Blocco note) e sostituisci:

```js
export const SUPABASE_URL = 'https://XXXX.supabase.co';            // ← il tuo Project URL
export const SUPABASE_KEY = 'INCOLLA_QUI_LA_CHIAVE_ANON_O_PUBLISHABLE'; // ← la publishable key
```

Lascia com'è la riga `VAPID_PUBLIC_KEY`. Salva.

---

## Parte 3 · GitHub (pubblicazione)

**1. Crea il repository**
- github.com → **+** in alto a destra → *New repository*.
- Nome: `sorsi`. Visibilità: **Public** (con l'account gratuito GitHub Pages funziona solo sui repository pubblici; dentro non ci sono segreti).
- Premi *Create repository*.

**2. Carica i file**
- Nella pagina del repository clicca *uploading an existing file*.
- Trascina **il contenuto** della cartella `app/` (i file `index.html`, `app.js`, … e la cartella `icons`), **non** la cartella `app` stessa.
- In fondo premi *Commit changes*.

**3. Accendi GitHub Pages**
- *Settings* → *Pages*.
- *Source*: **Deploy from a branch** → Branch **main** e cartella **/ (root)** → *Save*.
- Dopo 1–2 minuti l'app è online su:
  **`https://TUO-NOME-UTENTE.github.io/sorsi/`**

---

## Parte 4 · Installala sull'iPhone

1. Apri l'indirizzo in **Safari**.
2. Tocca **Condividi** → **Aggiungi alla schermata Home**.
3. Apri sorsi **dall'icona** (non da Safari).
4. *Registrati* con email, password, soprannome e il codice `CAMBIAMI`.
5. Vai su **Attività** (la campanella) e accendi le **notifiche**.

---

## Parte 5 · Diventa amministratore e crea i gruppi

**1. Rendi amministratore il tuo account** (una volta sola). Nel SQL Editor di Supabase, con la tua email:
```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'tua@email.it');
```
Chiudi e riapri l'app: in **Profilo** compare **Pannello amministratore**.

**2. Dal pannello puoi:**
- cambiare nome e **codice d'invito** di "I miei amici" (mettine uno tuo, così `CAMBIAMI` non funziona più);
- creare un **nuovo gruppo** per ogni compagnia, ognuno con il suo codice;
- **guardare** qualsiasi gruppo (il banner azzurro in alto ti riporta al tuo);
- **spostare** una persona in un altro gruppo, con tutte le sue bevute, o **toglierla**;
- correggere o cancellare la bevuta di chiunque (apri il gruppo → Attività → matita).

**3. Inviti:** a ogni compagnia mandi il link dell'app e il **codice del suo gruppo**. Chi si registra con quel codice vede solo il suo gruppo: classifica, attività, serate e notifiche restano lì dentro.

---

## Se qualcosa non va

- **"Codice del gruppo sbagliato"**: controlla il codice del gruppo nel Pannello amministratore.
- **"Sei già in un gruppo"**: una persona può stare in un solo gruppo; spostala tu dal Pannello amministratore.
- **"Controlla la tua email per confermare"**: non hai disattivato *Confirm email* (passo 3).
- **Le notifiche non arrivano**: l'app va aperta dall'icona in Home e le notifiche accese in Attività. Controlla anche i log della funzione `notify` in Supabase (*Edge Functions* → `notify` → *Logs*).
- **Pagina bianca o "Quasi pronta"**: indirizzo o chiave in `config.js` sbagliati.
- **Modificare bevande e punti**: in Supabase → *Table Editor* → `drink_types`. Puoi cambiare `label` (nome sul pulsante), `one` e `many` (come appare nelle notifiche: "un pirlo", "pirli") e `points`. Non cambiare la colonna `kind`.
- **Ricalcolare i punti delle bevute già segnate** dopo aver cambiato i punteggi, nel SQL Editor:
  ```sql
  update public.drinks set qty = qty;
  ```
- **Modificare i testi delle notifiche**: sono in cima alla funzione `notify` (Edge Functions → `notify` → *Code*), modificali e premi *Deploy*.

Nota: con il piano gratuito Supabase mette in pausa il progetto dopo una settimana senza nessun utilizzo. Se lo usate, non succede; se succede, si riattiva dalla dashboard.
