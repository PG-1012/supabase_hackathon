-- =====================================================================
-- Hot Takes: PG-friendly wording
-- Drops "Spicy" from random nicknames and softens two starter takes.
-- Run once in Supabase → SQL Editor after 20261210000000_hot_takes.sql.
-- Only replaces two functions; no data or permissions change.
-- =====================================================================

create or replace function public.random_nickname(p_room_id uuid)
returns text
language plpgsql volatile set search_path = ''
as $$
declare
  adjs text[] := array[
    'Sparkly','Chaotic','Sneaky','Cosmic','Grumpy','Fearless','Sassy','Turbo','Mighty','Sleepy',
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

create or replace function public.add_starter_takes(p_room_id uuid, p_count int default 5)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_added int;
  v_pool text[] := array[
    'Pineapple absolutely belongs on pizza.',
    'Cereal is technically a soup.',
    'A hot dog is a sandwich. Change my mind.',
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
    'Replying "k" to a text is just rude.',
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
