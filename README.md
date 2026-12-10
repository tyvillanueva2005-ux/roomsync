# RoomSync

A web app for roommates to share expenses and chores fairly. Built for the MIS325 "Building an Application with AI" project.

- **Expenses**: record rent, utilities, groceries and supplies, and split them evenly to the cent.
- **Payments**: record when someone pays a roommate back, then see who still owes whom (no real money moves).
- **Chores**: create, assign and complete chores. Each one earns contribution points based on time and difficulty.
- **Smart chore assignment**: when you add a chore, RoomSync suggests the roommate with the lightest workload who has enough free time before it's due.
- **Dashboard**: balances, settle-up suggestions, upcoming chores, contribution and recent activity.

There are no user accounts. Each household has a 6-character **join code**, and anyone with the code can open and edit that household.

## Tech
- [Next.js](https://nextjs.org) (App Router) and React
- [Supabase](https://supabase.com) (Postgres) for storage
- All database access happens on the server through server actions (`app/actions.js`). The browser never sees a Supabase key, and Row Level Security blocks the public key entirely.

## Setup
1. **Install**: `npm install`
2. **Create the tables**: in your Supabase project, open **SQL Editor → New query**, paste `supabase/schema.sql` and click **Run**.
   - Optional: run `supabase/seed.sql` too, which adds a demo household with code `DEMO42`.
3. **Add your keys**: copy `.env.example` to `.env.local` and fill in:
   - `SUPABASE_URL`: **Project Settings → Data API → Project URL**
   - `SUPABASE_SECRET_KEY`: **Project Settings → API Keys → Secret key** (or the legacy `service_role` key)

   `.env.local` is git-ignored. Never commit it or put these values in browser code.
4. **Run**: `npm run dev`, then open http://localhost:3000.

## Tests
`npm test` runs the unit tests for the money, balance, points and recommendation logic in `lib/`.

## How the numbers work
- **Splits**: amounts are stored in cents. Leftover cents go to the first roommates, so shares always add up exactly. See `lib/money.js`.
- **Balances**: worked out from every expense and payment each time a page loads. Editing or deleting a record updates everything. See `lib/balances.js`.
- **Points**: `max(1, round(minutes ÷ 10 × difficulty))`, where Easy = 1, Medium = 2 and Hard = 3. Taking out the trash (5 min, easy) is worth 1 point; deep cleaning the kitchen (60 min, hard) is worth 18. See `lib/points.js`.
- **Recommendation** (`lib/recommend.js`), for each roommate:
  - **Free time**: weekly availability from today to the due date, minus the time their other open chores due by then will take.
  - **Workload**: points from completed chores + points from open chores already assigned to them.
  - **Suggestion**: the roommate with the lowest workload among those with enough free time. Ties go to whoever has more free time.
