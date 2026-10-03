# Native accessibility progress on 2026-10-03

The canonical API 35 release was observed using a temporary instrumentation package that retained TalkBack rather than suppressing accessibility services. Actual Windows keyboard next/previous-item shortcuts advanced TalkBack's accessibility focus through the locked-vault heading/explanation, Account, Account authenticator, Account devices, Replace authenticator, Remove authenticator and Back to account. Observed signed-in control targets were 363 by 50 dp at normal text size. This is partial natural keyboard navigation evidence; shortcut activation, complete screen traversal and spoken announcements are not established.

At 200% system text and landscape orientation, normal master unlock and internal navigation reached the signed-in device screen. Load account devices, Account authenticator and Back to account were scroll-reachable, 817.52 dp wide and at least 65.9 dp high. The authenticated device list loaded without a destructive session action. An earlier delayed measurement encountered the expected idle vault lock; it is not counted as a geometry failure. See `native-large-text-devices-20261003.json`.

The verified authenticator screen's Open encrypted sync, both secure management inputs, Remove authenticator, Replace authenticator and Back to account were likewise scroll-reachable and met the 48 dp target threshold at 200% text in landscape. Input values were excluded from the measurement. See `native-large-text-mfa-20261003.json`. Text scale, orientation and automatic rotation were restored, and the app was left concealed.

These measurements establish native bounds and reachability for the named states, not visual clipping inspection or all-screen acceptance. The emulator's prior launch disabled host audio; no audible TalkBack result is claimed from that run. The accessibility checklist item remains open.

The API 35 emulator was subsequently restarted with host audio enabled and its existing data preserved. The canonical app initially showed the locked vault; entering the synthetic master password opened the saved vault and retained the final test record. This confirms restart preservation, not audible TalkBack verification. Windows screenshot capture timed out again after the restart, so visual capture remains a host-tool limitation and is not counted as an app failure.


The canonical API 35 editor was opened at 200% text in landscape; its title field was scroll-reachable and received focus, and Cancel edit was reached without saving a record change. Eight visible button/input measurements were at least 48 dp high. The editor measurement did not independently record IME visibility, so its focused/dismissal-request states are not a keyboard-open proof. See `native-editor-keyboard-geometry-20261003.json`.

A separate locked-screen check explicitly verified the master field's focus and Android mInputShown=true at 200% text in landscape. After keyboard dismissal, mInputShown=false and the Unlock control was scroll-reachable. No password was entered or vault data modified in that check. Settings were restored and the app concealed. See `native-locked-large-text-keyboard-20261003.json`.

