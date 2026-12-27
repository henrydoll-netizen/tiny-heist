-- Tiny Heist leaderboard. Paste all of this into the SQL Editor and press Run. Safe to run again.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.th_players(
  id uuid primary key default gen_random_uuid(),
  name text not null, name_key text not null unique,
  code_hash text not null, token uuid not null unique default gen_random_uuid(),
  fails int not null default 0, locked_until timestamptz, made timestamptz not null default now());
create table if not exists public.th_runs(
  day date not null, player uuid not null references public.th_players(id) on delete cascade,
  ms int not null, mouse int not null, path jsonb not null, made timestamptz not null default now(),
  primary key(day, player));
alter table public.th_runs add column if not exists fit jsonb not null default '[]'::jsonb;
create index if not exists th_runs_fast on public.th_runs(day, ms, made);

-- nobody can touch the tables directly, only the functions below can
alter table public.th_players enable row level security;
alter table public.th_runs enable row level security;
revoke all on public.th_players, public.th_runs from anon, authenticated;

create or replace function public.th_join(p_name text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n text := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g')); k text; t uuid;
begin
  if n !~ '^[A-Za-z0-9 _-]{3,14}$' then return jsonb_build_object('error','Nicknames are 3 to 14 letters or numbers.'); end if;
  if length(coalesce(p_code,'')) not between 6 and 40 then return jsonb_build_object('error','Make the secret code at least 6 characters.'); end if;
  k := translate(lower(regexp_replace(n, '[ _-]', '', 'g')), '013457', 'oieast');
  if length(k) < 3 then return jsonb_build_object('error','Nicknames need at least 3 letters or numbers.'); end if;
  if k ~ '(fuck|shit|bitch|cunt|nigg|fagg|porn|penis|vagina|hitler|nazi|slut|whore|dick|pussy|retard)' then return jsonb_build_object('error','Please pick a different nickname.'); end if;
  if (select count(*) from public.th_players where made > now() - interval '1 hour') >= 200 then return jsonb_build_object('error','Lots of people are joining. Try again in an hour.'); end if;
  insert into public.th_players(name, name_key, code_hash) values (n, k, extensions.crypt(p_code, extensions.gen_salt('bf', 8)))
    on conflict (name_key) do nothing returning token into t;
  if t is null then return jsonb_build_object('error','That nickname is taken. If it is yours, press Log in.'); end if;
  return jsonb_build_object('name', n, 'token', t);
end $$;

create or replace function public.th_login(p_name text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.th_players; k text := translate(lower(regexp_replace(coalesce(p_name,''), '[ _-]', '', 'g')), '013457', 'oieast');
begin
  select * into r from public.th_players where name_key = k for update;
  if r.id is null then return jsonb_build_object('error','That nickname and code don''t match.'); end if;
  if r.locked_until > now() then return jsonb_build_object('error','Too many tries. Wait 10 minutes.'); end if;
  if r.code_hash <> extensions.crypt(left(coalesce(p_code,''),40), r.code_hash) then
    update public.th_players set fails = case when fails >= 4 then 0 else fails + 1 end,
      locked_until = case when fails >= 4 then now() + interval '10 minutes' end where id = r.id;
    return jsonb_build_object('error','That nickname and code don''t match.');
  end if;
  update public.th_players set fails = 0, locked_until = null where id = r.id;
  return jsonb_build_object('name', r.name, 'token', r.token);
end $$;

drop function if exists public.th_submit(uuid,date,int,int,jsonb);
create or replace function public.th_submit(p_token uuid, p_day date, p_ms int, p_mouse int, p_path jsonb, p_fit jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare who uuid; n int; today date := (now() at time zone 'America/Los_Angeles')::date; late date := ((now() - interval '15 minutes') at time zone 'America/Los_Angeles')::date; a int[]; i int; best int;
begin
  select id into who from public.th_players where token = p_token;
  if who is null then return jsonb_build_object('error','Please log in again.'); end if;
  if p_day is null or p_day not in (today, late) then return jsonb_build_object('error','That heist is over. There is a new one today!'); end if;
  if p_ms is null or p_ms not between 8000 and 600000 or p_mouse is null or p_mouse not between 0 and 7 or p_path is null or jsonb_typeof(p_path) <> 'array' or length(p_path::text) > 200000 then return jsonb_build_object('error','That run could not be checked.'); end if;
  -- the recording has to match the time, start and finish at the mouse hole, and never move faster than a mouse can
  begin select array_agg(v::int order by o) into a from jsonb_array_elements_text(p_path) with ordinality x(v,o); exception when others then return jsonb_build_object('error','That run could not be checked.'); end;
  n := coalesce(array_length(a,1),0);
  if n % 4 <> 0 or abs(n/4 - p_ms/100.0) > 4 then return jsonb_build_object('error','That run could not be checked.'); end if;
  if abs(abs(a[1]) - 448) > 60 or abs(a[3] + 200) > 60 or abs(abs(a[n-3]) - 490) > 90 or abs(a[n-1] + 200) > 70 then return jsonb_build_object('error','That run could not be checked.'); end if;
  for i in 1..(n/4 - 1) loop
    if sqrt((a[i*4+1]-a[i*4-3])::float^2 + (a[i*4+3]-a[i*4-1])::float^2) > 48 then return jsonb_build_object('error','That run could not be checked.'); end if;
  end loop;
  -- the outfit is a short list of skin names; anything else is dropped
  if p_fit is null or p_fit::text !~ '^\[("[a-z0-9-]{1,20}"(, )?){0,8}\]$' then p_fit := '[]'::jsonb; end if;
  insert into public.th_runs as r(day, player, ms, mouse, path, fit) values (p_day, who, p_ms, p_mouse, p_path, p_fit)
    on conflict (day, player) do update set ms = excluded.ms, mouse = excluded.mouse, path = excluded.path, fit = excluded.fit, made = now() where excluded.ms < r.ms;
  delete from public.th_runs where day < today - 30;
  select ms into best from public.th_runs where day = p_day and player = who;
  return jsonb_build_object('rank', (select count(*) + 1 from public.th_runs where day = p_day and ms < best), 'of', (select count(*) from public.th_runs where day = p_day), 'best', best);
end $$;

create or replace function public.th_board(p_day date, p_token uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (select p.name, x.ms, x.mouse, rank() over (order by x.ms) as pos, coalesce(p.token = p_token, false) as me
             from public.th_runs x join public.th_players p on p.id = x.player where x.day = p_day)
  select jsonb_build_object('of', (select count(*) from r),
    'top', coalesce((select jsonb_agg(to_jsonb(q) order by q.pos, q.name) from (select * from r order by pos, name limit 50) q), '[]'::jsonb),
    'me', (select to_jsonb(r) from r where me limit 1));
$$;

create or replace function public.th_ghost(p_day date, p_name text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', p.name, 'ms', x.ms, 'mouse', x.mouse, 'path', x.path, 'fit', x.fit)
  from public.th_runs x join public.th_players p on p.id = x.player where x.day = p_day and p.name = p_name limit 1;
$$;

create or replace function public.th_leave(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin delete from public.th_players where token = p_token; return jsonb_build_object('ok', found); end $$;

revoke all on function public.th_join(text,text), public.th_login(text,text), public.th_submit(uuid,date,int,int,jsonb,jsonb), public.th_board(date,uuid), public.th_ghost(date,text), public.th_leave(uuid) from public;
grant execute on function public.th_join(text,text), public.th_login(text,text), public.th_submit(uuid,date,int,int,jsonb,jsonb), public.th_board(date,uuid), public.th_ghost(date,text), public.th_leave(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
select 'Leaderboard ready!' as result;
