# Libertalia Setup Guide

## Commands to run locally

```bash
# 1. Install dependencies
npm install

# Optional on Windows if Tailwind native bindings fail:
npm install lightningcss-win32-x64-msvc @tailwindcss/oxide-win32-x64-msvc --save-optional

# 2. Environment
cp .env.local.example .env.local
# Edit .env.local with your Supabase credentials

# 3. Supabase (local)
supabase init   # if not already done
supabase start
supabase db reset

# Or link a remote project:
supabase link --project-ref YOUR_PROJECT_REF
supabase db push

# 4. Run the app
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Production build

```bash
npm run build
npm start
```

---

## Supabase SQL

The full schema is in:

[`supabase/migrations/20250614200000_libertalia_schema.sql`](supabase/migrations/20250614200000_libertalia_schema.sql)

Apply via:

```bash
supabase db reset          # local
# or
supabase db push           # remote
```

Or paste the migration file into the Supabase SQL Editor and run it.

### Tables created

| Table | Purpose |
|-------|---------|
| `libertalia_rooms` | Game rooms (waiting / active / finished) |
| `libertalia_room_players` | Seats, display names, ready state |
| `libertalia_games` | JSONB game state + optimistic version |
| `libertalia_game_events` | Append-only action audit log |
| `libertalia_chat_messages` | Room chat |

RLS is enabled: clients can **read** game data when they are room members; **writes** to game state go only through API routes using the service role.

Enable **anonymous sign-in** in Supabase Dashboard → Authentication → Providers.

---

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only — game mutations |
| `NEXT_PUBLIC_APP_URL` | Yes | e.g. `http://localhost:3000` — used for Watch Mode QR codes |

---

## MVP checklist

| Feature | Status |
|---------|--------|
| Create room | Working — `POST /api/libertalia/rooms` |
| Join room | Working — `/room/[roomId]` + join API |
| Start game (3–4 players) | Working — host starts when all ready |
| Generate board | Working — server reducer on game start |
| Roll dice | Working — `ROLL_DICE` action |
| Produce resources | Working — reducer distributes on roll |
| Build road | Working — `BUILD_ROAD` |
| Build Ethereum Farm | Working — `BUILD_FARM` |
| Upgrade to Staking Hub | Working — `UPGRADE_HUB` |
| Trade offer | Working — `OFFER_TRADE` |
| Accept / cancel trade | Working — `ACCEPT_TRADE` / `CANCEL_TRADE` |
| End turn | Working — `END_TURN` |
| Victory points | Working — scoring module |
| Game over | Working — 10 VP triggers `finished` |
| Watch Mode + QR | Working — `/watch/[roomId]` |
| Robber / dev cards | Working — full parity actions in engine |
| Longest road / largest army | Working — scoring bonuses |
| Supabase Realtime sync | Working — `libertalia_games` subscription |
| Server-authoritative mutations | Working — `/api/libertalia/action` |

---

## Remaining TODOs

- [ ] Turn timer UI
- [ ] Reconnection / seat recovery after disconnect
- [ ] Password-protected rooms
- [ ] Staking Hub visual tiers (rETH → lETH → sLETH) on board sprites
- [ ] Bank/harbor trade UI polish (engine supports `BANK_TRADE`)
- [ ] Dev card bought this turn cannot be played same turn (classic Catan rule)
- [ ] E2E tests for reducer + action API
- [ ] Rate limiting on action route
- [ ] Vercel + Supabase branch deployment workflow
- [ ] Mobile layout polish for hex board picking
- [ ] Spectator count on Watch Mode
- [ ] Sound / premium Watch Mode dice animation

---

## Architecture summary

```
Client → POST /api/libertalia/action
      → Service role validates + reducer
      → UPDATE libertalia_games (version++)
      → INSERT libertalia_game_events
      → Supabase Realtime → all clients
```

Game engine: [`src/games/libertalia/`](src/games/libertalia/) — original implementation (catan.io used as reference only; no license on upstream).
