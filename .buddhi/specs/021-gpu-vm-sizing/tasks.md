---
description: "Task list for GPU / VM Sizing Calculator (/tools/gpu-calculator)"
---

# Tasks: GPU / VM Sizing Calculator (`/tools/gpu-vm-sizing`)

**Input**: Design documents from `.buddhi/specs/021-gpu-vm-sizing/` (`spec.md`, `plan.md`)
**Prerequisites**: `spec.md` (complete, all open questions resolved), `plan.md` (complete)
**Tests**: Included per `plan.md` and `spec.md` (SC-001, SC-003, SC-008) using Node's native `node --test` (Node 24+ runs `.ts` natively).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story identifier (`US1`–`US6`)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create feature branch, directory layout, verified research/data contracts, and test script configuration.

- [x] T001 Create and checkout git branch `021-gpu-vm-sizing` from `develop`
- [x] T002 Create feature directory structure under `src/lib/gpu-calc/`, `src/data/gpu-calc/schema/`, `src/components/islands/gpu-calc/`, `src/components/static/`, `src/pages/tools/`, and `tests/gpu-calc/fixtures/`
- [x] T003 [P] Add `"test": "node --test tests/**/*.test.ts"` script to `package.json` and verify `node --test tests/lessonNarration.test.ts` passes
- [x] T004 [P] Write `.buddhi/specs/021-gpu-vm-sizing/research.md` consolidating the 15 verified PRD corrections, primary datasheet citations (NVIDIA H100/H200/B200/L40S/L4/A100/RTX, AMD MI300X), and MLA/MoE/PagedAttention references
- [x] T005 [P] Write `.buddhi/specs/021-gpu-vm-sizing/data-model.md` and `.buddhi/specs/021-gpu-vm-sizing/contracts/sizing-contract.md` defining `SizingInput`, `SizingResult`, `FormulaTrace`, and compact URL query parameter keys
- [x] T006 [P] Curate ≥ 12 published vLLM / TensorRT-LLM benchmark & `nvidia-smi` peak memory measurements with source URLs in `tests/gpu-calc/fixtures/measured.json`

**Checkpoint**: Branch ready, contracts documented, validation fixtures curated, and test runner verified.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core TypeScript types, validation, constants, and curated JSON databases required by all user stories.

**⚠️ CRITICAL**: No user story implementation can begin until this phase is complete.

- [x] T007 Define core interfaces (`SizingInput`, `SizingResult`, `FormulaTrace`, `ModelPreset`, `GpuSpec`, `QuantFormat`, `EngineProfile`, `InterconnectSpec`, `CloudInstance`, `OnPremSku`, `HelpEntry`) in `src/lib/gpu-calc/types.ts`
- [x] T008 [P] Define unit constants (`GIB`, `MIB`), default configuration values, and fit-status thresholds in `src/lib/gpu-calc/constants.ts`
- [x] T009 [P] Implement hand-rolled schema & input validation + clamping (preventing `NaN`/`Infinity`, enforcing `P_active <= P_total`, `N_kv <= N_h`, `H % N_h === 0`) in `src/lib/gpu-calc/validate.ts`
- [x] T010 [P] Author JSON schemas in `src/data/gpu-calc/schema/` (`models.schema.json`, `gpus.schema.json`, `quant-formats.schema.json`, `engines.schema.json`, `interconnects.schema.json`)
- [x] T011 [P] Populate `src/data/gpu-calc/quant-formats.json` (FP32, BF16/FP16, FP8/INT8, FP4/NVFP4, INT4 AWQ/GPTQ, GGUF Q8_0/Q5_K_M/Q4_K_M with effective bits/weight and hardware flags) and `src/data/gpu-calc/engines.json` (vLLM, SGLang, TensorRT-LLM, HF TGI, llama.cpp/Ollama)
- [x] T012 [P] Populate `src/data/gpu-calc/models.json` (~35 presets covering Llama 3.1/3.3/4, Qwen 2.5/3, Mistral/Mixtral, DeepSeek-V3/R1 MLA, Gemma 2/3 sliding-window) and `src/data/gpu-calc/interconnects.json` (NVLink, NVSwitch, PCIe Gen4/5) with `source_url` and `verified_on`
- [x] T013 [P] Populate `src/data/gpu-calc/gpus.json` (~25 GPUs: H100, H200, B200, GB200, B300, L40S, L4, A100 40/80GB, MI300X, RTX 6000 Ada/Pro, RTX 3090/4090/5090) using dense (non-sparse) TFLOPS, FP8/FP4 capability flags, PCIe-only flags, `source_url`, and `verified_on`
- [x] T014 Implement typed data loaders in `src/lib/gpu-calc/data.ts` (depends on T007, T011–T013)
- [x] T015 Write `tests/gpu-calc/data.schema.test.ts` validating all JSON datasets (required fields, `source_url`, `verified_on`, positive numbers, valid enums) and `scripts/check-gpu-data.mjs` to warn on entries > 90 days old

