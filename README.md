# PitchRoast 30 – Live 30-Second Startup Elevator Pitch Arena

PitchRoast 30 is a real-time, interactive startup pitch arena designed to help founders record, test, and sharpen their 30-second elevator pitches with instant AI-powered speech analysis and live community voting.

The application provides in-browser 30-second audio recording, audio file uploads, automated transcription, filler-word detection, pacing (WPM) analysis, sentiment confidence scoring, VC-style roast verdicts, and a real-time leaderboard.

PitchRoast 30 uses React, Vite, TypeScript, and Tailwind CSS for the frontend, Convex for the real-time backend, database, and file storage, and the AssemblyAI API for speech-to-text transcription and audio intelligence.

The project demonstrates how a modern real-time full-stack application can combine Convex's reactive queries, scheduled actions, and cloud file storage with AssemblyAI's speech analysis pipeline to deliver instant, multi-user updates without manual page refreshes.

---

## 🚀 Live Application

- **Frontend (Vercel):** `https://pitchroast30.netlify.app/` *(Update after Vercel deploy)*
- **Backend:** Convex Cloud Deployment
- **GitHub Repository:** https://github.com/yashwantvadlakonda/PitchRoast-30

---

## 📌 Problem Statement

Founders and students frequently struggle to deliver crisp, high-impact elevator pitches under strict time pressure. Practising alone makes it hard to catch subtle delivery flaws that weaken a pitch in front of investors or hackathon judges.

Traditional pitch practice often lacks:
- Objective feedback on filler words (`um`, `uh`, `like`, `basically`, `actually`).
- Accurate pacing measurement (speaking too fast or too slow).
- Sentiment and confidence tracking.
- Honest, actionable critique of pitch clarity.
- A live, competitive environment to benchmark pitches against peers.

PitchRoast 30 solves these problems by providing an instant 30-second pitch arena where AI analyses delivery metrics in seconds and the community votes on the sharpest pitches in real time.

---

## 💡 Solution

PitchRoast 30 combines a responsive dark-mode studio UI, browser-native audio recording, Convex real-time backend infrastructure, and AssemblyAI audio intelligence.

Users can:
- Record a 30-second elevator pitch directly in the browser with an auto-stop countdown timer.
- Upload an existing audio clip (`MP3`, `WAV`, `M4A`, `WebM`) or test with a built-in demo sample.
- Submit their pitch with Founder Name, Startup Name, and a 1-line tagline.
- Watch their pitch card update live from **"Roasting..."** to a full AI-scored breakdown.
- Play back pitches, inspect highlighted filler words in the full transcript, and upvote top founders on the live leaderboard.

---

## ✨ Features

### 1. 30-Second Pitch Studio
- Browser-native microphone recording via `MediaRecorder` API with a live 30-second countdown and automatic stop.
- Fallback audio file upload (`MP3`, `WAV`, `M4A`, `WebM`).
- Instant **Demo Sample** mode for testing without a microphone.
- Direct cloud upload to Convex File Storage.

### 2. AI Speech Analysis (AssemblyAI)
- High-accuracy speech-to-text transcription with disfluencies enabled.
- Automated filler-word detection and count (`um`, `uh`, `like`, `basically`, `actually`, `you know`).
- Speaking pace calculation in Words Per Minute (WPM) benchmarked against the ideal 125–165 WPM pitch range.
- Dominant sentiment classification (`POSITIVE`, `NEUTRAL`, `NEGATIVE`).
- Automatic key phrase extraction (`auto_highlights`).
- Composite **Pitch Score (0–100)** and a tailored 2-sentence VC-style **Roast Verdict**.

### 3. Real-Time Arena & Leaderboard (Convex)
- Live arena statistics bar (Total Pitches, Highest Score, Average WPM).
- Real-time reactive feed powered by Convex `useQuery`—every connected user sees new pitches, status transitions (`roasting` → `done`), and upvotes instantly.
- Toggle sorting between **Top Scored** and **Newest**.
- Expandable transcripts with filler words highlighted in red.
- Built-in HTML5 audio playback for every submitted pitch.

---

## 🏗️ System Architecture

The application follows a reactive serverless architecture powered by Convex and AssemblyAI.

### Architecture Workflow
1. The user records or uploads a 30-second pitch in the React frontend.
2. The frontend requests a signed upload URL from Convex (`generateUploadUrl`) and uploads the audio blob directly to Convex File Storage.
3. The frontend calls the `submitPitch` Convex mutation, which inserts a new record with `status: "roasting"` and schedules the `analyzeWithAssemblyAI` internal action.
4. All connected clients immediately see the new pitch card in the `"Roasting..."` state via Convex's real-time subscriptions.
5. The Convex internal action fetches the public audio URL from Convex Storage and sends it to the AssemblyAI `/v2/transcript` API.
6. The action polls AssemblyAI until transcription completes, computes the WPM, filler-word count, pitch score, and roast verdict, and patches the database record via `saveResult`.
7. Every connected browser instantly updates with the final Pitch Score, Roast Verdict, metrics, and playable audio.

---

## 🗄️ Convex Database Design

Convex serves as the real-time document database and binary file storage backend for PitchRoast 30.

The schema is defined in: `convex/schema.ts`

### Database Table: `pitches`

| Field | Type | Description |
| :--- | :--- | :--- |
| `_id` | `Id<"pitches">` | Auto-generated primary key |
| `founderName` | `string` | Name of the founder pitching |
| `startupName` | `string` | Startup or project name |
| `tagline` | `string` | One-line pitch summary |
| `storageId` | `Id<"_storage">` | Reference to uploaded audio in Convex Storage |
| `audioUrl` | `string` (optional) | Resolved playback URL for the audio clip |
| `transcript` | `string` (optional) | Full AssemblyAI speech-to-text transcript |
| `pitchScore` | `number` (optional) | Calculated score from `0` to `100` |
| `wpm` | `number` (optional) | Speaking pace in Words Per Minute |
| `fillerCount` | `number` (optional) | Total detected filler words |
| `fillerWords` | `string[]` (optional) | List of detected filler words |
| `sentimentSummary` | `string` (optional) | Dominant sentiment (`POSITIVE`, `NEUTRAL`, `NEGATIVE`) |
| `keyPhrases` | `string[]` (optional) | Top extracted highlights from the pitch |
| `roastVerdict` | `string` (optional) | Tailored 2-sentence VC roast |
| `status` | `"roasting" \| "done" \| "error"` | Current processing state |
| `error` | `string` (optional) | Error details if analysis fails |
| `votes` | `number` | Live community upvote count |
| `createdAt` | `number` | Unix timestamp in milliseconds |

### Database Indexes
- `by_createdAt` on `["createdAt"]` — Fast retrieval of the latest pitches.
- `by_score` on `["pitchScore"]` — Efficient leaderboard ranking by Pitch Score.

---

## 🔄 How the Convex + AssemblyAI Workflow Works

```text
Founder Records / Uploads 30s Pitch
                |
                v
        React + Vite UI
                |
                v
   Convex File Storage (Upload)
                |
                v
   submitPitch Mutation (status: "roasting")
                |
                v
   Convex Scheduler -> analyzeWithAssemblyAI Action
                |
                v
   AssemblyAI API (Transcribe + Disfluencies + Sentiment + Highlights)
                |
                v
   Score, WPM, Filler Count & Roast Verdict Computed
                |
                v
   saveResult Internal Mutation (status: "done")
                |
                v
   Real-Time Leaderboard & Feed Updated Across All Clients
