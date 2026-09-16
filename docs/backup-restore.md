# Encrypted backup and restore

Android's system document picker chooses the file. The app requests no broad storage permission, reads at most the bounded vault size, and writes ciphertext only.

Restore authenticates the candidate before replacing the active file. The file store preserves the active vault as the previous generation and the app finishes locked. Cancelled or failed restore leaves the active vault unchanged.
