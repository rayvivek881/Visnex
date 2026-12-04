# Visnex

A chat driven visual explainer for mathematics, probability, statistics and
data structures. You describe what you want in plain language, in whatever
mix of languages you think in, and it draws it. One prompt can produce up to
five panels, laid out across the screen by the model itself.

## What it draws

**72 screen types**, every one with a renderer:

- **Mathematics (20)** function and parametric plots, implicit curves, 3D
  surfaces, conics, vector fields, contour maps, Taylor series, Riemann sums,
  slope fields, Newton's method, Fourier series, linear programming,
  eigenvectors and more
- **Probability and statistics (22)** distributions, regression, Venn
  diagrams, Markov chains, random walks, the central limit theorem,
  hypothesis tests, confidence interval coverage, Bayesian updating, the law
  of large numbers, Monte Carlo simulation, conditional probability tables,
  joint distributions, Poisson processes, ECDF, quantile and violin plots
- **Data structures and algorithms (21)** graphs, tries, heaps, segment and
  Fenwick trees, union find, hash tables, recursion trees, and step by step
  playback for sorting, traversal, binary search, minimum spanning trees and
  Huffman coding
- **Data charts (9)** line, stacked area, grouped bar, pie, scatter,
  histogram, box, matrix heatmap, Sankey, treemap, radar, Gantt and tables

Panels are interactive rather than static pictures. Charts zoom, pan and show
values under the cursor. Algorithms play, pause and scrub. Sliders apply
matrices, raise polynomial degrees and add harmonics. Double click any panel
for a full screen view, or save it as a PNG.

## Layout

```
backend/    FastAPI, sympy and numpy engines, all Gemini calls
frontend/   React and TypeScript, every renderer and interaction
worker/     Cloudflare Worker that fronts the backend container
```

## Running it

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend: http://localhost:8000
- API docs: http://localhost:8000/docs

Add a `GEMINI_API_KEY` to `backend/.env` to enable prompt planning. Without a
key every visualization endpoint still works; only the chat planner is off.

## Deploying

See [DEPLOY.md](DEPLOY.md). Cloudflare Pages for the frontend, Cloudflare
Containers for the backend, Supabase for Postgres.

## How a turn works

1. The prompt is stored before the model is called, so nothing is lost if the
   call fails, times out or is cancelled.
2. The last `CHAT_CONTEXT_MESSAGE_LIMIT` messages are read back, trimmed to
   `CHAT_CONTEXT_CHAR_LIMIT` characters, and sent as history. Earlier
   assistant turns carry the panels they drew, so the model can add to what is
   on screen instead of replacing it.
3. The frontend sends its canvas size, and the model returns a plan: a status,
   a written reply, and panels with explicit grid positions.
4. Any expression the model returns is re-parsed through the sympy sandbox
   before it reaches an engine. Model output is treated as untrusted input.
5. The whole plan is stored on the assistant message, so reopening a chat
   rebuilds every panel without calling the model again.

The model chooses and explains. It never computes. Every number on screen came
from sympy, numpy or scipy.

## Architecture notes

- **Accounts** are Visnex's own: PBKDF2-SHA256 with 240,000 iterations, and
  JWT sessions. The signed in user always comes from the token, never from the
  request body.
- **Screen types** are defined once in `backend/app/utilities/enums.py` and
  mirrored in `frontend/src/enums/screenType.ts`. `GET /api/v1/screens`
  returns the catalogue so the two can be checked against each other.
- **Adding a screen** is three steps: an engine, a registry entry and a
  component. Zoom, pan, theming, error recovery and image export come from the
  shared layer.
