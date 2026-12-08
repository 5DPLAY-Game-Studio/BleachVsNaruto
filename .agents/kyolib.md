# LIB_KyoLib Preferred APIs (AI)

When to read: adding or editing utilities, loaders, delays, save IO, or button helpers in `LIB_KyoLib`, or choosing which class family to use. See [`modules.md`](modules.md) for top-level module boundaries.

---

## MUST

| # | Domain | Preferred API | Notes |
|---|--------|---------------|-------|
| 1 | Text/binary HTTP | `KyoURLLoader` | GET/POST, binary; **never** use `AJAX` in new code |
| 2 | DisplayObject loading | `KyoLoaderLite` | `load` / `loadLoader`; binary loads may delegate to `KyoURLLoader` |
| 3 | In-game delays | `KyoTimeout` | Requires `init` first; frame-synced (`setFrameTimeout` / ms-to-frame) |
| 4 | Ad / pausable delays | `KyoTimerUtils` | Real `Timer`; supports `pauseAllTimer` / `resumeAllTimer` |
| 5 | AIR local files | `net.play5d.kyo.air.utils.FileUtils` | **AIR-only** (`kyo.air.*`); shell save read/write |
| 6 | SharedObject snapshots | `net.play5d.kyo.storage.KyoSharedObject` | Simple load/save |
| 7 | Media container playback | `net.play5d.kyo.media.SuperPlayer` | Slide / in-page player |

## NEVER

- Merge `KyoTimeout` and `KyoTimerUtils` (different clock and pause semantics)
- Merge `KyoURLLoader` and `KyoLoaderLite` (`URLLoader` ≠ display `Loader`)
- Merge game `BtnUtils` and library `KyoBtnUtils` (see below)
- Depend on `AJAX` or undocumented root-package miscellaneous classes in new code
- Reference `net.play5d.kyo.air.*` from non-AIR targets (AIR-only: `FileUtils`, `ProcessUtils`, etc.)

---

## Delay Comparison

| | `KyoTimeout` | `KyoTimerUtils` |
|--|--------------|-----------------|
| Driven by | `ENTER_FRAME` | `flash.utils.Timer` |
| Typical use | Combat / UI / stage pacing | Mobile ad SDKs, timers that freeze when app pauses |
| Used in repo | `MainGame`, `MusouUI`, `GameOverStage`, `LANClientCtrl` | `launch`, ads |

---

## AIR Packages

Inserting `.air` right after `net.play5d.kyo` (keeping the rest of the package hierarchy intact) marks classes that depend on AIR APIs.

| Class | Package |
|-------|---------|
| `FileUtils` | `net.play5d.kyo.air.utils` |
| `ProcessUtils` | `net.play5d.kyo.air.utils` |
| `SocketClient` / `SocketServer` / `SocketEvent` | `net.play5d.kyo.air.socket` (length-prefixed TCP; distinct from non-AIR `kyo.socket.KyoSocket`) |

---

## Buttons: Evaluation Verdict — **Do Not Merge**

| | `net.play5d.game.bvn.utils.BtnUtils` | `net.play5d.kyo.utils.KyoBtnUtils` |
|--|--------------------------------------|-----------------------------------|
| Layer | Game Kernel | KyoLib (shell LAN UI) |
| Features | Touch + `SoundCtrl` click SFX + color tint | TweenLite darken/bounce on press; `initSampleBtn` |
| Dependencies | `GameConfig` / `SoundCtrl` | GreenSock |

Their signatures and dependencies differ; merging would pull game audio/touch into the library or strip Tween effects from LAN UI. **Keep both**: gameplay UI → `BtnUtils`; PC LAN dialogs → `KyoBtnUtils`.

---

## Package Placement

| Package | Contents |
|---------|----------|
| `kyo.air.*` | **AIR-only** (e.g. `air.utils.FileUtils`, `ProcessUtils`) |
| `kyo.loader` | `URLLoader`, `LoaderLite`, etc. |
| `kyo.utils` | Cross-runtime static helpers (not AIR-specific) |
| `kyo.storage` | `SharedObject` helpers |
| `kyo.media` | `SuperPlayer` |
| `kyo.cache` | `KyoCacheManager` |
| `kyo.display.*` | Display objects and UI components |

---

## Quick Reference

```actionscript
// Loading
KyoURLLoader.load(url, onText);
KyoLoaderLite.loadLoader(url, onLoader, onFail, onProg);

// Delays
KyoTimeout.init(root);
KyoTimeout.setFrameTimeout(fn, frames);
KyoTimerUtils.setTimeout(fn, ms); // supports pauseAllTimer
```
