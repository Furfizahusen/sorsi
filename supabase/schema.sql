-- sorsi · schema del database (v3: gruppi separati)
-- Incolla tutto nel SQL Editor di Supabase e premi Run (una volta sola, su un progetto nuovo).

-- ============ TABELLE ============

-- Bevande e punti (modificabili dal Table Editor)
create table public.drink_types (
  kind    text primary key,                -- codice interno: non cambiarlo
  label   text not null,                   -- nome sul pulsante
  one     text not null,                   -- "una birra"  (notifiche)
  many    text not null,                   -- "birre"      (notifiche: "3 birre")
  points  int  not null check (points between 0 and 10),
  alcohol boolean not null default true,   -- l'acqua non conta come bevuta alcolica
  sort    int  not null default 0
);
insert into public.drink_types (kind, label, one, many, points, alcohol, sort) values
  ('birra',     'Birra',     'una birra',             'birre',              2, true,  1),
  ('vino',      'Vino',      'un calice di vino',     'calici di vino',     1, true,  2),
  ('pirlo',     'Pirlo',     'un pirlo',              'pirli',              1, true,  3),
  ('digestivo', 'Digestivo', 'un digestivo',          'digestivi',          1, true,  4),
  ('spirito',   'Spirito',   'uno spirito',           'spiriti',            2, true,  5),
  ('shot',      'Shot',      'uno shot',              'shot',               1, true,  6),
  ('camparino', 'Camparino', 'un camparino',          'camparini',          1, true,  7),
  ('drink',     'Drink',     'un drink',              'drink',              2, true,  8),
  ('acqua',     'Acqua',     'un bicchiere d''acqua', 'bicchieri d''acqua', 0, false, 9);

