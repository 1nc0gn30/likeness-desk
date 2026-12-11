<div align="center">
  <img src="assets/hero-banner.svg" alt="Likeness Desk — Local GPU Voice Cloning & Lip-Sync Workstation" width="100%" />
</div>

<div align="center">

# Likeness Desk

Local voice-cloning and lip-sync workstation on loopback `127.0.0.1:9395`.

[![License](https://img.shields.io/badge/License-MIT-7A5600?style=flat-square)](LICENSE)
[![Version](https://img.shields.io/badge/Version-2.7.0-0F766E?style=flat-square)](package.json)
[![Loopback](https://img.shields.io/badge/Loopback-127.0.0.1%3A9395-101828?style=flat-square)](#architecture--endpoints)
[![Tests](https://img.shields.io/badge/Tests-pytest%20lazy__gpu-334155?style=flat-square)](#testing--verification)

| Coordinator | Voice worker | Face worker | MCP tools |
| :---: | :---: | :---: | :---: |
| `127.0.0.1:9395` (`server.js`) | `127.0.0.1:9396` (`engine/voice_worker.py`) | `127.0.0.1:9397` (`engine/face_worker.py`) | 4 stdio tools (`bin/likeness-desk-mcp`) |

</div>

## What It Does

**Likeness Desk** runs a local audio-visual video-double pipeline on your own hardware. Voice samples, portraits, and motion takes stay in gitignored `./data/` (configurable via `LIKENESS_DATA_DIR`) and are not uploaded to third-party servers. A Node.js loopback coordinator (`server.js` on `127.0.0.1:9395`) manages two local Python workers:

- **Voice worker** (`engine/voice_worker.py`, `:9396`): conditions on a 6–40 second reference clip (`24 kHz` mono WAV, normalized via `ffmpeg`) using local Chatterbox Turbo TTS on CPU.
- **Face worker** (`engine/face_worker.py`, `:9397`): renders lip-synced MP4 frames over a still portrait or moving take using local Wav2Lip weights (`models/wav2lip_gan.pth`) with SHA-256 checkpoint verification and normalized mouth ROI bounds (`x+w <= 1`, `y+h <= 1`).
- **Workstation UI** (`public/`, served on `:9395`): dual-theme interface with `?embed=1&theme=light|dark` and `postMessage` theme sync for Zoth Studio v2 (`127.0.0.1:3000`).

Voice cloning and Wav2Lip rendering run locally. Optional conversational replies (`POST /api/chat`, via `LIKENESS_CHAT_MODEL`) contact `api.x.ai` only when `XAI_API_KEY` is set in the host environment. The optional browser `Listen` button uses the browser `SpeechRecognition` API only when invoked.

## 30-Second Quickstart

```bash
git clone https://github.com/1nc0gn30/likeness-desk.git
cd likeness-desk
LIKENESS_LAZY_GPU=1 node server.js   # preview mode, no CUDA warm-up
# open http://127.0.0.1:9395
```

```bash
node server.js --port 9395           # full CPU voice + CUDA lip-sync workers
LIKENESS_LAZY_GPU=1 python3 -m pytest -v   # test suite (isolated temp dirs)
```

## Architecture & Endpoints

```mermaid
flowchart LR
    UI[Workstation UI<br/>127.0.0.1:9395] --> C[server.js<br/>coordinator :9395]
    C --> V[voice_worker.py<br/>Chatterbox CPU :9396]
    C --> F[face_worker.py<br/>Wav2Lip CUDA :9397]
    CLI[bin/likeness-desk CLI/TUI] --> C
    MCP[bin/likeness-desk-mcp<br/>stdio JSON-RPC 2.0] --> C
    C -.->|optional XAI_API_KEY| XAI[api.x.ai /api/chat]
```

| Component | Binding | Purpose |
| :--- | :--- | :--- |
| Coordinator (`server.js`) | `http://127.0.0.1:9395` | Serves UI, enforces loopback `Host` and exact-port `Origin` checks, manages worker lifecycle |
| Voice worker (`engine/voice_worker.py`) | `http://127.0.0.1:9396` | Voice conditioning and `audio/wav` synthesis on CPU |
| Face worker (`engine/face_worker.py`) | `http://127.0.0.1:9397` | Lip-synced `video/mp4` render on CUDA GPU |
| MCP server (`bin/likeness-desk-mcp`) | `stdio` (JSON-RPC 2.0) | 4 tools: `likeness_status`, `likeness_mouth_roi`, `likeness_speak`, `likeness_diagnostics` |

### Core HTTP routes (`127.0.0.1:9395`)

| Method | Route | Behavior |
| :--- | :--- | :--- |
| `GET`/`HEAD` | `/health`, `/api/health` | Liveness: `status`, `service`, `version` (`2.7.0`), `mode` (`lazy_gpu`/`active`) |
| `GET`/`HEAD` | `/api/status` | Voice model state, portrait/motion availability, mouth ROI, GPU name, chat state |
| `GET` | `/api/portrait` | Stored JPEG portrait (`face/portrait.jpg`) |
| `POST` | `/api/voice` | Normalize upload via `ffmpeg` (24 kHz mono, 6–40 s) and train voice conditioning |
| `POST` | `/api/face` | Store JPEG/PNG portrait to `LIKENESS_DATA_DIR/face/portrait.jpg` |
| `POST` | `/api/idle`, `/api/motion` | Validate WebM EBML magic (`0x1A 0x45 0xDF 0xA3`) and save local clips |
| `POST` | `/api/mouth` | Validate and persist normalized `[x, y, w, h]` ROI (`0 <= x,y <= 1`, `w >= 0.04`, `h >= 0.03`, `x+w <= 1`, `y+h <= 1`) |
| `POST` | `/api/speak` | WAV (`audio/wav`) or JSON metadata: `lazy_preview`/`synthesized: false` under `LIKENESS_LAZY_GPU=1`, `synthesized`/`synthesized: true` when workers are active |
| `POST` | `/api/face/render` | Render lip-synced `video/mp4` from input WAV bytes (400 on empty input) |
| `POST` | `/api/chat` | 400 without `XAI_API_KEY`; forwards to `api.x.ai` only when set |

Security defaults: loopback bind (`127.0.0.1`), non-loopback `Host` rejected (`403`), CORS limited to `:9395` and Studio `:3000`, `X-Frame-Options` / `X-Content-Type-Options` / `Referrer-Policy` / loopback `Content-Security-Policy` headers, `413` on oversized payloads, `400` on malformed JSON, `404` on path traversal. Workers terminate on `SIGINT`/`SIGTERM`/`exit`.

## CLI & TUI

| Command | Behavior |
| :--- | :--- |
| `likeness-desk --help` | Print usage |
| `likeness-desk --version` | Print `2.7.0` |
| `likeness-desk --status` | Live installation and daemon status |
| `likeness-desk --json` | Deterministic JSON telemetry (paths redacted to `~`) |
| `likeness-desk --ui` | Print `http://127.0.0.1:<port>` |
| `likeness-desk serve --port 9395 --lazy-gpu` | Run coordinator on loopback |
| `likeness-desk status [--json] [--port N]` | GPU, voice model, and face pipeline status |
| `likeness-desk health [--json] [--port N]` | Query `/health` liveness |
| `likeness-desk speak "TEXT" [--port N]` | `POST /api/speak` on the local daemon (nonzero exit when offline) |
| `likeness-desk mcp` | Launch stdio JSON-RPC 2.0 MCP server (4 tools) |
| `likeness-desk-tui --status [--port N]` | One-line status (`ONLINE`, version) |
| `likeness-desk-tui --json [--port N]` | Daemon status JSON (no synthetic metrics, paths redacted) |
| `npm start` / `npm run start:lazy` / `npm run mcp` | `node server.js` / `LIKENESS_LAZY_GPU=1 node server.js` / `node bin/likeness-desk-mcp` |

<details>
<summary>Repository tree</summary>

```
likeness-desk/
├── server.js                 # loopback coordinator (127.0.0.1:9395)
├── engine/
│   ├── voice_worker.py       # Chatterbox Turbo CPU worker (:9396)
│   └── face_worker.py        # Wav2Lip CUDA worker (:9397)
├── bin/
│   ├── likeness-desk         # CLI + launcher
│   ├── likeness-desk-tui     # status TUI
│   └── likeness-desk-mcp     # MCP stdio server (4 tools)
├── public/
│   ├── index.html  app.js  style.css
│   ├── transcript_export.js
│   ├── llms.txt  robots.txt  sitemap.xml
│   ├── og-image.png  icon.png
│   └── .well-known/mcp.json
├── electron/main.cjs         # desktop shell
├── assets/hero-banner.svg
├── tests/
│   ├── test_likeness_desk.py
│   └── test_transcript_export.mjs
├── likeness-desk.desktop
├── netlify.toml
└── package.json
```

</details>

## Testing & Verification

Tests run against isolated temp dirs (`LIKENESS_DATA_DIR` / `LIKENESS_PUBLIC_DIR`) with synthetic fixtures, so `./data/` is never touched:

```bash
LIKENESS_LAZY_GPU=1 python3 -m pytest -v
```

Coverage: packaging hygiene, `/health` version (`2.7.0`) and `lazy_gpu` mode, `HEAD` empty-body routes, security headers, `Host`/`Origin` `403` cases, Studio `:3000` CORS, `413`/`400`/`404` handling, static MIME types, `/api/status` fields, portrait JPEG bytes, mouth ROI bounds, WebM EBML magic, lazy-preview `/api/speak` (JSON + WAV), `/api/face/render` MP4, gated `/api/chat`, CLI/TUI output and redaction, MCP `initialize`/`tools/list`/`tools/call`, `SIGTERM` exit `0`.

## License & Attribution

Licensed under the [MIT License](LICENSE). Free and open-access software with no paywalls, login gates, or telemetry.

Optional voluntary support:
- **Stripe**: [Buy Us a Coffee](https://buy.stripe.com/3cIfZg27PdKo2D64Ocfw40X)
- **Solana**: `GG2eQbVh8ut1BK6j1A2tz7pSySdLpD38BgyEhGcxdXoK`

Engineered by **Neal Frazier Tech** ([@1nc0gn30](https://github.com/1nc0gn30)) • **NullAI Platform** ([https://nullai.tech](https://nullai.tech)) • Repo: [1nc0gn30/likeness-desk](https://github.com/1nc0gn30/likeness-desk) • Studio: [zoth.nullai.tech/tools/likeness-desk](https://zoth.nullai.tech/tools/likeness-desk)
