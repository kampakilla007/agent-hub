# Available LLMs — OmniRoute Gateway (VPS)

**Last Updated:** November 28, 2026  
**Gateway:** `http://100.104.79.55:20128/v1`  
**Total Models:** 1,379  
**Free Models:** 36

---

## How to Connect

```json
{
  "provider": {
    "vps-gateway": {
      "name": "VPS Gateway (OmniRoute)",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "http://100.104.79.55:20128/v1",
        "apiKey": "[REDACTED-API-KEY]"
      }
    }
  }
}
```

**API Key:** `[REDACTED-API-KEY]`  
**Note:** Model IDs use `openrouter/` prefix when calling the gateway.

---

## FREE Models (sorted by context size)

### 2M Context
| Model ID | Name | Context |
|----------|------|---------|
| `auto/coding:free` | Auto / Coding | 2,000,000 |

### 1M Context
| Model ID | Name | Context |
|----------|------|---------|
| `openrouter/thinkingmachines/inkling:free` | Thinking Machines Inkling | 1,048,576 |
| `openrouter/thinkingmachines/inkling-small:free` | Thinking Machines Inkling Small | 1,048,576 |
| `openrouter/minimax/minimax-m3:free` | MiniMax M3 | 1,048,576 |
| `openrouter/nvidia/nemotron-3.5-lightning:free` | Nemotron 3.5 Lightning | 1,000,000 |
| `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` | Nemotron 3 Ultra 550B | 1,000,000 |

### 512K Context
| Model ID | Name | Context |
|----------|------|---------|
| `openrouter/dots-studio/dots-3-note-preview:free` | Dots 3 Note | 512,000 |

### 262K Context
| Model ID | Name | Context |
|----------|------|---------|
| `openrouter/poolside/laguna-s-2.1:free` | Poolside Laguna S | 262,144 |
| `openrouter/poolside/laguna-xs-2.1:free` | Poolside Laguna XS | 262,144 |
| `openrouter/google/gemma-4-26b-a4b-it:free` | Gemma 4 26B | 262,144 |
| `openrouter/google/gemma-4-31b-it:free` | Gemma 4 31B | 262,144 |
| `openrouter/nvidia/nemotron-3-super-120b-a12b:free` | Nemotron 3 Super 120B | 262,144 |

### 256K Context
| Model ID | Name | Context |
|----------|------|---------|
| `openrouter/cohere/north-mini-code:free` | Cohere North Mini Code | 256,000 |
| `openrouter/z-ai/glm-5.2:free` | GLM 5.2 | 256,000 |
| `openrouter/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | Nemotron 3 Nano Omni 30B | 256,000 |

### 196K Context
| Model ID | Name | Context |
|----------|------|---------|
| `openrouter/minimax/minimax-m2.7:free` | MiniMax M2.7 | 196,608 |

### 128K Context
| Model ID | Name | Context |
|----------|------|---------|
| `openrouter/nvidia/nemotron-3.5-content-safety:free` | Nemotron 3.5 Content Safety | 128,000 |

### 65K Context
| Model ID | Name | Context |
|----------|------|---------|
| `openrouter/liquid/lfm-2.5-2.6b:free` | Liquid LFM 2.5 | 65,536 |

---

## Effort Tier Variants

Many free models support effort tiers (`-xhigh`, `-high`, `-medium`, `-low`, `-minimal`, `-none`):

| Base Model | Variants Available |
|------------|-------------------|
| `thinkingmachines/inkling:free` | xhigh, high, medium, low, minimal, none |
| `thinkingmachines/inkling-small:free` | xhigh, high, medium, low, minimal, none |
| `nvidia/nemotron-3-ultra-550b-a55b:free` | high, medium |
| `nvidia/nemotron-3-super-120b-a12b:free` | medium, low |
| `z-ai/glm-5.2:free` | xhigh, high |

---

## Paid Model Providers (830 models via OpenRouter)

Access to all OpenRouter models through the gateway (uses OpenRouter credits):

- **Anthropic:** Claude Opus 4.6/4.7/4.8, Claude Sonnet 4.6
- **OpenAI:** GPT-5, GPT-5 Mini, GPT-5 Nano, GPT-5 Pro, GPT-5.1, GPT-5.2, GPT-5.3 Codex, O3/O4 Mini
- **Google:** Gemini 3 Flash, Gemini 3.1 Pro
- **DeepSeek:** V4 Flash

---

## NVIDIA NIM (Free)

Available at `https://integrate.api.nvidia.com/v1` (no gateway needed):