**Checkpoint**: Foundation ready — `data.schema.test.ts` passes and all core types/datasets are in place.

---

## Phase 3: User Story 1 - Size a VM from a model preset (Priority: P1 🎯 MVP)

**Goal**: Users select a model preset (or enter custom metadata), precision, engine, concurrency, and context length to see instant (<50 ms) VRAM breakdown, GPU count, TP sizing, host VM specs, and formula traces.

**Independent Test**: Load `/tools/gpu-calculator` with defaults (Llama 3.1 8B, FP16, vLLM, B=16, 8k context); verify weights ≈ 14.96 GiB, KV/token = 131,072 B, stacked bar renders, and engine tests pass within ±10% of `measured.json`.

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [x] T016 [P] [US1] Write unit tests for weights & quantization overhead in `tests/gpu-calc/engine.weights.test.ts`
- [x] T017 [P] [US1] Write unit tests for KV cache (MHA, GQA, MQA, MLA DeepSeek-V3, sliding-window, shared prefix cache, paged vs static allocation) in `tests/gpu-calc/engine.kv.test.ts`
- [x] T018 [P] [US1] Write unit tests for overhead, `gpu-memory-utilization`, TP head divisibility, KV replication (`TP > N_kv`), and host sizing in `tests/gpu-calc/engine.parallelism.test.ts`
- [x] T019 [P] [US1] Write property tests (monotonicity in `B`, `T_in + T_out`, precision bytes; no `NaN`/`Infinity`) in `tests/gpu-calc/engine.property.test.ts`
- [x] T020 [P] [US1] Write accuracy benchmark test against `tests/gpu-calc/fixtures/measured.json` asserting ±10% of measured `nvidia-smi` peak in `tests/gpu-calc/validation.accuracy.test.ts`

### Implementation for User Story 1

- [x] T021 [P] [US1] Implement `src/lib/gpu-calc/engine/weights.ts` (dense/MoE total & active weights, quantization format overhead, FP16 embeddings term, `FormulaTrace`)
- [x] T022 [P] [US1] Implement `src/lib/gpu-calc/engine/kvCache.ts` (explicit `D_head`, MHA/GQA/MQA, MLA, sliding-window, shared prefix cache `T_shared + B*(T_in*(1-R) + T_out)`, paged block rounding × 1.04 vs static `B*T_max`, `FormulaTrace`)
- [x] T023 [P] [US1] Implement `src/lib/gpu-calc/engine/overhead.ts` (CUDA context, activation peak from `max_num_batched_tokens * H`, CUDA graph capture buffer, `FormulaTrace`)
- [x] T024 [US1] Implement `src/lib/gpu-calc/engine/parallelism.ts` (`(W + KV + Act + Graph)/U + CUDA_ctx + NCCL`, candidate TP ∈ {1,2,4,8} divisible by `N_h`, KV replication when `TP > N_kv`, inter-GPU comm buffer, resulting KV pool & max sequences at `T_max`)
- [x] T025 [P] [US1] Implement `src/lib/gpu-calc/engine/host.ts` (System RAM heuristic, llama.cpp CPU offload buffer, vCPU 4–8/GPU, NVMe `disk * 2.5 + 50 GB`, interconnect advice & PCIe >30B warning)
- [x] T026 [US1] Compose core sizing orchestrator `size(input, data)` in `src/lib/gpu-calc/engine/index.ts` (depends on T021–T025)
- [x] T027 [P] [US1] Implement `src/lib/gpu-calc/urlState.ts` (compact query parameter encode/decode with safe defaults) and `tests/gpu-calc/urlState.test.ts`
- [x] T028 [P] [US1] Build calculator input sections in `src/components/islands/gpu-calc/` (`ModelSection.tsx`, `PrecisionSection.tsx`, `TrafficSection.tsx`, `EngineSection.tsx`) with paired sliders + numeric inputs
- [x] T029 [P] [US1] Build results components in `src/components/islands/gpu-calc/` (`VramBar.tsx` inline SVG stacked bar + accessible table twin, `FormulaPanel.tsx` expandable KaTeX trace, `ResultsSummary.tsx` with debounced `aria-live="polite"` region)
- [x] T030 [US1] Assemble root interactive island `src/components/islands/gpu-calc/GpuCalculator.tsx` (URL sync, <50ms memoized recalculation, validation banner, light/dark `DESIGN.md` tokens)
- [x] T031 [US1] Create `/tools` hub `src/pages/tools/index.astro` and calculator page `src/pages/tools/gpu-calculator.astro` rendering precomputed default results on the server and hydrating `GpuCalculator.tsx`
- [x] T032 [US1] Run `buddhi scripts contrast` on light/dark calculator surfaces and verify US1 tests (`T016`–`T020`, `T027`) pass

