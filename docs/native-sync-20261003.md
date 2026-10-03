# Native encrypted sync — 2026-10-03

## First client: API 35

The signed production APK (`B6290DE872060E35359A488453236237024D7B8820FE126B24D488817FEA80E6`) on `emulator-5558` unlocked the existing synthetic `Signed35Fixture` vault after the visible keyboard was dismissed and the current Unlock control was located again. Native authenticator verification had already succeeded for test account A.

The Sync screen reported one local record. Check sync returned “No remote snapshot exists. You can upload your saved encrypted vault.” The app's explicit selection dialog was accepted for that synthetic vault. The resulting screen reported “Encrypted vault uploaded.”

The client subsequently locked on inactivity; Sync then required unlocking the local vault again. After normal unlock, a new Check sync returned “Your saved vault matches the remote encrypted snapshot.” This establishes native read-back comparison of the newly uploaded bytes. Account passwords, authenticator secrets, codes and private account identifiers are excluded from this evidence.

## Second client: API 24

The same signed production APK installed successfully on the isolated `emulator-5560`. Creating an empty synthetic vault saved enough state for the app to show its locked-vault screen, but the app reported “Unable to create vault” and a subsequent normal unlock reported “Unable to unlock vault.” The initial runtime failure was subsequently resolved by the focused correction documented in `native-api24-crypto-fix-20261003.md`; the existing synthetic vault reopened without resetting data.

The existing native `VaultAtomicStorageTest#testReadKeepsCommittedBytesAfterInterruptedWrite` passed on this emulator (`OK (1 test)`). Both emulators then updated to the corrected all-architecture release. The second client's native account sign-in and authenticator verification succeeded, and its original empty vault remained accessible. Native Check sync downloaded remote revision 1 and required the remote vault master password before selection.

## Uploaded server bytes and account isolation

A separate, genuine password/TOTP API session inspected the snapshot uploaded by the API 35 app. It found one revision-1 envelope of 610 bytes, SHA-256 `0aa8349c189e7df44a6056d75137972d7d7f13bc24590fbcb2a5666a4d7b5108`. The checked synthetic title, entry password and vault master password were absent from those bytes. Account B's owner-filtered query for account A returned zero rows. Checking these markers does not constitute a full server-log inspection.

Before upgrading the temporary account A session with TOTP, Supabase rejected removal of its verified authenticator with HTTP 422 and `insufficient_aal`. The factor remained available for successful verification. Only the temporary API sessions were signed out with explicit local scope; native sessions were preserved. See `native-upload-server-inspection-20261003.json`, which contains aliases and nonsensitive results only.

## Two-client restore and concurrent edits

The API 24 client authenticated and durably restored the revision-1 snapshot through the native UI using a temporary build that exposed restore errors without changing the restore success path. The canonical release was then reinstalled over the same data and successfully unlocked the restored synthetic record. Earlier canonical restore attempts reported a generic failure; their cause remains unexplained. This evidence does not establish a successful canonical-release restore operation.

Both clients then used the canonical release, SHA-256 `4C46D151E8EFBC36FBA2E9A82C29CFFDFB91B7D501DC6FC66353E60F2FF552DD`. Each edited and saved the single synthetic record independently. API 35 saved `Signed35FixtureClientA`; API 24 saved `Signed35FixtureClientB`. Both inspected remote revision 1 locally. API 35 opened its upload confirmation and left it pending. API 24 confirmed its upload and received `Encrypted vault uploaded.` The pending API 35 confirmation then received `The remote vault changed. Both saved versions remain intact. Check sync and inspect again.`

Returning to API 35's vault confirmed its saved local title remained `Signed35FixtureClientA`. API 24's subsequent Check sync reported `Your saved vault matches the remote encrypted snapshot.`, confirming the winning saved bytes were retained remotely. An earlier transient API 24 sync failure preserved its local saved edit and a subsequent Check sync succeeded.

Checkpoint E now has an actual two-client record demonstration, ciphertext inspection, cross-account API denial and native conflict-preservation evidence. Native cross-account UI coverage and the broader release walkthrough remain outside this result.

## Canonical-release restore follow-up

The unchanged canonical release on API 35 subsequently checked the winning remote version, authenticated its preview, required the master password again for selection, and confirmed replacement through the native dialog. Restore returned to the locked state. Normal unlock recovered `Signed35FixtureClientB`, replacing that client's earlier `Signed35FixtureClientA` title. This establishes a successful canonical-release restore on API 35. The earlier generic API 24 failures were not reproduced by this follow-up, which does not establish their cause or an API 24 canonical restore pass.

The canonical API 35 client then saved and uploaded `Signed35FixtureFinal` as revision 3. The canonical API 24 client downloaded that revision, authenticated its preview, entered the master password again and explicitly selected the remote version. Restore finished locked. Normal unlock recovered `Signed35FixtureFinal`, replacing its previously saved `Signed35FixtureClientB`. Canonical-release restore is therefore verified on both emulators. The earlier transient failures remain historical observations with an unexplained cause; no additional restore-code change was needed for these successful runs.
