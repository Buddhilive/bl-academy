# Feature Specification: GPU / VM Sizing Calculator (`/tools/gpu-calculator`)

**Feature Branch**: `021-gpu-vm-sizing`
**Created**: 2026-11-29
**Status**: Draft
**Input**: PRD in `supabase.md` (AI Inference VM Sizer) + research-verified formulas; ship at `/tools/gpu-calculator`; every configuration has an info icon with a hover popup; AdSense-, SEO-, AEO- and GEO-friendly.

## Codebase Grounding

- Static Astro site (`site: https://academy.buddhilive.com`, `outDir: ./docs`, GitHub Pages) with React islands, Tailwind, `@astrojs/sitemap`, KaTeX. **No server runtime**: the calculator is 100% client-side (matches the zero-backend principle).
- Reusable: `src/layouts/Layout.astro`, `src/components/static/AdSlot.astro` (fixed-height ad containers, zero CLS), `public/ads.txt`, `public/robots.txt`.
- New surface: `src/pages/tools/gpu-calculator.astro` (static shell + prose), one React island `src/components/islands/GpuCalculator.tsx`, a pure TypeScript engine `src/lib/gpu-calc/` (no React/DOM imports), and JSON data `src/data/gpu-calc/{models,gpus,instances,engines}.json`.
- `/tools/*` is a new route family; it must be linked from the header/footer and the sitemap.

## Research Findings: PRD Corrections (verified)

The PRD formulas are a good base. Research against vLLM docs, model configs, NVIDIA/AMD datasheets and roofline literature found the following needed changes. These are the calculation contract for the tool.

