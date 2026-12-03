# DUGOUT DOST — Live Match Watch-Buddy

> **Never miss a game-changing ball — and never waste time on a dull over.**

## The Problem
Millions of cricket fans follow live T20 matches while working, studying, or commuting. Constant score-refreshing breaks focus, static scorecards can't tell you **when** a match is genuinely worth dropping everything for, returning after a meeting leaves you lost, solo watching lacks shared emotion, and newcomers get alienated by cricket jargon.

## The Solution
**DUGOUT DOST** is a mobile-first 3D avatar watch-buddy whose emotions mirror a real-time **Drama Meter**:
- **One Verdict**: `IGNORE`, `GLANCE`, `WATCH NOW`, or `DROP EVERYTHING` (with hysteresis to stop flicker).
- **One-Line Why**: AI-powered (or deterministic fallback) explanation grounded strictly in live match stats.
- **My Stakes & Live Fantasy Points**: Personalize your Favourite Team + Fantasy Captain (2x) and Vice-Captain (1.5x) for up to a **+25 Drama Score boost** and live fantasy points tracking.
- **20-Second "Catch Me Up"**: Pick 2, 5, or 10 overs missed for a ~40-word persona-voiced recap grounded strictly in real ball events.
- **Voice & Text Q&A + Browsable Glossary**: Push-to-talk (Groq Whisper / Web Speech API) or text questions grounded in the last 30 deliveries and a searchable 64-term cricket glossary drawer.
- **Win % & Manhattan Timeline + Scorecard**: Interactive SVG win-probability chart with Moment Cards, an over-by-over Manhattan bar chart toggle, and a full live batting/bowling scorecard drawer.
- **Solo-Watch Reaction Bar & Tab Alerts**: One-tap crowd reactions (`SIX!`, `WICKET!`, `UMPIRING?!`, `CLUTCH!`) with WebAudio synth and automatic browser tab-title flash alerts when high drama hits.
- **Boss-Safe Mode (`B`)**: Instantly disguises the entire app as `Q3_Budget_Review.xlsx`, hides the avatar, mutes audio, and swaps the tab title and favicon.

---

## Architecture

```mermaid
flowchart TD
    Sim["Match Simulator / MatchFeed"] --> Engine["Pure Analytics Engine (winProbability, dramaScore, verdict, moments, emotion)"]
    Stakes["User Stakes (localStorage)"] --> Engine
    Engine --> UI["Mobile-First UI + Drama Meter + Timeline"]
    Engine --> Avatar["3D Avatar Stage (R3F / Three.js) or SVG Fallback"]
    UI --> API["Next.js 14 Route Handlers (/api/why, /api/catchup, /api/ask, /api/stt, /api/tts)"]
    Glossary["64-Term Cricket Glossary"] --> API
    API --> Gemini["Gemini Adapter (GenLang -> Vertex Express)"]
    Gemini -->|Fallback| Groq["Groq LLM / Whisper STT"]
    Groq -->|Fallback| Templates["Deterministic Persona Templates"]
    API --> TTS["ElevenLabs TTS + LRU Cache"]
    TTS -->|Fallback| WebSpeech["Browser speechSynthesis + Captions"]
```

---

## How the Drama Score Works (0–100)
`dramaScore(prevState, state, recentEvents, userStakes)` combines:
1. **Win-Probability Swing (`0–30`)**: `|Δ win prob|` across the last 6 balls.
2. **Wicket Impact (`0–26`)**: Wickets in the last 2 balls or multi-wicket clusters in the last 12 balls.
3. **Boundary Cluster (`0–14`)**: Density of fours and sixes in the last 6 balls.
4. **Required-Rate & Closeness Pressure (`0–20`)**: Peaks when win probability is near 50% and asking rate is tense (`8–18 RPO`).
5. **Milestone & Flashpoint Proximity (`0–16`)**: Batters within 10 of 50/100, hat-trick balls, or DRS/controversy events.
6. **Death-Overs Multiplier (`1.22x`)**: Applied in overs 18–20 when the match remains competitive (`8%–92%`).
7. **Personalized Stakes Boost (`0–25`)**: Added when your Favourite Team is in a tight battle and/or your Fantasy Captain/Vice-Captain is on strike, bowling, or involved in recent deliveries (scaled gently in one-sided `IGNORE` matches).

Verdicts apply a **4-point downward hysteresis band** (`<25 IGNORE`, `25–54 GLANCE`, `55–79 WATCH NOW`, `80+ DROP EVERYTHING`) so borderline balls never flicker.

---

