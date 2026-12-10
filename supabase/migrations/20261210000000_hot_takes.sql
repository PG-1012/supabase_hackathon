-- =====================================================================
-- Hot Takes 🔥 — full schema (tables, RLS, RPCs, scoring views, realtime)
-- Run once in Supabase → SQL Editor. Safe to read top to bottom.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table public.rooms (
  id              uuid primary key default gen_random_uuid(),
  -- 4 consonants only: no vowels means no accidental rude words.
  code            text not null unique check (code ~ '^[A-Z]{4}$'),
  host_id         uuid not null references auth.users (id) on delete cascade,
  current_take_id int null,
  phase           text not null default 'lobby' check (phase in ('lobby', 'voting', 'reveal')),
  created_at      timestamptz not null default now()
);

-- One row per (anonymous) user. Joining a different room moves the row.
create table public.players (
  id        uuid primary key references auth.users (id) on delete cascade,
  room_id   uuid not null references public.rooms (id) on delete cascade,
  nickname  text not null,
  joined_at timestamptz not null default now(),
  unique (room_id, nickname)
);

create table public.takes (
  id          serial primary key,
  room_id     uuid not null references public.rooms (id) on delete cascade,
  -- null = a "house" starter take added by the host (nobody gets author points)
  author_id   uuid null references public.players (id) on delete set null,
  text        text not null check (char_length(btrim(text)) between 1 and 120),
  -- maintained by trigger so screens can show a live count without seeing votes
  vote_count  int not null default 0,
  -- set when the host reveals it; only revealed takes count for scoring
  revealed_at timestamptz null,
  created_at  timestamptz not null default now()
);

alter table public.rooms
  add constraint rooms_current_take_fk
  foreign key (current_take_id) references public.takes (id) on delete set null;

create table public.votes (
  player_id  uuid not null references public.players (id) on delete cascade,
  take_id    int not null references public.takes (id) on delete cascade,
  agrees     boolean not null,
  guess_pct  int not null check (guess_pct between 0 and 100),
  created_at timestamptz not null default now(),
  primary key (player_id, take_id)
);

-- Big-screen viewers (projector laptop): can read the room, are not players.
create table public.room_screens (
  user_id uuid not null references auth.users (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  primary key (user_id, room_id)
);

create index players_room_idx on public.players (room_id);
create index takes_room_idx on public.takes (room_id);
create index votes_take_idx on public.votes (take_id);
create index room_screens_room_idx on public.room_screens (room_id);

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- Security definer so RLS policies can call it without recursing.
create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.players where id = auth.uid() and room_id = p_room_id)
      or exists (select 1 from public.room_screens where user_id = auth.uid() and room_id = p_room_id)
      or exists (select 1 from public.rooms where id = p_room_id and host_id = auth.uid());
$$;

create or replace function public.random_nickname(p_room_id uuid)
returns text
language plpgsql volatile set search_path = ''
as $$
declare
  adjs text[] := array[
    'Spicy','Chaotic','Sneaky','Cosmic','Grumpy','Fearless','Sassy','Turbo','Mighty','Sleepy',
    'Fancy','Wobbly','Zesty','Funky','Bold','Rowdy','Dramatic','Salty','Peppy','Mysterious',
    'Spooky','Jazzy','Bouncy','Toasty','Cheeky','Legendary','Fiery','Glittery','Clumsy','Electric'
  ];
  animals text[] := array[
    'Otter','Llama','Panda','Walrus','Narwhal','Penguin','Capybara','Koala','Flamingo','Hedgehog',
    'Platypus','Axolotl','Raccoon','Sloth','Moose','Goose','Lobster','Alpaca','Gecko','Badger',
    'Toucan','Yak','Dolphin','Ferret','Iguana','Lemur','Octopus','Puffin','Quokka','Tiger'
  ];
  n text;
begin
  for i in 1..60 loop
    n := adjs[1 + floor(random() * array_length(adjs, 1))::int]
      || ' ' || animals[1 + floor(random() * array_length(animals, 1))::int];
    if not exists (select 1 from public.players where room_id = p_room_id and nickname = n) then
      return n;
    end if;
  end loop;
  -- 900 combos exhausted-ish: add a number
  return n || ' ' || (100 + floor(random() * 900))::int;
end;
$$;

-- Insert or move the caller into a room with a fresh unique nickname.
create or replace function public.seat_player(p_uid uuid, p_room_id uuid)
returns text
language plpgsql volatile set search_path = ''
as $$
declare
  v_nick text;
begin
  for attempt in 1..5 loop
    v_nick := public.random_nickname(p_room_id);
    begin
      insert into public.players (id, room_id, nickname)
      values (p_uid, p_room_id, v_nick)
      on conflict (id) do update
        set room_id = excluded.room_id, nickname = excluded.nickname, joined_at = now();
      return v_nick;
    exception when unique_violation then
      -- someone grabbed the same nickname at the same moment; roll again
    end;
  end loop;
  raise exception 'Could not assign a nickname, please try again';
