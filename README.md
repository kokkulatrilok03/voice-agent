# Real-Time Multilingual Voice AI Agent

Clinical appointment booking voice agent with real tool orchestration, session and long-term memory, multilingual replies across English, Hindi, and Tamil, and visible latency tracing.

## What is included

- A runnable browser demo for inbound and outbound voice calls
- A TypeScript backend with genuine tool orchestration for booking, rescheduling, cancellation, and conflict resolution
- Session memory with TTL plus long-term patient preference persistence
- Visible reasoning traces and tool call logs in the UI
- Latency logging to `data/latency.ndjson`
- Architecture asset at [docs/architecture-diagram.svg](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/docs/architecture-diagram.svg)

## Why TypeScript-only here

The assignment preferred `Python + TypeScript`. This environment does not have Python installed, so I implemented the full demo in TypeScript running directly on Node 22 with `--experimental-strip-types`. The architecture is intentionally split so STT, TTS, memory, and orchestration providers can be swapped for Python services later without changing the front-end contract.

## Quick start

1. Run `cmd /c npm start`
2. Open [http://localhost:3000](http://localhost:3000)
3. Pick a seeded patient and choose inbound or outbound mode
4. Start the session, then use the voice controls

## Suggested demo script

- Inbound English: `book Dr Iyer tomorrow morning`
- Confirmation: `yes`
- Hindi reschedule: `रीशेड्यूल कर दो`
- Tamil rejection in outbound mode: `வேண்டாம்`

## Project structure

- [server/index.ts](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/server/index.ts): HTTP server and static hosting
- [server/lib/orchestrator.ts](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/server/lib/orchestrator.ts): turn orchestration, tool calls, latency logging
- [server/lib/appointment-store.ts](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/server/lib/appointment-store.ts): booking, conflict detection, availability search
- [server/lib/memory-store.ts](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/server/lib/memory-store.ts): session memory and persistent patient preferences
- [server/lib/nlu.ts](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/server/lib/nlu.ts): lightweight multilingual intent parsing
- [public/index.html](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/public/index.html), [public/app.js](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/public/app.js), [public/styles.css](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/public/styles.css): voice UI and observability console
- [data/patients.json](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/data/patients.json), [data/doctors.json](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/data/doctors.json), [data/appointments.json](/C:/Users/Prabha%20Kuniti/OneDrive/Documents/New%20project/data/appointments.json): seeded clinical data

## Architecture

The fast path is:

1. Browser speech recognition captures the utterance and marks the speech-end timestamp.
2. The utterance is sent to the backend turn orchestrator.
3. The backend detects language, parses intent, reads session memory, calls scheduling tools, and assembles a reply.
4. The browser starts speech synthesis immediately on receipt of the reply.
5. End-to-end latency is measured from speech-end to `speechSynthesis.onstart`.

### Components

- Voice IO layer:
  Browser-based Web Speech APIs keep the demo dependency-light while still giving true voice input and voice output.
- Orchestrator:
  `VoiceAgentOrchestrator` runs language detection, intent extraction, tool selection, and response composition. Tool calls are real method invocations with trace output, not canned text branches.
- Session memory:
  In-memory state tracks current intent, pending confirmations, suggested slots, and latest language during the live call. TTL is 30 minutes.
- Long-term memory:
  `patients.json` stores language preference, doctor preference, time-window preference, and notes. Language preference is updated when the detected language changes.
- Scheduling engine:
  `AppointmentStore` prevents double-booking, filters past slots, searches alternatives, and supports create, update, and cancel flows.
- Outbound campaign mode:
  The same orchestration path is used, but the session starts in outbound mode so reminder and follow-up interactions can be demonstrated with the same state machine.

## Memory design

### Session memory

- Stored in a `Map` keyed by session id
- Tracks `currentIntent`, `pendingAction`, `lastSuggestedSlots`, `lastDoctorId`, and active `language`
- TTL pruning models a Redis-backed ephemeral state design

### Long-term memory

- Stored in `data/patients.json`
- Persists:
  preferred language across sessions
  preferred doctor
  preferred time window
  historical notes

### Production evolution

- Replace session `Map` with Redis using key TTL and optimistic locking
- Replace JSON persistence with Postgres or document storage
- Add embeddings or profile summarization for richer cross-session recall

## Tool orchestration

Tool calls are explicit and visible in the UI. Current tools are:

- `updateLanguagePreference`
- `getUpcomingAppointment`
- `searchAvailability`
- `bookAppointment`
- `rescheduleAppointment`
- `cancelAppointment`
- `recordCampaignOutcome`

Each turn returns:

- a reasoning trace
- structured tool call logs
- per-stage latency
- final state snapshot

## Conflict management

- Past slots are ignored
- Double-booked slots are rejected
- If a requested slot is unavailable, the orchestrator searches alternatives and offers the next available options
- Confirmation is required before booking or rescheduling is committed

## Multilingual handling

- Language is detected from script and phrase hints
- The selected language is used for subsequent replies in the same session
- Updated language preference is persisted to the patient profile
- English, Hindi, and Tamil response templates are included in the backend reply layer

## Latency breakdown

The app logs server-side per-turn latency to `data/latency.ndjson` and displays client-visible first-audio latency in the UI.

Measured layers:

- speech end timestamp in the browser
- server receive to response-ready time
- client reply receipt to TTS start

In this demo, the backend path is intentionally lightweight and usually stays well below the 450 ms budget. The dominant variable is browser STT and TTS startup behavior, which is realistic for demo conditions but not stable enough for production SLAs.

## Tradeoffs

- I used browser speech APIs instead of cloud streaming STT/TTS to keep the assignment runnable without credentials.
- Intent parsing is deterministic rather than LLM-based because there is no model runtime or network access in this environment.
- The orchestration and tool boundaries are designed so an LLM policy layer can be dropped in later without changing scheduling or memory logic.
- Storage is file-backed instead of Redis/Postgres, but the code is already split into provider-style stores.

## Production upgrades

- Streaming STT and TTS over WebSocket for lower jitter and better barge-in support
- LLM planner with structured tool calling and summarised memory injection
- Redis for session memory and queue-backed outbound campaign scheduler
- Job workers for proactive reminders and retries
- Horizontal scale via stateless orchestrator instances behind a load balancer

## Known limitations

- Browser speech recognition quality depends on Chrome or Edge support
- Barge-in is not fully implemented; the UI can stop playback manually, but partial interruption handling is not yet server-coordinated
- Intent parsing is heuristic, so phrasing coverage is intentionally limited
- The architecture diagram is provided as SVG; if the submission strictly requires PNG or PDF, export this asset directly from any browser or design tool

## Verification

- Run `cmd /c npm test`
- Run `cmd /c npm start`

