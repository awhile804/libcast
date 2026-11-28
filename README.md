# Libcast — Live Claim Coverage Desk

Desk for improvisational monologues: load a claim stack, cover points as you hit them, see what’s still open before you close. Not a teleprompter.

## Run locally

```bash
npm install
npm run dev
```

Open the printed local URL (usually `http://localhost:5173`). Chrome or Edge recommended if you use optional mic auto-cover.

## Flow

1. **Rundown intake** — paste a bullet claim stack (`!` = must-hit) or a full script. Set show length.
2. **Open live desk** — segments Hook → Frame → Claims → Receipts → Counters → Close.
3. **Cover live** — large current focus + full claim board. **Space** cover · **P** park · **X** skip · **↑↓** jump.
4. **Must-hit urgency** — late in the show, open must-hits surface in a strip so you don’t close missing a thesis.
5. **Listen (optional)** — conservative speech matching can auto-cover; Space always works without a mic.

## Notes

- Prefer bullet rundowns over prose walls — hosts track coverage, they don’t read scripts.
- No API key required.
- Product notes live in the Cursor Project store (`docs/libcast-dashboard.md`, `docs/claim-coverage-desk-design.md`).
