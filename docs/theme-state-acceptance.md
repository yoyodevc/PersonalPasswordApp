# Theme and screen-state acceptance

Accepted on 2026-10-02 for the checklist item “Consistent React Native light/dark theme and complete loading/empty/error states.”

The route inventory contains Vault, Account, Sync, MFA and Devices. The root layout supplies providers and a stack with its header hidden; it adds no separate user-facing state screen.

## Rendered state evidence

Each row has two passing focused cases, one per theme. These render the actual screen components, with account, session or network services controlled to expose otherwise transient states. Existing passing cases were not rerun.

| Screen | Verified states and transitions | Test |
| --- | --- | --- |
| Vault | Startup, first run, locked error, busy unlock, unlocked empty vault, populated unsaved vault, save error and saved recovery. Checks background, indicators, masked credential input, empty/error text colors and removal of stale UI. | `src/vault/vault-screen.test.js` |
| Account | Startup, unavailable setup, signed out, busy authentication, accessible error and signed-in recovery. Checks background, indicators, text/input/placeholder colors and removal of password/error/loading UI. | `src/vault/account-screen.test.js`, `renders account loading` |
| Sync | Loading, no remote snapshot, accessible offline error and retry to matching snapshots. Checks background, indicator and message colors, stale-error removal and absence of upload/local replacement. | `src/vault/sync-screen.test.js`, `renders sync loading` |
| MFA | Initial loading, no authenticator, setup error, retry with setup key, code entry and verified state. Checks background, indicator, text/input colors and removal of stale errors and setup key. | `src/vault/mfa-screen.test.js`, `renders MFA loading` |
| Devices | Loading, no sessions, accessible offline error and retry to a populated session list. Checks background, indicator and message/session colors and removal of stale loading/error UI. | `src/vault/devices-screen.test.js`, `renders device loading` |

All ten focused cases passed. The Vault pair passed on 2026-10-02; the other pairs and their exact scopes are recorded beside the checklist item. Production screen code has not changed since the native appearance correction; subsequent commits add tests and evidence.

## Native appearance evidence

The native resume refresh was verified in the same process for background changes to dark/200% fonts and back to light/normal fonts. Both returns remained locked. See [results](live-theme-switch-fixed-results.json) and [artifact scope](offline-walkthrough-evidence.md#foreground-appearance-correction).

Earlier inspected synthetic captures cover native first-run, empty, masked/revealed and editor states, together with account loading/error observations. See [capture evidence](synthetic-capture-process.md). The latest persisted-note walkthrough additionally verifies the native empty-search state after deletion: [results](native-note-completion-results.json).

## Scope retained for other checklist items

Controlled rendering verifies screen states and palette application; it does not establish live native login, two-client sync, authenticator management/recovery or physical-phone behavior. Those acceptance items remain unchecked. TalkBack, complete touch-target/inset/keyboard coverage, split-screen and clipboard-preview requirements also remain open. This acceptance is not a release or full-project completion claim.
