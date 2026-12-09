# Tidewheel: Lanterns of the Turning Sea

A live multiplayer board game for the browser, for 2–4 players. Three rings of islands turn around a lighthouse. Players swing its twin beams to wake harbors, found harbors, deliver orders to drifting ports and win the Reckoning at the end of each Watch.

* Rules for players: the in-app **How to play** page (`/rules`).
* Full design, card lists and the balance log: [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

The architecture follows the Empire Builder app ([marqfiq/empirebuilder](https://github.com/marqfiq/empirebuilder)).

* A pure TypeScript rules engine lives in `packages/engine`. The client and the server share it.
* One authoritative callable Cloud Function applies every move inside a Firestore transaction.
* Live state reaches every player through Firestore listeners.
* Presence goes through the Realtime Database.

## Layout

| Path | What it is |
| --- | --- |
| `packages/engine` | Rules, content (cards, board), bots, views per player, rooms, Elo. Has no dependencies. |
| `src/` | React 18 + Vite + Tailwind v4 app: landing, lobby, live table, chat, friends, leaderboard, profiles |
| `src/backend/` | One `Backend` interface with two implementations: `firebase.ts`, and `local.ts`, a sandbox that needs no Firebase |
| `functions/` | Cloud Functions v2: the single `api` callable (profiles, friends, rooms, chat system messages, commands, results and ratings) |
| `firestore.rules`, `database.rules.json` | Clients can read; every write goes through the function, except chat messages and marking a notification read |
| `e2e/` | Playwright tests that run against either backend |

## Run it

### 1. Local sandbox (no Firebase)

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5174. With no Firebase config, the app runs entirely in your browser: storage is localStorage and BroadcastChannel carries live updates. Each tab is a separate player, so open a second tab to play yourself or a friend on the same machine. Bots fill any empty seats.

### 2. Against the Firebase Emulator Suite

This needs the Firebase CLI (`npm i -g firebase-tools`) and Java 11 or newer.

```bash
npm run dev:firebase
```

Then, in a second terminal:

```bash
VITE_USE_FIREBASE_EMULATORS=true VITE_FIREBASE_PROJECT_ID=demo-tidewheel npx vite --port 5175
```

The emulators run Auth (9099), Functions (5001), Firestore (8080) and the Realtime Database (9000). Use one browser profile per player (for example, a normal window plus an incognito one), because Firebase Auth keeps one user per browser.

### 3. Deploy to a real Firebase project

1. Create a Firebase project on the **Blaze** plan, which Cloud Functions require.
2. Enable these services:
   * **Authentication**, with the **Anonymous** provider (for guests) and **Email/Password**;
   * **Firestore** (production mode);
   * **Realtime Database**.
3. Add a web app, then copy `.env.example` to `.env.local` and fill in its config, including `VITE_FIREBASE_DATABASE_URL`.
4. Point the CLI at your project:

   ```bash
   firebase use --add
   ```

   Replace `demo-tidewheel` in `.firebaserc`.
5. Build and deploy:

   ```bash
   npm run build && firebase deploy
   ```

   The deploy includes hosting, functions, Firestore rules and indexes, and database rules. The functions predeploy step syncs the engine into `functions/vendor/engine` automatically.

## Checks

```bash
npm test
```

Runs the engine unit tests, including 150 strict bot games and an Elo sanity check.

```bash
npm run typecheck && npm run lint
```

```bash
npx playwright test
```

Runs the end-to-end tests against the local sandbox.

```bash
E2E_FIREBASE=1 npx playwright test
```

Runs the same end-to-end tests against the emulators (start them first).

## Platform rules

* **Accounts**: guests sign in anonymously, can play, chat and be rated, and can later attach an email without losing anything. Registered players sign in with email and password.
* **Rooms**: public or private tables with a short code and share link. The host sets the seats, bots, rounds, turn timer and whether the game is ranked. Friends can be invited directly.
* **Elo**: pairwise by final rank. K is 32, or 40 for a player's first 10 rated games, divided by N−1. A table that has a bot seat is never ranked. A player who resigns ranks last and a bot takes over the seat. An idle player can be replaced by the bot once their turn timer runs out.
* **Hidden information**: secret patrons, and the patron choices dealt at the start, are stored in `games/{id}/private/{uid}`. The full server state is stored server-only, in `games/{id}/server/state`.