| # | PRD statement | Verified finding | Spec decision |
|---|---|---|---|
| 1 | head dim = `H / N_h` | Wrong for models with explicit `head_dim` (Qwen3, Gemma, some Llama variants). | KV per token = `2 · L · N_kv · D_head · B_kv`, with `D_head` as an explicit preset field; default `H/N_h` only for custom entry. |
| 2 | `(T_in+T_out)·B·(1−R_prefix)` | Prefix cache only removes the *shared input prefix*, never output tokens, and a shared prefix is stored **once**, not per sequence. | `Tokens_kv = T_prefix_shared + B·(T_in·(1−R) + T_out)` where `T_prefix_shared = R·T_in`. Capped by `B·T_max`. |
| 3 | `F_frag` 1.04 vs 1.5+ | PagedAttention waste is under ~4% (block-granular, 16-token blocks). Non-paged/static allocation reserves `T_max` per sequence. | Paged engines: round each sequence up to block size, ×1.04. Static (llama.cpp): reserve `T_max × B` (parallel slots). |
| 4 | `VRAM_total = (W+KV+O)/U` | `--gpu-memory-utilization` is a cap on the *whole* engine allocation (weights + peak activations + CUDA graphs + KV pool). The CUDA context / NCCL buffers sit **outside** it. | `VRAM_needed = (W + KV + Act + Graph)/U + CUDA_ctx(+NCCL if TP>1)`. Tool also reports the KV pool size vLLM will actually get. |
| 5 | Overhead: context 1–2 GB, graphs 1–3 GB | Consistent with vLLM behaviour; activation peak depends on `max_num_batched_tokens` and hidden size, and is profiled at startup. | `Act ≈ max_num_batched_tokens · H · c_act · 2 B`, floor 1 GB; user-overridable. Labelled "estimate". |
| 6 | Decode TPS = `BW / weights` | True only for single-stream. With batch B, weights are read once per step and KV is read per sequence. | Step time `t = (W_read + B·KV_avg)/(BW·η_bw)`; per-user TPS = `1/t`; aggregate TPS = `B/t`. `η_bw` ≈ 0.6–0.8 (default 0.7). |
| 7 | MoE: "compute/KV scales differently" | All experts reside in VRAM, but bytes read per decode step depend on how many experts the batch touches. | `W_read = W_dense + W_experts · coverage(B)`, `coverage = 1 − (1 − k/E)^B`; `B=1` reduces to active params. |
| 8 | TTFT = `2·P_active·T_in / FLOPS` | Needs a utilization factor and an attention term; prefix-cached tokens are not recomputed. | `TTFT = (2·P_active·T_new + 4·L·H·T_new·T_ctx/2)/(N_gpu·FLOPS·MFU_prefill)`, `MFU_prefill` default 0.45; uses dense (non-sparse) FLOPS at the weights' precision. |
| 9 | TP limited to powers of 2 | TP size must divide attention heads and (for GQA) either divide or be a multiple of `N_kv` (KV heads get replicated beyond `N_kv`, wasting VRAM). | Candidate TP ∈ {1,2,4,8} filtered by `N_h % TP == 0`; if `TP > N_kv`, KV replicated by `TP/N_kv` and KV VRAM scales accordingly. |
| 10 | System RAM ≥ `1.5 × VRAM_total` | Heuristic; safetensors are mmap-loaded, so need ≈ weights file + headroom, not VRAM. | `RAM = max(32 GB, 1.25 × weights_on_disk + 16 GB)`; llama.cpp offload adds offloaded weights + 20%. Flagged as heuristic. |
| 11 | GB vs GiB | PRD divides by `1024³` but quotes datasheet GB. GPUs are sold in GiB-ish marketing GB (80 GB ≈ 80 GiB usable fraction). | Use GiB internally; hardware `vram_gib` stored from datasheet and a usable fraction (~0.94) applied. |
| 12 | Quantization overhead 5–10% | GGUF Q4_K_M ≈ 4.85 bits/weight (≈0.61 B); AWQ/GPTQ g128 ≈ 4.25–4.5 bits; embeddings/lm_head often stay FP16. | Per-format effective bits/weight table; optional `embeddings_fp16` term. |
| 13 | Standard MHA/GQA only | MLA (DeepSeek-V2/V3/R1): cache `L·(kv_lora_rank + qk_rope_head_dim)` per token (V3: 61·576 = 35,136 elems ≈ 68.6 KiB BF16). Sliding-window / hybrid-attention layers (Gemma, gpt-oss) cap KV for local layers at the window. | Preset `attention_type: mha|gqa|mqa|mla` and optional `sliding_window` + `global_layer_ratio`. |
| 14 | FP8 everywhere | A100 has no native FP8 tensor cores; FP8 KV/weights there save memory but not compute. | Hardware capability flags; warn instead of silently crediting FLOPS. |
| 15 | Hardware table | Verified dense (non-sparse) figures: H100 SXM 80 GB, 3.35 TB/s, 989 FP16/1,979 FP8 TFLOPS; H200 141 GB, 4.8 TB/s; MI300X 192 GB, 5.3 TB/s, 1,307 TFLOPS; L40S 48 GB, 864 GB/s, 362/733; L4 24 GB, 300 GB/s, 121/242; A100 80 GB, 2.04 TB/s, 312 FP16. Marketing numbers include 2:4 sparsity (2×) and must not be used. | `gpus.json` stores dense values with a `source_url` and `verified_on` date per row. |

Accuracy target: ±10% of measured `nvidia-smi` peak on a validation set of ≥12 public vLLM runs; every deviation documented in the spec's validation table, not hidden.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Size a VM from a model preset (Priority: P1)

An engineer picks a model preset (e.g. Llama 3.1 70B), precision, engine, concurrency and context length and instantly sees VRAM breakdown, GPU count, host VM sizing and fit status.

**Why this priority**: This is the core value and a standalone MVP; everything else layers on it.

**Independent Test**: Load the page with the engine only (no cloud matcher), select Llama 3.1 8B / FP16 / vLLM / B=16 / 8k context; verify weights ≈ 14.96 GiB (8.03 B × 2 B), KV/token = 128 KiB, and a fitting GPU list.

**Acceptance Scenarios**:

1. **Given** Llama 3.1 8B FP16, **When** the page loads, **Then** results render without any user action using defaults and `L=32, N_kv=8, D_head=128` → KV/token 131,072 B.
2. **Given** a user changes weights to INT4 (AWQ), **When** the select changes, **Then** all outputs update in under 50 ms and the stacked bar re-renders.
3. **Given** DeepSeek-V3 (MoE, MLA), **When** selected, **Then** all 671 B parameters count toward weights, KV/token uses the MLA formula, and decode estimate uses MoE expert coverage.

