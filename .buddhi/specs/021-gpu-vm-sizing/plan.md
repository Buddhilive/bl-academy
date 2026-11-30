# Implementation Plan: GPU / VM Sizing Calculator

**Branch**: `021-gpu-vm-sizing` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/.buddhi/specs/021-gpu-vm-sizing/spec.md`

## Summary

Ship `/tools/gpu-calculator` as a statically pre-rendered Astro page with one React island. A **pure TypeScript sizing engine** (no DOM/React) implements the research-corrected formulas from the spec; **JSON data files** hold models, GPUs, cloud/on-prem instances and engine profiles. The same engine runs (a) at **build time** to pre-render the default result, comparison tables, FAQ numbers and JSON-LD (SEO/AEO/GEO, works with JS disabled) and (b) in the browser for live updates (<50 ms). A single `helpText` registry drives every ⓘ popup and is enforced by a test. Ad slots reuse `AdSlot.astro` with reserved heights.

## Technical Context

**Language/Version**: TypeScript 5.9, Astro 7, React 19, Node ≥ 22.23
**Primary Dependencies**: existing only (Astro, React, Tailwind 3, KaTeX, `@astrojs/sitemap`). No charting, tooltip or state libs: chart is inline SVG/CSS, popup is a custom accessible component. `zod`-style validation is hand-rolled (~40 lines) to avoid a new dependency [no unapproved deps].
**Storage**: none server-side. State lives in React state + URL query string (shareable). Optional `localStorage` for last config via existing `src/lib/storage.ts` (best effort).
**Testing**: `node:test` + `node:assert/strict` (existing convention in `tests/`), run with the repo's TS loader (confirm `tsx`/`--experimental-strip-types` in task T0). Engine golden tests, data-schema tests, helpText coverage test, JSON-LD/HTML post-build checks, `buddhi scripts verify-a11y`.
**Target Platform**: modern evergreen browsers; GitHub Pages static hosting (`outDir: ./docs`).
**Project Type**: static web (Astro) with a hydrated island.
**Performance Goals**: recompute < 50 ms p95; LCP < 2.5 s; INP < 200 ms; CLS < 0.05; island JS ≤ ~60 KB gzip.
**Constraints**: zero-backend; no Pyodide needed; fixed-height ad containers; WCAG 2.2 AA; light + dark; sitemap/`robots.txt`/`llms.txt` updates.
**Scale/Scope**: ~35 models, ~25 GPUs, ~80 cloud SKUs across ~12 providers, ~6 on-prem server SKUs, 6 engine profiles, ~60 help entries.

## AGENTS.md & DESIGN.md Compliance Check

- [x] Build/test commands: `pnpm build`, `pnpm astro check`, `node --test tests/` (new tests added alongside `tests/lessonNarration.test.ts`).
- [x] Static layouts in `src/components/static`, hydrated islands in `src/components/islands` — the calculator form/chart/popup are islands; page prose, FAQ, JSON-LD are static.
- [x] No Node/server execution; calculation is client-side.
- [x] Colors only from `DESIGN.md` tokens (`#A7452A` / dark `#E07A5F`); contrast checked with `buddhi scripts contrast`.
- [x] AdSense slots fixed-height via `AdSlot.astro` (existing: 90–100 px reserved).
- [x] No new dependencies.
- [ ] Note: the tool is not an MDX lesson, so lesson frontmatter / `PythonRunner` / `QuizCard` contract does not apply; `my-writing-style` is still used for prose. No `.ref/` mentions; vendor datasheet citations go in a visible Sources section and `ACKNOWLEDGEMENTS.md`.
- [ ] Open check: `Layout.astro` already loads the AdSense script and GTM globally; the page must not add a second loader. Portal Auto ads + manual slots to be tested for CLS (task in Phase 6).
- [ ] `DESIGN.md` has `AdSlot` colored with neutral-900 (dark only); verify light-mode appearance/contrast of the existing slot before reuse.

## Architecture Decisions (system-design)

| Decision | Chosen | Alternatives rejected | Rationale |
|---|---|---|---|
| Where math runs | Pure TS module imported by both Astro (build) and island (browser) | Python/Pyodide; duplicate math in MDX | One source of truth; < 50 ms; static pre-render needs it at build; avoids 10 MB Pyodide. |
| Data | Versioned JSON + TS types + build-time schema test | Hard-coded TS arrays; remote API | Add rows without code changes (FR-013); static hosting; each row has `source_url`, `verified_on`. |
| Rendering | Astro SSR-at-build default result + `client:load` island that hydrates from same defaults | Client-only SPA | Crawlers, AEO and no-JS get content (FR-030..036, SC-006). |
| State sharing | URL query params (compact keys) | localStorage only; backend short-links | Zero-backend, shareable, restorable (US5). |
| Tooltip | Custom `InfoTip` component, WCAG 1.4.13 compliant | `title` attr; 3rd-party lib | `title` is inaccessible on touch/keyboard; no new deps. |
| Chart | Inline SVG stacked bar + `<table>` twin | Chart.js | Weight/LCP, a11y table twin, SSR-able. |
| Programmatic per-model pages | Deferred | Ship now | Thin-content/AdSense risk (spec FR-034). Engine and data are designed so this is a later `getStaticPaths`. |

