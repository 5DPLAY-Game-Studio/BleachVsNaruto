# BAT Script Conventions (AI)

When to read: creating or editing `.bat` files under `tools/script`, `lang/` localized text resources, or `func/` shared subroutines. See [`modules.md`](modules.md) (`tools`) for layout and [`jsfl.md`](jsfl.md) for Animate JSFL scripts.

---

## MUST

| # | Rule |
|---|------|
| 1 | Main scripts: `tools/script/<name>.bat`; i18n strings: `tools/script/lang/<name>/<codepage>.bat`; shared subroutines: `tools/script/func/`; PowerShell helpers: `tools/script/ps/`; configs: `tools/script/conf/`; runtime logs/temp reports: `tools/script/log/` |
| 2 | Main scripts and `func/*.bat`: **GBK + CRLF** (or ASCII-compatible English comments); keep comments clear and concise (header: purpose/usage/prerequisites; section: short title; subroutine: one-line responsibility) |
| 3 | Read/write `lang/<cp>.bat` in the encoding matching its filename: **437** ASCII; **932** cp932 (Shift-JIS); **936** GBK; **949** cp949. Keep only the copyright header and message labels — no extra commentary |
| 4 | Extract repeated paths, switches, and tool names into `set "MY_VAR=..."` and reference via `%MY_VAR%` / `!MY_VAR!`; define lists once, space-separated (e.g. `SHELL_LIST`) |
| 5 | Startup boilerplate: `setlocal enabledelayedexpansion` → `BAT_HOME` → `FUNC_COMMON` → `call "!FUNC_COMMON!" INIT_LANG "%~n0"` (paths containing `&` require delayed expansion when called) |
| 6 | Localized output and path existence checks **must** go through `func\common.bat` (`ECHO_LANG` / `EXIST`); never duplicate them inside a main script |
| 7 | `:EXIST` and similar validation subroutines: use `exit /b 1\|0` internally; caller checks `if errorlevel 1 goto END` (or `exit /b 1` inside a subroutine). **Never** use `goto END` + `exit /b` inside a `call`ed subroutine (it cannot terminate the main script) |
| 8 | Use `exit /b` instead of `exit` for return codes (so `call` does not kill the parent `cmd`) |
| 9 | Always quote path assignments as `set "VAR=..."`; keep paths with spaces quoted everywhere; avoid `<...>` in `::` comments (cmd can parse them as redirection) |
| 10 | When adding or editing an `ECHO_LANG` label, update all 4 files under `lang/<name>/` (**437/932/936/949**) and save each in its own codepage |
| 11 | Prioritize maintainability and logic-error checking; factor shared patterns back into `func/` when spotted |
| 12 | Repo paths may contain spaces and `&`: invoke/echo paths containing `&` via `!VAR!` (`%VAR%` expands before parsing and splits commands). `publish.bat` must write its root-path file via PowerShell as **UTF-8 without BOM** (`FLfile.read` decodes UTF-8; GBK truncates at the first non-ASCII byte to `D:\` and scans the whole drive). `ECHO_LANG` invokes `lang` relatively via `LANG_PARAM` + `pushd BAT_HOME`. `asdoc.jar` writes `sourcefile` verbatim into XML where `&` breaks parsing; map to a `&`-free drive via `func\asdoc_drive.bat` (`subst`) before running |
| 13 | In `lang` templates, read parameters via `!LANG_PARAM!` (set by `ECHO_LANG`), **not** `%~2` (unquoted expansion truncates at `&`) |

## NEVER

- Re-implement `INIT_LANG` / `ECHO_LANG` / `EXIST` inside a main script
- Save `lang` files in the wrong codepage or clutter `lang` files with explanatory comments
- Use `goto END` + `exit /b` inside `call :FOO` to abort the main script
- Write unquoted `set PATH=...` / `set FLASH_EXE=...` (paths with spaces break)
- Write non-ASCII encoded bat files directly without encoding to the target codepage
- Use `%~2` in `lang` files to display paths/parameters (use `!LANG_PARAM!`)

---

## Directory Responsibilities

| Path | Responsibility |
|------|----------------|
| `tools/script/*.bat` | Task scripts (`build`, `publish`, `debug`, `sync`, etc.) |
| `tools/script/func/common.bat` | Shared helpers: `INIT_LANG`, `ECHO_LANG`, `EXIST` (**no** `setlocal`, so caller variables can be set) |
| `tools/script/func/asdoc_drive.bat` | Uses `subst` to map an unused drive letter when the path contains `&`, for `asdoc.jar` (**no** `setlocal`) |
| `tools/script/ps/*.ps1` | PowerShell helper scripts invoked by bat |
| `tools/script/conf/*` | Shared build/tool configs (e.g. `sdk-external.xml`) |
| `tools/script/log/*` | Runtime temporary reports from bat/JSFL (e.g. `_publish_*.txt`, `adb_devices.txt`); gitignored |
| `tools/script/lang/<name>/<cp>.bat` | Label-dispatched messages; `%1` = label, `!LANG_PARAM!` = parameter |

---

## Startup & Call Quick Reference

```bat
@echo off
setlocal enabledelayedexpansion

set "BAT_HOME=%~dp0"
set "FUNC_COMMON=%BAT_HOME%func\common.bat"
call "!FUNC_COMMON!" INIT_LANG "%~n0"

call "!FUNC_COMMON!" ECHO_LANG :TITLE ""
call "!FUNC_COMMON!" EXIST "!SOME_PATH!"
if errorlevel 1 goto END

:: ...

:END
exit /b 1
```

```bat
:: func\common.bat entry (already exists; do not copy into main scripts)
@echo off
if "%~1"=="" exit /b 1
call :%~1 "%~2" "%~3"
exit /b
```

---

## Header Comment Skeleton (Main Script)

```bat
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
::
:: Copyright (C) 2021-2026, 5DPLAY Game Studio
:: ... GPL block ...
::
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
::
:: Purpose
::   <one sentence>
::
:: Usage
::   tools\script\<name>.bat [args]
::
:: Prerequisites
::   - <env vars / input artifacts>
::
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
```

---

## Encodings (AI)

| Target | How to Write |
|--------|--------------|
| Main scripts / `func` | Encode as `gbk` (ASCII subset works cleanly for English), CRLF line endings |
| `lang/437.bat` | ASCII / `encode("ascii")` |
| `lang/932.bat` | `encode("cp932")` |
| `lang/936.bat` | `encode("gbk")` |
| `lang/949.bat` | `encode("cp949")` |
