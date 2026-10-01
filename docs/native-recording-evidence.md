# Native recording evidence

Recorded on 2026-10-01 using the existing synthetic API 35 AVD
`ChecklistSignedApi35_20260930`, emulator-5558. Production APK SHA-256:
`4E88D97D5846977CFE8E2C85B6572B9ED089B8C0042ACDAF5786399CE9A814C4`.
This is the decoder-remediation signed release, not the capture-enabled demo.

## Procedure and results

The app opened locked. Normal unlock showed `Your vault`; the hierarchy also
contained the synthetic `Signed35Fixture` analysis controls. Android screenrecord
was requested with size 540×1200 and a three-second limit while that unlocked
state was displayed. The resulting MP4 was pulled and decoded using temporary
imageio-ffmpeg 0.6.0 tooling. No project dependencies were changed for decoding.

The identical recording command was then used after launching unprotected
Android Settings. Its first frame shows the Settings startup screen. Both
recordings and representative full-resolution frames are preserved below.

| Recording | Decoded frames | Interior result |
|---|---:|---|
| [Protected vault](visual-evidence/protected-vault-recording.mp4) | 1 | Entire sampled application interior black: maximum RGB channel 0, no channels above 8. The full-resolution extracted frame was also visually inspected and was black. |
| [Unprotected Settings control](visual-evidence/unprotected-settings-recording.mp4) | 17 | Visible content: maximum interior channel 255 and 46,464 channels above 8 in a decoded frame. The extracted startup frame visibly contains the Settings icon. |

Every decoded frame was inspected at 96×216; the interior region was x=4–91,
y=22–197. A preliminary one-frame-per-second sampler yielded no protected
samples because the encoded stream was short. That empty result was not treated
as evidence: the subsequent check removed temporal sampling and required at
least one decoded frame from each file.

Protected MP4 SHA-256:
`F5DDEC401B5445335CB7E38B125E36A5E52A0B4E95065337730457E37E8089AC`.
Control MP4 SHA-256:
`6D6E51E7E501CC47D1812ED38A0124C5E47479F1415C6AFEC53F18E27F8AF49B`.

![Protected recorded frame](visual-evidence/protected-recording-frame.png)

![Unprotected recording control](visual-evidence/unprotected-recording-control.png)

## Scope

This supports redaction of the tested unlocked state through Android's recording
path, with an independently visible unprotected control. The protected file
contains only one decoded frame despite the requested three-second limit; it
does not itself establish continuous multi-frame redaction or startup protection.
The later transition check below adds that evidence for the tested state;
revealed-record recording, another recorder and physical-device behavior remain
open. Returning from Settings showed `Vault locked`.
No account credentials or real vault data were used.

## Continuous startup and unlock transition check

On the same APK and AVD, a later 45-second-limit recording covered an
unprotected Settings control, cold app launch after force-stop, normal unlock,
scrolling in the unlocked vault, and return to Settings. Native hierarchy checks
confirmed `Vault locked` at startup and `Your vault` after unlock. The recording
process was separately confirmed live at the initial control, locked startup,
unlocked state and returning control. An earlier transition attempt ended before
unlock could be confirmed during recording and was not accepted as evidence.

The [continuous recording](visual-evidence/continuous-protection.mp4) decoded to
210 frames. Original presentation timestamps were preserved for classification:

| Segment | Frame count | First–last presentation time |
|---|---:|---|
| Settings and public startup transition | 30 | 0.000–4.175 seconds |
| Protected application interior | 139 | 5.262–19.529 seconds |
| Return to unprotected Settings | 41 | 19.554–42.275 seconds |

All 30 initial frames were visually inspected in a contact sheet. They show
Settings, its transition, the public padlock splash icon, and a blank startup
surface; no vault fields or record data are visible. The settled final control
visibly shows the Settings page, proving capture remained functional afterward.

All 139 protected frames were also decoded at original resolution with a
500×980 interior crop at x=20, y=120. The maximum RGB channel was 1, with no
channels above the previously established near-black threshold of 8. A strict
zero-value assertion failed because of that measured value; the actual result
is retained here rather than represented as exact zero. The initial streaming
verifier stalled on a filled error pipe and was stopped. The corrected verifier
wrote selected pixels to a temporary file and reindexed only that derivative's
timestamps; original recording timestamps and the MP4 were unchanged.

MP4 SHA-256:
`418562D41FEBDE19F9E63628848905C45A2DFFF6F6FBB53D1EF144C111E992C8`.

![All visible startup frames](visual-evidence/recording-startup-contact.png)

![Protected interval](visual-evidence/continuous-protected-frame.png)

![Settled final control](visual-evidence/continuous-final-control.png)

This verifies cold-start concealment and continuous redaction across the tested
locked, password-entry, unlocked and scrolling states on this release/API 35
emulator. No revealed password was displayed during this run. Other recorders,
physical devices and revealed-record recording remain outside its scope.
Returning to the app after the final control showed `Vault locked`.
