# Manual accessibility release checklist

This checklist records the human verification that automated axe scans, browser tests, and responsive viewport assertions cannot fully replace. Run it against a non-production preview with fictional test data. Do not use real customer information.

## Test environment

Record the application commit, browser/OS versions, assistive technology version, viewport/device, tester, and date. Test the same release candidate that is intended for review.

| Field                                     | Result |
| ----------------------------------------- | ------ |
| Commit SHA                                |        |
| Preview URL                               |        |
| Tester and date                           |        |
| Browser and version                       |        |
| OS and version                            |        |
| Screen reader and version (if applicable) |        |
| Device / viewport                         |        |

## Keyboard-only checks

Use the keyboard without a mouse. Test each workflow from a fresh page load.

- [ ] Every interactive control is reachable with Tab and Shift+Tab in a logical order.
- [ ] Focus is always visible and is not hidden behind sticky headers, dialogs, or overlays.
- [ ] Enter and Space activate buttons and controls using their expected behavior.
- [ ] Escape closes dismissible dialogs/menus where applicable and returns focus to the invoking control.
- [ ] No keyboard trap occurs; focus can leave every component.
- [ ] Form labels, required fields, validation errors, and success/error messages are understandable without relying on color.
- [ ] After navigation or a form submission, focus remains at a meaningful location.
- [ ] Tables and horizontally scrollable content remain usable with keyboard navigation.

## Screen-reader checks

Complete at least one supported desktop screen-reader pass (NVDA with Firefox or Chrome on Windows, or VoiceOver with Safari on macOS). If mobile support is part of the release target, also test VoiceOver on iOS or TalkBack on Android.

**Maintainer-reported status (2026-12-24):** manual screen-reader testing has been completed. The specific screen reader, browser/OS versions, tested workflows, and individual pass/fail results were not supplied, so the evidence fields and workflow matrix below remain available for the tester to fill in before release.

- [ ] Page title, headings, landmarks, and navigation structure communicate the page hierarchy.
- [ ] Links and buttons have meaningful accessible names and announce the correct role/state.
- [ ] Inputs announce their labels, required state, help text, and validation errors.
- [ ] Loading, empty, success, and failure states are announced when they change.
- [ ] Product tables expose meaningful headers and row/cell relationships.
- [ ] Stock status and other important information are conveyed in text, not color alone.
- [ ] Dialogs and menus announce their purpose and manage focus correctly.
- [ ] No important content or action is skipped, duplicated confusingly, or announced as an unlabeled control.

## Responsive and physical-device checks

Test at minimum one narrow phone viewport, one tablet-sized viewport, and one desktop viewport. Include a real touch device when available; browser emulation alone does not verify touch behavior.

- [ ] No page-level horizontal overflow at narrow widths.
- [ ] Text remains readable at 200% zoom and browser text scaling.
- [ ] Controls have usable touch targets and enough spacing to avoid accidental activation.
- [ ] Forms, tables, navigation, dialogs, and charts remain usable at each tested size.
- [ ] Orientation changes do not hide content or actions.
- [ ] Sticky/fixed elements do not cover focused controls or important content.

## Critical workflow coverage

For each applicable workflow, record Pass, Fail, or Blocked and link any issue.

| Workflow                         | Keyboard | Screen reader | Narrow device | Notes / issue |
| -------------------------------- | -------- | ------------- | ------------- | ------------- |
| Register / sign in               |          |               |               |               |
| Create shop / select active shop |          |               |               |               |
| View and search products         |          |               |               |               |
| Create and edit a product        |          |               |               |               |
| Receive / adjust stock           |          |               |               |               |
| Complete a sale                  |          |               |               |               |
| View dashboard and reports       |          |               |               |               |

## Defect recording and exit criteria

For every failure, record the page and control, exact reproduction steps, expected behavior, actual behavior, browser/AT/device, and a sanitized screenshot or short recording where useful. Do not include credentials, session cookies, customer data, or other secrets.

A check is complete only when every applicable row has a recorded result. Fix critical blockers before release; create tracked issues for lower-severity defects and document the accepted risk and owner. Re-test fixes with the same assistive technology/device combination. Attach the completed results to the release PR or restricted release record.

**Evidence limitation:** the maintainer has reported that manual screen-reader testing is complete (2026-12-24), but this checklist does not yet contain the test environment or per-workflow results. Add those details to preserve reproducible release evidence; do not infer individual checklist items passed solely from the overall completion report.
