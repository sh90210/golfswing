-- Theo's World: what he did (events), a backup of the app (snapshots), and tune-ups that change what comes next.
-- The web key can't read or write any table. It can only call theo_sync(), which needs the family code.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists theo;

create table theo.learners (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (length(nickname) <= 40),
  code_hash text not null unique,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);
create table theo.events (
  learner_id uuid not null references theo.learners on delete cascade,
  id text not null check (length(id) <= 60),
  at timestamptz not null,
  area text not null check (length(area) <= 20),
  kind text not null check (length(kind) <= 30),
  skill text check (length(skill) <= 60),
  ok boolean,
  ms integer,
  tag text check (length(tag) <= 40),
  data jsonb not null default '{}',
  primary key (learner_id, id)
);
create index events_by_time on theo.events (learner_id, at desc);
create index events_by_skill on theo.events (learner_id, skill, at desc);
create table theo.snapshots (
  learner_id uuid primary key references theo.learners on delete cascade,
  device text, state jsonb not null, updated_at timestamptz not null default now()
);
-- A tune-up is written by Claude (or a parent). The newest active one is sent to the tablet.
create table theo.tuneups (
  id bigint generated always as identity primary key,
  learner_id uuid not null references theo.learners on delete cascade,
  created_at timestamptz not null default now(),
  active boolean not null default true,
  plan jsonb not null
);
create index tuneups_latest on theo.tuneups (learner_id, id desc) where active;

alter table theo.learners enable row level security;
alter table theo.events enable row level security;
alter table theo.snapshots enable row level security;
alter table theo.tuneups enable row level security;
revoke all on schema theo from public, anon, authenticated;
revoke all on all tables in schema theo from public, anon, authenticated;

-- One call does everything: store new events and the backup, then return the newest tune-up
-- (and the backup itself when a new tablet asks for it).
create or replace function public.theo_sync(code text, device text default null, events jsonb default '[]', state jsonb default null, restore boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid; n integer := 0; result jsonb;
begin
  select l.id into who from theo.learners l where l.code_hash = encode(extensions.digest(code, 'sha256'), 'hex');
  if who is null then perform pg_sleep(1); raise exception 'unknown family code' using errcode = '28000'; end if;
  if jsonb_typeof(events) <> 'array' or jsonb_array_length(events) > 500 then raise exception 'too many events'; end if;
  if length(events::text) > 1000000 or length(coalesce(state, '{}')::text) > 2000000 then raise exception 'too large'; end if;
  insert into theo.events (learner_id, id, at, area, kind, skill, ok, ms, tag, data)
    select who, e->>'id', to_timestamp((e->>'at')::double precision / 1000), e->>'area', e->>'kind', e->>'skill',
           (e->>'ok')::boolean, (e->>'ms')::integer, e->>'tag', coalesce(e->'data', '{}')
    from jsonb_array_elements(events) e
    on conflict do nothing;
  get diagnostics n = row_count;
  if state is not null then
    insert into theo.snapshots as s (learner_id, device, state, updated_at) values (who, left(device, 60), state, now())
      on conflict (learner_id) do update set device = excluded.device, state = excluded.state, updated_at = now();
  end if;
  update theo.learners set last_seen = now() where id = who;
  select jsonb_build_object('saved', n,
    'tuneup', (select jsonb_build_object('id', t.id, 'at', t.created_at, 'plan', t.plan) from theo.tuneups t where t.learner_id = who and t.active order by t.id desc limit 1),
    'state', case when restore then (select s.state from theo.snapshots s where s.learner_id = who) end) into result;
  return result;
end $$;
revoke all on function public.theo_sync(text, text, jsonb, jsonb, boolean) from public;
grant execute on function public.theo_sync(text, text, jsonb, jsonb, boolean) to anon, authenticated;

-- What Claude reads before writing a tune-up: the last 14 days per skill, with the usual mistake.
create or replace view theo.skill_report with (security_invoker = true) as
select learner_id, area, skill, count(*) as answers, round(avg(ok::int), 2) as share_right,
       round(avg(ms) filter (where ok) / 1000.0, 1) as seconds_when_right,
       mode() within group (order by tag) filter (where tag is not null) as usual_mistake, max(at) as last_at
from theo.events where ok is not null and at > now() - interval '14 days' group by 1, 2, 3;
revoke all on theo.skill_report from public, anon, authenticated;
