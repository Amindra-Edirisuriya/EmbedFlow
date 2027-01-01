# Branching strategy

EmbedFlow uses a simplified Git Flow.

```
main ──────────────●───────────────────────────●──── (releases only)
                    \                         /
development ─────────●───●───●───●───●───●───●────── (integration)
                      \ /   \ /   \ /   \ /
feature/*              ●     ●     ●     ●            (one feature per branch)
```

| Branch | Purpose | Merges into |
| --- | --- | --- |
| `main` | Production-ready code. Every commit is a release. | — |
| `development` | Integration branch. Always builds. | `main` via release PR |
| `feature/<name>` | A single feature or module. | `development` via PR |
| `chore/<name>` | Tooling, setup, docs. | `development` via PR |
| `fix/<name>` | Bug fixes. | `development` via PR |
| `hotfix/<name>` | Urgent fix to production. | `main` and `development` |

## Rules

1. Never commit directly to `main` or `development`.
2. Branch from `development`: `git checkout development && git pull && git checkout -b feature/my-feature`.
3. Run `npm run typecheck` and `npm run build`, then open a pull request into `development`. GitHub Actions checks every pull request; merge only when it is green.
4. Releases: open a PR from `development` into `main`, then tag the merge commit (`v1.0.0`). Merging into `main` deploys to Azure. Merge into `development` first, then into `main`.
