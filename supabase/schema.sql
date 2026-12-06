-- =====================================================================
-- VARIVO tjedni menu — Supabase shema
-- Pokreni cijeli file jednom u Supabase → SQL Editor → Run.
-- Sigurno ga je pokrenuti ponovo (idempotentno).
-- =====================================================================

-- Pomoćne funkcije za provjeru uloga žive u shemi 'private' koja nije izložena preko API-ja.
create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------- PROFILI I ULOGE -----------------------------------------
-- admin  : baza jela, cijene, postavke, korisnici, otključavanje tjedna
-- kuhar  : slaže tjedni meni odabirom iz baze, objavljuje, ispis/export
-- ceka   : registriran, čeka da mu admin dodijeli ulogu (nema pristup)
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'ceka' check (role in ('admin','kuhar','ceka')),
  created_at  timestamptz not null default now()
);

-- Prvi registrirani korisnik automatski postaje admin, svi ostali 'ceka'.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    case when exists (select 1 from public.profiles where role = 'admin') then 'ceka' else 'admin' end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function private.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(private.my_role() = 'admin', false)
$$;
create or replace function private.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(private.my_role() in ('admin','kuhar'), false)
$$;

-- ---------- JELA -----------------------------------------------------
create table if not exists public.dishes (
  id          bigint generated always as identity primary key,
  name        text not null check (length(trim(name)) > 1),
  category    text,
  price_l     numeric(6,2) check (price_l   > 0),
  price_xl    numeric(6,2) check (price_xl  > 0),
  price_xxl   numeric(6,2) check (price_xxl > 0),
  active      boolean not null default true,
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint dishes_has_price check (coalesce(price_l, price_xl, price_xxl) is not null)
);
-- naziv jedinstven bez obzira na velika/mala slova i razmake na rubovima
create unique index if not exists dishes_name_uq on public.dishes (lower(trim(name)));

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists dishes_touch on public.dishes;
create trigger dishes_touch before update on public.dishes
  for each row execute function public.touch_updated_at();

-- ---------- TJEDNI MENI ----------------------------------------------
create table if not exists public.weeks (
  id            bigint generated always as identity primary key,
  week_start    date not null unique check (extract(isodow from week_start) = 1), -- uvijek ponedjeljak
  status        text not null default 'draft' check (status in ('draft','published')),
  published_at  timestamptz,
  published_by  uuid references auth.users(id),
  updated_at    timestamptz not null default now()
);

create table if not exists public.week_items (
  id        bigint generated always as identity primary key,
  week_id   bigint not null references public.weeks(id) on delete cascade,
  day       smallint not null check (day between 0 and 6),   -- 0 = ponedjeljak
  position  smallint not null default 0,
  dish_id   bigint not null references public.dishes(id) on delete restrict,
  -- snimka naziva i cijena u trenutku objave (arhiva se ne mijenja kad se promijeni cijena)
  snap_name text,
  snap_l    numeric(6,2),
  snap_xl   numeric(6,2),
  snap_xxl  numeric(6,2),
  unique (week_id, day, dish_id)
);
create index if not exists week_items_week_idx on public.week_items (week_id, day, position);
create index if not exists week_items_dish_idx on public.week_items (dish_id);
create index if not exists weeks_published_by_idx on public.weeks (published_by);