**Checkpoint**: User Story 1 MVP works end-to-end in browser and passes all engine/accuracy/contrast checks.

---

## Phase 4: User Story 2 - Understand every setting via info popups (Priority: P1)

**Goal**: Every configuration control (basic and advanced) has an accessible `ⓘ` button that opens an explanatory popup on hover (150 ms), keyboard focus, and tap, and closes on `Esc` or outside tap.

**Independent Test**: Tab through every control on `/tools/gpu-calculator`; each `ⓘ` opens a WCAG 1.4.13 compliant popup, closes on `Esc` without moving focus, and `helpText.coverage.test.ts` passes with 100% field coverage.

### Tests for User Story 2 ⚠️

- [x] T033 [P] [US2] Write `tests/gpu-calc/helpText.coverage.test.ts` asserting every input field key has a complete `HelpEntry` (`title`, `what`, `effect`, `typical`, `formulaRef`) and no orphaned keys exist

### Implementation for User Story 2

- [x] T034 [P] [US2] Author complete `helpText` registry (~60 field entries) in `src/lib/gpu-calc/helpText.ts`
- [x] T035 [P] [US2] Build WCAG 1.4.13 compliant `src/components/islands/gpu-calc/InfoTip.tsx` (`<button type="button">` ≥ 24×24 px, `aria-describedby`, `role="tooltip"`, 150 ms hover delay, focus/tap toggle, `Esc` dismiss, viewport-edge flip, hoverable & persistent)
- [x] T036 [US2] Build `src/components/islands/gpu-calc/Field.tsx` wrapping `<label>`, control slot, `InfoTip`, and inline error text, and refactor `ModelSection.tsx`, `PrecisionSection.tsx`, `TrafficSection.tsx`, and `EngineSection.tsx` to use `Field.tsx` for 100% of inputs
- [x] T037 [US2] Document `InfoTip` and slider+input pairing patterns in `A11Y-DECISIONS.md` and run `buddhi scripts verify-a11y` via `terminal-runner`

**Checkpoint**: Every control has a verified `ⓘ` popup; `helpText.coverage.test.ts` and `verify-a11y` pass.

---

## Phase 5: User Story 3 - Compare GPUs, cloud instances & on-prem TCO (Priority: P2)

**Goal**: Users see a ranked list of matching GPUs with fit status, SLA throughput/latency checks, cloud instance SKUs across hyperscalers & GPU clouds, and an on-prem TCO & break-even calculator.

**Independent Test**: With a 26 GiB requirement, 1× L4 is "Does not fit", 1× L40S is "Optimal", 2× L4 is "Tight"; cloud prices display region + `verified_on`; on-prem break-even months match hand-calculated unit tests.

### Tests for User Story 3 ⚠️

- [x] T038 [P] [US3] Write `tests/gpu-calc/engine.throughput.test.ts` (decode bandwidth-bound with batch `B` and MoE expert coverage, prefill TTFT with MFU=0.45 and prefix skip, A100 FP8 capability warning)
- [x] T039 [P] [US3] Write `tests/gpu-calc/engine.cost.test.ts` (fit status classification, cloud 730 h/mo pricing, on-prem monthly TCO & break-even months)

### Implementation for User Story 3