Lens review: **Fewest-slices** → P1 engine + page + popups first, with the matcher after. **Risk-first** → formula accuracy (validation set) and ad/CLS/popup interaction are de-risked in Phases 1 and 6. **Seam-quality** → `engine` knows nothing of UI, UI knows nothing of formulas (only `SizingResult` + `FormulaTrace`), data schema isolated from engine.

## Calculation Contract (implemented in `src/lib/gpu-calc/engine`)

Units: GiB = 1024³ B internally. Symbols as in spec table.

1. `W = P_total·1e9·bytes_per_param(format)/GiB (+ embedding FP16 term)`.
2. `KVtok` = `2·L·N_kv_eff·D_head·B_kv` (MHA/GQA/MQA); `L·(r_kv+d_rope)·B_kv` (MLA); sliding-window layers use `min(ctx, window)`.
3. `Tok_kv = T_shared + B·(T_in·(1−R) + T_out)` bounded by `B·T_max`; paged: round to block, ×1.04; static: `B·T_max`. `N_kv_eff = max(N_kv, TP)` (replication).
4. `Act = max(1, T_batched·H·c_act·2/GiB)`; `Graph` and `CUDA_ctx(+NCCL)` from engine profile.
5. `Need_per_engine = (W + KV + Act + Graph)/U`; `Total = Need + CUDA_ctx + NCCL·(TP>1)`; per-GPU = Total/TP (+5–8% comm buffer); `GPU_count` = smallest valid TP ≥ need; report resulting KV pool and "max sequences at T_max".
6. Decode: `t_step = (W_read + B·KV_avg_read)/(TP·BW·η_bw)`; MoE coverage formula; TP comm penalty `η_tp` from interconnect table. Prefill: spec formula with MFU 0.45 (prefill) and FP8/FP16 FLOPS by hardware capability.
7. Host: RAM, vCPU, NVMe (`disk×2.5+50`), interconnect advice per spec.
8. Cost: cloud `price/hr × 730`; on-prem monthly TCO = `capex/(years·12) + power(kW·PUE·\$/kWh·730) + hosting`, divided by utilization; break-even months vs chosen cloud SKU.
9. Fit classification: Does not fit / Tight (> 90% of usable) / Optimal (60–90%) / Over-provisioned (< 40%) / Bandwidth-bound or Compute-bound when SLA fails.
10. Every metric returns `{ value, unit, formulaTex, substitutedTex, notes[] }` (the **FormulaTrace**) for FR-012.

**Accuracy gate (SC-001)**: validation fixtures (`tests/gpu-calc/fixtures/measured.json`) of ≥ 12 published vLLM/TRT-LLM runs; test asserts ±10% and prints the deviation table used in the Methodology section. Un-verifiable rows are excluded rather than faked.

## Project Structure

### Documentation (this feature)

```text
.buddhi/specs/021-gpu-vm-sizing/
├── spec.md
├── plan.md              # this file
├── research.md          # to be produced from spec findings table + validation sources (task T1)
├── data-model.md        # JSON schemas / TS types (task T2)
├── quickstart.md
├── contracts/           # SizingInput/SizingResult JSON schema, URL param map
└── tasks.md             # /spec-tasks
```

### Source Code (repository root)

