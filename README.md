# EmbedFlow

**Complete Embedded Engineering Workspace** — one place to manage embedded projects, hardware designs, electronic components and BOMs, firmware builds, testing, and CI/CD pipelines.

## Repository layout

| Path | Description |
| --- | --- |
| `client/` | React 19 + TypeScript + Vite + Tailwind CSS frontend |
| `server/` | Node.js + Express 5 + TypeScript REST API with MongoDB (Mongoose) |
| `docs/` | Project documentation (branching strategy, API reference) |

## Requirements

- Node.js 20+
- MongoDB 7+ running locally (default `mongodb://127.0.0.1:27017/embedflow`)

## Quick start

```bash
npm run install:all          # install root, server and client dependencies
cp server/.env.example server/.env   # then set JWT_SECRET
npm run dev                  # API on :5000, web app on :5173
```

See [docs/BRANCHING.md](docs/BRANCHING.md) for the Git workflow.
