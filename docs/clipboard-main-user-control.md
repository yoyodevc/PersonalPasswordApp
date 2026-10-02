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
