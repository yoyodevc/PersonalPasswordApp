# Native clipboard preview controls on 2026-10-03

On API 35 emulator-5558, user 0, a temporary native activity copied two synthetic clips using Android's ClipboardManager. The ordinary clip had no sensitive extra. The sensitive clip set ClipDescription.EXTRA_IS_SENSITIVE to true. The fixture used Theme.Material.Light.NoActionBar and SDK tools already installed on this computer.

An inspected capture one second after ordinary copy displayed PreviewControlOctober3 in the system clipboard preview. A capture one second after sensitive copy displayed dots instead of PreviewSensitiveOctober3. These establish a working ordinary preview control and Android's sensitive-preview redaction on this emulator.

![Ordinary synthetic clipboard preview](clipboard-native-ordinary-20261003.png)

![Sensitive synthetic clipboard preview](clipboard-native-sensitive-20261003.png)

The initial fixture capture had an action bar interfering with the tap and is excluded. A later 300 ms capture missed the visible overlay; the one-second ordinary capture showed it. Earlier Settings captures therefore do not establish that clipboard previews are globally unavailable.

Production-copy verification remains incomplete. Signed35Fixture was located and Reveal exposed Copy, but the first subsequent capture showed no preview. Copy is available for only the timed reveal period, so that capture does not prove a successful production copy. A combined retry failed its synthetic-record guard before copying and is also excluded. The control activity's retained status text is not evidence of production clipboard metadata.

The clipboard was cleared and confirmed empty, the temporary fixture was uninstalled, and production was returned to its locked screen. No production data was reset. The broad clipboard checklist remains open until actual production preview behavior is verified; these controls alone do not close it.

A subsequent production attempt confirmed the connected emulator and locked-screen controls, but input and an Unlock tap left the vault locked. One targeted input-timing retry also remained locked. Neither attempt reached production Copy, so neither supplies clipboard-preview evidence. The remaining immediate prerequisite is diagnosing the unlock interaction before another preview capture.

## Production copy acceptance

A later attempt cleared the synthetic password input, entered the established synthetic master password and confirmed the input length and enabled Unlock bounds before tapping. The next hierarchy showed Your vault and the fixture. This establishes that unlock succeeds with a screen-state checkpoint; it does not establish the cause of the preceding missed interactions.

After scrolling, the hierarchy confirmed Signed35Fixture and located Reveal. The script tapped Reveal, located the resulting Copy button, and immediately tapped Copy before the reveal timer expired. It then launched the unprotected native control activity and captured after one second. The inspected screenshot shows the activity's Android launch screen and a system clipboard preview containing dots. No control-copy button was activated in this attempt. This is actual production-copy preview redaction evidence, independent of the fixture's retained status text.

![Production password copy masked by Android](clipboard-production-preview-20261003.png)

The production artifact was the dedicated-key release APK with SHA-256 C8DDE62C05AC5FB3240CF9FEAB952B3C3FE203CC76F59CDF78304809F4C7D754. Cleanup again confirmed an empty clipboard, removed the temporary fixture and confirmed Vault locked.

| Requirement | API 29 evidence | API 33+ evidence |
| --- | --- | --- |
| System preview | Not applicable: Android adds this system UI from API 33 | API 35 ordinary control shows text; sensitive control and actual production copy show dots |
| Foreground expiry | Native production copy/paste followed by empty field after 21 seconds, 2026-09-30 | API 35 recorded foreground cleanup after 20 seconds, 2026-09-27 |
| Newer clip | NewerApi29Clip survived expiry and app return, 2026-09-30 | API 35 recorded replacement preservation, 2026-09-27 |
| Background paste | External Settings paste matched the synthetic password, 2026-09-30 | API 35 recorded app-switch paste, 2026-09-27 |
| Process death | Force-stop left the clip pasteable with the app absent; restart locked, 2026-09-30 | API 35 force-stop retained the copied test item, 2026-09-27 |

The existing [API 29 observations](task24-ui-evidence.md#native-api-29-clipboard-copy-and-foreground-expiry) and [API 29 background/replacement/termination observations](task24-ui-evidence.md#native-api-29-background-replacement-clip-and-process-death), together with the API 35 observations recorded in [the checklist](../tasks/todo.md), provide the remaining behavior evidence. These observations span the documented artifacts and dates; they are not a claim that every case was rerun on the current APK. Physical-device acceptance is a separate open gate. Process termination can prevent the app timer clearing the clip and remains a documented limitation.

[Android's official clipboard documentation](https://developer.android.com/develop/ui/views/touch-and-input/copy-paste#provide-feedback) establishes that the system preview starts with Android 13/API 33 and that the sensitive extra hides its text. This resolves API 29 preview applicability without inventing a missing platform feature. The earlier failed attempts above remain historical observations; production preview acceptance is now supported by the later guarded capture.
