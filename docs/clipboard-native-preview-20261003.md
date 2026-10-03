# Native clipboard preview controls on 2026-10-03

On API 35 emulator-5558, user 0, a temporary native activity copied two synthetic clips using Android's ClipboardManager. The ordinary clip had no sensitive extra. The sensitive clip set ClipDescription.EXTRA_IS_SENSITIVE to true. The fixture used Theme.Material.Light.NoActionBar and SDK tools already installed on this computer.

An inspected capture one second after ordinary copy displayed PreviewControlOctober3 in the system clipboard preview. A capture one second after sensitive copy displayed dots instead of PreviewSensitiveOctober3. These establish a working ordinary preview control and Android's sensitive-preview redaction on this emulator.

![Ordinary synthetic clipboard preview](clipboard-native-ordinary-20261003.png)

![Sensitive synthetic clipboard preview](clipboard-native-sensitive-20261003.png)

The initial fixture capture had an action bar interfering with the tap and is excluded. A later 300 ms capture missed the visible overlay; the one-second ordinary capture showed it. Earlier Settings captures therefore do not establish that clipboard previews are globally unavailable.

Production-copy verification remains incomplete. Signed35Fixture was located and Reveal exposed Copy, but the first subsequent capture showed no preview. Copy is available for only the timed reveal period, so that capture does not prove a successful production copy. A combined retry failed its synthetic-record guard before copying and is also excluded. The control activity's retained status text is not evidence of production clipboard metadata.

The clipboard was cleared and confirmed empty, the temporary fixture was uninstalled, and production was returned to its locked screen. No production data was reset. The broad clipboard checklist remains open until actual production preview behavior is verified; these controls alone do not close it.

A subsequent production attempt confirmed the connected emulator and locked-screen controls, but input and an Unlock tap left the vault locked. One targeted input-timing retry also remained locked. Neither attempt reached production Copy, so neither supplies clipboard-preview evidence. The remaining immediate prerequisite is diagnosing the unlock interaction before another preview capture.