end;
$$;

-- Keep takes.vote_count in sync.
create or replace function public.bump_vote_count()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.takes set vote_count = vote_count + 1 where id = new.take_id;
  return new;
end;
$$;

create trigger votes_bump_count
  after insert on public.votes
  for each row execute function public.bump_vote_count();

-- ---------------------------------------------------------------------
-- RPCs (called from the app with supabase.rpc)
-- ---------------------------------------------------------------------

create or replace function public.create_room()
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_letters text := 'BCDFGHJKLMNPQRSTVWXZ';
  v_code text;
  v_room uuid;
  v_nick text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;

  loop
    v_code := '';
    for i in 1..4 loop
      v_code := v_code || substr(v_letters, 1 + floor(random() * length(v_letters))::int, 1);
    end loop;
    exit when not exists (select 1 from public.rooms r where r.code = v_code);
  end loop;

  insert into public.rooms (code, host_id) values (v_code, v_uid) returning id into v_room;
  v_nick := public.seat_player(v_uid, v_room);

  return json_build_object('room_id', v_room, 'code', v_code, 'nickname', v_nick, 'is_host', true);
end;
$$;

create or replace function public.join_room(p_code text)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
  v_nick text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;

  select * into v_room from public.rooms where code = upper(btrim(p_code));
  if not found then raise exception 'No room with code %', upper(btrim(p_code)); end if;

  select nickname into v_nick from public.players where id = v_uid and room_id = v_room.id;
  if v_nick is null then
    v_nick := public.seat_player(v_uid, v_room.id);
  end if;

  return json_build_object(
    'room_id', v_room.id, 'code', v_room.code, 'nickname', v_nick,
    'is_host', v_room.host_id = v_uid
  );
end;
$$;

-- For the big screen: read access to the room without becoming a player.
create or replace function public.watch_room(p_code text)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;

  select * into v_room from public.rooms where code = upper(btrim(p_code));
  if not found then raise exception 'No room with code %', upper(btrim(p_code)); end if;

  insert into public.room_screens (user_id, room_id) values (v_uid, v_room.id)
  on conflict do nothing;

  return json_build_object('room_id', v_room.id, 'code', v_room.code, 'is_host', v_room.host_id = v_uid);
end;
$$;

create or replace function public.make_live(p_take_id int)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_take public.takes;
begin
  select * into v_take from public.takes where id = p_take_id;
  if not found then raise exception 'Take not found'; end if;
  if not exists (select 1 from public.rooms where id = v_take.room_id and host_id = auth.uid()) then
    raise exception 'Only the host can do that';
  end if;
  if v_take.revealed_at is not null then raise exception 'That take was already revealed'; end if;

  update public.rooms set current_take_id = p_take_id, phase = 'voting' where id = v_take.room_id;
end;
$$;

