# Deploying Visnex

Everything runs on Cloudflare, with Supabase providing only Postgres.

| Piece | Where | What it is |
|---|---|---|
| Frontend | Cloudflare Pages | The Vite build, served as static files |
| Backend | Cloudflare Containers | The existing Dockerfile, fronted by a Worker |
| Database | Supabase | Managed Postgres and nothing else |

Supabase Auth, Storage, Realtime and Edge Functions are not used. Visnex has
its own accounts in the `users` table, with PBKDF2 hashing and JWT sessions.

## Before you start

- A Cloudflare account on the **Workers Paid plan**. Containers are not on the
  free plan, so this is a hard requirement. It is $5 a month and includes
  25 GiB-hours of memory and 375 vCPU-minutes.
- A Supabase account. The free tier is enough for staging.
- A Gemini API key.
- Node 20 or newer, and Docker running locally for the first container build.

Measured facts that matter here:

- The backend image is **636 MB**, against Cloudflare's 2 GB image limit.
- The frontend build is **1.0 MB**, of which 470 KB is the lazily loaded
  three.js chunk that only downloads when a 3D surface panel opens.

## 1. Supabase, for Postgres

1. Create a project. Pick a region near your users and wait for provisioning
   to finish.
2. Open **Project Settings, Database, Connection string** and copy the
   **Transaction pooler** URI. It looks like this:

   ```
   postgresql://postgres.abcdefgh:PASSWORD@aws-0-REGION.pooler.supabase.com:6543/postgres
   ```

   Take the pooler on port **6543**, not the direct connection on 5432. The
   direct port allows far fewer connections and will run out quickly.

3. That is all. Visnex creates its own tables on first boot.

## 2. Backend, on Cloudflare Containers

The repository already has `wrangler.jsonc` and `worker/index.ts`. The Worker
is a thin front door: it receives every request and passes it to the container
running the FastAPI image.

```bash
npm install
npx wrangler login
```

Set the three secrets. These are never written to a file:

```bash
npx wrangler secret put DATABASE_URL      # the Supabase pooler URI from step 1
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put AUTH_SECRET_KEY   # see below
npx wrangler secret put CORS_ORIGINS      # fill in after step 3
```

Generate a session key with:

```bash
openssl rand -base64 48
```

Changing `AUTH_SECRET_KEY` later signs every user out, which is the correct
behaviour, not a bug.

Deploy:

```bash
npx wrangler deploy
```

The first deploy builds and pushes the 636 MB image, so it takes several
minutes. Later deploys only push changed layers.

Note the Worker URL it prints, for example
`https://visnex-backend.YOUR-SUBDOMAIN.workers.dev`.

Check it:

```bash
curl https://visnex-backend.YOUR-SUBDOMAIN.workers.dev/
# {"service":"Visnex","status":"ok","env":"production"}
```

## 3. Frontend, on Cloudflare Pages

1. Push the repository to GitHub.
2. In the Cloudflare dashboard open **Workers and Pages**, then
   **Create, Pages, Connect to Git**, and pick the repository.
3. Set the build exactly as follows. The root directory is the part people get
   wrong:

   | Setting | Value |
   |---|---|
   | Framework preset | Vite |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | **Root directory** | **`frontend`** |

4. Add one environment variable, for both Production and Preview:

   | Variable | Value |
   |---|---|
   | `VITE_API_BASE_URL` | the Worker URL from step 2 |

   This is read at build time and baked into the bundle. Changing it later
   needs a fresh deployment, not just a restart.

5. Deploy. Note the URL, for example `https://visnex.pages.dev`.

`frontend/public/_redirects` sends every path to `index.html` so client side
routing works, and `frontend/public/_headers` caches the hashed asset files
for a year. Both are copied into `dist` by the build.

## 4. Close the loop

Go back and set `CORS_ORIGINS` to the Pages URL, then redeploy the Worker:

```bash
npx wrangler secret put CORS_ORIGINS
# https://visnex.pages.dev
npx wrangler deploy
```

Without this the site loads but every request is blocked by the browser, with
a CORS error in the console. It is the most common way this deployment is left
half finished.

Pages gives every branch its own preview URL. Those are not covered by a
single origin, so either add them comma separated, or accept that previews
cannot reach the backend.

## Order

Supabase, then the Worker, then Pages, then back to the Worker for
`CORS_ORIGINS`. Each step needs a value the previous one produced, and the
loop at the end exists because the Pages URL is not known in advance.

## Checking the deployment

```bash
# backend alive
curl https://YOUR-WORKER-URL/

# a real computation, no account needed
curl -X POST https://YOUR-WORKER-URL/api/v1/visualizations/function-plot \
  -H 'Content-Type: application/json' \
  -d '{"expressions":["sin(x)"],"viewport":{"x_min":-3,"x_max":3},"points":5}'

# the screen catalogue, should list 72
curl https://YOUR-WORKER-URL/api/v1/screens/
```

Then open the Pages URL, create an account, and ask for something:

```
Central limit theorem with dice rolls, sample sizes 1, 2, 5, 30, 100
```

API documentation lives at `https://YOUR-WORKER-URL/docs`.

## Things that will bite you

**Containers sleep.** `worker/index.ts` sets `sleepAfter = '20m'`. After
twenty idle minutes the container stops, and the next request waits for a cold
start. The frontend retries network failures three times, which covers it, but
the first request after a quiet period is slow. Lower the value to save money,
raise it for a smoother staging demo.

**The slow part is Gemini, not Cloudflare.** A turn takes 20 to 60 seconds
because several Gemini models return 503 under load and the backend falls
through its model list. That is why `GEMINI_TOTAL_DEADLINE_SECONDS` is 75.

**Cancel only works within one container.** The Stop button marks a turn
cancelled in memory. With `max_instances` above 1 a cancel can land on a
different instance and do nothing. For staging, 3 instances is fine because
each chat sticks to one container, but it is worth knowing.

**The schema is created with `create_all`.** It makes tables that do not exist
and never alters ones that do. The first deploy is fine. The first time a
column changes you need Alembic, which is installed but not configured.

**Use the Supabase pooler, not the direct port.** Said twice because it is the
single most common cause of connections running out later.

## Rolling back

```bash
npx wrangler deployments list
npx wrangler rollback [VERSION_ID]
```

Pages keeps every deployment. Open the project, find a working one, and
choose **Rollback to this deployment**.

## Running locally

Unchanged. Docker Compose still brings up all three pieces:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker compose up --build
```

Frontend on http://localhost:5173, backend on http://localhost:8000.
