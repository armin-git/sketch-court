# SketchCourt

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

A browser-only speed-doodle party game where an AI art jury inspects your sketch, guesses what you actually drew, scores it 0–100, and explains why.

**Live demo:** https://armin-git.github.io/sketch-court/

Built for [Pollinations Quest #23939](https://github.com/pollinations/pollinations/issues/23939).

## Features

- **Tactile Sketchbook Canvas** — Smooth mouse and touch drawing, 7 marker swatches, 3 brush sizes, eraser, undo (`Ctrl+Z`), clear, and optional `30s` / `60s` / `Free` timer modes.
- **18 Hilarious Prompts + Daily & Custom Cases** — From *"A very nervous toaster"* to *"A penguin applying for a mortgage"*.
- **Full Jury + True Blind Guess** — Switch between **Madame Critique** (museum curator), **Coach Hype** (wholesome cheerleader), **Captain Literal** (forensic engineer), or summon all 3 together while a separate blind vision call guesses your sketch without seeing the prompt.
- **Strict Scoring & Honest Feedback** — Recognizability, Creativity, Confidence, animated rubber stamp (`MASTERPIECE` to `ABSTRACT CRIME`), plus an actionable upgrade tip. Incomplete model responses surface a clear error so you can retry immediately.
- **Shareable Poster PNG & Local Gallery** — Export a museum-framed verdict card straight from your browser and revisit past sketches saved in `localStorage`.

## Pollinations Pay & Credits

- Uses `<polli-connect>` (OAuth PKCE via `@pollinations/ui`) — players sign in with their own Pollinations account and never paste an API key.
- Requests only `text` model access with a `$1` default safety budget (`sessionStorage` only).
- Default model: `openai/gpt-6-luna` (supports vision input, **quest credit compatible**, `$0.075` input / `$0.375` output per 1M tokens — typically around `$0.0003` per judged sketch).
- Optional alternatives: `openai/gpt-5.4-nano` and `z-ai/glm-5.3-flash` (both quest credit compatible).

## Run Locally

No build step required:

```bash
npx serve .
```

Or deploy straight to GitHub Pages from `main`.
