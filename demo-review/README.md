# Sage · one question for the next visit

Open [the demo](../demo/index.html) by saving the HTML and opening it in a browser. It also runs from a static server rooted in `demo/`. No build, login, network service or configuration is needed. The original application and its integrations are untouched.

This is a fictional week in June 2025. Use invented examples only. Changes live in the page and disappear on reload. Closing or navigating away from an unsaved form discards its draft. The app asks for no microphone, device file, notification or account access. It does not diagnose, prescribe, monitor, contact a clinic or book a visit.

## Try a visit

1. On **Today**, choose how the station stairs felt. Try a sample transcript or type a fictional detail. Save and review the date and source. New notes start private.
2. Allow the entry for local use and separately select it for the visit. In **Timeline**, compare the latest two permitted check-ins. One example mentions taking the lift. The app keeps the wording and uncertainty visible. It cannot estimate recovery or decide why an observation changed.
3. In **Files**, try the unreadable example and retry. The sample reader reads a built-in text blob and checks for an existing copy. A typed description always says no file was read. Only the highlighted sentence from the sample can be included.
4. In **My brief**, select up to two notes and one document. Preview the question and evidence. Close with Escape or the button. This is an on-device presentation view. Keep the device in hand because exiting returns to private content.
5. Correct a note and restore the original. Both actions clear permission and selection. Remove an entry and undo before navigating away. **Privacy** can revoke permission in bulk. Two starter notes have fictional prior permission so comparison works immediately.
6. Record a private recollection after the visit. Mark the question answered or keep it open. Both clear the selection. The date is a personal plan. Nobody else confirms, receives or reviews it.

## Review and checks

[Today](today.png) · [Timeline](timeline.png) · [File context](files.png) · [Visit preview](visit.png) · [Desktop](desktop.png)

With Python Playwright and Chromium already available, run `python demo-review/test_demo.py`. This regenerates the five screenshots. The test uses inline content in an offline browser, checks requests and runtime errors, and exercises touch, keyboard, validation, permission changes, source history, reset, duplicate detection, interruption and follow-up. Layout checks span ten widths from 320 to 1440 CSS pixels and cover reduced motion and theme switching. The screenshots use Chromium. Native iOS, assistive technology and real-world clinical usability still need separate testing.

## Distribution boundary

The only site payload is `demo/index.html` with an empty `.nojekyll` marker in the root of a separate output branch. Never publish the repository root, the application, this review directory or the earlier report. GitHub Pages can make this fictional demo publicly readable even when the repository stays private. Check the account's Pages eligibility and serving settings before enabling. A pushed branch alone does not establish that the site is live.
