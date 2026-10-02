# Native large-font route observations

These 2026-10-02 observations extend the [guarded synthetic fixture evidence](native-accessibility-fixture-evidence.md). The unchanged fixture APK (`D7C3C39B6B676601C28B5E99B5DFC405A989039A385AE79D471CBD3234D1C668`) renders the actual route components with synthetic account, vault and network inputs on API 35. Font scale was 2.0, density 420 dpi, portrait 1080×2400 and landscape 2400×1080. No real authentication, MFA change, device revocation or remote vault replacement was performed.

## Verified MFA

Portrait scrolling reached factor-selection buttons, encrypted-sync navigation, password/code fields, removal/replacement controls and Back. Inspected captures show wrapped text and fully visible action labels in their recorded positions:

- [Portrait initial position](visual-evidence/accessibility-mfa-200-portrait-initial.png)
- [Portrait bottom](visual-evidence/accessibility-mfa-200-portrait-bottom.png)
- [Landscape bottom](visual-evidence/accessibility-mfa-200-landscape-bottom.png)

## Populated Devices

The synthetic load displayed two device sessions in portrait. Scrolling reached factor selection, password/code fields, other-session sign-out and navigation actions. The inspected portrait and lower-landscape captures have readable wrapped labels:

- [Portrait initial position](visual-evidence/accessibility-devices-200-portrait-initial.png)
- [Portrait bottom](visual-evidence/accessibility-devices-200-portrait-bottom.png)
- [Landscape bottom](visual-evidence/accessibility-devices-200-landscape-bottom.png)

## Remote Sync

The synthetic check displayed revision 2, the remote master-password field, inspection and both version-choice controls. Portrait scrolling reached the full conflict explanation and Back; the lower landscape actions and explanation were readable. The single-line password placeholder is truncated at 200% in portrait, while its persistent label above the field is complete and wrapped.

- [Portrait initial position](visual-evidence/accessibility-sync-200-portrait-initial.png)
- [Portrait bottom](visual-evidence/accessibility-sync-200-portrait-bottom.png)
- [Landscape bottom](visual-evidence/accessibility-sync-200-landscape-bottom.png)

## Measurement scope

[Native traversal observations](native-large-font-route-results.json) preserve every observed page, text label and clickable control bound. Observations comprise four portrait and three landscape pages for MFA, five portrait and three landscape pages for Devices, and three portrait and three landscape pages for Sync. Repeated final pages mark an unchanged scroll position.

Landscape observations start at the position retained after portrait scrolling; they do not cover the top of each landscape page. Positive bounds inside the viewport can still represent a partially clipped control. A sufficiently large recorded bound supports that control at that position; a smaller clipped bound alone does not establish a target-size failure. These measurements do not prove all targets or all states meet 48dp.

The fixture root differs from production, so production insets remain unverified. No keyboard was opened. TalkBack remained disabled and its logging stayed at ERROR; its retry-limit approval is still pending. The complete accessibility gate remains open.

Cleanup restored the original demo APK and display settings: font scale 1.0, automatic rotation 1 and user rotation 0. Accessibility remained disabled, enabled services null and touch exploration 0. Production was returned to the foreground and confirmed locked.