---

### User Story 2 - Understand every setting via info popups (Priority: P1)

Every configuration control has an ⓘ icon that opens an explanation on hover, keyboard focus and tap.

**Why this priority**: Explicit user requirement; also the main AEO/learning value.

**Independent Test**: Tab through the form; each control's ⓘ is reachable, opens on focus/hover, closes with Esc, and is announced by a screen reader.

**Acceptance Scenarios**:

1. **Given** the pointer rests on any ⓘ, **When** 150 ms elapse, **Then** a popup appears with: what it is, effect on the result, typical values, and the formula symbol it feeds.
2. **Given** keyboard focus lands on the ⓘ button, **When** it receives focus, **Then** the same popup shows; **When** Esc is pressed, **Then** it closes without moving focus, and the popup stays open while hovered (WCAG 1.4.13 dismissible, hoverable, persistent).
3. **Given** a touch device, **When** the ⓘ is tapped, **Then** the popup toggles and tapping outside closes it.

---

### User Story 3 - Compare GPUs and cloud instances with cost (Priority: P2)

User sees a ranked list of GPU profiles with fit status and mapped cloud SKUs with on-demand hourly/monthly cost.

**Why this priority**: Turns sizing into a purchasing decision; depends on P1.

**Independent Test**: With a fixed P1 result, the ranked list is deterministic and each row shows fit status (Optimal, Tight, Over-provisioned, Bandwidth-bound, Does not fit).

**Acceptance Scenarios**:

1. **Given** a requirement of 26 GiB, **When** ranked, **Then** 1× L4 (24 GiB) is "Does not fit", 1× L40S is "Optimal", 2× L4 is "Tight" and each row shows total VRAM, GPUs, price/hr and price/month (730 h).
2. **Given** prices are static, **When** shown, **Then** every price displays its "as of" date and region and a disclaimer.

---

### User Story 4 - What-if optimizer (Priority: P2)

When a change (FP8 KV cache, INT8 weights, shorter context, lower batch) would drop the config to a smaller tier, the tool suggests it with the exact VRAM and cost delta.

**Independent Test**: Config that needs 26.4 GiB must suggest FP8 KV if that gives ≤ 24 GiB budget on 1× L4, showing before/after numbers computed by the same engine.

**Acceptance Scenarios**:

1. **Given** a near-miss config, **When** results compute, **Then** up to 3 suggestions list one-click apply with before/after VRAM, GPU count and monthly cost.
2. **Given** a suggestion degrades accuracy (INT4), **When** shown, **Then** it carries an explicit quality caveat.

---

### User Story 5 - Export and launch commands (Priority: P3)

User copies a `vllm serve` / `llama-server` / TensorRT-LLM / SGLang command or downloads JSON/Markdown; PDF via the browser print stylesheet.

**Independent Test**: Output for TP=2 contains `--tensor-parallel-size 2 --max-model-len <T_max> --gpu-memory-utilization 0.90 --kv-cache-dtype fp8` exactly when those options are selected.

**Acceptance Scenarios**:

1. **Given** a result, **When** "Copy command" is pressed, **Then** clipboard text contains the flags matching the inputs and an `aria-live` message confirms the copy.
2. **Given** a shareable URL, **When** opened, **Then** all inputs restore from query params (no storage, no server).

---

### User Story 6 - Learn the math, find it in search & AI answers (Priority: P2)

The page explains each formula, with worked examples and FAQs so crawlers, answer engines and LLM-based search can quote it.

**Independent Test**: Page validates in Rich Results Test (FAQPage / SoftwareApplication / Breadcrumb); text content with JavaScript disabled still contains the explanation, formulas and a default worked example.

**Acceptance Scenarios**:

1. **Given** JS disabled, **When** the page is fetched, **Then** HTML includes ≥ 1,200 words of explanatory prose, a pre-computed default result table, and the FAQ.
2. **Given** a crawler, **When** it reads the page, **Then** JSON-LD is present and matches visible content.

---

### Edge Cases

