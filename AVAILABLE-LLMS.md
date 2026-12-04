# Available LLMs — Complete API Access Guide

**Last Updated:** November 28, 2026  
**For:** All agents across MacBook Pro, Alienware LPT-AW1, Lenovo LPT

---

## Quick Reference — All APIs

| Provider | Base URL | API Key | Models | Status |
|----------|----------|---------|--------|--------|
| **VPS OmniRoute** | `http://100.104.79.55:20128/v1` | `[gateway key — service config only]` | 1,359 incl. 68 `nvidia/*` | ✅ Active |
| **OpenRouter** | via gateway only (`openrouter/…`) | `[held by the gateway]` | 830 | ✅ Active |
| **NVIDIA NIM** | via gateway only (`nvidia/…`) | `[held by the gateway]` | 68 | ✅ Active (free, $0) |
| **PolyStrata (Ryzen)** | via gateway only (`polystrata/…`) | `[held by the gateway]` | 1 | ✅ Active |

---

## 1. VPS OmniRoute Gateway (Primary)

**Location:** VPS at `100.104.79.55` (Tailscale) or `89.117.23.163` (Public)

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
**Auth Header:** `Authorization: Bearer [REDACTED-API-KEY]`  
**Note:** Model IDs use `openrouter/` prefix for OpenRouter models

### Test Command
```bash
curl -s http://100.104.79.55:20128/v1/models \
  -H "Authorization: Bearer [REDACTED-API-KEY]" | python3 -m json.tool
```

### Free Models (sorted by context size)

#### 2M Context
| Model ID | Name |
|----------|------|
| `auto/coding:free` | Auto / Coding (auto-selects best) |

#### 1M Context
| Model ID | Name |
|----------|------|
| `openrouter/thinkingmachines/inkling:free` | Thinking Machines Inkling |
| `openrouter/thinkingmachines/inkling-small:free` | Thinking Machines Inkling Small |
| `openrouter/minimax/minimax-m3:free` | MiniMax M3 |
| `openrouter/nvidia/nemotron-3.5-lightning:free` | Nemotron 3.5 Lightning |
| `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` | Nemotron 3 Ultra 550B |

#### 512K Context
| Model ID | Name |
|----------|------|
| `openrouter/dots-studio/dots-3-note-preview:free` | Dots 3 Note |

#### 262K Context
| Model ID | Name |
|----------|------|
| `openrouter/poolside/laguna-s-2.1:free` | Poolside Laguna S |
| `openrouter/poolside/laguna-xs-2.1:free` | Poolside Laguna XS |
| `openrouter/google/gemma-4-26b-a4b-it:free` | Gemma 4 26B |
| `openrouter/google/gemma-4-31b-it:free` | Gemma 4 31B |
| `openrouter/nvidia/nemotron-3-super-120b-a12b:free` | Nemotron 3 Super 120B |

