# EmbedFlow REST API

Base URL: `/api`. All endpoints except `/health` and `/auth/register|login` require `Authorization: Bearer <token>`.
Errors use `{ "message": string, "errors"?: [{ path, message }] }` with standard HTTP status codes.

## Integration status (read this first)

| Capability | Engine | Notes |
| --- | --- | --- |
| File integrity check | **Real** (`engine: "local"`) | Checks stored file, SHA-256, extension, KiCad header/version/S-expression balance, PDF/PNG/CSV structure |
| ERC / DRC | Simulated (`engine: "simulated"`) | Deterministic rule simulator. Replace with `kicad-cli sch erc` / `kicad-cli pcb drc` workers |
| Firmware builds | Simulated (`engine: "simulated"`) | PlatformIO-style logs; artifact download returns a manifest, not a binary |
| Test runs | Simulated | Manual verification steps are recorded for real via `PATCH /tests/runs/:id/cases/:index` |
| CI/CD pipelines | Simulated (`engine: "simulated"`) | Jenkins settings are stored; no Jenkins API calls are made |

Long-running jobs return `202 Accepted`; poll the resource until `status` leaves `queued`/`running`.

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Liveness + DB state (503 when DB is down) |
| POST | `/auth/register` | `{ name, email, password, includeDemoData? }` → `{ token, user }` |
| POST | `/auth/login` | `{ email, password }` → `{ token, user }` |
| GET/PATCH | `/auth/me` | Current user / update profile |
| PATCH | `/auth/me/password` | `{ currentPassword, newPassword }` |
| PATCH | `/auth/me/preferences` | Theme, notifications, default views |
| PATCH | `/auth/me/integrations` | GitHub / Jenkins settings (no secrets) |
| GET | `/dashboard` | Stats, charts, recent items, activity |
| GET | `/search?q=` | Global search |
| GET/POST | `/projects` | List (`search`, `category`, `status`, `sort`) / create |
| GET/PATCH/DELETE | `/projects/:id` | Detail with counts / update / delete (cascades) |
| GET | `/projects/:id/activity` | Project activity feed |
| GET/POST | `/designs` | List (`project`, `fileType`, `status`, `search`) / upload (multipart `file`, `projectId`, `name?`, `revision?`, `notes?`) |
| GET/PATCH/DELETE | `/designs/:id` | Detail incl. revisions and validations |
| POST | `/designs/:id/revisions` | Upload new revision (multipart) |
| GET | `/designs/:id/revisions/:rev/download` | Download stored file |
| GET/POST | `/validations` | List / run `{ designId, type: erc|drc|integrity }` |
| GET | `/validations/stats` | Totals and per-type breakdown |
| GET | `/validations/:id` | Run with issues |
| GET/POST | `/components` | List (`search`, `category`) / create |
| GET | `/components/categories` | Counts per category |
| GET/PATCH/DELETE | `/components/:id` | Detail incl. BOM usage |
| GET/POST | `/bom?project=` | Items + summary / add item (`componentId` or manual fields) |
| PATCH/DELETE | `/bom/:id` | Edit quantity/reference / remove |
| GET | `/bom/export?project=` | CSV download |
| GET | `/firmware/boards` | Supported boards (ESP32, Arduino) |
| GET/POST | `/firmware` | Firmware projects |
| GET/PATCH/DELETE | `/firmware/:id` | Detail / configure |
| POST | `/firmware/:id/builds` | Trigger build `{ version?, branch? }` |
| GET | `/firmware/builds` | Build history (`firmware`, `project`, `status`) |
| GET | `/firmware/builds/:id` | Build with logs |
| GET | `/firmware/builds/:id/artifact` | Artifact manifest (JSON) |
| GET | `/tests/stats` | Latest-run totals by category |
| GET/POST | `/tests/suites` | Suites |
| GET/DELETE | `/tests/suites/:id` | Suite with run history |
| POST | `/tests/suites/:id/run` | Run suite |
| GET | `/tests/runs`, `/tests/runs/:id` | Run history / detail |
| PATCH | `/tests/runs/:id/cases/:index` | Record manual verification result |
| GET | `/pipelines/integration` | Jenkins integration status |
| GET | `/pipelines`, `/pipelines/:id` | Pipelines with latest run and stats |
| POST | `/pipelines/:id/trigger` | Trigger run |
| GET | `/pipelines/runs`, `/pipelines/runs/:id` | Run history / detail with stage logs |
| GET/POST | `/reports` | List / generate `{ category, projectId?, from?, to? }` |
| GET/DELETE | `/reports/:id` | Report detail |
| GET | `/reports/:id/export?format=csv|json` | Download |
| GET | `/notifications` | `type`, `read` filters → `{ items, unread }` |
| PATCH | `/notifications/:id`, `/notifications/read-all` | Mark read/unread |
| DELETE | `/notifications/:id` | Delete |
