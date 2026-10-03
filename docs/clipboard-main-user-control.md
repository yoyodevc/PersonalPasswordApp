# API 35 main-user clipboard control

On 2026-10-02 the restored API 35 emulator was tested in Android user 0,
with `user_setup_complete=1`. This differs from the earlier secondary-profile
attempt. `clipboard_overlay_enabled` was unset and `ro.boot.qemu` was 1.

The unprotected Settings search field contained the confirmed synthetic marker
`PreviewControlOctober2`. Ordinary copy/paste succeeded. An immediate hierarchy
captured before any subsequent Back action contained zero System UI overlay
nodes. An independently inspected immediate screenshot also showed no clipboard
preview. No diagnostic messages from ClipboardListener or
ClipboardOverlayController were observed. The initial truncated-input attempt
is not counted as evidence.

- [Structured observations](clipboard-main-user-control-results.json).
- [Inspected immediate capture](visual-evidence/clipboard-main-user-control.png).

The [AOSP clipboard listener](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/packages/SystemUI/src/com/android/systemui/clipboardoverlay/ClipboardListener.java)
distinguishes setup/lock conditions and explicit overlay-suppression metadata.
The observed configuration and lack of tagged messages do not identify which
condition applies to this emulator. No platform setting or app source was
changed for this control.

This does not establish sensitive-preview redaction. The clipboard checklist
item remains open. Further preview acceptance needs an environment where the
ordinary preview is demonstrably visible. The synthetic search was cleared and
production finished locked.

## Explicit configuration control on 2026-10-03

The disconnected existing API 35 AVD was restarted and boot completion verified.
User setup was complete. The systemui clipboard_overlay_enabled configuration
was temporarily set from null to true. The ordinary Settings search field copied
and pasted reviewControlOcto successfully, but an immediate inspected screenshot
still had no clipboard preview.
[Capture](visual-evidence/clipboard-explicit-preview-control.png).
[Structured observations](clipboard-explicit-preview-control-results.json).

The intended marker was PreviewControlOctober3; native input delivered only the
observed shorter string, so the full marker is not claimed. This is an ordinary
copy/paste control, not sensitive-preview evidence. Recognition of this legacy
configuration key by the installed SystemUI was not established.

The official [Android 15 clipboard listener source](https://github.com/aosp-mirror/platform_frameworks_base/blob/android15-release/packages/SystemUI/src/com/android/systemui/clipboardoverlay/ClipboardListener.java)
requires an explicit suppress-overlay extra along with an emulator or shell
source to suppress an emulator-synced clip. This narrows the source-level
condition; this run did not observe the actual copied clip's extras or prove
that condition caused the missing preview. No relevant listener log appeared
in the bounded diagnostic capture.

The configuration was deleted and verified null, the search field cleared, and
production was confirmed locked after waiting for its startup UI. Font scale
was 1.0. The initial immediate lock observation was false during startup and
was not counted as a vault-state failure or pass. The preview gate remains open.
