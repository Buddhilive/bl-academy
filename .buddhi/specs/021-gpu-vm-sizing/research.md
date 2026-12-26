# Research: AI Inference VM & GPU Sizing Formulas

**Feature**: `021-gpu-vm-sizing` | **Date**: 2026-11-29

This document records the verified calculation factors, formulas, and hardware specifications that underpin `/tools/gpu-calculator`, correcting initial assumptions in `supabase.md`.

## 1. Key Corrections to Initial PRD

1. **Explicit `head_dim` (`D_head`)**: Models such as Qwen3, Gemma 2/3, and certain Llama variants decouple `head_dim` from `H / N_h` (for example, Gemma 2 9B has `H = 3584`, `N_h = 16`, `head_dim = 256` instead of `224`). The engine stores `head_dim` explicitly per model preset and falls back to `H / N_h` only for custom models when `head_dim` is omitted.
2. **Prefix Cache Accounting**: Prefix caching eliminates redundant KV storage for shared prompt prefixes (`T_shared = R_prefix * T_in`), stored once across the batch rather than per sequence. Output tokens (`T_out`) are never prefix-cached. Total KV tokens = `T_shared + B * (T_in * (1 - R_prefix) + T_out)`, bounded by `B * T_max`.
3. **Paged vs Static KV Allocation**: PagedAttention engines (vLLM, SGLang, TensorRT-LLM, TGI) allocate KV blocks of `block_size` (typically 16 tokens), keeping internal fragmentation below 4% (`F_frag = 1.04`). Static engines (llama.cpp / Ollama) pre-allocate `T_max * B` slots upfront.
4. **Utilization Cap (`--gpu-memory-utilization`)**: In vLLM/SGLang, `U_target` (default `0.90`) caps the PyTorch/engine allocation pool (`Weights + KV Pool + Activation Peak + CUDA Graphs`). Driver CUDA context (~0.5–1.0 GiB) and NCCL communication buffers (when `TP > 1`) sit outside the PyTorch pool. Thus `VRAM_needed = (W + KV + Act + Graph) / U_target + CUDA_ctx + NCCL_buf`.
5. **Activation Peak & CUDA Graphs**: vLLM runs startup memory profiling at `max_num_batched_tokens` (default 2048–8192). Activation peak scales with `max_num_batched_tokens * H * c_act * 2 bytes` (floored at 1.0 GiB). CUDA graphs add ~1.0–2.5 GiB depending on batch capture sizes.
6. **Batched Decode Bandwidth Model**: Single-stream decode is bounded by `BW / W_bytes`, but under continuous batching (`B > 1`), weights are read once per step while KV cache is read for all `B` active sequences: `t_step = (W_read + B * KV_avg_read) / (TP * BW * eta_bw)`, where `eta_bw` ≈ 0.70 accounts for HBM controller and kernel overhead.
7. **Mixture-of-Experts (MoE) Weight Reads**: All experts must reside in VRAM (`P_total`), while bytes read per decode step depend on batch expert coverage: `W_read = W_dense + W_experts * (1 - (1 - k / E)^B)`. At `B = 1`, `W_read` reduces to `P_active`.
8. **Prefill Compute (TTFT) with MFU**: `TTFT = (2 * P_active * T_new + 4 * L * H * T_new * T_ctx / 2) / (N_gpu * FLOPS * MFU_prefill)`, where `T_new = T_in * (1 - R_prefix)`, `MFU_prefill` ≈ 0.45, and `FLOPS` uses **dense (non-sparse)** Tensor Core ratings at the active compute precision.
9. **Tensor Parallelism (TP) & KV Head Replication**: Candidate `TP` in `{1, 2, 4, 8}` must satisfy `N_h % TP == 0`. When `TP > N_kv`, KV heads are replicated across TP ranks (`N_kv_eff = max(N_kv, TP)`), increasing total KV VRAM.
10. **Host System RAM Heuristic**: Safetensors weights are memory-mapped (`mmap`) during loading. Minimum host RAM is `max(32 GiB, 1.25 * disk_weights + 16 GiB)`, plus offloaded weights + 20% buffer for `llama.cpp` CPU offload.
11. **GiB vs Decimal GB**: Memory sizes use binary GiB (`1024^3` bytes) internally. GPU datasheets list GiB-equivalent capacity with ~94–97% usable after ECC/driver reservations.
12. **Quantization Effective Bits/Weight**: Account for group scales and unquantized `embed_tokens`/`lm_head` layers: FP32 = 32 bpw, BF16/FP16 = 16 bpw, FP8/INT8 = 8.2 bpw, INT4 AWQ/GPTQ (g128) = 4.5 bpw, NVFP4 = 4.25 bpw, GGUF Q8_0 = 8.5 bpw, Q5_K_M = 5.69 bpw, Q4_K_M = 4.85 bpw.
13. **Multi-Head Latent Attention (MLA) & Sliding Window**: DeepSeek-V2/V3/R1 cache compressed latent + decoupled RoPE vectors: `L * (kv_lora_rank + qk_rope_head_dim) * B_kv` (DeepSeek-V3: `61 * (512 + 64) = 35,136` elements/token = `68.625 KiB` at BF16). Hybrid sliding-window models (Gemma 2/3) cap local-layer KV at `min(ctx, sliding_window)`.
14. **Hardware Precision Capabilities**: NVIDIA Ampere (A100) lacks native FP8 Tensor Cores; FP8 reduces VRAM but does not double compute TFLOPS. Native FP4 (NVFP4) requires Blackwell (B200/GB200/B300/RTX 5090).
15. **Dense vs Sparse Datasheets**: Marketing 2:4 structured sparsity numbers (2x) are excluded; all GPU FLOPS in `gpus.json` are dense Tensor Core TFLOPS.

## 2. Primary Sources

- NVIDIA Hopper H100 / H200 / Blackwell B200 / Ada L40S & L4 / Ampere A100 Architecture Datasheets
- AMD Instinct MI300X Datasheet (CDNA 3, 192 GB HBM3, 5.3 TB/s, 1,307 dense FP16/FP8 TFLOPS)
- vLLM Documentation: Memory Profiling, `gpu-memory-utilization`, PagedAttention, and MLA Support
- DeepSeek-V3 Technical Report (`kv_lora_rank = 512`, `qk_rope_head_dim = 64`, 61 layers)
- Hugging Face `config.json` specifications for Llama 3.1/3.3, Qwen 2.5/3, Mixtral, Mistral, Gemma 2/3
