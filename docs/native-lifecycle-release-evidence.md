# Signed-release lifecycle evidence

## Scope

On 2026-10-01, the connected API 35 emulator
`ChecklistSignedApi35_20260930` (`emulator-5558`) was checked using the installed
production APK. The installed `base.apk` SHA-256 matched
`4E88D97D5846977CFE8E2C85B6572B9ED089B8C0042ACDAF5786399CE9A814C4`.
These results apply to that artifact, not the later clean-source rebuild.
Only the existing synthetic vault and record were used. Password-bearing native
hierarchies stayed in temporary storage and were not committed.

## Rotation

Normal unlock showed `Your vault`, `All changes saved` and the existing record.
Disabling automatic rotation and selecting landscape changed the native root
bounds from 1080×2400 to 2400×1080. The vault remained unlocked and showed
`All changes saved`. The record was not present in the visible landscape
hierarchy; this check does not prove its landscape layout or visibility.

Returning to portrait restored 1080×2400 bounds, with the unlocked vault, saved
status and record present. The original settings were restored:
`accelerometer_rotation=1`, `user_rotation=0`.
These settled-state observations do not prove concealment of every transition
frame, every field's layout or multi-window behavior.

## Process death and recovery

The unlocked app was force-stopped. `pidof` confirmed its process was absent.
Relaunch showed `Vault locked`, one empty master-password input and no synthetic
record in the hierarchy. Normal unlock recovered the saved record. After
scrolling and invoking Reveal, native inspection confirmed the exact expected
synthetic secret; the verification output reported only a boolean result.

Home followed by app return showed the locked vault with both the synthetic
record and secret absent from its hierarchy. This establishes explicit
force-stop/relaunch recovery and final background locking on the tested
emulator. It does not simulate an operating-system low-memory kill, interrupted
save or stale asynchronous callback. Multi-window remains unverified and its
previous inconclusive attempt was not repeated. Physical-device behavior and
the full lifecycle checklist remain open.
