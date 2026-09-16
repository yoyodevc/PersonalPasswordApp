# Password App — Android implementation plan

Status: planning complete; implementation not started. Confirmed platform: the user's Android phone. Assumptions: one person, one offline vault; Android 10 or newer. No existing application code was inspected or changed during planning.

## Product decision

Build an Expo/React Native Android password vault with a polished mobile interface. The MVP supports create/unlock, login records, search/favorites, reveal/copy, password generation, automatic locking, master-password change, and encrypted backup/restore.

## Documentation map

- [Product, security, storage, structure, and design](../docs/password-app-design.md) — authoritative specification.
- [Ordered implementation checklist](todo.md) — dependencies and acceptance checks.
- [Prompt for Sol](../docs/sol-implementation-prompt.md) — copy into a task with this repository attached.

## Architecture decisions

1. TypeScript, React Native, Expo SDK, Expo Router, and React state/hooks: one application language and an Expo-managed UI workflow.
2. One Expo app with clear internal responsibilities. Use a development build because durable atomic storage needs a small local Android Expo module; Expo Go is not the release/runtime target.
3. One authenticated encrypted file in private no-backup storage; search in unlocked memory. Explicit encrypted exports provide device-independent recovery.
4. A narrow Kotlin Expo module composes Android's PBKDF2 and AtomicFile APIs; expo-crypto provides AES-256-GCM and randomness. No cryptographic algorithm is implemented by the project.
5. Implement authenticated storage, recovery, and lifecycle locking before visual polish.
6. Apply ponytail full mode: native tools and small direct implementations; never remove security controls or data-loss checks to shorten code.

## Phases and exit gates

| Phase | Tasks | Exit gate |
|---|---|---|
| Foundation and risk proof | 1–3 | Buildable Android shell; verified encryption; failed-write recovery |
| First usable vault | 4–6 | Create → save → restart → unlock → find → lock works |
| Complete MVP workflows | 7–10 | Copy/generation/password change/restore verified on Android |
| Portfolio finish | 11–12 | Accessible finished screens; tested APK; honest documentation |

Follow [todo.md](todo.md). Each task is a reviewable change. Under AGENTS.md, finish one task, report, and stop; do not start the next automatically.

## Risks and mitigations

| Risk | Response |
|---|---|
| Stolen encrypted file, weak master password | Expensive salted derivation and long unique passphrase guidance |
| App process death or failed save | AtomicFile, serialized writes, committed-state tracking, encrypted recovery copy |
| Phone loss or uninstall | Explicit external encrypted backups and tested restore; uninstall removes local data |
| Background clipboard restrictions | Sensitive flag; best-effort conditional expiration; clear limitations; no background service just for timers |
| Lifecycle race exposes unlocked data | Immediate concealment on pause, lock on genuine background/screen lock, session generation checks |
| Portfolio claims overstate security | Publish limitations and real test evidence; no invented audit/certification |

Release requires a clean Android build, specified security/recovery checks, real-device smoke test, and recorded limitations. Planning installed nothing and did not build an app.