## Avatar & Animation Pipeline
- **Lazy Loading**: `@react-three/fiber`, `@react-three/drei`, and `three` are loaded via `next/dynamic(..., { ssr: false })` only after first paint, keeping the initial bundle fast.
- **Assets**:
  - `/public/avatars/avatar-a.glb` (Avaturn 52-joint Mixamo-style rig, no morph targets, no eye bones).
  - `/public/animations/emotes.glb` (11 shared skeletal animation clips: `Idle`, `HappyIdle`, `SadIdle`, `Angry`, `Defeated`, `Surprised`, `DismissingGesture`, `TalkingOne`, `TalkingTwo`, `TalkingThree`, `ThoughtfulHeadShake`).
- **Clip Sanitizer (`src/lib/avatar/clipSanitizer.ts`)**: Before binding to `THREE.AnimationMixer`, every clip strips `.position` and `.scale` tracks (preserving `.quaternion` only) and drops tracks for bones absent on the avatar (e.g. eyes, finger-4 joints, `HeadTop_End`, toe-ends) for zero `PropertyBinding` warnings. `Hips` is clamped to rest position so the avatar never sinks or drifts.
- **Emotion & Speaking Mapping**:
  - `CHILL` → `Idle` | `CURIOUS` → `ThoughtfulHeadShake` → `Idle` | `TENSE` → `Idle` + procedural lean & breathing | `HYPED` → `HappyIdle` + procedural bounce | `SHOCKED` → `Surprised` | `GUTTED` → `Defeated` → `SadIdle` | Verdict drop to `IGNORE` → `DismissingGesture` | Controversy → `Angry` (capped at 4s).
  - While speaking, cycles `TalkingOne`/`Two`/`Three` with a WebAudio `AnalyserNode` head nod and pulsing speech-bubble captions.
- **Resilient Fallbacks**: Zero external HDR/CDN lighting (`hemisphereLight` + `directionalLight` only). If GLBs are missing or WebGL fails, `AvatarErrorBoundary` + `/api/avatar-manifest` seamlessly render the animated SVG `FallbackAvatar` supporting all 6 emotions and speaking states.

---

## Plugging In a Real Match Feed
`src/lib/sim/index.ts` implements the `MatchFeed` interface (`getScenarios()`, `getScenario(id)`), with a drop-in adapter skeleton in `src/lib/sim/liveFeedAdapter.ts`. To connect a real cricket ball-by-ball API later, implement `MatchFeed` against your live provider's polling/WebSocket adapter and pass `BallEvent` snapshots into `winProbability`, `dramaScore`, `verdictWithHysteresis`, `detectMoments`, and `mapEmotion`.

---

## Environment Variables
Create `.env.local` for local development (all keys are optional — the app runs 100% in deterministic fallback mode with empty env vars):

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | *(empty)* | Google AI Studio key or Vertex AI Express key (`AQ.`) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID |
| `GROQ_API_KEY` | *(empty)* | Groq key for Whisper STT & Llama fallback LLM |
| `GROQ_STT_MODEL` | `whisper-large-v3-turbo` | Groq transcription model |
| `GROQ_LLM_MODEL` | `llama-3.3-70b-versatile` | Groq fallback chat model |
| `ELEVENLABS_API_KEY` | *(empty)* | ElevenLabs API key for voice synthesis |
| `ELEVENLABS_VOICE_ID` | `21m00Tcm4TlvDq8ikWAM` | ElevenLabs voice ID |
| `ELEVENLABS_MODEL` | `eleven_flash_v2_5` | ElevenLabs low-latency TTS model |
| `MAX_TTS_CHARS` | `300` | Maximum characters per TTS call |

Check live vs fallback status anytime at `GET /api/health`.

---

## Local Development
```bash
npm install
# Copy GLB files into public/avatars/ and public/animations/
cp .env.example .env.local   # optionally add your API keys
npm run dev
```

Verify quality gates:
```bash
npm run lint
npx tsc --noEmit
npm run test
npm run build
```

---

## Deploying to Vercel
1. Push your repository to GitHub (ensure `.env.local` is gitignored and GLBs are committed in `public/`).
2. Import the project in [Vercel](https://vercel.com/new) with default Next.js settings (no custom server required).
3. Add the environment variables from `.env.example` in **Project Settings → Environment Variables**.
4. Deploy and check `/api/health`.

---

## Honest Limitations
- **Simulated Match Data**: Uses deterministic, seeded T20 scenarios with fictional teams (`Mumbai Mariners` vs `Delhi Dynamos`) rather than a live paid sports feed.
- **No Facial Lip-Sync / Blinking**: The provided Avaturn GLB rigs have no morph targets or eye bones; speaking feedback uses body/talking animations, head nods driven by `AnalyserNode`, and pulsing speech-bubble captions.
- **In-Memory Rate Limits**: Rate limiting (`20 req/min` overall, `30 TTS/hr` per IP) and TTS caching live in Node serverless instance memory rather than a distributed store like Redis.

