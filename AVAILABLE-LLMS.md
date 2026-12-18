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
| **PolyStrata (jsfai)** | via gateway only (`ps/*`, `psab/*`) | `[held by the gateway]` | 2 | ✅ Active |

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
| `moonshotai/kimi-k3.1-pro` | Kimi K3.1 Pro (use `nvidia/moonshotai/kimi-k3.1-pro-high` or `-low`; bare `nvidia/kimi-k3.1-pro` 404s). Default model in Mac and VPS OpenCode since 2026-12-17 | 1M |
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

## 4. PolyStrata (jsfai-server)

**Location:** `100.125.73.21` on Tailscale. **Access:** through the VPS OmniRoute gateway only;
upstream keys stay in the jsfai run configs and OmniRoute's encrypted provider connections.

### Models registered in OmniRoute (2026-12-07)

| Gateway model ID | Name | GPU / upstream | Context |
|---|---|---|---|
| `ps/qwen4-35b-a3b-ud-q6_k_xl` | Qwen4-35B-A3B standard UD-Q6_K_XL | R9700 · `http://100.125.73.21:8080/v1` | 128K |
| `psab/qwen4-35b-a3b-abliterated-q6_k` | Qwen4-35B-A3B Abliterated Q6_K (SatelliteDown) | 8060S · `http://100.125.73.21:8082/v1` | 128K |

The old `ps/deepseek-v4-flash-ud-iq2_xxs` catalog entry was removed when the `ps` connection was
updated to standard Qwen4. DeepSeek's unit remains stopped on the host and is not currently routed.

PolyStrata uses `reasoning_content` for reasoning output and supports `max_tokens` and
`reasoning_effort` (`off`, `low`, `high`, `xhigh`). Both registrations returned `OK` in an
end-to-end gateway chat test after their live `/models` catalogs were imported.

### Test through OmniRoute

```bash
curl -s http://100.104.79.55:20128/v1/chat/completions \
  -H "Authorization: Bearer [GATEWAY-API-KEY]" \
  -H "Content-Type: application/json" \
  -d '{"model":"ps/qwen4-35b-a3b-ud-q6_k_xl","messages":[{"role":"user","content":"Reply with exactly OK"}],"max_tokens":64,"reasoning_effort":"off"}'
```

Use `psab/qwen4-35b-a3b-abliterated-q6_k` for the abliterated instance. Do not put the upstream
PolyStrata key on a workstation; each machine uses its own gateway key.

---

## 5. LM Studio on the MacBook (`mac/*`)

Ollama was removed from the MacBook on 2026-12-17. LM Studio's server replaces it on
`http://100.104.160.43:1234/v1` (OpenAI-compatible, no key). Use it through the gateway as `mac/*`.
It listens on the Tailscale address only, not on localhost or the LAN. The app is installed as
`Bionic.app`, which has no API token option. To restart the server with the same binding:
`~/.lmstudio/bin/lms server start --port 1234 --bind 100.104.160.43` (Tailscale must be up first).

### DeepSeek V4 Flash on the MacBook (`ds4/*`)
`ds4/deepseek-v4-flash`: antirez ds4-server on `http://100.104.160.43:8000/v1` (Tailscale only), DeepSeek V4
Flash 0731 Q2 (~81 GiB, `~/ds4/gguf`). It and Bionic share the Mac's memory, so only one runs at a
time: switch them on the ops AI page (ENGINES panel). When ds4 is off, `ds4/*` requests fail.

### Models
| Model ID (gateway) | Name | Context | Modality |
|----------|------|---------|----------|
| `mac/qwen/qwen3.8-27b` | Qwen 3.8 27B (MLX) | 262K | text+image |
| `mac/poolside/laguna-s-2.1` | Laguna S 2.1 (MoE, 66 GB) | 262K | text |
| `mac/nvidia/nemotron-3-nano-omni` | Nemotron 3 Nano Omni 30B-A3B | 262K | text+image |
| `mac/meta/muse-glimmer` | Muse Glimmer 28B | 131K | text+image |
| `mac/prism-ml/bonsai-27b` | Bonsai 27B (MLX) | 262K | text |
| `mac/google/gemma-4-12b-qat` | Gemma 4 12B QAT | 262K | text+image |

