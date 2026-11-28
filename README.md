# Libcast — Live Monologue Desk

Tablet-first dashboard for recording political podcast monologues. Paste a script (or load the sample), structure it into Ciceronian talking points, then speak from short cues while the desk listens and advances.

## Run locally

```bash
npm install
npm run dev
```

Open the printed local URL (usually `http://localhost:5173`). Chrome or Edge recommended for Web Speech API mic listening.

## Flow

1. **Script intake** — paste a monologue or load the sample Libcast episode.
2. **Structure** — on-device heuristic pass into Exordium → Narratio → Partitio → Confirmatio → Refutatio → Peroratio cues.
3. **Live desk** — big current cue, upcoming list, progress. Tap **Mark covered** anytime.
4. **Listen** — Start listening; paraphrase-tolerant keyword matching auto-advances when you cover a point.

## Notes

- No API key required. LLM structuring is stubbed for future use with a graceful heuristic fallback.
- Speech recognition is browser-provided (best on Chromium desktop/Android). Safari/Firefox may lack STT; manual complete still works.
- Product how-to: see Project docs `libcast-dashboard.md` when running inside the Cursor Project.
