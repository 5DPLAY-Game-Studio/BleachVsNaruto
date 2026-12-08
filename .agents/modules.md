# Project Module Overview (AI)

When to read: unsure which top-level directory to modify, or working across multiple modules. For gameplay lookups inside `CORE_KernelLogic`, see [`map.md`](map.md).

---

## Default Landing Zones

| Priority | Module | When to Enter |
|----------|--------|---------------|
| 1 | `CORE_KernelLogic` | Combat, stages, UI gameplay, and data logic (~90% of coding tasks) |
| 2 | `CORE_Shared` | Public static methods, properties, and interfaces (versioning and injection contracts) |
| 3 | `CORE_Utils` / `LIB_KyoLib` | Shared utilities (`LIB_KyoLib` is a standalone git submodule) |
| — | `BleachVsNaruto_FlashSrc` | Art / XFL sources; **avoid by default for code tasks** |
| — | `CORE_Components` | Animate component library; see [`components.md`](components.md); rarely touched for normal gameplay |

---

## Module Table

| Directory | Role | Notes |
|-----------|------|-------|
| `CORE_KernelLogic` | Core gameplay logic | Entry map → [`map.md`](map.md) |
| `CORE_Shared` | Public API: interfaces, static constants/props, thin static helpers, cross-shell data shapes | Good fit: injection contracts (`ISwfLib`, `IGameInput`, `IGameInterface`, `ILan*`), version, `Lan*` message codes/factories, cross-shell VOs. **No** `[Embed]` (UI SWF `SwfLib` lives in Utils). Never put DisplayList UI, shell session controllers, or internal-only helpers here |
| `CORE_Utils` | Project-wide utilities / `SwfLib` embeds | |
| `LIB_KyoLib` | Generic display, input, loading library | Git submodule; preferred APIs → [`kyolib.md`](kyolib.md) |
| `LIB_Other` | Third-party / auxiliary libraries | Git submodule |
| `CORE_Components` | Interactive Animate component classes | Used by `component.xfl`; rules → [`components.md`](components.md) |
| `BleachVsNaruto_FlashSrc` | Flash / art sources | Git submodule; not primary code workspace |
| `shared` | Shared SWCs, configs, and runtime assets | Tied to Shared builds & `sync.bat` |
| `SHELL_Dev` | Developer shell / AIR application | Local testing and debugging entry point |
| `SHELL_Pc` | PC release shell | Captive runtime Windows build |
| `SHELL_Mob` | Mobile shell | Android APK build |
| `tools` | Build and helper scripts | bat → [`bat_script.md`](bat_script.md); jsfl → [`jsfl.md`](jsfl.md) |
| `keysign` | Code signing certificates | Used for release packaging |
| `docs` | Human-readable docs | `CHANGELOG.md`, `HOW2BUILD.md`, localized `README_*.md`; main `README.md` is at repo root |
| `out` | Build outputs | Generated artifacts — never edit as source |
| `.idea` / `.vscode` | IDE configurations | Includes code style `Project.xml` and VS Code tasks |

---

## High-Level Relationship

```text
SHELL_* ──boots──► CORE_KernelLogic
                         │
            ┌────────────┼────────────┐
            ▼            ▼            ▼
      CORE_Shared   CORE_Utils   LIB_KyoLib
            │
            ▼
      shared SWC ◄── BleachVsNaruto_FlashSrc (asset publishing)
```

---

## NEVER (Module Selection)

- Edit `CORE_Components` first or linger in `BleachVsNaruto_FlashSrc` for standard gameplay features
- Edit files inside `out/` as if they were source files
- Heavily refactor `LIB_KyoLib` when the problem belongs in `CORE_KernelLogic`
- Put `[Embed]` assets, shell-specific UI/session logic, or single-module internal helpers into `CORE_Shared`
