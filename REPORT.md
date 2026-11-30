# Accessibility Verification Report (REPORT.md)

**Target**: `/tools/gpu-calculator` (`src/components/islands/gpu-calc/`, `src/pages/tools/gpu-calculator.astro`)
**Standard version**: A11Y.md 2.5.0
**Profile**: Standard (WCAG 2.2 AA / EN 301 549)
**Compliance Status**: Pending Manual & Independent Verification
**Verification Independence**: self-reported
**Static gate (verify-a11y.py)**: PASS (0 errors; outline-none forced-colors warnings noted) — run on: 2026-11-30
**Date**: 2026-11-30

## 1. Automated Static Gate & Contrast (`buddhi scripts contrast`)

- `#E07A5F` on `#121212`: `6.35:1` (PASS AA)
- `#A7452A` on `#FFFFFF`: `5.95:1` (PASS AA)
- `#F5F5F4` on `#1E1E1E`: `15.28:1` (PASS AA)
- `#A8A29E` on `#1E1E1E`: `6.61:1` (PASS AA)

## 2. Implemented Safeguards

- **Tooltips (`InfoTip.tsx`)**: Native `<button type="button">` (`24x24px`), `aria-describedby`, `role="tooltip"`, 150ms hover delay, focus/tap toggle, `Escape` dismiss without focus loss, hoverable & persistent (WCAG 1.4.13).
- **Forms (`Field.tsx`, `TrafficSection.tsx`)**: Explicit `<label htmlFor>`, `<fieldset>`/`<legend>` grouping, paired `<input type="range">` and `<input type="number">`, inline `role="alert"` validation.
- **Charts (`VramBar.tsx`)**: `<svg role="img" aria-label="...">` with `aria-hidden="true"` shapes and `<details><table>` data equivalent.
- **Live Feedback (`ResultsSummary.tsx`, `ExportPanel.tsx`)**: Debounced `aria-live="polite"` status regions.

## 3. Component Guide Coverage

- `guide-forms`, `guide-form-controls`, `guide-buttons`, `guide-tooltips-popovers`, `guide-tabs-accordion`, `guide-tables`, `guide-charts`, `guide-toasts-notifications`

## 4. Manual & Screen-Reader Checkpoints

- Pending human/browser verification (keyboard-only walkthrough, NVDA/VoiceOver, Lighthouse mobile audit).