create or replace function public.reveal_take(p_room_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
begin
  select * into v_room from public.rooms where id = p_room_id and host_id = auth.uid();
  if not found then raise exception 'Only the host can do that'; end if;
  if v_room.phase <> 'voting' or v_room.current_take_id is null then
    raise exception 'Nothing is being voted on';
  end if;

  update public.takes set revealed_at = now() where id = v_room.current_take_id;
  update public.rooms set phase = 'reveal' where id = p_room_id;
end;
$$;

-- Host convenience: drop a few age-appropriate starter takes into the pile.
create or replace function public.add_starter_takes(p_room_id uuid, p_count int default 5)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_added int;
  v_pool text[] := array[
    'Pineapple absolutely belongs on pizza.',
    'Cereal is technically a soup.',
    'A hot dog is a sandwich. Fight me.',
    'Cats are better than dogs.',
    'Socks with sandals is a power move.',
    'Breakfast for dinner beats dinner for dinner.',
    'The middle seat gets both armrests. No debate.',
    'Cold pizza is better than hot pizza.',
    'GIF is pronounced with a hard G.',
    'Crocs are high fashion.',
    'Mint chocolate chip tastes like toothpaste.',
    'Raisins in cookies are a betrayal.',
    'Movies are usually better than the book.',
    'Pancakes are better than waffles.',
    'Replying "k" to a text is a declaration of war.',
    'Toilet paper should go over, not under.',
    'Morning people are secretly the villains.',
    'Water is not wet. It makes things wet.',
    'Ketchup on scrambled eggs is elite.',
    'Group projects build character.',
    'The crust is the best part of the pizza.',
    'Sequels are better than the originals.',
    'Board games are more fun than video games.',
    'Summer is overrated. Autumn is the best season.'
  ];
begin
  if not exists (select 1 from public.rooms where id = p_room_id and host_id = auth.uid()) then
    raise exception 'Only the host can do that';
  end if;

  insert into public.takes (room_id, author_id, text)
  select p_room_id, null, t
  from unnest(v_pool) as t
  where not exists (select 1 from public.takes x where x.room_id = p_room_id and x.text = t)
  order by random()
  limit greatest(1, least(p_count, 10));

  get diagnostics v_added = row_count;
  return v_added;
end;
$$;

-- Function privileges: internal helpers are not callable from the API.
revoke execute on function public.random_nickname(uuid) from public, anon, authenticated;
revoke execute on function public.seat_player(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.bump_vote_count() from public, anon, authenticated;
revoke execute on function public.create_room() from public, anon;
revoke execute on function public.join_room(text) from public, anon;
revoke execute on function public.watch_room(text) from public, anon;
revoke execute on function public.make_live(int) from public, anon;
revoke execute on function public.reveal_take(uuid) from public, anon;
revoke execute on function public.add_starter_takes(uuid, int) from public, anon;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.create_room() to authenticated;
grant execute on function public.join_room(text) to authenticated;
grant execute on function public.watch_room(text) to authenticated;
grant execute on function public.make_live(int) to authenticated;
grant execute on function public.reveal_take(uuid) to authenticated;
grant execute on function public.add_starter_takes(uuid, int) to authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security
-- (Anonymous sign-ins use the "authenticated" role.)
-- ---------------------------------------------------------------------

alter table public.rooms enable row level security;
alter table public.players enable row level security;
alter table public.takes enable row level security;
alter table public.votes enable row level security;
alter table public.room_screens enable row level security;

-- rooms: members read; only the host updates. Creation goes through create_room().
create policy "members read rooms" on public.rooms
  for select to authenticated using (public.is_room_member(id));
create policy "host updates room" on public.rooms
  for update to authenticated
  using (host_id = auth.uid()) with check (host_id = auth.uid());

-- players: members read. Seating goes through join_room()/create_room().
create policy "members read players" on public.players
  for select to authenticated using (public.is_room_member(room_id));

-- takes: members read; players insert their own take into their own room.
create policy "members read takes" on public.takes
  for select to authenticated using (public.is_room_member(room_id));
create policy "players insert own takes" on public.takes
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and room_id = (select p.room_id from public.players p where p.id = auth.uid())
    and revealed_at is null
    and vote_count = 0
  );

-- votes: you can always see your own; everyone's become visible once revealed.
create policy "read own or revealed votes" on public.votes
  for select to authenticated
  using (
    player_id = auth.uid()
    or exists (
      select 1 from public.takes t
      where t.id = votes.take_id and t.revealed_at is not null and public.is_room_member(t.room_id)
    )
  );
-- one vote per player per take (primary key), only on the live take while voting.
create policy "players insert own vote on live take" on public.votes
  for insert to authenticated
  with check (
    player_id = auth.uid()
    and exists (
      select 1 from public.rooms r
      join public.players p on p.room_id = r.id and p.id = auth.uid()
      where r.current_take_id = votes.take_id and r.phase = 'voting'
    )
  );

create policy "read own screens" on public.room_screens
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- Scoring views (security_invoker => RLS of the caller applies)
-- Only revealed takes count.
-- ---------------------------------------------------------------------

create view public.take_results with (security_invoker = true) as
with tallies as (
  select
    t.id as take_id,
    t.room_id,
    t.text,
    t.author_id,
    t.revealed_at,
    count(v.player_id)::int as total_votes,
    (count(*) filter (where v.agrees))::int as agree_votes
  from public.takes t
  left join public.votes v on v.take_id = t.id
  where t.revealed_at is not null
  group by t.id
), pct as (
  select *,
    case when total_votes > 0 then round(100.0 * agree_votes / total_votes)::int end as agree_pct
  from tallies
)
select
  pct.take_id,
  pct.room_id,
  pct.text,
  pct.author_id,
  p.nickname as author_nickname,
  pct.total_votes,
  pct.agree_votes,
  pct.agree_pct,
  (100 - 2 * abs(pct.agree_pct - 50))::int as author_points,
  pct.revealed_at
from pct
left join public.players p on p.id = pct.author_id;

create view public.leaderboard with (security_invoker = true) as
select
  p.room_id,
  p.id as player_id,
  p.nickname,
  coalesce(g.points, 0)::int as guesser_points,
  coalesce(a.points, 0)::int as author_points,
  (coalesce(g.points, 0) + coalesce(a.points, 0))::int as total_points
from public.players p
left join lateral (
  select sum(100 - abs(v.guess_pct - tr.agree_pct)) as points
  from public.votes v
  join public.take_results tr on tr.take_id = v.take_id
  where v.player_id = p.id and tr.room_id = p.room_id and tr.agree_pct is not null
) g on true
left join lateral (
  select sum(tr.author_points) as points
  from public.take_results tr
  where tr.author_id = p.id and tr.room_id = p.room_id and tr.agree_pct is not null
) a on true;

grant select on public.take_results, public.leaderboard to authenticated;

-- ---------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------

alter publication supabase_realtime add table public.rooms, public.players, public.takes, public.votes;