- `P_active > P_total`, `N_kv > N_h`, `H % N_h != 0`, zero/negative or non-integer inputs: inline validation, calculation suppressed, last valid result kept with a "stale" label.
- `T_max < T_in + T_out`: warning and automatic clamp suggestion.
- Model cannot fit even on 8 GPUs: show "Does not fit on a single VM (v1)" and the minimum extra VRAM; no multi-node advice beyond a note.
- Weights fit but KV pool is < 1 sequence of `T_max`: flag "fits but cannot serve full context" (vLLM start-up failure case).
- `TP > N_kv`: show KV replication penalty.
- llama.cpp with CPU offload: bandwidth bound becomes system RAM bandwidth (~50–100 GB/s) with a clear warning.
- Unsupported precision on hardware (FP8 on A100, FP4 on non-Blackwell): warning, no FLOPS credit.
- Prefix cache hit rate 100%: TTFT floors at a small non-zero scheduler constant.
- Very large numbers (T_max 1M, B 10,000): values clamp with a notice; no NaN/Infinity ever reaches the DOM.
- Static prices stale (> 90 days): banner.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide preset and custom model entry with `P_total`, `P_active`, `L`, `H`, `N_h`, `N_kv`, `D_head`, vocab size, attention type, optional sliding window and MLA dims, `max_position_embeddings`.
- **FR-002**: System MUST support weight precisions FP32, BF16/FP16, FP8/INT8, INT4 (AWQ/GPTQ), GGUF Q8_0, Q5_K_M, Q4_K_M with per-format effective bytes/parameter, and KV precisions FP16/BF16, FP8/INT8.
- **FR-003**: System MUST accept `T_in`, `T_out`, `T_max`, peak concurrency `B`, optional target RPS (derive `B = RPS × latency` by Little's Law), prefix-cache hit rate, TTFT and per-user TPS SLAs.
- **FR-004**: System MUST model engines vLLM, SGLang, TensorRT-LLM, Hugging Face TGI and llama.cpp/Ollama via engine profile JSON (paging, block size, overhead, default utilization, offload support).
- **FR-005**: System MUST compute weights, KV cache, activations, CUDA graphs, CUDA context/NCCL, utilization-adjusted total, TP-aware per-GPU VRAM and minimum GPU count per the verified contract above.
- **FR-006**: System MUST compute decode TPS (per-user and aggregate), TTFT estimate and bottleneck classification (memory, compute, capacity, interconnect) and warn against SLAs.
- **FR-007**: System MUST compute host sizing (RAM, vCPU 4–8/GPU, NVMe = `disk_size × 2.5 + 50 GB`, interconnect advice; PCIe-only multi-GPU warning for > 30 B models).
- **FR-008**: System MUST output a stacked breakdown chart (weights / KV / overhead / headroom) with a text/table equivalent, and a ranked GPU/instance matcher with fit status and cost.
- **FR-009**: System MUST provide a what-if optimizer using the same engine function (no duplicate math).
- **FR-010**: System MUST export JSON, Markdown, print-to-PDF, and per-engine launch commands; state MUST be shareable via URL query parameters.
- **FR-011**: **Every** input control (including advanced and engine settings) MUST have an ⓘ info trigger with popup content sourced from a single `helpText` registry (one entry per field: definition, effect, typical values, related formula). A unit test MUST fail if any field lacks an entry.
- **FR-012**: Every output metric MUST expose an expandable "How is this calculated?" panel with the symbolic formula (KaTeX) and substituted numbers.
- **FR-013**: Presets, GPU specs, instance prices and engine profiles MUST be data files with `source_url` and `verified_on`; adding a row MUST NOT require code change.
- **FR-014**: All calculation MUST be pure, deterministic, client-side and complete in < 50 ms.
- **FR-015**: No upstream repo references in lesson-style prose; model/hardware vendor datasheet citations live in a visible "Sources & Methodology" section and `ACKNOWLEDGEMENTS.md`.

#### Accessibility (A11Y) — WCAG 2.2 AA / EN 301 549, profile Standard (AA)

- **FR-020**: Info triggers are real `<button type="button">` elements with an accessible name ("About: KV cache precision"), `aria-describedby` to a `role="tooltip"` popup; popup meets WCAG 1.4.13 (dismissible with Esc, hoverable, persistent), appears on hover, focus and tap.
- **FR-021**: All controls are labelled `<label>`/`<fieldset>`; sliders have paired numeric inputs; full keyboard operability; visible `:focus-visible` (≥ 3:1) and target size ≥ 24×24 CSS px.
- **FR-022**: Result updates announced through a debounced `aria-live="polite"` region; fit status uses text + icon, never colour alone; chart has table alternative.
- **FR-023**: Contrast verified with `buddhi scripts contrast` for light/dark using `#A7452A` / `#E07A5F`; `buddhi scripts verify-a11y` passes; fresh-context a11y check by unprimed subagent. Decisions logged in `A11Y-DECISIONS.md`.
- **FR-024**: Respects `prefers-reduced-motion`; no motion-only information; page reflows at 320 px without horizontal scroll.

#### SEO / AEO / GEO

- **FR-030**: Statically pre-rendered page (Astro) with unique `<title>` (≤ 60 chars), meta description (120–155), canonical `https://academy.buddhilive.com/tools/gpu-calculator/`, Open Graph/Twitter card with generated image, `lastmod` in sitemap, single `<h1>`, logical heading hierarchy.
- **FR-031**: JSON-LD: `SoftwareApplication` (WebApplication, free, offers price 0), `FAQPage` (≥ 8 Q&As visible on page), `BreadcrumbList`, `HowTo` for sizing steps, `Article`/`TechArticle` author + `dateModified`. Must match visible text.
- **FR-032**: **AEO**: answer-first blocks (40–60 word direct answers under question headings, e.g. "How much VRAM does Llama 3 70B need?"), comparison tables for popular models × precision with precomputed values (static HTML, regenerated from the same engine at build), definition boxes for KV cache, TP, quantization.
- **FR-033**: **GEO**: citable, self-contained facts with explicit formulas, units, dates and primary-source citations; "Methodology" and "Last verified" sections; `llms.txt` entry listing the tool and a stable plain-text/JSON summary of formulas; robots.txt explicitly allows GPTBot/Google-Extended/PerplexityBot/ClaudeBot (confirmed).
- **FR-034**: Programmatic landing pages (e.g. `/tools/gpu-calculator/llama-3-1-70b/`) are **out of scope for v1** to avoid thin-content risk; reconsider after P1 ships.
- **FR-035**: Internal links to relevant course lessons (Generative AI, Edge AI, Harness Engineering), and from lessons back to the tool.
- **FR-036**: Core Web Vitals targets: LCP < 2.5 s, INP < 200 ms, CLS < 0.05; island hydrated with `client:visible`/`client:idle` after server-rendered default result.

#### AdSense friendliness

- **FR-040**: Substantial original content (≥ 1,200 words, methodology, FAQs, worked examples) so the page is not "tool-only/thin".
- **FR-041**: Ad slots use `AdSlot.astro` with fixed reserved height; at most one above-the-fold-adjacent slot (never between a control and its result, never overlapping popups or sticky controls), one mid-content, one after FAQ; no ads inside the popup/results region; labelled "Advertisement" outside the interactive area.
- **FR-042**: No layout shift when results change length (result panel has min-height; skeleton for chart); no accidental-click proximity: ≥ 16 px gap between ads and buttons (Copy/Export).
- **FR-043**: Privacy, About and Contact links reachable from the page; consent is handled by the AdSense portal CMP (no custom banner); manual slots and portal Auto ads must not cause CLS or overlap popups.
- **FR-044**: Cloud-instance links are plain informational links (no affiliate in v1).
- **FR-045**: On-prem option: user enters or selects server cost, amortization years, power (kW × \$/kWh × PUE), hosting, utilization; tool outputs monthly TCO and break-even months vs. selected cloud price.

### Key Entities

- **ModelPreset**: id, name, family, `P_total`, `P_active`, architecture dims, attention type, MoE (`experts`, `top_k`), context limit, license-neutral source link, verified date.
- **Precision/QuantFormat**: id, effective bytes per parameter, hardware requirement.
- **GpuSpec**: id, vendor, VRAM GiB, bandwidth GB/s, dense FP16/FP8/FP4 TFLOPS, interconnect (NVLink GB/s or PCIe gen), TDP, source URL, verified date.
- **CloudInstance**: provider, SKU, GPU id × count, vCPU, RAM, local disk, on-demand USD/hr, region, price date.
- **EngineProfile**: paging, block size, default utilization, graph overhead, activation factor, fragmentation, offload and prefix-cache support, command template.
- **SizingInput / SizingResult**: serialisable (URL-encodable) request and response including per-metric formula trace.
- **HelpEntry**: field key → title, description, effect, typical range, related formula.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Calculated total VRAM within ±10% of measured peak on ≥ 12 reference deployments (vLLM and TensorRT-LLM) across dense, GQA, MoE and MLA models; results published in methodology section.
- **SC-002**: Recalculation after any input change completes in < 50 ms at the 95th percentile on a mid-range laptop.
- **SC-003**: 100% of input controls have a working info popup (enforced by automated test) and 100% of outputs have a formula panel.
- **SC-004**: Zero WCAG 2.2 AA failures in the `verify-a11y` static gate and a keyboard-only walkthrough; all text/focus contrast ≥ 4.5:1 / 3:1.
- **SC-005**: Lighthouse (mobile) SEO ≥ 95, Accessibility ≥ 95, Best Practices ≥ 95; CLS < 0.05 including ad slots; structured data valid with no errors in Rich Results Test.
- **SC-006**: With JS disabled the page still delivers ≥ 1,200 words and a precomputed default result.
- **SC-007**: ≥ 90% of exported configurations deploy without OOM in initial load test (post-launch survey / feedback link).
- **SC-008**: Pure engine has unit tests for every formula with hand-computed expected values (e.g. Llama 3.1 8B, 70B, Mixtral 8x7B, DeepSeek-V3) and property tests (monotonic in B, T, precision).

## Assumptions

- Hosting remains static (GitHub Pages); no backend, no live pricing API; prices are a curated snapshot with date.
- The tool lives in the existing Layout and design tokens (`DESIGN.md`, terracotta `#A7452A` / `#E07A5F`), light and dark.
- Courses 01–08 remain the pedagogical context; the tool is a standalone utility page, not an MDX lesson, so the lesson frontmatter contract does not apply.
- v1 scope: single VM up to 8 GPUs, inference only (no training/LoRA, no multi-node, no speculative-decoding or disaggregated serving modelling).
- Chart rendered with inline SVG/CSS (no heavy charting library) to protect LCP/INP.
- Numbers are planning estimates, not guarantees; a visible disclaimer states the ±10% target and that real peaks depend on engine version and flags.

## Resolved Decisions (2026-11-29)

1. **Consent/ads**: AdSense banners and consent messaging are managed from the AdSense portal (Google-certified CMP / Auto ads settings). The page adds no custom consent UI; manual `AdSlot` slots must coexist with portal-enabled Auto ads without layout shift (verify no duplicate/overlapping placements). No affiliate links in v1.
2. **AI crawlers**: GPTBot, Google-Extended, PerplexityBot, ClaudeBot, OAI-SearchBot allowed in `robots.txt`; `llms.txt` published.
3. **Pricing scope**: all major providers, including hyperscalers (AWS, Azure, GCP, OCI), GPU clouds (Lambda, RunPod, CoreWeave, Vast.ai, Together, Nebius, Crusoe, Paperspace, etc.) and **on-prem** (purchase cost: server SKU, amortization period, power/cooling, utilization, hosting; producing a cloud-vs-on-prem break-even). Prices stay static, dated and sourced per row.
4. **Hardware**: includes Blackwell (B200, GB200, B300) with FP4 support flags and consumer GPUs (RTX 3090/4090/5090) plus workstation cards (RTX 6000 Ada/Pro 6000) and Apple/AMD where verifiable. Consumer cards carry a "no NVLink, PCIe-only multi-GPU" flag.

Impact: adds `onprem.json` (server SKUs, power, amortization inputs) and TCO/break-even outputs to US3 (FR-008); Blackwell FP4 weight format added to FR-002.
