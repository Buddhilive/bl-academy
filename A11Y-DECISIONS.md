# Accessibility Decisions Log (A11Y-DECISIONS.md)

Compliance Profile: **Standard (AA)** (WCAG 2.2 AA / EN 301 549).

## `InfoTip` (Tooltips & Popovers)
- **Pattern**: Native `<button type="button">` (minimum `24x24px` target) with `aria-label="About {field}"`, `aria-expanded`, and `aria-describedby` linked to a `role="tooltip"` container.
- **WCAG 1.4.13 (Content on Hover or Focus)**:
  - **Dismissible**: `Escape` key closes the tooltip without moving keyboard focus.
  - **Hoverable**: Pointer hover timer wraps both trigger and tooltip panel so moving the mouse onto the tooltip keeps it open.
  - **Persistent**: No auto-dismiss timeout; stays open until focus leaves, pointer leaves, `Escape` is pressed, or outside tap occurs.

## `TrafficSection` Sliders
- **Pattern**: Paired `<input type="range">` and `<input type="number">` for continuous concurrency (`B`) and prefix-cache hit rate (`%`), allowing both coarse dragging and exact keyboard entry.

## `VramBar` Data Visualization
- **Pattern**: Inline `<svg role="img" aria-label="...">` with `aria-hidden="true"` on internal `<rect>` elements, paired with an adjacent `<details><summary>View VRAM breakdown as table</summary><table>...` equivalent.