- [x] T040 [P] [US3] Populate `src/data/gpu-calc/cloud-instances.json` (AWS, Azure, GCP, OCI, Lambda, RunPod, CoreWeave, Vast.ai, Together, Nebius, Crusoe, Paperspace) and `src/data/gpu-calc/onprem.json` (server SKUs, default PUE, power kWh, amortization) with `source_url` and `verified_on`, plus schema updates in `src/data/gpu-calc/schema/`
- [x] T041 [P] [US3] Implement `src/lib/gpu-calc/engine/throughput.ts` (decode TPS per-user & aggregate, MoE coverage `1-(1-k/E)^B`, TP efficiency, prefill TTFT, hardware capability warnings)
- [x] T042 [P] [US3] Implement `src/lib/gpu-calc/engine/fit.ts` and `src/lib/gpu-calc/engine/cost.ts` (fit ranking, cloud 730 h monthly cost, on-prem TCO & break-even months, 90-day stale-price flag)
- [x] T043 [US3] Wire `throughput`, `fit`, and `cost` into `src/lib/gpu-calc/engine/index.ts` and `src/lib/gpu-calc/data.ts`
- [x] T044 [P] [US3] Build `SlaSection.tsx`, `HardwareCostSection.tsx`, `GpuMatcher.tsx` (fit badge with text+icon, filterable provider list, price date/disclaimer), and `OnPremTco.tsx` in `src/components/islands/gpu-calc/` (all inputs wrapped in `Field.tsx` with `helpText` entries)
- [x] T045 [US3] Integrate matcher, SLA warnings, and on-prem TCO into `GpuCalculator.tsx` and re-run `helpText.coverage.test.ts`, `engine.throughput.test.ts`, and `engine.cost.test.ts`

**Checkpoint**: Ranked GPU/cloud matcher and on-prem TCO calculator are live and tested.

---

## Phase 6: User Story 4 - What-if optimizer (Priority: P2)

**Goal**: When a configuration misses a smaller/cheaper GPU tier, the tool surfaces up to 3 one-click optimizations (e.g., FP8 KV cache, INT4 weights, lower batch/context) with exact before/after VRAM, GPU count, monthly cost, and accuracy caveats.

**Independent Test**: A 26.4 GiB config recommends FP8 KV cache to drop below 24 GiB on 1× L4; clicking "Apply" updates inputs and recalculates via the single engine.

### Tests for User Story 4 ⚠️

- [x] T046 [P] [US4] Write unit tests for near-miss tier downgrade detection and quality caveat flags in `tests/gpu-calc/engine.optimizer.test.ts`

### Implementation for User Story 4

- [x] T047 [US4] Implement `src/lib/gpu-calc/engine/optimizer.ts` calling `size(candidateInput, data)` directly (no duplicated math) to find up to 3 tier-reducing deltas with quality caveats
- [x] T048 [US4] Build `src/components/islands/gpu-calc/WhatIf.tsx` and integrate into `GpuCalculator.tsx`

**Checkpoint**: What-if optimizer suggests and applies valid cost/VRAM reductions.

---

## Phase 7: User Story 5 - Export and launch commands (Priority: P3)

**Goal**: Users can copy engine-specific launch commands (`vllm serve`, `sglang`, `trtllm`, `tgi`, `llama-server`), download JSON or Markdown sizing reports, copy a shareable URL, or print-to-PDF.

**Independent Test**: Copy command for TP=2, `T_max=8192`, `U=0.90`, FP8 KV produces exact flags; `commands.test.ts` passes; `aria-live` confirms copy.

### Tests for User Story 5 ⚠️

- [x] T049 [P] [US5] Write `tests/gpu-calc/commands.test.ts` verifying launch command flags and sanitized model IDs across all 5 engines

### Implementation for User Story 5

- [x] T050 [P] [US5] Implement `src/lib/gpu-calc/commands.ts` (safe flag generation for vLLM, SGLang, TensorRT-LLM, TGI, llama.cpp) and `src/lib/gpu-calc/exporters.ts` (JSON & Markdown report builders)
- [x] T051 [US5] Build `src/components/islands/gpu-calc/ExportPanel.tsx` (Copy command, Copy URL, Download JSON/MD, Print/PDF button, `aria-live` confirmation) + print CSS rules, and integrate into `GpuCalculator.tsx`

**Checkpoint**: All exports, launch commands, and shareable URLs verified.

---

## Phase 8: User Story 6 - Learn the math, SEO, AEO & GEO (Priority: P2)

**Goal**: Static pre-rendered page delivers ≥ 1,200 words of original prose, KaTeX formula explanations, engine-generated model×precision comparison tables, answer-first FAQs, valid JSON-LD, `llms.txt`, `robots.txt` AI crawler allows, OG image, and internal course links.

**Independent Test**: With JS disabled, `docs/tools/gpu-calculator/index.html` contains ≥ 1,200 words, precomputed default results, valid `SoftwareApplication`/`FAQPage`/`BreadcrumbList`/`HowTo`/`TechArticle` JSON-LD, and `seo.postbuild.test.ts` passes.