-- Gruppi (compagnie): ognuno vede solo il proprio
create table public.groups (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
-- Codici d'invito: li vede solo l'amministratore
create table public.group_codes (
  group_id uuid primary key references public.groups on delete cascade,
  code     text not null unique check (char_length(code) between 3 and 40)
);

-- Profili
create table public.profiles (
  id         uuid primary key references auth.users on delete cascade,
  group_id   uuid references public.groups on delete set null,
  nickname   text not null check (char_length(nickname) between 1 and 24),
  is_admin   boolean not null default false,
  created_at timestamptz not null default now()
);

-- Bevute
create table public.drinks (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references public.profiles on delete cascade,
  group_id   uuid references public.groups on delete cascade,
  kind       text not null references public.drink_types,
  qty        int  not null default 1 check (qty between 1 and 20),
  points     int  not null default 0,
  drunk_at   timestamptz not null default now(),
  place      text check (place is null or char_length(place) <= 60),
  price      numeric(7,2) check (price is null or price between 0 and 9999),
  created_at timestamptz not null default now()
);
create index drinks_group_time_idx on public.drinks (group_id, drunk_at);

-- Reazioni ("cin cin", "risata")
create table public.reactions (
  drink_id   bigint not null references public.drinks on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles on delete cascade,
  kind       text not null check (kind in ('cin', 'lol')),
  group_id   uuid references public.groups on delete cascade,
  created_at timestamptz not null default now(),
  primary key (drink_id, user_id, kind)
);

-- Serate ed eventi
create table public.events (
  id         bigint generated always as identity primary key,
  group_id   uuid references public.groups on delete cascade,
  name       text not null check (char_length(name) between 1 and 50),
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  created_by uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- "Stasera guido io"
create table public.drivers (
  user_id    uuid not null default auth.uid() references public.profiles on delete cascade,
  group_id   uuid references public.groups on delete cascade,
  night      date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, night)
);

-- Iscrizioni alle notifiche push
create table public.push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references public.profiles on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

-- ============ FUNZIONI ============

create function public.my_group() returns uuid
language sql stable security definer set search_path = public as $$
  select group_id from profiles where id = auth.uid()
$$;
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false)
$$;
-- posso vedere le cose di questo gruppo?
create function public.can_see(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (g is not null and g = public.my_group()) or public.is_admin()
$$;

-- Punti e gruppo delle bevute li decide il database
create function public.drinks_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    select group_id into new.group_id from profiles where id = new.user_id;
  else
    new.user_id := old.user_id; new.created_at := old.created_at;
    -- il gruppo cambia solo quando l'amministratore sposta una persona
    if coalesce(current_setting('sorsi.moving', true), '') <> '1' then new.group_id := old.group_id; end if;
  end if;
  select dt.points * new.qty into new.points from drink_types dt where dt.kind = new.kind;
  return new;
end $$;
create trigger drinks_fill before insert or update on public.drinks
  for each row execute function public.drinks_fill();

create function public.fill_group_from_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select group_id into new.group_id from profiles where id = new.user_id;
  return new;
end $$;
create trigger drivers_group before insert on public.drivers for each row execute function public.fill_group_from_user();

create function public.events_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select group_id into new.group_id from profiles where id = new.created_by;
  return new;
end $$;
create trigger events_group before insert on public.events for each row execute function public.events_fill();

create function public.reactions_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select group_id into new.group_id from drinks where id = new.drink_id;
  return new;
end $$;
create trigger reactions_group before insert on public.reactions for each row execute function public.reactions_fill();

-- Entrare in un gruppo con il codice
create function public.join_group(code text, nick text) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select gc.group_id into g from group_codes gc where lower(gc.code) = lower(trim(join_group.code));
  if g is null then raise exception 'codice_errato'; end if;
  if exists (select 1 from profiles where id = auth.uid() and group_id is not null and group_id <> g and not is_admin) then
    raise exception 'gia_in_un_gruppo';
  end if;
  insert into profiles (id, group_id, nickname) values (auth.uid(), g, trim(nick))
  on conflict (id) do update set group_id = excluded.group_id, nickname = excluded.nickname;
end $$;

-- Totali dell'anno per persona in un gruppo (li usa solo la funzione delle notifiche)
create function public.year_totals(y int, g uuid) returns table (user_id uuid, points bigint)
language sql stable security definer set search_path = public as $$
  select d.user_id, sum(d.points)::bigint
  from drinks d
  where d.group_id = g
    and d.drunk_at >= make_timestamptz(y, 1, 1, 0, 0, 0, 'Europe/Rome')
    and d.drunk_at <  make_timestamptz(y + 1, 1, 1, 0, 0, 0, 'Europe/Rome')
  group by d.user_id
$$;
revoke execute on function public.year_totals(int, uuid) from public, anon, authenticated;
grant execute on function public.year_totals(int, uuid) to service_role;

-- ---- Funzioni dell'amministratore ----
create function public.admin_groups() returns table (id uuid, name text, code text, members bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo_admin'; end if;
  return query
    select g.id, g.name, gc.code, (select count(*) from profiles p where p.group_id = g.id)
    from groups g left join group_codes gc on gc.group_id = g.id order by g.created_at;
end $$;

create function public.admin_members() returns table (id uuid, nickname text, email text, group_id uuid, is_admin boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo_admin'; end if;
  return query
    select p.id, p.nickname, u.email::text, p.group_id, p.is_admin
    from profiles p join auth.users u on u.id = p.id order by p.nickname;
end $$;

create function public.admin_save_group(gid uuid, gname text, gcode text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid := gid;
begin
  if not public.is_admin() then raise exception 'solo_admin'; end if;
  if g is null then insert into groups (name) values (trim(gname)) returning id into g;
  else update groups set name = trim(gname) where id = g; end if;
  insert into group_codes (group_id, code) values (g, trim(gcode))
  on conflict (group_id) do update set code = excluded.code;
  return g;
end $$;

create function public.admin_delete_group(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo_admin'; end if;
  delete from groups where id = gid;
end $$;

-- Sposta una persona in un altro gruppo (le sue bevute la seguono)
create function public.admin_move_user(uid uuid, gid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo_admin'; end if;
  perform set_config('sorsi.moving', '1', true);
  update profiles set group_id = gid where id = uid;
  update drinks set group_id = gid where user_id = uid;
  update drivers set group_id = gid where user_id = uid;
  update reactions set group_id = gid where drink_id in (select id from drinks where user_id = uid);
end $$;

-- Toglie una persona da sorsi (cancella profilo e bevute; l'account resta ma non vede più niente)
create function public.admin_remove_user(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo_admin'; end if;
  if uid = auth.uid() then raise exception 'non_puoi_toglierti'; end if;
  delete from profiles where id = uid;
end $$;

-- ============ PERMESSI ============
revoke all on all tables in schema public from anon;
revoke insert, update, delete on public.groups, public.group_codes, public.drink_types from authenticated;
revoke all on public.group_codes from authenticated;
-- di profili e bevute si possono modificare solo alcune colonne
revoke insert, update on public.profiles from authenticated;
grant update (nickname) on public.profiles to authenticated;
revoke update on public.drinks from authenticated;
grant update (kind, qty, drunk_at, place, price) on public.drinks to authenticated;
revoke update on public.events from authenticated;
grant update (name, starts_at, ends_at) on public.events to authenticated;

alter table public.drink_types        enable row level security;
alter table public.groups             enable row level security;
alter table public.group_codes        enable row level security;
alter table public.profiles           enable row level security;
alter table public.drinks             enable row level security;
alter table public.reactions          enable row level security;
alter table public.events             enable row level security;
alter table public.drivers            enable row level security;
alter table public.push_subscriptions enable row level security;

create policy "voci leggibili" on public.drink_types for select to authenticated using (true);

create policy "vedo il mio gruppo" on public.groups for select to authenticated using (public.can_see(id));

create policy "profili del mio gruppo" on public.profiles for select to authenticated
  using (id = auth.uid() or public.can_see(group_id));
create policy "cambio il mio soprannome" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "bevute del mio gruppo" on public.drinks for select to authenticated using (public.can_see(group_id));
create policy "segno le mie bevute" on public.drinks for insert to authenticated
  with check (user_id = auth.uid() and public.my_group() is not null);
create policy "modifico le mie bevute" on public.drinks for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "cancello le mie bevute" on public.drinks for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "reazioni del mio gruppo" on public.reactions for select to authenticated using (public.can_see(group_id));
create policy "reagisco" on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.drinks d where d.id = drink_id and d.group_id = public.my_group()));
create policy "tolgo la reazione" on public.reactions for delete to authenticated using (user_id = auth.uid());

create policy "serate del mio gruppo" on public.events for select to authenticated using (public.can_see(group_id));
create policy "creo una serata" on public.events for insert to authenticated
  with check (created_by = auth.uid() and public.my_group() is not null);
create policy "modifico la mia serata" on public.events for update to authenticated
  using (created_by = auth.uid() or public.is_admin()) with check (created_by = auth.uid() or public.is_admin());
create policy "cancello la mia serata" on public.events for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

create policy "autisti del mio gruppo" on public.drivers for select to authenticated using (public.can_see(group_id));
create policy "dico che guido io" on public.drivers for insert to authenticated
  with check (user_id = auth.uid() and public.my_group() is not null);
create policy "ci ho ripensato" on public.drivers for delete to authenticated using (user_id = auth.uid());

create policy "le mie iscrizioni push" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Aggiornamenti in tempo reale
alter publication supabase_realtime add table public.drinks, public.reactions, public.events, public.drivers;

-- ============ PRIMO GRUPPO ============
-- Crea il primo gruppo con il suo codice d'invito (cambia nome e codice come vuoi):
insert into public.groups (name) values ('I miei amici');
insert into public.group_codes (group_id, code) select id, 'CAMBIAMI' from public.groups where name = 'I miei amici';

-- DOPO esserti registrato nell'app, rendi amministratore il tuo account (metti la tua email):
-- update public.profiles set is_admin = true where id = (select id from auth.users where email = 'tua@email.it');