```text
src/
├── pages/tools/
│   ├── index.astro                    # /tools hub (needed for breadcrumb + internal linking)
│   └── gpu-calculator.astro           # static shell, prose, FAQ, JSON-LD, ad slots
├── lib/gpu-calc/
│   ├── types.ts                       # SizingInput, SizingResult, FormulaTrace, data types
│   ├── constants.ts                   # GiB, defaults, thresholds
│   ├── validate.ts                    # input validation / clamping
│   ├── engine/
│   │   ├── weights.ts  kvCache.ts  overhead.ts  parallelism.ts
│   │   ├── throughput.ts  host.ts  cost.ts  fit.ts  optimizer.ts
│   │   └── index.ts                   # size(input, data) → SizingResult
│   ├── data.ts                        # typed loaders over JSON
│   ├── urlState.ts                    # encode/decode query params
│   ├── commands.ts                    # vllm / sglang / trtllm / tgi / llama.cpp launch strings
│   ├── exporters.ts                   # JSON / Markdown
│   ├── helpText.ts                    # one entry per field (FR-011)
│   └── seo.ts                         # build-time JSON-LD, FAQ, precomputed tables
├── data/gpu-calc/
│   ├── models.json  gpus.json  quant-formats.json  engines.json
│   ├── cloud-instances.json  onprem.json  interconnects.json
│   └── schema/*.schema.json
├── components/
│   ├── static/
│   │   ├── CalcProse.astro  FormulaSection.astro  FaqBlock.astro
│   │   ├── PrecomputedTable.astro  SourcesList.astro  ToolJsonLd.astro
│   └── islands/gpu-calc/
│       ├── GpuCalculator.tsx          # root island; state + URL sync + live region
│       ├── InfoTip.tsx                # ⓘ button + accessible popup
│       ├── Field.tsx                  # label + control + InfoTip + validation
│       ├── ModelSection.tsx  PrecisionSection.tsx  TrafficSection.tsx
│       ├── EngineSection.tsx  SlaSection.tsx  HardwareCostSection.tsx
│       ├── ResultsSummary.tsx  VramBar.tsx  FormulaPanel.tsx
│       ├── GpuMatcher.tsx  WhatIf.tsx  ExportPanel.tsx  OnPremTco.tsx
public/
├── llms.txt                           # new; points at tool + methodology
└── robots.txt                         # add explicit AI crawler allows
scripts/
└── check-gpu-data.mjs                 # staleness (>90 d) + schema warning (build)
tests/gpu-calc/
├── engine.weights.test.ts  engine.kv.test.ts  engine.parallelism.test.ts
├── engine.throughput.test.ts  engine.cost.test.ts  engine.property.test.ts
├── data.schema.test.ts  helpText.coverage.test.ts  urlState.test.ts
├── commands.test.ts  fixtures/measured.json  validation.accuracy.test.ts
└── seo.postbuild.test.ts              # reads docs/ HTML: JSON-LD, word count, canonical
A11Y-DECISIONS.md  EXCEPTIONS.md       # created/updated per a11y contract
```

**Structure Decision**: Single Astro project; engine in `src/lib` (framework-free), data in `src/data`, static vs island split per AGENTS.md. Header/footer get a "Tools" link; sitemap picks the page automatically (add `lastmod` via `sitemap` `serialize`); `llms.txt` and `robots.txt` edited in `public/`.

## InfoTip Design (FR-011, FR-020)

- `<button type="button" aria-label="About {field}" aria-describedby={id}>` with 24×24 minimum hit area, `ⓘ` svg `aria-hidden`.
- Popup `role="tooltip"` positioned with CSS (flip near viewport edges via a tiny measured-placement hook); shows on `pointerenter` (150 ms delay), `focus`, and tap-toggle; hides on `Esc`, blur, outside tap; remains while pointer is over the popup (hoverable); no auto-dismiss (persistent).
- Content from `helpText[fieldKey]`: `title`, `what`, `effect`, `typical`, `formulaRef`, optional "learn more" anchor to the Methodology section. Test enforces every `Field` key exists in `helpText` and every `helpText` key is used.
- Popup uses `z-index` above the sticky summary but below nothing ad-related; ad containers have `overflow:hidden` and are never adjacent to a field.

## Page Layout & Ads

Order: H1 + answer-first intro (static) → *ad slot A (below intro, fixed 100 px)* → calculator island (two-column ≥ 1024 px: inputs left, sticky results right; single column below) → methodology & formula sections → *ad slot B (mid-content)* → precomputed model×precision table → FAQ → *ad slot C* → related lessons, sources, last verified. Results container `min-height` reserved; chart has fixed aspect box; no ad inside or immediately adjacent (≥ 16 px gap) to Copy/Export buttons. Portal Auto ads are limited via AdSense "excluded areas" to avoid the calculator region (manual follow-up for the user; documented in quickstart).

## SEO / AEO / GEO Implementation

- `Layout.astro` props: unique title/description/canonical/OG image (generated static PNG in `public/og/gpu-calculator.png`).
- `ToolJsonLd.astro` builds `WebApplication` (+`SoftwareApplication` fields, free offer), `FAQPage` (from the same FAQ array rendered visibly), `BreadcrumbList`, `HowTo`, `TechArticle` with `dateModified` = latest `verified_on` in data. Strictly mirrors visible content.
- Answer-first Q&A sections whose numbers are generated by `seo.ts` using the engine (e.g. "Llama 3.1 70B at BF16, 8k context, B=1 needs ≈ X GiB → 2× H100 80 GB"), so prose never drifts from the tool.
- `public/llms.txt` + a static `/tools/gpu-calculator/formulas.md`-style summary is *considered*; limited to `llms.txt` links to the page for v1 to avoid duplicate content.
- Internal links to lessons: Generative AI (Course 04), Edge AI (08), Harness Engineering (07); reciprocal links added in those lessons as a follow-up task.
- `robots.txt`: explicit `Allow` for GPTBot, Google-Extended, PerplexityBot, ClaudeBot, OAI-SearchBot.