#### 256K Context
| Model ID | Name |
|----------|------|
| `openrouter/cohere/north-mini-code:free` | Cohere North Mini Code |
| `openrouter/z-ai/glm-5.2:free` | GLM 5.2 |
| `openrouter/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | Nemotron 3 Nano Omni 30B |

#### 196K Context
| Model ID | Name |
|----------|------|
| `openrouter/minimax/minimax-m2.7:free` | MiniMax M2.7 |

#### 128K Context
| Model ID | Name |
|----------|------|
| `openrouter/nvidia/nemotron-3.5-content-safety:free` | Nemotron 3.5 Content Safety |

#### 65K Context
| Model ID | Name |
|----------|------|
| `openrouter/liquid/lfm-2.5-2.6b:free` | Liquid LFM 2.5 |

### Effort Tier Variants

Many free models support effort tiers (`-xhigh`, `-high`, `-medium`, `-low`, `-minimal`, `-none`):

| Base Model | Variants |
|------------|----------|
| `thinkingmachines/inkling:free` | xhigh, high, medium, low, minimal, none |
| `thinkingmachines/inkling-small:free` | xhigh, high, medium, low, minimal, none |
| `nvidia/nemotron-3-ultra-550b-a55b:free` | high, medium |
| `nvidia/nemotron-3-super-120b-a12b:free` | medium, low |
| `z-ai/glm-5.2:free` | xhigh, high |

### Paid Models (830 via OpenRouter)

Available through the gateway (uses OpenRouter credits):
- **Anthropic:** Claude Opus 4.6/4.7/4.8, Claude Sonnet 4.6
- **OpenAI:** GPT-5, GPT-5 Mini/Nano/Pro, GPT-5.1/5.2/5.3 Codex, O3/O4 Mini
- **Google:** Gemini 3 Flash, Gemini 3.1 Pro
- **DeepSeek:** V4 Flash

---

## 2. OpenRouter (Direct Access)

**Direct access to OpenRouter models without going through the VPS gateway**

```json
{
  "provider": {
    "openrouter": {
      "name": "OpenRouter (Direct)",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "https://openrouter.ai/api/v1",
        "apiKey": "sk-or-v1-...36d5"
      }
    }
  }
}
```

**API Key:** `sk-or-v1-...36d5` (see full key in encrypted vault)  
**Auth Header:** `Authorization: Bearer sk-or-v1-...36d5`  
**Balance:** $20 credit (free models only — no paid usage)

### Free Models (16 confirmed)

| Model ID | Context | Notes |
|----------|---------|-------|
| `nvidia/nemotron-3-ultra-550b-a55b:free` | 1M | Top tier reasoning |
| `nvidia/nemotron-3.5-lightning:free` | 1M | Fast |
| `nvidia/nemotron-3-super-120b-a12b:free` | 262K | Balanced |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | 256K | Lightweight |
| `google/gemma-4-31b-it:free` | 262K | Vision capable |
| `google/gemma-4-26b-a4b-it:free` | 262K | Fast |
| `minimax/minimax-m3:free` | 1M | Large context |
| `minimax/minimax-m2.7:free` | 204K | Balanced |
| `poolside/laguna-s-2.1:free` | 1M | Coding |
| `poolside/laguna-xs-2.1:free` | 262K | Fast coding |
| `cohere/north-mini-code:free` | 256K | Code focused |
| `z-ai/glm-5.2:free` | 1M | General |
| `liquid/lfm-2.5-2.6b:free` | 131K | Ultra fast |
| `dots-studio/dots-3-note-preview:free` | 512K | Note taking |

### Test Command
```bash
curl -s https://openrouter.ai/api/v1/models \
  -H "Authorization: Bearer sk-or-v1-...36d5" | python3 -m json.tool
```

---

## 3. NVIDIA NIM (Free Tier)

**Location:** NVIDIA DGX Cloud (hosted)

**Access:** reachable **only through the OmniRoute gateway** as `nvidia/<model>`. There is no
per-machine NVIDIA key — the gateway holds it in provider connection `nvidia-nim-omniroute-2026-12`.
Never put an `nvapi-…` key in any config, repo, or Drive file.

| Direct endpoint (gateway holds this) | `https://integrate.api.nvidia.com/v1` |
|---|---|
| Gateway model prefix | `nvidia/…` (e.g. `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b`) |
| Cost | **$0** — every NVIDIA model is priced 0 in the gateway |
| Limits | 40 req/min, 10,000 req/day |
| Note | Prototyping/testing only (no production use per NVIDIA terms) |

> 2026-12-04: the leaked `nvapi-…Y5E` key was deleted in the NVIDIA dashboard and replaced. The
> gateway model list was re-imported from NVIDIA's live `/models` (68 ids), which retired several
> stale entries (`meta/muse-glimmer-30b`, `openai/gpt-oss-20b`, `google/gemma-4-31b-it`).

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

### Test Command
```bash
# Through the gateway (the only supported path — no NVIDIA key on this machine)
curl -s http://100.104.79.55:20128/v1/chat/completions \
  -H "Authorization: Bearer $OMNIROUTE_KEY" -H 'Content-Type: application/json' \
  -d '{"model":"nvidia/nvidia/nemotron-3.5-lightning-30b-a3b",
       "messages":[{"role":"user","content":"Reply with exactly OK"}],"max_tokens":512}'
```

