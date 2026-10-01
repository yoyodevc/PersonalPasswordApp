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
does not establish continuous multi-frame redaction, startup protection,
revealed-record recording, another recorder or physical-device behavior. Those
broader checks remain open. Returning from Settings showed `Vault locked`.
No account credentials or real vault data were used.