### Tests for User Story 6 ⚠️

- [x] T052 [P] [US6] Write `tests/gpu-calc/seo.postbuild.test.ts` asserting `docs/tools/gpu-calculator/index.html` has ≥ 1,200 words, single `<h1>`, canonical URL, valid JSON-LD schemas matching visible FAQ text, and precomputed table rows

### Implementation for User Story 6

- [x] T053 [P] [US6] Implement `src/lib/gpu-calc/seo.ts` to compute build-time default results, model×precision comparison tables, and FAQ data directly from `engine/index.ts`
- [x] T054 [P] [US6] Create static Astro components in `src/components/static/`: `CalcProse.astro`, `FormulaSection.astro`, `PrecomputedTable.astro`, `FaqBlock.astro`, `SourcesList.astro`, and `ToolJsonLd.astro`
- [x] T055 [P] [US6] Create `public/llms.txt`, update `public/robots.txt` to allow `GPTBot`, `Google-Extended`, `PerplexityBot`, `ClaudeBot`, `OAI-SearchBot`, and generate static OG image `public/og/gpu-calculator.png`
- [x] T056 [US6] Wire static sections, JSON-LD, and meta tags into `src/pages/tools/gpu-calculator.astro`, configure `lastmod` in `astro.config.mjs` sitemap integration, add "Tools" link to site header/footer, and add contextual links from relevant lessons in `src/content/lessons/` (`generative-ai-for-beginners`, `harness-engineering`, `edge-ai-for-beginners`)
- [x] T057 [US6] Run `pnpm build` and execute `tests/gpu-calc/seo.postbuild.test.ts`

**Checkpoint**: Static build delivers full SEO/AEO/GEO surface with zero drift from the calculation engine.

---

## Phase 9: Polish, AdSense/CLS & Cross-Cutting Verification

**Purpose**: Ensure AdSense compliance, zero CLS, WCAG 2.2 AA release evidence, CI integration, and documentation hygiene.

- [x] T058 Inspect `src/components/static/AdSlot.astro` for light-mode contrast & surface tokens against `DESIGN.md`, fix if needed, and place the 3 fixed-height ad slots (below intro, mid-content, post-FAQ) in `src/pages/tools/gpu-calculator.astro` with ≥ 16 px clearance from interactive buttons
- [x] T059 [P] Update `ACKNOWLEDGEMENTS.md` with hardware/model datasheet attributions and update `.github/workflows/astro.yml` to run `pnpm test` and `node scripts/check-gpu-data.mjs`
- [x] T060 Run `pnpm astro check`, `pnpm build`, and `pnpm test` via `terminal-runner`
- [x] T061 Run `buddhi scripts verify-a11y` via `terminal-runner`, dispatch an unprimed subagent for fresh-context WCAG 2.2 AA verification, and run `screenshot-critique` on light/dark desktop (1280 px) & mobile (320 px) captures
- [ ] T062 Verify < 50 ms recalculation p95, Lighthouse (mobile) SEO/Accessibility/Best Practices ≥ 95, CLS < 0.05, and document validation results in `.buddhi/specs/021-gpu-vm-sizing/quickstart.md`

---

## Dependencies & Execution Order

- **Phase 1 (Setup)** → **Phase 2 (Foundational)** → blocks all user stories.
- **Phase 3 (US1)** & **Phase 4 (US2)** form the **P1 MVP** (`US2` depends on `US1` input sections).
- **Phase 5 (US3)**, **Phase 6 (US4)**, **Phase 7 (US5)**, and **Phase 8 (US6)** depend on Phase 3 (`US1` engine & page) and can largely proceed in parallel or sequentially (`US3` → `US4` → `US5` → `US6`).
- **Phase 9 (Polish)** runs after all desired stories are complete.

### Parallel Opportunities

- Within Phase 1: `T003`, `T004`, `T005`, `T006` can run in parallel.
- Within Phase 2: `T008`, `T009`, `T010`, `T011`, `T012`, `T013` can run in parallel once `T007` (`types.ts`) is written.
- Within Phase 3 (US1): all 5 test files (`T016`–`T020`) in parallel; `weights.ts`, `kvCache.ts`, `overhead.ts`, `host.ts`, `urlState.ts`, and UI sections (`T028`, `T029`) in parallel.
- Within Phase 8 (US6): `T053`, `T054`, `T055` can run in parallel.
