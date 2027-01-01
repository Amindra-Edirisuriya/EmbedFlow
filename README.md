# EmbedFlow

**Complete Embedded Engineering Workspace.** Manage embedded projects, KiCad hardware designs, a component library and bills of materials, firmware builds, test suites and CI/CD pipelines from one web app.

[![CI/CD](https://github.com/Amindra-Edirisuriya/EmbedFlow/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/Amindra-Edirisuriya/EmbedFlow/actions/workflows/ci-cd.yml)

**Live site:** https://embedflow.indiasouthcentral.cloudapp.azure.com. Anyone can register. New accounts start with a sample workspace unless you untick *Add a demonstration workspace*. It is a demo, so do not store anything important there.

> **Demo vs. real.** EmbedFlow is a complete full-stack application, but several engineering tools are **simulated** so it runs anywhere without extra installs. Every simulated result is labelled *Simulated* in the UI and has `engine: "simulated"` in the API. See [What is real and what is simulated](#what-is-real-and-what-is-simulated).

## Features

| Module | What you can do |
| --- | --- |
| **Auth** | Register (optionally with a demo workspace), sign in with "remember me", JWT sessions, password change |
| **Dashboard** | Project, design, build and validation stats; build trend and validation charts (with table view); activity feed; project progress |
| **Projects** | Create, edit, delete, filter, sort; card or table view; workspace with 8 tabs (overview, designs, validation, BOM, firmware, testing, pipelines, activity) |
| **Hardware Designs** | Upload KiCad `.kicad_sch` / `.kicad_pcb` / `.kicad_pro`, PDF, images and BOM CSV; revisions; download; delete |
| **Validation** | Run ERC, DRC (simulated) and a **real** file integrity check; results with issues, severity and location; history and charts |
| **Component Library** | 10 categories, search, card or table view, add/edit/delete; detail page with ratings, datasheet, stock and "used in" projects |
| **Bill of Materials** | Per-project BOM, add from library or manually, inline quantity editing, totals and estimated cost, CSV export |
| **Firmware** | ESP32 / Arduino boards, framework per board, version, branch, build flags; trigger builds; streaming logs; flash/RAM usage; artifact manifest |
| **Testing** | Suites with automated and manual cases; run suites; record manual bench results; results by category |
| **CI/CD Pipelines** | Frontend, backend, firmware, hardware validation and deployment pipelines; trigger runs; per-stage logs; health stats |
| **Reports** | Six report types with project and date filters; preview; CSV and JSON export; history |
| **Notifications** | Build, validation, pipeline and project events; filters; mark read/unread; delete |
| **Settings** | Profile, password, theme (dark/light/system), default project view, notification preferences, GitHub/Jenkins identifiers, timestamp format |

Every page has loading, empty and error states, works at 390 px wide, supports keyboard navigation, and has light and dark themes. Press **Ctrl + K** to search everything.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, TanStack Query 5, Axios, React Hook Form + Zod, Recharts, Lucide icons |
| Backend | Node.js 20+, Express 5, TypeScript (ESM), Mongoose 9, Zod, JSON Web Tokens, bcryptjs, Multer, Helmet, CORS, express-rate-limit, Morgan |
| Database | MongoDB 7+ |
| Tooling | npm workspaces-style root scripts, `concurrently`, `tsx`, oxlint |
| DevOps | Docker, Docker Compose, GitHub Actions, GitHub Container Registry, Azure VM (Ubuntu 24.04), Caddy (HTTPS), Nginx |

## Getting started

### Requirements

- Node.js 20 or newer
- MongoDB 7 or newer, running locally or reachable by URL

### Install and run

```bash
npm run install:all                  # root, server and client dependencies
cp server/.env.example server/.env   # then set JWT_SECRET (see below)
npm run seed                         # optional: demo user + sample workspace
npm run dev                          # API on http://localhost:5000, web on http://localhost:5173
```

Generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Demo login after `npm run seed`: **demo@embedflow.dev / Demo@12345**. You can also register a new account and keep *Add a demonstration workspace* ticked.

### Run with Docker

Create a `.env` file in the repo root containing `JWT_SECRET=<your generated secret>`, then:

```bash
docker compose up --build            # web on http://localhost:3001, API on http://localhost:5001
```

### All scripts (run from the repo root)

| Command | What it does |
| --- | --- |
| `npm run install:all` | Install dependencies for root, `server/` and `client/` |
| `npm run dev` | Start API (tsx watch) and web app (Vite) together |
| `npm run build` | Compile the API to `server/dist` and build the web app to `client/dist` |
| `npm run typecheck` | Type-check server and client |
| `npm run seed` | Create the demo user, or wipe everything the demo user owns and re-create the sample workspace |
| `npm run seed -- --reset` | **Destructive:** drop the whole EmbedFlow database, then seed |

Inside `server/`: `npm start` runs the compiled API (`node dist/index.js`). Inside `client/`: `npm run lint` runs oxlint, `npm run preview` serves the production build.

### Environment variables (`server/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | API port |
| `NODE_ENV` | `development` | `production` tightens the sign-in rate limit to 30 requests per 15 minutes |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/embedflow` | Database connection string |
| `JWT_SECRET` | — (required, 16+ chars) | Signs session tokens |
| `JWT_EXPIRES_IN` | `7d` | Session lifetime |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Comma-separated CORS allow-list |
| `UPLOAD_DIR` | `uploads` | Where design files are stored |
| `MAX_UPLOAD_MB` | `25` | Upload size limit |

The client reads `VITE_API_URL` (see `client/.env.example`). In development Vite proxies `/api` to port 5000, so no value is needed.

## CI/CD and deployment

[`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs on GitHub Actions:

| Trigger | What happens |
| --- | --- |
| Pull request into `development` or `main` | Server and client are installed, linted (client), built and test-built as Docker images |
| Merge into `main` | The same checks, then the images are pushed to GitHub Container Registry, deployed to the Azure VM over SSH, and verified with a health check |

```
Browser ── HTTPS ──> Caddy ──┬── /api/* ──> Express API ──> MongoDB
                             └── other ───> Nginx (React app)
```

Everything runs on one Azure VM from [`compose.prod.yml`](compose.prod.yml). Caddy obtains and renews the Let's Encrypt certificate and redirects HTTP to HTTPS. The database, uploads and certificates are kept in Docker volumes, so they survive deployments.

To deploy your own copy, change the image names in `compose.prod.yml` and `REGISTRY` in the workflow, then set:

| Where | Name | Value |
| --- | --- | --- |
| GitHub Actions secret | `VM_HOST` | Public IP address of the VM |
| GitHub Actions secret | `VM_SSH_KEY` | Private SSH key for the `azureuser` account |
| GitHub Actions secret | `VM_KNOWN_HOSTS` | The VM's `known_hosts` entry |
| `~/embedflow/.env` on the VM | `JWT_SECRET` | Long random string |
| `~/embedflow/.env` on the VM | `DOMAIN` | Domain name that points to the VM |

The VM needs Docker installed and ports 22, 80 and 443 open.

## Folder structure

```
EmbedFlow/
├── client/                    React web app
│   └── src/
│       ├── components/        UI by domain: common/, layout/, dashboard/, projects/,
│       │                      hardware/, validation/, components/, bom/, firmware/,
│       │                      testing/, pipelines/
│       ├── features/          App-wide providers: auth, theme, toast
│       ├── hooks/             useDebounce, useMediaQuery, polling helper, ...
│       ├── lib/               Axios instance, token storage, TanStack Query client
│       ├── pages/             One folder per route group (lazy-loaded)
│       ├── routes/            Route table and auth guards
│       ├── services/          Typed API calls per resource + query keys
│       ├── types/             Domain types shared across the client
│       └── utils/             Formatting, status labels, class names
├── server/                    REST API
│   └── src/
│       ├── config/            Env validation (zod), DB connection, constants
│       ├── middleware/        Auth, request validation, error handling
│       ├── models/            Mongoose schemas
│       ├── routes/            One router per resource
│       ├── services/          Simulation engines, integrity check, events, job recovery
│       ├── seed/              Demo workspace generator and seed script
│       └── utils/             HTTP helpers, CSV, seeded random
├── .github/workflows/         CI/CD pipeline
├── docs/
│   ├── API.md                 Endpoint reference
│   └── BRANCHING.md           Git workflow
├── Caddyfile                  HTTPS reverse proxy (production)
├── compose.yml                Local Docker stack
├── compose.prod.yml           Production stack (Azure VM)
└── package.json               Root scripts
```

## What is real and what is simulated

| Capability | Status |
| --- | --- |
| Accounts, projects, components, BOM, suites, reports, notifications, settings | **Real**: stored in MongoDB |
| File uploads, revisions, downloads | **Real**: stored on disk under `UPLOAD_DIR` |
| File integrity check | **Real**: SHA-256, extension, KiCad header/version and S-expression balance, PDF/PNG/CSV structure |
| Manual test results | **Real**: recorded and used to recompute the run status |
| ERC / DRC | Simulated: deterministic rule simulator |
| Firmware builds | Simulated: PlatformIO-style logs and memory figures; the artifact download is a JSON manifest, not a binary |
| Automated test execution | Simulated |
| CI/CD pipelines | Simulated: Jenkins URL and username are stored, no Jenkins API calls are made |

Records created by the sample workspace carry `isDemo: true` and a **Demo** badge.

## Security notes

- Passwords are hashed with bcrypt (cost 12); sessions are JWT bearer tokens.
- Helmet headers, a CORS allow-list and rate limiting on `/api/auth`.
- All request bodies are validated with Zod; every query is scoped to the signed-in user.
- Integration settings store public identifiers only. **Never put tokens or passwords in them.** Keep secrets in environment variables or your CI server's credential store.
- CSV exports escape formula characters to prevent spreadsheet injection.
- `server/.env` is git-ignored. Do not commit it.

## Known limitations

- ERC/DRC, firmware builds, automated tests and pipelines are simulated (see above).
- Background jobs run in-process with timers. Jobs interrupted by a server restart are marked cancelled (builds) or failed (validations, tests, pipelines) on startup. There is no job queue.
- Uploaded files live on local disk, which is not suitable for multiple API instances.
- JWT is kept in `localStorage`; there is no refresh token or server-side session revocation.
- No email verification, password reset, teams or roles beyond a single owner per record.
- Live updates use polling (about 1–2 s while a job runs), not WebSockets.
- There is no automated test suite yet; CI covers linting, type checks and builds.
- Production runs on a single VM with no automated backups.

## Next steps for backend integration

1. **KiCad:** run `kicad-cli sch erc` and `kicad-cli pcb drc --format json` in a worker and map the JSON report onto `ValidationRun.issues`. Replace `simulateRuleCheck` in `server/src/services/validationEngine.ts`.
2. **PlatformIO:** a build worker that clones `repositoryUrl` at `branch`, runs `pio run -e <board>`, streams stdout into `FirmwareBuild.logs`, parses the RAM/Flash summary and uploads `firmware.bin` to object storage. Replace `runSimulatedBuild`.
3. **Jenkins:** use the Jenkins REST API (`/job/<name>/buildWithParameters`, `/wfapi/describe`) with a token from server-side env, and map stages onto `PipelineRun.stages`. Replace `runSimulatedPipeline`.
4. **Job queue:** move the in-process timers to BullMQ + Redis (or similar) so jobs survive restarts and can scale out.
5. **Storage:** move uploads to S3-compatible object storage with signed download URLs.
6. **Real-time:** push job progress with Server-Sent Events or WebSockets instead of polling.

## Git workflow

`main` holds releases, `development` integrates, and each feature lives on its own `feature/*` branch merged by pull request. See [docs/BRANCHING.md](docs/BRANCHING.md). The full API is documented in [docs/API.md](docs/API.md).
