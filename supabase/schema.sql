-- Run this entire file in Supabase → SQL Editor → New query.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  description text default '',
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.playlist_songs (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  video_id text not null,
  title text not null,
  artist text not null default '',
  thumbnail text default '',
  position integer not null default 0,
  added_at timestamptz not null default now(),
  unique (playlist_id, video_id)
);

create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id text not null,
  title text not null,
  artist text not null default '',
  thumbnail text default '',
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.recently_played (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id text not null,
  title text not null,
  artist text not null default '',
  thumbnail text default '',
  played_at timestamptz not null default now()
);

-- Create a profile automatically whenever a new account is created.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'username',''), 'vyber_' || substr(new.id::text,1,8)),
    coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(new.email,'@',1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_songs enable row level security;
alter table public.favorites enable row level security;
alter table public.recently_played enable row level security;

create policy "Profiles are viewable by everyone" on public.profiles
for select using (true);
create policy "Users can update their own profile" on public.profiles
for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users can view their playlists and public playlists" on public.playlists
for select using (auth.uid() = user_id or is_public = true);
create policy "Users can create playlists" on public.playlists
for insert with check (auth.uid() = user_id);
create policy "Users can update their playlists" on public.playlists
for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete their playlists" on public.playlists
for delete using (auth.uid() = user_id);

create policy "Songs visible with playlist" on public.playlist_songs
for select using (exists (
  select 1 from public.playlists p where p.id = playlist_id and (p.user_id = auth.uid() or p.is_public = true)
));
create policy "Playlist owners manage songs" on public.playlist_songs
for all using (exists (select 1 from public.playlists p where p.id = playlist_id and p.user_id = auth.uid()))
with check (exists (select 1 from public.playlists p where p.id = playlist_id and p.user_id = auth.uid()));

create policy "Users manage own favorites" on public.favorites
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own listening history" on public.recently_played
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists playlists_user_id_idx on public.playlists(user_id);
create index if not exists playlist_songs_playlist_id_idx on public.playlist_songs(playlist_id);
create index if not exists recently_played_user_played_idx on public.recently_played(user_id, played_at desc);