## Accessibility Strategy

- Skill: `.agents/skills/a11y` (Standard AA profile); load tooltip/disclosure/form/slider references (`guide-*.md`) per §2.1 loading map during implementation.
- Keyboard: logical tab order; sliders + paired number inputs; select/radio groups via native elements; Esc closes InfoTip; skip-link to results.
- Contrast: run `buddhi scripts contrast` for text/focus/border pairs in both themes; the existing `AdSlot` neutral palette checked; fit-status badges use text + icon.
- Live region: single debounced (500 ms) `aria-live="polite"` summary ("Needs 2 × H100 80 GB, 148 GiB total").
- Chart: SVG `role="img"` with `aria-label` + adjacent data table.
- Governance: `A11Y-DECISIONS.md` (InfoTip pattern, slider+input pairing), `EXCEPTIONS.md` (only if needed), `buddhi scripts verify-a11y` via `terminal-runner`, plus an unprimed subagent fresh-context review and `screenshot-critique` for visual states (light/dark, 320 px, 1280 px).

## Security & Privacy Notes

No user data leaves the browser; no cookies set by the tool; URL state contains only numeric config. Copy-command output is escaped/quoted (model ids from a fixed list or sanitized `[A-Za-z0-9._/-]`); custom values validated numerically; no `dangerouslySetInnerHTML` (KaTeX output generated at build / via `katex.renderToString` with `trust: false`).

## Deployment

`.github/workflows/astro.yml` already builds with `pnpm build`; add steps: `node --test tests/` and `scripts/check-gpu-data.mjs` (warn on stale data). Post-build test reads `docs/tools/gpu-calculator/index.html`. No env/secrets changes. Rollback = revert the commit (static).

## Git & Delivery

Single feature branch off `develop`, small commits per phase. (Note: `buddhi sdd` reported current git branch as `develop`, while the spec folder is `021-gpu-vm-sizing`; create/switch a `021-gpu-vm-sizing` git branch before implementation.)

## Phased Delivery (maps to user stories)

| Phase | Scope | Stories | Exit criteria |
|---|---|---|---|
| 0 | Verify sources, build `research.md`, validation fixtures, test runner works | – | ≥ 12 fixtures with citations; `node --test` runs TS |
| 1 | Types, data JSON + schemas, engine (weights, KV, overhead, TP, host), unit/property tests | US1 (engine) | Golden tests green; accuracy test within ±10% |
| 2 | Page shell, `Field`+`InfoTip`+`helpText`, island with inputs, results, VRAM bar, formula panels, URL state | US1, US2 | Page works end-to-end; coverage test passes |
| 3 | Throughput/SLA, GPU matcher, cloud + on-prem cost/TCO | US3 | Ranked list and break-even verified by tests |
| 4 | What-if optimizer, command/JSON/Markdown export, print stylesheet | US4, US5 | Commands snapshot tests |
| 5 | SEO/AEO/GEO: prose, FAQ, precomputed tables, JSON-LD, `llms.txt`, robots, OG image, internal links | US6 | Post-build test; Rich Results valid |
| 6 | Ads + CLS/Lighthouse + a11y gate + visual critique | all | SC-002..SC-006 met |

MVP = Phases 0–2.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Formula accuracy vs real nvidia-smi | Fixture-based ±10% test; publish deviations; expose overridable overhead params; label as estimate |
| Data staleness/errors (prices, specs) | `source_url`+`verified_on`, 90-day banner, build warning, dense-not-sparse FLOPS rule |
| AdSense "thin tool page" | ≥ 1,200 words original content, FAQ, methodology, tables |
| CLS from portal Auto ads | Reserved containers, excluded areas, Lighthouse run with ads enabled |
| Tooltip a11y regressions | Dedicated tests + manual keyboard/screen-reader pass |
| Pricing breadth (≈12 providers) | Data-driven schema; launch with verifiable rows only, add providers incrementally |
| Island bundle size | No heavy deps; dynamic import of `OnPremTco`/`WhatIf` if over budget |

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| New `/tools` route family and hub page | Breadcrumb, internal linking, future tools | Single orphan page weak for SEO/navigation |
| Custom tooltip component instead of library | Required WCAG 1.4.13 behaviour, no new deps | `title` attribute fails touch/keyboard; library adds weight and unapproved dependency |
| Engine runs at build and in browser | SEO needs pre-rendered numbers | Client-only breaks no-JS/AEO requirement (SC-006) |
| Hand-rolled schema validation | No new dependency | Adding `zod` is an unapproved external dependency |
