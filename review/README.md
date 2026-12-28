# Sage | Between visits

**Decision for review** — Compare one patient-selected question with the same question plus two dated examples. Test in a repeat physiotherapy appointment first. Decide whether to specialize after discovery.

[Read the product and screen audit](report.html) · [Try the offline prototype](index.html) · [Visit sequence](figures/visit.png)

![Three starting points in Sage](figures/directions.png)

## Open the study

Download this branch and open `review/index.html` in a browser, or save the raw HTML file locally and open it. It needs no installation, network or credentials. GitHub shows the HTML source in its code viewer. Open `report.html` locally alongside the figures folder to read the full illustrated report, evidence and interview guide.

- Pick **Easier → Use sample transcript → Save private note**. Select one or both entries, edit the question and preview the visit. Close the preview, then choose **After the visit**.
- Compare the timeline response before and after saving a note. Try adding Monday’s note to the draft.
- Review the highlighted excerpt, allow it in the draft and select it separately for the visit view. Return to Files to remove permission. Try an offline import and a retry.
- Use the tabs on narrow screens. All three concepts share temporary state. Reset demo or reload to start over. Use fictional information only.

![Capture, selection and in-person preview](figures/visit.png)

## What is real

The UI uses editable local state. The timeline comparison is a fixed template. Voice, the example file, processing delays and import failures are simulations. No microphone, system files, persistent storage, provider contact, authentication, clinical interpretation, real AI or other services are used. The presentation hides unselected material but provides no access control against someone holding an unlocked phone.

The audit is based on static review of the pinned Lovable source and the sanitized private snapshot at `a143b2a`. The original app was not built or run. These files do not change its code, routing, schema, dependencies or configuration. No interviews were conducted.

## Verification

On a workstation with Python Playwright and Chromium already available, run `python3 review/verify.py` from the repo root. The test reads the standalone HTML into a fresh offline browser page, checks that no requests or console errors occur, exercises edits, preview exclusions, scope revocation, failure, retry, cancellation, follow-up, keyboard and touch, checks layout from 320 to 1600 CSS pixels and regenerates the two PNGs. The visit figure arranges captured DOM states together for comparison. Font rendering can differ by platform.

Manual testing on physical phones, assistive technology, cross-browser coverage, the signed-in app, clinical validity and real service behavior remain outside this study.
