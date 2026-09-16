# Clipboard limits

- Android 33+ marks copied passwords as sensitive. Older Android versions do not expose that hint.
- Password expiry is best effort. The app clears the clipboard only when its current text still matches the copied password, so newer clipboard content survives.
- Android may pause timers in the background, and process death removes the expiry timer. Users must treat copied passwords as temporary but not guaranteed to disappear.