---

## 4. PolyStrata (Ryzen AI PC)

**Location:** Ryzen AI PC on Tailscale at `100.125.73.21` (port 8080)

```json
{
  "provider": {
    "polystrata": {
      "name": "PolyStrata (Ryzen AI PC)",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "http://100.125.73.21:8080/v1",
        "apiKey": "[REDACTED-API-KEY]"
      },
      "compatibility": {
        "reasoningField": "reasoning_content",
        "maxTokensField": "max_tokens"
      }
    }
  }
}
```

**API Key:** `[REDACTED-API-KEY]`  
**Auth Header:** `Authorization: Bearer [REDACTED-API-KEY]`  
**Note:** Uses `reasoning_content` field for reasoning output

### Models
| Model ID | Name | Context |
|----------|------|---------|
| `deepseek-v4-flash-ud-iq2_xxs` | DeepSeek V4 Flash (PolyStrata) | 32K |

### Test Command
```bash
curl -s http://100.125.73.21:8080/v1/models \
  -H "Authorization: Bearer [REDACTED-API-KEY]" | python3 -m json.tool
```

---

## 5. Ollama Local (MacBook Only)

**Location:** `http://localhost:11434/v1` (no API key needed)

```json
{
  "provider": {
    "ollama": {
      "name": "Ollama (local)",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "http://localhost:11434/v1"
      }
    }
  }
}
```

### Models
| Model ID | Name | Context | Modality |
|----------|------|---------|----------|
| `gemma4:12b` | Gemma 4 12B (vision) | 262K | text+image |
| `gemma4:26b` | Gemma 4 26B (vision) | 262K | text+image |
| `gpt-oss:20b` | GPT-OSS 20B (MoE) | 131K | text |
| `gpt-oss:120b` | GPT-OSS 120B (MoE) | 131K | text |
| `muse-glimmer:30b` | Muse Glimmer 30B (vision) | 131K | text+image |
| `orcarouter/Qwen3.8-27B-Uncensored:mlx-8bit` | Qwen 3.8 27B Uncensored | 262K | text+image |
| `qwen3-coder:30b-a3b-q4_K_M` | Qwen3 Coder 30B-A3B (MoE) | 262K | text |
| `qwen3.8:27b` | Qwen 3.8 27B (vision) | 262K | text+image |
| `GLM-OCR:latest` | GLM-OCR 0.9B (vision→markdown) | 131K | text+image |

### Test Command
```bash
curl -s http://localhost:11434/v1/models | python3 -m json.tool
```

---

## Setup for New Machines

When configuring OpenCode on a new machine, add all providers to `opencode.jsonc`:

```json
{
  "providers": {
    "vps-gateway": {
      "name": "VPS Gateway (OmniRoute)",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "http://100.104.79.55:20128/v1",
        "apiKey": "[REDACTED-API-KEY]"
      },
      "models": {
        "openrouter/nvidia/nemotron-3-ultra-550b-a55b:free": {
          "name": "Nemotron 3 Ultra 550B :free (1M ctx)"
        }
      }
    },
    "nvidia-nim": {
      "name": "NVIDIA NIM (Free)",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "https://integrate.api.nvidia.com/v1",
        "apiKey": "[REDACTED-API-KEY]"
      }
    },
    "polystrata": {
      "name": "PolyStrata (Ryzen AI PC)",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "http://100.125.73.21:8080/v1",
        "apiKey": "[REDACTED-API-KEY]"
      }
    }
  }
}
```

---

## Notes

- All free models are available with no additional cost
- The `auto/coding:free` model provides 2M context and auto-selects best coding model
- Effort tier variants (e.g., `:free-high`) control reasoning depth
- Ollama models run locally on the MacBook (no gateway needed)
- PolyStrata models run on the Ryzen AI PC (different machine)
- VPS OmniRoute routes through OpenRouter (free models only)
- NVIDIA NIM is prototyping only (no production per NVIDIA terms)
