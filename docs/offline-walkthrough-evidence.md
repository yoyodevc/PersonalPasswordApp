# Broader emulator walkthrough — 2026-10-01

Device: API 35 emulator, 420 dpi. Installed synthetic demo SHA-256: `BFBB89BBAFCDD9666CAE424454DF04EB8372287EEC953D44A6AD23DF43380898`. This is the production UI with the documented demo capture exception, not a physical-device or production recording test. Production vault data was untouched.

## Native operations

| Requirement exercised | Observed result |
| --- | --- |
| Create and explicitly save a login with all five editor fields | Saved synthetic login appeared in the native list. |
| Change master password with an existing saved record | Home locking followed by new-password unlock preserved the login; Reveal matched its expected synthetic secret. |
| Reject the displaced master password | Attempted old-password unlock left the vault locked; the new password subsequently unlocked it. Error presentation was not verified. |
| Discard an unsaved secure-note draft on lock | After locking and unlocking, visible title and note-body fields contained their placeholders, not either synthetic draft value. An initial empty-string check incorrectly treated placeholders as values; inspection of the same captured hierarchy corrected the interpretation. |
| Recover committed data after process restart and rotation | After the matrix's force-stop/cold launch, landscape unlock at 200% fonts succeeded. Portrait rotation and Reveal recovered the same expected login secret. |

Secure-note saving, labels, favorites, body search and deletion were attempted but not completed. The script searched beyond a control; one navigation correction was attempted. The subsequent hierarchy showed the app locked. These scenarios are not recorded as passes, and no app defect is inferred from that interrupted navigation.

## Theme and layout matrix

Locked vault and signed-out Account were captured in light/dark themes, portrait/landscape, at font scale 2.0. Account top/bottom captures establish scroll reachability of its fields and actions. Native measurements are in [the matrix](offline-walkthrough-matrix.json). Fully exposed measured controls were at least 64 dp high. The landscape top capture clips the password field to 10.3 dp; its fully scrolled bottom measurement is 64.4 dp. The clipped measurement is not treated as a complete touch target.

Inspected captures:

- [Dark locked portrait](offline-walkthrough-assets/offline-dark-portrait-locked-200.png)
- [Light locked portrait](offline-walkthrough-assets/offline-light-portrait-locked-200.png)
- [Dark Account portrait](offline-walkthrough-assets/offline-dark-portrait-account-top-200.png)
- [Light Account portrait](offline-walkthrough-assets/offline-light-portrait-account-top-200.png)
- [Dark Account landscape actions](offline-walkthrough-assets/offline-dark-landscape-account-bottom-200.png)
- [Light Account landscape actions](offline-walkthrough-assets/offline-light-landscape-account-bottom-200.png)

Initial warm theme switching produced light screenshots while Android reported night mode enabled. A cold launch rendered the dark palette. The final matrix explicitly cold-launched for each theme. Live theme-switch consistency remains unresolved; these captures do not prove that requirement. Signed-in states, TalkBack speech and all-screen keyboard/inset coverage also remain open.

After testing, the demo was locked, font scale 1.0, portrait, automatic rotation and light mode restored, and production confirmed locked. The demo retains one committed synthetic login and its changed synthetic master password. No new APK or production source change was needed.
