# Libertalia

**Trade. Build. Liberate.**

Libertalia is a Catan-style multiplayer board game for LiberWallet/LiberEther. Server-authoritative gameplay powered by Next.js, Supabase Auth, Postgres, and Realtime.

## License note

This project was inspired by [catan.io](https://github.com/itaylayzer/catan.io) as a **technical reference only**. That repository has **no LICENSE file**. Game engine, networking, and server logic in Libertalia are **original implementations**. UI patterns and board geometry data were adapted and rebranded.

## Prerequisites

- Node.js 20+
- [Supabase CLI](https://supabase.com/docs/guides/cli) (for local dev) or a remote Supabase project

## Local setup

```bash
npm install
cp .env.local.example .env.local
# Fill in Supabase URL, anon key, and service role key

# Local Supabase (optional)
supabase init
supabase start
supabase db reset

npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Routes

| Route | Description |
|-------|-------------|
| `/` | Landing — create or join a room |
| `/lobbies` | Public waiting rooms |
| `/room/[roomId]` | Pre-game lobby |
| `/game/[roomId]` | Player mode |
| `/watch/[roomId]` | TV spectator mode with QR code |

## Environment variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for game mutations |
| `NEXT_PUBLIC_APP_URL` | Public app URL for QR codes |

## Architecture

Clients send actions to `POST /api/libertalia/action`. The server validates, applies a deterministic reducer, saves JSONB state with optimistic locking, and broadcasts via Supabase Realtime. Clients cannot mutate game state directly.

See [SETUP.md](./SETUP.md) for SQL, checklist, and remaining TODOs.
