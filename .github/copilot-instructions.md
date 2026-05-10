# Copilot Instructions for clippy_voice

This file onboards Copilot cloud agents to the `dayour/clippy_voice` repository so they can work efficiently from their first session.

## Project Overview

**clippy_voice** is a cross-platform desktop speech-to-text application (fork of [cjpais/Handy](https://github.com/cjpais/Handy)) built with:
- **Backend**: Rust + Tauri 2.x (audio capture, VAD, Whisper inference, system integration)
- **Frontend**: React + TypeScript + Tailwind CSS (settings UI, onboarding, overlay)
- **Package manager**: Bun (not npm/yarn)

The app records audio via a configurable keyboard shortcut, runs it through Silero VAD and Whisper/Parakeet models locally, then pastes transcribed text to the focused window — all offline.

---

## Repository Layout

```
clippy_voice/
├── src/                       # React/TypeScript frontend
│   ├── App.tsx                # Root component (onboarding flow)
│   ├── bindings.ts            # Auto-generated Tauri type bindings (tauri-specta)
│   ├── components/            # UI components (settings, model-selector, onboarding, overlay, ...)
│   ├── hooks/useSettings.ts   # Main settings hook
│   ├── stores/settingsStore.ts# Zustand store
│   ├── i18n/                  # Internationalization (i18next)
│   │   └── locales/en/translation.json  # English strings (source of truth)
│   └── lib/types.ts           # Shared TypeScript types
├── src-tauri/                 # Rust backend
│   ├── src/
│   │   ├── lib.rs             # Tauri setup, manager init, app entry point
│   │   ├── main.rs            # Binary entry (CLI parsing)
│   │   ├── cli.rs             # CLI flag definitions (clap)
│   │   ├── settings.rs        # Settings management
│   │   ├── shortcut.rs        # Global keyboard shortcuts
│   │   ├── overlay.rs         # Recording overlay window (platform-specific)
│   │   ├── signal_handle.rs   # send_transcription_input() shared logic
│   │   ├── utils.rs           # Platform helpers
│   │   ├── managers/          # Core business logic
│   │   │   ├── audio.rs       # Audio device management & recording
│   │   │   ├── model.rs       # Model download & management
│   │   │   ├── transcription.rs # Speech-to-text pipeline
│   │   │   └── history.rs     # Transcription history (SQLite)
│   │   ├── audio_toolkit/     # Low-level audio processing
│   │   │   ├── audio/         # Device enumeration, recording, resampling
│   │   │   └── vad/           # Voice Activity Detection (Silero VAD)
│   │   └── commands/          # Tauri command handlers (frontend ↔ backend)
│   ├── Cargo.toml             # Rust dependencies
│   ├── tauri.conf.json        # Tauri configuration (productName, identifier, updater)
│   └── resources/             # Bundled resources (VAD model, sounds)
├── .github/
│   ├── copilot-instructions.md  # This file
│   ├── workflows/             # CI/CD (build, release, lint, test)
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── ISSUE_TEMPLATE/
├── AGENTS.md                  # Full architecture reference for AI agents
├── CLAUDE.md                  # Quick-reference dev commands & code style
├── CRUSH.md                   # Minimal dev cheat sheet
├── README.md                  # User-facing documentation
├── CONTRIBUTING.md            # Contribution guidelines
├── BUILD.md                   # Platform-specific build instructions
├── package.json               # Frontend scripts (bun)
└── tests/                     # Playwright end-to-end tests
```

---

## Essential Commands

**Always run these before making code changes:**

```bash
# Install frontend dependencies
bun install

# Lint frontend (ESLint)
bun run lint

# Auto-fix lint issues
bun run lint:fix

# Format everything (Prettier + cargo fmt)
bun run format

# Check formatting without changes
bun run format:check

# Type-check TypeScript
bunx tsc --noEmit
```

**Development:**

```bash
# Full app dev mode (requires Rust + platform deps)
bun run tauri dev
# macOS cmake fix:
CMAKE_POLICY_VERSION_MINIMUM=3.5 bun run tauri dev

# Frontend only (Vite)
bun run dev

# Production build
bun run tauri build
```

**Required model file** (must be present before `tauri dev`):

```bash
mkdir -p src-tauri/resources/models
curl -o src-tauri/resources/models/silero_vad_v4.onnx https://blob.handy.computer/silero_vad_v4.onnx
```

---

## Key Architecture Patterns

### Manager Pattern (Rust)

Core functionality is split into managers, initialized at startup and held in Tauri state:
- `AudioManager` — device enumeration, recording, level monitoring
- `ModelManager` — model discovery, download, selection
- `TranscriptionManager` — VAD + Whisper/Parakeet pipeline
- `HistoryManager` — SQLite-backed transcription history

### Command-Event Architecture

- **Frontend → Backend**: Tauri commands (defined in `src-tauri/src/commands/`)
- **Backend → Frontend**: Tauri events (emitted from managers)
- Type bindings are auto-generated via `tauri-specta` into `src/bindings.ts` — do not edit `bindings.ts` by hand

### Settings Flow

```
Zustand (settingsStore.ts) → Tauri Command → Rust State → tauri-plugin-store (persistent JSON)
```

Settings are runtime-only when passed via CLI flags (they do NOT persist).

### Single Instance

The app uses `tauri_plugin_single_instance`. Remote-control flags (`--toggle-transcription`, `--cancel`, etc.) work by launching a second instance that forwards args to the running instance, then exits. The shared logic lives in `signal_handle.rs`.

---

## Internationalization (i18n)

**All user-facing strings in JSX must use i18next.** ESLint will fail on hardcoded strings.

- Source file: `src/i18n/locales/en/translation.json`
- Usage in components: `const { t } = useTranslation(); t('key.path')`
- Adding text: Add key to `en/translation.json` first, then use `t()` in the component

---

## Code Style Quick Reference

**Rust:**
- `cargo fmt` for formatting, `cargo clippy` for lints — both must pass
- Avoid `unwrap()` in production paths; use `?` with `anyhow` context
- Use `Arc<Mutex<T>>` for shared manager state
- Log levels: `debug!` for verbose, `info!` for milestones, `error!` for failures

**TypeScript/React:**
- Strict TypeScript — no `any` types
- Functional components with hooks; `React.FC` for explicit typing
- Tailwind CSS for all styling
- Path alias `@/` maps to `./src/`
- Named imports preferred; `import type` for type-only imports

**Commits:** Conventional commits — `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`

---

## Platform-Specific Notes

| Platform | Acceleration | Notes |
|----------|-------------|-------|
| macOS | Metal (GPU) | Accessibility permissions required for shortcuts; `tauri-nspanel` for overlay |
| Windows | Vulkan / DirectML | Code signing configured |
| Linux | Vulkan / OpenBLAS | GTK layer shell for overlay; Wayland has limited global shortcut support |

**Linux overlay env var:** `HANDY_NO_GTK_LAYER_SHELL=1` disables gtk-layer-shell (falls back to always-on-top window). Note: the env var name is `HANDY_NO_GTK_LAYER_SHELL` even in this fork.

---

## CI / Workflows

Workflows live in `.github/workflows/`. Key ones:
- `build.yml` / `main-build.yml` — production builds per platform
- `release.yml` — release artifact creation and signing
- `code-quality.yml` — ESLint + formatting checks
- `test.yml` / `playwright.yml` — automated tests
- `pr-test-build.yml` — PR validation builds

---

## Common Pitfalls

1. **Don't edit `src/bindings.ts`** — it is auto-generated by tauri-specta.
2. **Don't hardcode strings in JSX** — ESLint will fail; use `t('key')` from i18next.
3. **The VAD model must exist** at `src-tauri/resources/models/silero_vad_v4.onnx` before running dev mode.
4. **CLI flags are not persisted** — they are runtime overrides only.
5. **`HANDY_NO_GTK_LAYER_SHELL`** is the Linux env var name (inherited from upstream); do not rename it without updating the Rust code.
6. **`cargo clippy` must pass** before merging — address all warnings.
7. **Feature freeze is active** — only bug fixes are accepted unless there is explicit community support.

---

## Finding Things

| What | Where |
|------|-------|
| App product name / identifier | `src-tauri/tauri.conf.json` → `productName`, `identifier` |
| Rust dependencies | `src-tauri/Cargo.toml` |
| Frontend scripts | `package.json` |
| Tauri command definitions | `src-tauri/src/commands/` |
| Frontend ↔ backend type bindings | `src/bindings.ts` (auto-generated) |
| Translation strings | `src/i18n/locales/en/translation.json` |
| App settings schema | `src-tauri/src/settings.rs` |
| CLI flag definitions | `src-tauri/src/cli.rs` |
| Audio pipeline | `src-tauri/src/audio_toolkit/` + `src-tauri/src/managers/audio.rs` |
| Transcription pipeline | `src-tauri/src/managers/transcription.rs` |

---

## Quick Debugging

- **Debug mode**: `Cmd+Shift+D` (macOS) or `Ctrl+Shift+D` (Windows/Linux) opens dev tools and extra diagnostics.
- **App data dir**: Settings → About → "App Data Directory"
  - macOS: `~/Library/Application Support/com.pais.handy/`
  - Windows: `%APPDATA%\com.pais.handy\`
  - Linux: `~/.config/com.pais.handy/`
  - **Note:** These paths use the `identifier` from `src-tauri/tauri.conf.json` (`"com.pais.handy"`), which was inherited from the upstream Handy project and has not yet been changed in this fork.
- **Log files**: In the app data directory under `logs/`
