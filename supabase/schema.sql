-- START Hub database. Run this once in the Supabase SQL Editor (safe to run again).
--
-- The rules here are the real protection: the app is plain files in the browser,
-- so anyone can send requests with the public key. Row Level Security decides what
-- each signed-in person may read and write. The rules are our assumption until
-- START confirms them, and must match src/lib/core/permissions.ts
-- (checks/database-rules.mjs compares them).

-- ---------------------------------------------------------------- tables

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  about text not null default '' check (char_length(about) <= 200),
  role text not null default 'participant' check (role in ('admin', 'member', 'participant')),
  created_at timestamptz not null default now()
);

-- date and times are wall-clock values in Europe/Berlin
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  date date not null,
  start_time time not null,
  end_time time,
  place text not null check (char_length(place) between 1 and 200),
  link text check (link is null or link ~* '^https?://'),
  description text not null default '' check (char_length(description) <= 4000),
  visibility text not null default 'members' check (visibility in ('public', 'members')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.rsvps (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('post', 'question', 'announcement')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 4000),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

-- Added after the first version, so a database that already exists gets them too.
alter table public.posts add column if not exists image text;
alter table public.posts drop constraint if exists posts_image_check;
alter table public.posts add constraint posts_image_check check (
  image is null
  or (char_length(image) <= 400000 and image ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$')
);
alter table public.events drop constraint if exists events_link_length;
alter table public.events add constraint events_link_length check (link is null or char_length(link) <= 500);
alter table public.events drop constraint if exists events_end_after_start;
alter table public.events add constraint events_end_after_start check (end_time is null or end_time > start_time);

-- ---------------------------------------------------------------- functions

-- The role of the person asking. "security definer" lets the rules below read it
-- without the rules calling themselves.
create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid()
$$;

-- Every new account gets a profile and the lowest role. The role never comes from
-- the sign-up form.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(nullif(left(trim(new.raw_user_meta_data ->> 'name'), 60), ''), 'New person')
  )
  on conflict (id) do nothing;
  return new;
end
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts made before this script ran get a profile too.
insert into public.profiles (id, name)
select u.id, coalesce(nullif(left(trim(u.raw_user_meta_data ->> 'name'), 60), ''), 'New person')
from auth.users u
on conflict (id) do nothing;

-- The only way to change a role. Admins only, and one admin must remain.
create or replace function public.set_role(target uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'admin' then
    raise exception 'Only an admin can change roles.';
  end if;
  if new_role is null or new_role not in ('admin', 'member', 'participant') then
    raise exception 'That role does not exist.';
  end if;
  -- Two admins demoting each other at the same moment must not leave none.
  perform 1 from public.profiles where role = 'admin' for update;
  if public.my_role() is distinct from 'admin' then
    raise exception 'Only an admin can change roles.';
  end if;
  if new_role <> 'admin'
     and exists (select 1 from public.profiles where id = target and role = 'admin')
     and (select count(*) from public.profiles where role = 'admin') = 1 then
    raise exception 'There must always be at least one admin.';
  end if;
  update public.profiles set role = new_role where id = target;
  if not found then
    raise exception 'That person does not exist.';
  end if;
end
$$;

-- ---------------------------------------------------------------- who may touch what

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.rsvps enable row level security;
alter table public.posts enable row level security;
alter table public.replies enable row level security;

-- Start from nothing, then grant only what the app needs. Signed-out visitors get nothing.
revoke all on public.profiles, public.events, public.rsvps, public.posts, public.replies from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
-- Only these two columns: nobody can give themselves a role.
grant update (name, about) on public.profiles to authenticated;
grant select, delete on public.events to authenticated;
-- Not created_by: it is always the person who made the event, and cannot be changed.
grant insert (title, date, start_time, end_time, place, link, description, visibility) on public.events to authenticated;
grant update (title, date, start_time, end_time, place, link, description, visibility) on public.events to authenticated;
grant select, insert, delete on public.rsvps to authenticated;
grant select, insert, update, delete on public.posts to authenticated;
grant select, insert, delete on public.replies to authenticated;

revoke execute on function public.my_role() from public, anon;
revoke execute on function public.set_role(uuid, text) from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.my_role() to authenticated;
grant execute on function public.set_role(uuid, text) to authenticated;

-- profiles
drop policy if exists "signed-in people see profiles" on public.profiles;
create policy "signed-in people see profiles" on public.profiles
  for select to authenticated using (true);

drop policy if exists "people edit their own profile" on public.profiles;
create policy "people edit their own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- events
drop policy if exists "see events your role allows" on public.events;
create policy "see events your role allows" on public.events
  for select to authenticated
  using (
    public.my_role() in ('admin', 'member')
    or (public.my_role() = 'participant' and visibility = 'public')
  );

drop policy if exists "admins create events" on public.events;
drop policy if exists "admins and members create events" on public.events;
create policy "admins and members create events" on public.events
  for insert to authenticated
  with check (public.my_role() in ('admin', 'member') and created_by = auth.uid());

drop policy if exists "admins edit events" on public.events;
drop policy if exists "admins edit any event, members their own" on public.events;
create policy "admins edit any event, members their own" on public.events
  for update to authenticated
  using (public.my_role() = 'admin' or (public.my_role() = 'member' and created_by = auth.uid()))
  with check (public.my_role() = 'admin' or (public.my_role() = 'member' and created_by = auth.uid()));

drop policy if exists "admins delete events" on public.events;
create policy "admins delete events" on public.events
  for delete to authenticated using (public.my_role() = 'admin');

-- rsvps: "exists (...)" only finds events the person is allowed to see
drop policy if exists "see rsvps of visible events" on public.rsvps;
create policy "see rsvps of visible events" on public.rsvps
  for select to authenticated
  using (exists (select 1 from public.events e where e.id = event_id));

drop policy if exists "rsvp for yourself" on public.rsvps;
create policy "rsvp for yourself" on public.rsvps
  for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.events e where e.id = event_id));

drop policy if exists "withdraw your rsvp" on public.rsvps;
create policy "withdraw your rsvp" on public.rsvps
  for delete to authenticated using (user_id = auth.uid());

-- posts
drop policy if exists "see posts your role allows" on public.posts;
create policy "see posts your role allows" on public.posts
  for select to authenticated
  using (
    public.my_role() in ('admin', 'member')
    or (public.my_role() = 'participant' and kind in ('question', 'announcement'))
  );

drop policy if exists "write posts your role allows" on public.posts;
create policy "write posts your role allows" on public.posts
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and (
      public.my_role() in ('admin', 'member')
      or (public.my_role() = 'participant' and kind = 'question')
    )
  );

drop policy if exists "admins edit posts" on public.posts;
create policy "admins edit posts" on public.posts
  for update to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

drop policy if exists "admins delete posts" on public.posts;
create policy "admins delete posts" on public.posts
  for delete to authenticated using (public.my_role() = 'admin');

-- replies
drop policy if exists "see replies of visible posts" on public.replies;
create policy "see replies of visible posts" on public.replies
  for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));

drop policy if exists "members and admins reply" on public.replies;
create policy "members and admins reply" on public.replies
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.my_role() in ('admin', 'member')
    and exists (select 1 from public.posts p where p.id = post_id)
  );

drop policy if exists "admins delete replies" on public.replies;
create policy "admins delete replies" on public.replies
  for delete to authenticated using (public.my_role() = 'admin');
