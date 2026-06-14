-- Libertalia schema: rooms, players, games, events, chat

create type libertalia_room_status as enum ('waiting', 'active', 'finished');
create type libertalia_game_status as enum ('setup', 'playing', 'finished');

create table libertalia_rooms (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users (id) on delete cascade,
  status libertalia_room_status not null default 'waiting',
  max_players int not null default 4 check (max_players between 3 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table libertalia_room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references libertalia_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  seat int not null check (seat between 0 and 3),
  display_name text not null,
  color int not null check (color between 0 and 3),
  is_host boolean not null default false,
  is_ready boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (room_id, seat),
  unique (room_id, user_id)
);

create table libertalia_games (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null unique references libertalia_rooms (id) on delete cascade,
  status libertalia_game_status not null default 'setup',
  current_turn_user_id uuid references auth.users (id),
  round int not null default 0,
  state jsonb not null default '{}'::jsonb,
  version int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table libertalia_game_events (
  id bigserial primary key,
  game_id uuid not null references libertalia_games (id) on delete cascade,
  user_id uuid references auth.users (id),
  action_type text not null,
  payload jsonb not null default '{}'::jsonb,
  state_version_before int not null,
  state_version_after int not null,
  created_at timestamptz not null default now()
);

create table libertalia_chat_messages (
  id bigserial primary key,
  room_id uuid not null references libertalia_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

create index libertalia_room_players_room_id_idx on libertalia_room_players (room_id);
create index libertalia_room_players_user_id_idx on libertalia_room_players (user_id);
create index libertalia_games_room_id_idx on libertalia_games (room_id);
create index libertalia_game_events_game_id_idx on libertalia_game_events (game_id);
create index libertalia_chat_messages_room_id_idx on libertalia_chat_messages (room_id);

-- updated_at trigger
create or replace function libertalia_set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger libertalia_rooms_updated_at
  before update on libertalia_rooms
  for each row execute function libertalia_set_updated_at();

create trigger libertalia_games_updated_at
  before update on libertalia_games
  for each row execute function libertalia_set_updated_at();

-- RLS
alter table libertalia_rooms enable row level security;
alter table libertalia_room_players enable row level security;
alter table libertalia_games enable row level security;
alter table libertalia_game_events enable row level security;
alter table libertalia_chat_messages enable row level security;

create or replace function libertalia_is_room_member(p_room_id uuid)
returns boolean as $$
  select exists (
    select 1 from libertalia_room_players
    where room_id = p_room_id and user_id = auth.uid()
  );
$$ language sql stable security definer set search_path = public;

-- Rooms: members read; anyone reads waiting lobbies; host creates via service role
create policy libertalia_rooms_select_member on libertalia_rooms
  for select using (
    libertalia_is_room_member(id) or status = 'waiting'
  );

create policy libertalia_rooms_insert_authenticated on libertalia_rooms
  for insert with check (auth.uid() = created_by);

-- Room players
create policy libertalia_room_players_select on libertalia_room_players
  for select using (libertalia_is_room_member(room_id));

create policy libertalia_room_players_insert_self on libertalia_room_players
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from libertalia_rooms r
      where r.id = room_id and r.status = 'waiting'
    )
  );

create policy libertalia_room_players_update_self on libertalia_room_players
  for update using (auth.uid() = user_id);

-- Games & events: read-only for clients
create policy libertalia_games_select on libertalia_games
  for select using (libertalia_is_room_member(room_id));

create policy libertalia_game_events_select on libertalia_game_events
  for select using (
    exists (
      select 1 from libertalia_games g
      where g.id = game_id and libertalia_is_room_member(g.room_id)
    )
  );

-- Chat
create policy libertalia_chat_select on libertalia_chat_messages
  for select using (libertalia_is_room_member(room_id));

create policy libertalia_chat_insert on libertalia_chat_messages
  for insert with check (
    auth.uid() = user_id and libertalia_is_room_member(room_id)
  );

-- Realtime
alter publication supabase_realtime add table libertalia_games;
alter publication supabase_realtime add table libertalia_game_events;
alter publication supabase_realtime add table libertalia_room_players;
alter publication supabase_realtime add table libertalia_rooms;
