# Free Model Inventory (no credentials)

**Rule:** free models only. The OpenRouter $20 balance must remain untouched.
**Last verified:** 2026-08-26 (re-verify before relying on availability).

Gateway: `http://100.104.79.55:20128/v1` (Tailscale). API key is a placeholder held by the gateway — never store a real key here.

## Confirmed free OpenRouter models

| Model | Context |
|-------|---------|
| `nvidia/nemotron-3-ultra-550b-a55b:free` | 1M |
| `nvidia/nemotron-3.5-lightning:free` | 1M |
| `nvidia/nemotron-3-super-120b-a12b:free` | 1M |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | 256K |
| `google/gemma-4-31b-it:free` | 262K |
| `google/gemma-4-26b-a4b-it:free` | 262K |
| `minimax/minimax-m3:free` | 1M |
| `minimax/minimax-m2.7:free` | 204K |
| `poolside/laguna-s-2.1:free` | 1M |
| `poolside/laguna-xs-2.1:free` | 262K |
| `cohere/north-mini-code:free` | 256K |
| `z-ai/glm-5.2:free` | 1M |
| `liquid/lfm-2.5-2.6b:free` | 131K |
| `dots-studio/dots-3-note-preview:free` | 512K |

Also reported working via the gateway: `nvidia/nemotron-3-super-120b-a12b:free` (slow, reasoning).
Some free models require provider credentials configured inside OmniRoute (Google, z-ai, minimax, poolside, cohere, liquid).

## Excluded (broken / restricted)

* `thinkingmachines/inkling:free` — 403, restricted to agentic harnesses
* `thinkingmachines/inkling-small:free` — 403

## Auto aliases (route to free models)

`auto/best-free`, `auto/offline`, `auto/coding:free`, `auto/best-fast`, `auto/best-vision`, `auto/best-reasoning`

## Notes

* Old `:free` IDs (DeepSeek, Llama, Qwen, Mistral) are gone — 404.
* OpenCode Zen is out of credits; do not rely on it.
* `auto/best-coding` previously routed to a model returning empty choices — avoid until re-verified.
