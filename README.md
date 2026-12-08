# THE PRIMER

THE PRIMER is a mobile-first learning app with a personalized knowledge galaxy, an AI tutor called SOUL, AI-generated challenges, a private memory workspace, and account-backed learning progress.

## Requirements

- Node.js 20 or newer
- npm
- An OpenAI-compatible chat-completions API key to use SOUL, AI memory drafts, and generated quizzes

The app runs without an AI key: accounts, saved memories, curriculum browsing, the focus timer, and progress are still available. AI actions return a clear configuration message until the key is added.

## Run locally

From the project directory:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The Vite development server proxies localhost `/api` requests to the Express API at port 3001. To use THE PRIMER from another device on the same Wi-Fi, open [http://192.168.31.176:5173](http://192.168.31.176:5173); the frontend sends API requests to `http://192.168.31.176:3001` with credentialed CORS and the existing HTTP-only session cookie.

`npm run dev` starts both services together. To run them in separate terminals, use `npm run dev:server` for the API and `npm run dev:web` for the frontend. Check backend and SQLite availability at [http://localhost:3001/api/health](http://localhost:3001/api/health); a healthy response includes `"database":"connected"`.

Both development servers bind to `0.0.0.0` so they are reachable on the LAN. If a phone cannot connect, allow inbound TCP ports 5173 and 3001 for Node.js on the Windows **Private** network profile. Keep the laptop and phone on the same Wi-Fi; do not expose these development servers to the public internet.

Set these values in `.env` to enable AI:

```dotenv
AI_API_KEY=your-provider-key
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

`AI_BASE_URL` should be the provider's API root; THE PRIMER calls its `/chat/completions` endpoint. Keep provider credentials in this server-side file or your deployment's secret manager. Never add keys to frontend environment variables or commit `.env`.

In development, a temporary session secret is generated when `SESSION_SECRET` is omitted; sessions expire when the server restarts. For persistent sessions, set a private random value of at least 32 characters. In PowerShell, generate one with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Copy the result into `.env` as `SESSION_SECRET=...`. `DATABASE_PATH` defaults to `./data/primer.sqlite`; the directory and schema are created automatically. The local SQLite database is excluded from Git.

## Features

- Email/password registration and login; bcrypt password hashes and an HTTP-only, SameSite session cookie
- SOUL chat with saved history, grade/subject context, explanation styles, learning modes, browser speech input where supported, and text-to-speech
- AI-generated, server-validated multiple-choice quizzes; scoring and answer explanations are computed and stored by the backend
- Five browsable subject worlds and topic completion records
- Memory Lab CRUD for notes, flashcards, mind maps, summaries, and revision sheets; SOUL can draft each format
- A 15-minute topic focus timer records completed study minutes
- Growth constellation, real quiz performance, streaks, a recent-activity-based daily study intention, study time, and next-step recommendations derived from stored activity
- Daily Discovery, responsive layouts, installable PWA manifest/service worker, and an offline page

Progress is per account. The curriculum catalogue and daily discoveries are app content, not representations of student activity. Study minutes are recorded only by the focus timer; completing a topic or opening a screen does not invent study time.

## Checks and production build

```powershell
npm test
npm run build
npm start
```

In production, set `NODE_ENV=production`, `SESSION_SECRET`, `AI_API_KEY` (if AI is enabled), and a persistent `DATABASE_PATH` before starting. The server serves the built frontend and API on `PORT` (default 3001). Use HTTPS in deployment so secure session cookies are enabled. SQLite needs durable writable storage; choose a deployment with a persistent volume and backups, or migrate the database layer before using an ephemeral/serverless host.

## Public deployment (Vercel + Render)

Vercel serves the Vite website and its same-origin `/api/*` proxy function. The Express API and SQLite database run on Render, where the database is stored on a persistent disk. Vercel's filesystem is not used for learner data. The proxy preserves the request origin, authentication cookie, response status, and `Set-Cookie` headers.

1. Push this project to a GitHub repository and import it into Vercel. Keep the root directory at the project root and use the included `vercel.json` build settings. Deploy once to get the production website origin, such as `https://the-primer.vercel.app`. Leave `VITE_API_BASE_URL` unset so the website uses the Vercel same-origin API proxy.
2. Create a Render Blueprint from the same repository. The included `render.yaml` creates a Node web service with a persistent disk at `/var/data`; the Starter plan is required for a persistent disk. Set `CORS_ORIGINS` to the exact Vercel origin, for example `https://the-primer.vercel.app`. Add any custom Vercel domains as comma-separated exact origins. Render generates a stable `SESSION_SECRET`; set `AI_API_KEY` in Render if SOUL and AI-generated quizzes should be enabled.
3. After the Render service is deployed, copy its HTTPS origin (for example `https://the-primer-api.onrender.com`). In Vercel project settings, add `BACKEND_API_ORIGIN` with that origin for the Production environment, then redeploy.
4. Visit `https://<your-vercel-domain>/api/health`. It should return `{"status":"ok","database":"connected"}`. Then test registration, login, logout, and a protected learning page on the public domain.

The public HTTPS URL is assigned by Vercel when you deploy; it cannot be created from this workspace without your Vercel/Render accounts and repository. Keep the Render disk attached and make database backups. Do not set `VITE_API_BASE_URL` to localhost in production.

## PWA and Android

The web manifest and first-party service worker live in `public/` and are copied into the production build. On production builds, the service worker caches the app shell and static assets, uses the offline page when navigation cannot reach the network, and leaves API calls network-only; learner data and AI are not represented as available offline.

To create and open the Android Capacitor project:

```powershell
npx cap add android
npm run android:sync
npm run android:open
```

Install Android Studio and its Android SDK to build an APK/AAB. For a device build, the app needs a reachable HTTPS backend. Set `VITE_API_BASE_URL` to that API's origin when building (for example, in the build environment), and set the backend's `CORS_ORIGINS` to the exact native origins `capacitor://localhost,https://localhost`; then run `npm run android:sync`. The API allows credentialed requests only from configured origins, plus its own same-origin host. Do not point a released Android app at a development machine's `localhost`.

## Privacy and deployment

The backend sends the learner's prompt, selected subject/topic, and grade-level context to the configured AI provider. It stores SOUL conversations and learning records in the configured database. Disclose this clearly to learners and guardians, review the provider's retention terms, and obtain any required parental consent and legal review before serving minors. Add production monitoring, backups, account deletion, and a privacy policy before public launch.

The included Android config is a starting point for Capacitor builds. Push notifications and platform store signing are not configured.
