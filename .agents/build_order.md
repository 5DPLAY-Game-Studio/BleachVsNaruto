# Build Chain Order (AI)

When to read: modifying module dependencies, `build.bat`, `.vscode/tasks.json`, IDEA Run Before Launch, ASDoc embed hooks, or checking compilation order. Exact flags are defined in each module's `asconfig.json` / `*.iml` / `flex-config.xml`.

---

## MUST

| # | Rule |
|---|------|
| 1 | **Minimal `SHELL_*` build chain** (matches VS Code `SHELL_Dev` task): `LIB_Other → LIB_KyoLib → CORE_Shared → CORE_KernelLogic → CORE_Utils → sync → SHELL_*` |
| 2 | `CORE_Shared` and `LIB_KyoLib` have **no mutual compile dependency**; building `LIB_KyoLib` before `CORE_Shared` is purely convention |
| 3 | `CORE_Components` **depends on** `CORE_Shared` + `LIB_KyoLib` (Merged); **`SHELL_*` does not depend** on it. `build.bat` still compiles it for Animate component/XFL consumption |
| 4 | ASDoc embed: `LIB_KyoLib` and `CORE_Shared` each embed **immediately after their own `compc` succeeds** (`build.bat` / VS Code); IDEA runs `embed_asdoc_libs.bat` once **after Make** |
| 5 | When changing dependency order, keep all three places in sync: `LIB_MODULES` in `tools/script/build.bat`, `.vscode/tasks.json`, and this file |

## NEVER

- Assume `SHELL_*` requires `CORE_Components`
- Treat IDEA's `Sync → Make → Embed` timing as identical to VS Code's "embed before compiling downstream" (end result should match, timing differs)
- Make the standalone `LIB_KyoLib` submodule depend on the parent repo's `tools/script` (the submodule has its own local ASDoc fallback)

---

## Dependency DAG (Libraries → Shells)

```text
LIB_Other
   └─► LIB_KyoLib ──► CORE_KernelLogic ──► CORE_Utils ──► SHELL_*
CORE_Shared ──────────► CORE_KernelLogic ──┘                ▲
   └─► CORE_Components ◄── LIB_KyoLib (side branch, unused) │
sync.bat / shared assets ───────────────────────────────────┘
```

| Module | Project SWC Compile Inputs |
|--------|----------------------------|
| `LIB_Other` | (leaf) |
| `LIB_KyoLib` | include `LIB_Other.swc` |
| `CORE_Shared` | (no other project libs) |
| `CORE_Components` | merge `CORE_Shared.swc` + `LIB_KyoLib.swc` |
| `CORE_KernelLogic` | merge `LIB_KyoLib` + `CORE_Shared` |
| `CORE_Utils` | merge `LIB_KyoLib` + `CORE_KernelLogic` |
| `SHELL_*` | merge `CORE_KernelLogic` + `LIB_KyoLib` + `CORE_Utils` + `CORE_Shared` (+ Dev local `lib/swc`) |

---

## Three-Pipeline Comparison

| Step | `build.bat` | VS Code `SHELL_*` | IDEA `SHELL_*` Run |
|------|-------------|-------------------|--------------------|
| `LIB_Other` | ✓ | ✓ (via `LIB_KyoLib` task) | ✓ Make |
| `LIB_KyoLib` + embed | ✓ right after `compc` | ✓ right after `compc` | Embed **after Make** |
| `CORE_Shared` + embed | ✓ right after `compc` | ✓ right after `compc` | Same (`EmbedLibsAsDoc`) |
| `CORE_Components` | ✓ (depends on KyoLib+Shared) | ✓ standalone task (depends on KyoLib+Shared) | ✓ if module is in project |
| `CORE_KernelLogic` / `CORE_Utils` | ✓ | ✓ | ✓ Make |
| `sync` | After libs, before shells | Last dependency of shell task | **Before Make** (`SyncAssets`) |
| `SHELL_*` | `amxmlc` Dev + `amxmlc` Pc + `package_shell_pc.bat`; `amxmlc` Mob + `package_shell_mob.bat` | `asconfig` Dev / Pc / Mob; Pc release `SHELL_Pc: package Windows captive runtime` (`adt -target bundle`) → `out/production/SHELL_Pc/launch`; Mob release `SHELL_Mob: package Android APK` (`adt -target apk`) → `out/production/SHELL_Mob/launch.apk` | Make (Mob packaging descriptor in `.iml` `packaging-android`) |

---

## ASDoc Locations (Do Not Scatter)

| Purpose | Path |
|---------|------|
| Shared PowerShell scripts (`inject` / `wait` / `build_terms`) | `tools/script/ps/` |
| `CORE_Shared` generation/embedding | `asdoc_shared.bat` / `embed_asdoc_shared.bat` |
| IDEA single-step embed for both libs | `embed_asdoc_libs.bat` → External Tool `EmbedLibsAsDoc` |
| `LIB_KyoLib` (standalone-capable) | `LIB_KyoLib/tools/asdoc.bat`; prefers `tools/script/ps/`, falls back to local `tools/asdoc/` |

Related bat conventions → [`bat_script.md`](bat_script.md).
