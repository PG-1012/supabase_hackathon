# 🔥 Hot Takes

A real-time multiplayer party game. Players join on their phones, someone shares a hot take,
everyone votes **agree / disagree** and guesses **what % of the room agrees**. Then the reveal.

- **Room Reader** points: `100 - |your guess - actual agree %|`
- **Hot Take** points (take author): `100 - 2 × |agree % - 50|` (split the room, win big)

Stack: Vite + React + TypeScript + Tailwind v4, Supabase (anonymous auth, Postgres + RLS, Realtime), Vercel.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL + anon/publishable key
npm run dev
```

To test multiple players on one computer, use different browsers or private windows (each one is a separate anonymous user).

## Supabase setup (one time)

1. **Create a project** at supabase.com → New project.
2. **Run the migrations, in order**: SQL Editor → New query → paste the whole file → **Run**, once per file
   in `supabase/migrations/` (oldest first).
3. **Enable anonymous sign-ins**: Authentication → Sign In / Providers → turn on
   **Allow anonymous sign-ins** → Save.
4. **Raise the anonymous sign-in rate limit** (everyone at a party shares one Wi-Fi IP; the default is 30/hour):
   Authentication → Rate Limits → *Rate limit for anonymous users* → e.g. `300` → Save.
5. **Copy keys**: Project Settings → API Keys → copy the Project URL and the `anon` (legacy) or
   publishable key → use them as `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.

Realtime needs no clicks: the migration adds `rooms`, `players`, `takes` and `votes` to the
`supabase_realtime` publication.

## Deploy to Vercel

1. vercel.com → Add New → Project → import this GitHub repo. Framework preset: **Vite** (auto-detected).
2. Environment Variables: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (all environments).
3. Deploy. `vercel.json` rewrites every path to `index.html` so `/r/ABCD` links work on refresh.

## How it works

| Route | Who |
| --- | --- |
| `/` | Join with a 4-letter code, or host a new room |
| `/r/:code` | Phone view: vote, guess, submit takes, see your rank. Host controls show for the host only |
| `/r/:code/screen` | Big screen for a projector/TV: QR + join code, live take and vote count, animated reveal, leaderboard with Room Reader and Hottest Take awards |

Live: https://supabase-hackathon-nu.vercel.app

### Running a game

1. Host taps **Host a new room** on their phone, then **📺 Open the big screen** on the laptop hooked to the projector.
2. Everyone scans the QR code (or enters the code). Players write takes, or the host adds starter takes.
3. Host taps **Make live** → everyone votes + guesses → host taps **Reveal**. Repeat.

Database (see the migration):

- `rooms`, `players`, `takes`, `votes`, `room_screens` (big-screen viewers)
- RPCs: `create_room`, `join_room` (assigns a unique random nickname), `watch_room`, `make_live`,
  `reveal_take`, `add_starter_takes`
- Views: `take_results` and `leaderboard`, which count revealed takes only
- RLS: room members read their room. Players insert their own takes and votes. Votes are only accepted
  on the live take while voting, and other players' votes stay hidden until the reveal. Only the host
  changes the room.
