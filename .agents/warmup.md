# Asset Warmup (AI)

When to read: adding or changing code paths that could stutter on **first interaction** (hover, click, first dialog, first tween, first SWC sound, first bitmap font), or modifying `WarmupCtrl` / `SoundCtrl` warmup APIs.

Source entry points: `CORE_KernelLogic/.../ctrler/WarmupCtrl.as`; audio warmup: `SoundCtrl.warmMenuSounds` / `warmCommonSounds` / `warmSwcSound`; language items: `CountryItem.warmUp`; menu: `MenuBtn.warmCommon`; settings underline: `SetBtnLine.warmCommon`.

---

## MUST

| # | Rule |
|---|------|
| 1 | Whenever adding lazy-allocated, lazy-rasterized, or lazy-registered plugin logic, evaluate whether it needs warmup and wire it into `WarmupCtrl` (do not scatter copies across stages) |
| 2 | Triggered **before the language screen** → `warmEarly()` or `warmCountryItems()`; requires `loadBasic` / `font1` / `effect.swf` → `warmBasic()` (called by `AssetManager.initAssets`) |
| 3 | Place new UI sounds in `assets/sounds` (class name `.mp3`), register them in `preload.json`, and extend `warmMenuSounds` / `warmCommonSounds`; fighter SWC sound classes continue using `warmSwcSound` |
| 4 | New hover/expand animations (`scale≈0`→1, `width=0`→expand, `Elastic`/`Back` easing, etc.) → add a probe in `WarmupCtrl` or a component `warmUp` invoked by `warmEarly`/`warmBasic` |
| 5 | New bitmap fonts or first-draw `BitmapFontText` → cover common glyphs in `warmBasic`'s font warmup section |
| 6 | Warmup must be **idempotent**, stay **off the display list** whenever possible, and produce **no audible sound**; swallow failures so startup is never blocked |
| 7 | After changing warmup, spot-check: language screen first hover, menu first hover/expand, settings line, first confirm SFX, first dialog, and first BGM playback |

## NEVER

- Duplicate TweenLite/audio warmup logic inside `LanguageStage`, `MenuStage`, etc. instead of `WarmupCtrl`
- Put resources that require `loadBasic` (like `font1` or most effects) into `warmEarly`
- Play audible menu sounds via `Sound.play` during warmup, or `addChild` dialog backdrops onto `root`
- Pre-warm every battle effect MovieClip for "completeness" (too heavy); keep battle-side warmup staged/on-demand or limited to confirmed UI SFX / pool sizes

---

## Stage Comparison

| Phase | API | Typical Work |
|-------|-----|--------------|
| Early | `WarmupCtrl.I.warmEarly()` | TweenLite engine; `snd_menu1/2` |
| Language items | `WarmupCtrl.I.warmCountryItems(items)` | `CountryItem.warmUp` |
| Post-basic | `WarmupCtrl.I.warmBasic()` | Tween plugins (`Back`/`Elastic`); common UI SFX; `font1`; `MenuBtn`/`SetBtnLine`; scale probe; BGM player; `DialogManager.warmUp`; `BitmapDataPool`; filter classes |

Wiring: language list ready → `warmEarly` + `warmCountryItems`; end of `AssetManager.initAssets` → `warmBasic()`.

---

## Trigger Checklist (Evaluate Warmup When Seen)

| Pattern | Warmup Hook |
|---------|-------------|
| First `playSoundFile` / `assets/sounds` | `SoundCtrl.warmMenuSounds` or `warmCommonSounds` |
| First `playSwcSound` / `new snd_*` | `SoundCtrl.warmSwcSound` → early or common |
| `TweenLite.to` + new `ease:` plugin | `warmTweenPlugins` / `warmBasic` |
| UI `scaleX`/`width` expanding from near 0 | Probe or component `warmUp` → early/basic |
| First `BitmapFontText` / `getFont` | `warmBitmapFont` (basic) |
| First fullscreen overlay / dialog backdrop | `DialogManager.warmUp` (basic) |
| First `BitmapDataPool.acquire` common sizes | `warmBitmapDataPool` (basic) |
| First `GlowFilter` / `DropShadowFilter` construction | `warmFilters` (basic) |
| First `visible` / rasterization of menu backdrop MC | `MenuBtn.warmCommon` (basic) |
| First `graphics` + scale on settings underline | `SetBtnLine.warmCommon` (basic) |

---

## Audit Notes (Similar Paths)

| Path | Verdict |
|------|---------|
| `CountryItem` / `LanguageStage` | Done: scale expand, rasterization, hover updates only active item, sound caching |
| `SoundCtrl.playSoundFile` | UI SFX load from `assets/sounds` and warm in early/common; `sndSelect` on map/char select needs no separate warmup |
| `SoundCtrl.playSwcSound` | Still serves character SWC sound classes; `Class→Sound` cached |
| `MenuBtn` / `MenuBtnGroup` | Done: `warmCommon` rasterizes backdrop; `hoverBtn` updates only active item; `fadeIn` Back covered by probe |
| `SetBtn` / `SetBtnLine` / `SetBtnGroup` | Done: `SetBtnLine.warmCommon`; `setArrowIndex` updates only active item (early-returns on same index) |
| `SelectMapUI` / `SelectIndexUIGroup` | Only `sndSelect` (already covered by audio warmup); no `scale≈0` hover backdrop |
| `WorldMapPointUI` / char-select zoom | Later screens + `Back` already probed in `warmBasic`; no per-MC `warmUp` needed |
| Battle effect MCs / afterimage pool | Separate phase; do not push into startup `warmBasic` |

---

## Quick Reference

```actionscript
// Once language list is ready
WarmupCtrl.I.warmEarly();
WarmupCtrl.I.warmCountryItems(_insCountries);

// After loadBasic completes (already wired; extend WarmupCtrl for new assets)
WarmupCtrl.I.warmBasic();
```
