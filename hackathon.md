# PitchRoast 30 — Hackathon Documentation

> **Live Deployment URL:** `https://<your-live-deployment-url>` *(update after deploying)*

## Overview

**PitchRoast 30** is a real-time, 30-second startup elevator-pitch arena. Founders step up to the built-in browser microphone (or upload an MP3/WAV/M4A/WebM clip), drop their pitch into the arena, and watch it flip live from **Roasting…** to a full **Pitch Score (0–100)**, pacing metrics, filler-word breakdown, sentiment badge, key phrase tags, highlighted transcript, playable audio, and a sharp 2-sentence VC roast verdict.

Every connected browser stays synchronized in real time via **Convex** reactive queries, so leaderboard rankings and upvotes update instantaneously across the room.

---

## Architecture & Integrations

```
Browser (React + Vite + Tailwind)
  │
  ├── 1. Record 30s audio (MediaRecorder + live countdown ring)
  │      OR upload MP3/WAV/M4A/WebM OR use one-click Demo Sample
  ├── 2. mutation: generateUploadUrl()  ──►  Convex File Storage
  ├── 3. HTTP POST audio blob           ──►  Convex File Storage (returns storageId)
  └── 4. mutation: submitPitch(...)     ──►  Convex DB (status: "roasting")
                                                │
                                                ▼ ctx.scheduler.runAfter(0, ...)
                                        internalAction: analyzeWithAssemblyAI
                                                │
                                                ├── Resolves public audioUrl via ctx.storage.getUrl()
                                                ├── POST https://api.assemblyai.com/v2/transcript
                                                │     { audio_url, disfluencies: true,
                                                │       sentiment_analysis: true,
                                                │       auto_highlights: true }
                                                ├── Polls GET /v2/transcript/{id} every 2.5s (60s timeout)
                                                ├── Computes filler words, WPM, sentiment,
                                                │   top 5 key phrases, Pitch Score & VC roast
                                                └── internalMutation: saveResult() / saveError()
                                                        │
                                                        ▼ Reactive push
                                        All connected clients flip live to Scored / Error
```

### How Convex Is Used
- **Schema (`convex/schema.ts`):** Stores `pitches` with founder metadata, `storageId`, resolved `audioUrl`, transcript, scoring metrics, `roastVerdict`, `status` (`"roasting" | "done" | "error"`), `votes`, and `createdAt`, indexed on `by_createdAt` and `by_score`.
- **File Storage:** `ctx.storage.generateUploadUrl()` issues direct upload URLs for recorded/uploaded audio; `ctx.storage.getUrl(storageId)` serves playable public URLs to both AssemblyAI and the HTML5 `<audio>` player.
- **Scheduled Background Work:** `submitPitch` inserts immediately and schedules `internal.pitches.analyzeWithAssemblyAI` so the UI responds instantaneously while transcription runs asynchronously.
- **Real-Time Subscriptions:** `useQuery(api.pitches.list)` pushes live status flips, scores, and upvotes to every open tab with zero manual polling on the client.

### How AssemblyAI Is Used
- Called exclusively inside the Convex `internalAction` (`convex/pitches.ts`) using `process.env.ASSEMBLYAI_API_KEY` — **never** exposed to the browser or `.env.local`.
- Enabled features:
  - `disfluencies: true` — preserves `"um"` / `"uh"` so filler detection is accurate.
  - `sentiment_analysis: true` — computes dominant conviction (`POSITIVE` / `NEUTRAL` / `NEGATIVE`).
  - `auto_highlights: true` — extracts up to 5 punchy key phrases from the pitch.
- Metrics computed:
  - **Filler words:** Detects `um`, `uh`, `like`, `basically`, `actually`, and `you know`.
  - **Pacing (WPM):** `wordCount / (audio_duration / 60)` (ideal range: **125–165 WPM**).
  - **Pitch Score (0–100):** Weighted across filler discipline (30 pts), ideal WPM pacing (30 pts), positive sentiment conviction (25 pts), and punchy 30-second structure (15 pts).
  - **VC Roast Verdict:** Dynamic 2-sentence critique tailored to the pitch's actual score, WPM, filler count, and sentiment.

---

## Tech Stack

- **Frontend:** React 18, Vite 6, TypeScript 5, Tailwind CSS 3, Lucide Icons
- **Backend / DB / File Storage:** Convex
- **Speech AI:** AssemblyAI REST API v2
- **Browser Audio:** `MediaRecorder` API + Web Audio API `AnalyserNode` live level meter

---

## Security Notes

- `ASSEMBLYAI_API_KEY` is stored **only** in the Convex Dashboard Environment Variables (never committed, never in `.env.local`, never shipped in Vite bundles).
- `.env.local` is gitignored via `.gitignore`.
- `.env.example` documents the required variables without real secrets.

---

## Local Setup & Deployment

### 1. Install dependencies
```bash
npm install
```

### 2. Configure Convex URL
Edit `.env.local` and replace `<your-deployment>` with your provisioned Convex Cloud URL:
```env
VITE_CONVEX_URL=https://<your-deployment>.convex.cloud
```

### 3. Push Convex schema & functions (regenerates `convex/_generated/*`)
```bash
npx convex dev
```

### 4. Add your AssemblyAI API Key to Convex
In the **Convex Dashboard → Settings → Environment Variables**, add:
- **Name:** `ASSEMBLYAI_API_KEY`
- **Value:** `<your-assemblyai-api-key>`

Or via CLI:
```bash
npx convex env set ASSEMBLYAI_API_KEY <your-assemblyai-api-key>
```

### 5. Run the frontend locally
```bash
npm run dev
```

### 6. Production Build & Deploy
1. Deploy Convex backend to production:
   ```bash
   npx convex deploy
   ```
   *(Be sure to set `ASSEMBLYAI_API_KEY` in your **Production** Convex environment as well.)*
2. Verify TypeScript & Vite production build:
   ```bash
   npm run build
   ```
3. Deploy `dist/` to Vercel, Netlify, or Cloudflare Pages with `VITE_CONVEX_URL` set to your **production** Convex deployment URL.
4. Paste the live URL at the top of this file!