create or replace function private.can_edit_week(w bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select private.is_admin()
      or (private.is_staff() and exists (select 1 from public.weeks where id = w and status = 'draft'))
$$;

-- ---------- POSTAVKE (jedan red) -------------------------------------
create table if not exists public.settings (
  id          int primary key default 1 check (id = 1),
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
insert into public.settings (id, data) values (1, '{
  "days": ["PONEDJELJAK","UTORAK","SRIJEDA","ČETVRTAK","PETAK"],
  "sizes": [{"n":"L","g":"600 g"},{"n":"XL","g":"800 g"},{"n":"XXL","g":"1000 g"}],
  "auto": [2.70, 5.40],
  "note": "Cijene su s uračunatim 10% popusta za preuzimanje u bistrou.",
  "addr": "VARIVO BISTRO • VELIKA GORICA",
  "showDate": false
}'::jsonb) on conflict (id) do nothing;

-- ---------- OBJAVA / OTKLJUČAVANJE TJEDNA ----------------------------
create or replace function public.publish_week(p_week bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not private.is_staff() then raise exception 'Nemaš ovlasti'; end if;
  update public.week_items wi
     set snap_name = d.name, snap_l = d.price_l, snap_xl = d.price_xl, snap_xxl = d.price_xxl
    from public.dishes d
   where d.id = wi.dish_id and wi.week_id = p_week;
  update public.weeks
     set status = 'published', published_at = now(), published_by = auth.uid(), updated_at = now()
   where id = p_week;
end $$;

create or replace function public.unpublish_week(p_week bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Samo admin može otključati objavljeni tjedan'; end if;
  update public.weeks set status = 'draft', published_at = null, published_by = null, updated_at = now()
   where id = p_week;
  update public.week_items set snap_name = null, snap_l = null, snap_xl = null, snap_xxl = null
   where week_id = p_week;
end $$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.publish_week(bigint)   from public, anon;
revoke all on function public.unpublish_week(bigint) from public, anon;
grant execute on function public.publish_week(bigint)   to authenticated;
grant execute on function public.unpublish_week(bigint) to authenticated;

-- ---------- RLS ------------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.dishes     enable row level security;
alter table public.weeks      enable row level security;
alter table public.week_items enable row level security;
alter table public.settings   enable row level security;

drop policy if exists profiles_sel on public.profiles;
drop policy if exists profiles_upd on public.profiles;
create policy profiles_sel on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_admin());
create policy profiles_upd on public.profiles for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

drop policy if exists dishes_sel on public.dishes;
drop policy if exists dishes_ins on public.dishes;
drop policy if exists dishes_upd on public.dishes;
drop policy if exists dishes_del on public.dishes;
create policy dishes_sel on public.dishes for select to authenticated using (private.is_staff());
create policy dishes_ins on public.dishes for insert to authenticated with check (private.is_admin());
create policy dishes_upd on public.dishes for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy dishes_del on public.dishes for delete to authenticated using (private.is_admin());

drop policy if exists weeks_sel on public.weeks;
drop policy if exists weeks_ins on public.weeks;
drop policy if exists weeks_upd on public.weeks;
drop policy if exists weeks_del on public.weeks;
create policy weeks_sel on public.weeks for select to authenticated using (private.is_staff());
create policy weeks_ins on public.weeks for insert to authenticated with check (private.is_staff() and status = 'draft');
create policy weeks_upd on public.weeks for update to authenticated
  using (private.is_admin() or (private.is_staff() and status = 'draft'))
  with check (private.is_admin() or (private.is_staff() and status = 'draft'));
create policy weeks_del on public.weeks for delete to authenticated using (private.is_admin());

drop policy if exists items_sel on public.week_items;
drop policy if exists items_ins on public.week_items;
drop policy if exists items_upd on public.week_items;
drop policy if exists items_del on public.week_items;
create policy items_sel on public.week_items for select to authenticated using (private.is_staff());
create policy items_ins on public.week_items for insert to authenticated with check (private.can_edit_week(week_id));
create policy items_upd on public.week_items for update to authenticated
  using (private.can_edit_week(week_id)) with check (private.can_edit_week(week_id));
create policy items_del on public.week_items for delete to authenticated using (private.can_edit_week(week_id));

drop policy if exists settings_sel on public.settings;
drop policy if exists settings_upd on public.settings;
create policy settings_sel on public.settings for select to authenticated using (private.is_staff());
create policy settings_upd on public.settings for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- stare javne verzije pomoćnih funkcija (ako postoje iz ranije verzije)
drop function if exists public.can_edit_week(bigint);
drop function if exists public.is_staff();
drop function if exists public.is_admin();
drop function if exists public.my_role();

-- ---------- POČETNA BAZA JELA (s tjednog menija 30. 11. 2026.) -------
insert into public.dishes (name, price_l, price_xl, price_xxl) values
  ('Juneći krumpir gulaš',                                  9.80, 12.50, 15.20),
  ('Grah sa dimljenom kobasicom',                           7.70, 10.40, 13.10),
  ('Naš pureći bolognese',                                  8.90, 11.60, 14.30),
  ('Pileći paprikaš sa rižom',                              8.90, 11.60, 14.30),
  ('Sekeli gulaš na kremastoj palenti',                     8.90, 11.60, 14.30),
  ('Varivo od piletine, batata i mladog špinata',           9.50, 12.20, 14.90),
  ('Grah sa buncekom/kobasicom',                            7.70, 10.40, 13.10),
  ('Ajngemahtec',                                           8.90, 11.60, 14.30),
  ('Tagliatelle u junećem umaku',                           9.80, 12.50, 15.20),
  ('Poriluk sa faširancima',                                9.90, 12.60, 15.30),
  ('Ragu od liganja, slanutka i crnih maslina na palenti', 13.50,  null,  null),
  ('Oslić ala bakalar',                                     8.90, 11.60, 14.30),
  ('Varivo od piletine, butternut tikve i jabuke',         10.20,  null,  null)
on conflict do nothing;
