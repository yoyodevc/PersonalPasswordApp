# Task 24: UI and accessibility evidence

Recorded 2026-09-29. Task 24 remains incomplete.

## Verified changes

| Change | Evidence | Limit |
| --- | --- | --- |
| Account actions expose disabled and busy states, with a muted disabled color. | Commit `7d0018a`; both tests in [account-screen.test.js](../src/vault/account-screen.test.js) passed. The state test covers empty credentials, populated credentials, a busy sign-in form, and busy signed-in actions. | Component rendering, not TalkBack or device interaction. |
| Account progress indicators use the vault's existing light/dark accent colors. | Commit `a1f1353`; calculated contrast against the account screen background is 5.03:1 in light mode and 12.10:1 in dark mode. TypeScript syntax parsing passed. | No device screenshot or native indicator rendering inspected. |
| The account form uses the vault's keyboard-avoidance pattern. | Commit `c79ff3f`; TypeScript syntax parsing passed. The generated Android activity already specifies `adjustResize`. | Keyboard behavior, screen insets and scrolling have not been exercised on a device. |
| The source configuration permits device orientation instead of locking portrait. | Commit `502e238`; the installed Expo CLI resolved [app.json](../app.json) with `orientation: default`. | The existing generated Android manifest still locks portrait. A regenerated build and landscape walkthrough are required. |

The focused account tests ran before the subsequent indicator, keyboard and
orientation changes. Their passing result does not verify those later changes.

## Remaining verification

- Rebuild from the current source configuration and inspect the resulting native orientation setting.
- Walk through light/dark loading, empty and error states across vault, account, authenticator, device and sync screens.
- Exercise TalkBack without exposing masked secrets in announcements.
- Verify 48dp targets, 200% system font scaling, narrow screens, landscape, system bar insets and keyboard scrolling.
- Check form labels and readable input typography on the account, authenticator, device and sync screens.
- Capture portfolio images only from a separately installed synthetic demo build. Keep release screen protection enabled and verify the actual release artifact.

These are outstanding checks, not passing results. No Android visual,
TalkBack, large-font, landscape or screenshot-protection walkthrough was
completed for the changes above.

## Scope and constraints

The design requirements are in [password-app-design.md](password-app-design.md).
No UI dependency was installed. No screenshot-disable switch was added.
The current native test APK installation and GitHub push remain pending;
local commits are not evidence of a published or installed build.