**API Key:** `[REDACTED-API-KEY]`  
**Limits:** 40 req/min, 10,000 req/day  
**Note:** Prototyping/testing only (no production use per NVIDIA terms)

### Text/Reasoning Models
| Model ID | Name | Context |
|----------|------|---------|
| `nvidia/nemotron-3-ultra-550b-a55b` | Nemotron 3 Ultra 550B | 1M |
| `nvidia/nemotron-3.5-lightning-30b-a3b` | Nemotron 3.5 Lightning (fast) | - |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | Nemotron 3 Nano Omni (reasoning) | - |
| `nvidia/nemotron-3.5-bolt-e4b` | Nemotron 3.5 Bolt (fast) | - |
| `google/gemma-3-12b-it` | Gemma 3 12B | - |
| `z-ai/glm-5.3-flash` | GLM 5.3 Flash | 1M |
| `stepfun-ai/step-5-preview` | Step 5 Preview | 1M |
| `minimaxai/minimax-m3.1-flash` | MiniMax M3.1 Flash | - |
| `moonshotai/kimi-k3.1-pro` | Kimi K3.1 Pro | - |
| `mistralai/mistral-large-4-1t-a52b` | Mistral Large 4 (1T MoE) | - |
| `poolside/laguna-xs-2.1` | Poolside Laguna XS | - |

### Vision Models
| Model ID | Name |
|----------|------|
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | Nemotron 3.5 Super VL 120B |

### Embedding/Specialty Models
| Model ID | Name |
|----------|------|
| `nvidia/nemotron-3.5-embed-1b` | Nemotron 3.5 Embed 1B |
| `nvidia/nemotron-3.5-embed-8b` | Nemotron 3.5 Embed 8B |
| `nvidia/ising-calibration-1.5-31b` | iSING Calibration |
| `bigcode/starcoder2-15b` | StarCoder2 15B |
| `nvidia/riva-translate-4b-instruct-v2` | Riva Translate |

---

## Ollama Local Models (MacBook)

Available at `http://localhost:11434/v1`:

| Model | Name | Context | Modality |
|-------|------|---------|----------|
| `gemma4:12b` | Gemma 4 12B (vision) | 262K | text+image |
| `gemma4:26b` | Gemma 4 26B (vision) | 262K | text+image |
| `gpt-oss:20b` | GPT-OSS 20B (MoE) | 131K | text |
| `gpt-oss:120b` | GPT-OSS 120B (MoE) | 131K | text |
| `muse-glimmer:30b` | Muse Glimmer 30B (vision) | 131K | text+image |
| `orcarouter/Qwen3.8-27B-Uncensored:mlx-8bit` | Qwen 3.8 27B Uncensored | 262K | text+image |
| `qwen3-coder:30b-a3b-q4_K_M` | Qwen3 Coder 30B-A3B (MoE) | 262K | text |
| `qwen3.8:27b` | Qwen 3.8 27B (vision) | 262K | text+image |
| `GLM-OCR:latest` | GLM-OCR 0.9B (vision→markdown) | 131K | text+image |

---

## PolyStrata (Ryzen AI PC)

Available at `http://100.125.73.21:8080/v1`:

| Model | Name | Context |
|-------|------|---------|
| `deepseek-v4-flash-ud-iq2_xxs` | DeepSeek V4 Flash (PolyStrata) | 32K |

---

## Quick Start Commands

### Test Gateway
```bash
curl -s http://100.104.79.55:20128/v1/models \
  -H "Authorization: Bearer [REDACTED-API-KEY]" | python3 -m json.tool
```

### List Free Models Only
```bash
curl -s http://100.104.79.55:20128/v1/models \
  -H "Authorization: Bearer [REDACTED-API-KEY]" | \
  python3 -c "import json,sys; [print(m['id']) for m in json.load(sys.stdin)['data'] if ':free' in m.get('id','')]"
```

---

## For Other Agents

When configuring OpenCode on a new machine, use:

1. **Provider:** `@opencode/ai/providers/openai-compatible`
2. **Base URL:** `http://100.104.79.55:20128/v1`
3. **API Key:** `[REDACTED-API-KEY]`
4. **Model IDs:** Must include `openrouter/` prefix for OpenRouter models
5. **Recommended default:** `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` (1M context, free)

---

## Notes

- All free models are available with no additional cost
- The `auto/coding:free` model provides 2M context and auto-selects best coding model
- Effort tier variants (e.g., `:free-high`) control reasoning depth
- Ollama models run locally on the MacBook (no gateway needed)
- PolyStrata models run on the Ryzen AI PC (different machine)