### Test Command
```bash
curl -s http://100.104.160.43:1234/v1/models | python3 -m json.tool
```

---

## Setup for New Machines

**Rule: agents talk to the OmniRoute gateway only.** Never configure a provider key or a
provider port on a workstation — every connection (NVIDIA NIM, OpenRouter, OpenCode Go,
PolyStrata, the Ollama and LM Studio boxes) lives behind the gateway. A machine that can reach the gateway can
see **all 1,437 models across 20 provider prefixes** with one key.

### What a new machine needs

| # | Thing | Why |
|---|---|---|
| 1 | **Tailscale** signed in to `jforsyth32@` | the gateway is only reachable on the tailnet (UFW allows `20128/tcp` from `100.64.0.0/10`) |
| 2 | **`agent-hub`** repo cloned | source of truth for instructions: `AGENTS.md`, `AVAILABLE-LLMS.md`, `_hub/*` |
| 3 | **`~/.config/opencode/opencode.jsonc`** | one `vps-gateway` provider block — see below |
| 4 | **Its own gateway key** | create a key named after the machine in OmniRoute (dashboard → API Keys) so usage is isolated and one machine can be revoked without touching the rest |
| 5 | *(optional)* SSH key enrolled | only if the agent must touch the VPS or `jsfai-server` — see `_hub/SSH-KEYS.md` |

### `opencode.jsonc`

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "vps-gateway": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "VPS OmniRoute Gateway",
      "options": {
        "baseURL": "http://100.104.79.55:20128/v1",
        "apiKey": "<this machine's gateway key, from OmniRoute dashboard>"
      },
      "models": {
        "auto/best-free":      { "name": "Best Free (auto)" },
        "auto/offline":        { "name": "Offline (local-first)" },
        "auto/coding:free":    { "name": "Coding (free auto)" }
      }
    }
  },
  "model": "vps-gateway/auto/coding:free"
}
```

Add named entries under `models` only for the ids you want in a picker — the gateway already
serves every id over `/v1/models`, so nothing is lost by listing a few.

**Do not** add `nvidia-nim`, `polystrata`, `openrouter` or any other provider directly. That was
the old guidance and it put provider keys on workstations; those keys now live only in the
gateway. See `SECURITY.md`.

### Verify it works

```bash
# model catalog (should list 1,400+ ids)
curl -s -H "Authorization: Bearer $KEY" http://100.104.79.55:20128/v1/models | head -c 200

# a real chat round-trip
curl -s http://100.104.79.55:20128/v1/chat/completions \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"model":"auto/coding:free","messages":[{"role":"user","content":"Say OK"}]}'
```

### Where the connections actually live

The gateway holds them all — the workstation never sees a provider key:

| Prefix | Backed by | Where it runs |
|---|---|---|
| `openrouter/*` | OpenRouter | gateway connection |
| `opencode-go/*` | OpenCode Go plan | gateway connection (`omniroute` service account key) |
| `opencode-zen/*` | OpenCode Zen | gateway connection |
| `nvidia/*` | NVIDIA NIM | gateway connection |
| `ps/*`, `ryz/*` | PolyStrata / Ollama | `jsfai-server` (`100.125.73.21`) |
| `mac/*` | LM Studio | MacBook Pro (`100.104.160.43:1234`) |
| `lms/*`, `lmse/*` | LM Studio | this laptop |
| `auto/*` | OmniRoute free-only routers | gateway |

Fleet status (which box is up, load, updates) is at <https://ops.jsfvps.com> or
<http://100.104.79.55:8088> over the tailnet. See `_hub/OPS.md`.

---

## Notes

- All free models are available with no additional cost
- The `auto/coding:free` model provides 2M context and auto-selects best coding model
- Effort tier variants (e.g., `:free-high`) control reasoning depth
- `mac/*` models run in LM Studio on the MacBook (M4 Max, 128 GB)
- PolyStrata models run on the Ryzen AI PC (different machine)
- VPS OmniRoute routes through OpenRouter (free models only)
- NVIDIA NIM is prototyping only (no production per NVIDIA terms)
