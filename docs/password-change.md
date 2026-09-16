# Master password change

The app verifies the current password, creates a fresh salt, derives a fresh key, and writes a fresh nonce before switching the in-memory key.

The active vault keeps the old password if the replacement write fails. The recoverable previous-generation file can still require the old password until a later successful commit replaces it. Treat that older copy as sensitive.

Password fields clear after the change attempt. Locking clears the active key and removes the editor from view.
