# Changelog

All notable changes to this project are documented in this file.

## [3.7.0.0.12032026_alpha] - 2026-12-03

### Added

- Added HP ratio getter to `BaseGameSprite` and replaced equivalent expressions.
- Added unified line formatting by level and category in `GameLogger`.
- Added `SHELL_Mob` compilation and APK packaging to the command-line build script.
- Added fighter-to-host API bridge layer for backwards compatibility with legacy implementations.
- Added assister-to-host API bridge layer for backwards compatibility with legacy implementations.

### Changed

- Fixed spelling/naming issues across `confirm`, `inputter`, `mission`, `selector`, `JoyStick`, `Keyboard`, `rocker`, `ScreenRotator`, etc.
- Snapped camera coordinates to integer pixels when applying `scrollRect` to avoid redrawing the scene every frame during tweening.
- Called input query interface methods directly, eliminating per-frame `rest` and `apply` allocations.
- Cached `effect.swf` sounds by class name to avoid instantiating a new `Sound` on every hit.
- Shared effect frame bitmaps for identical `className` entries and disposed temporary comparison bitmaps.
- Consolidated KO pause, camera, and slow-motion handling into the end controller.
- Extracted three active attack hitbox collection paths into `HitAreaUtil`.
- Extracted facing-aware rectangle conversion into `HitAreaUtil.toWorldRect`.
- Extracted named hitbox bounds lookup into `HitAreaUtil.getCheckHitRect`.
- Extracted frame hitbox scanning into `HitAreaUtil.findHitArea`.
- Extracted back-to-main-menu confirmation dialog into `GameUI.confirmBackMenu`.
- Extracted three-segment Qi bar scaling into `QiBarScale`.
- Replaced manual HP bar ratio clamping with `KyoMath.fixRange`.
- Replaced child MovieClip stopping loops with `KyoDisplayUtils.stopAllMovieClips`.
- Replaced raw `trace` calls in business logic with categorized logging.
- Fixed spelling/naming issues across `option`, `default`, `arcade`, `fadeIn`, `fadeOut`, `dragging`, `Logger`, `device`, `specialSkill`, `initSpecialEffect`, `hitting`, `defense`, `isDefenseing`, `empty`, etc.
- Fixed spelling/naming issues across `BigmapCloud`, `volume`, `hitter`, `enemy`, `enemies`, `action`, `loadSuccess`, `folder`, `applyG`, `getCurrentSelects`, `toggleChildren`, `continuing`, `destroy`, `isFirstRun`, `unused`, etc.
- Migrated language packs to flat keys and aligned log message keys with `GameLogger`.
- Moved `GameQuality` quality presets into `CORE_Shared`.
- Moved `GameInputType` input slots into `CORE_Shared`.
- Loaded UI SWFs dynamically from `assets/ui` into the current domain instead of embedding them in `SwfLib`.
- Loaded UI bitmaps externally from `assets/ui/bitmap`, removing `[Embed]` references.
- Loaded UI sound effects dynamically from `assets/sounds` by class name instead of referencing `sound.swc`.
- Fixed spelling/naming issues across `banKai`, `_accelerometer`, `loadSuccess`, `successBack`, `InsideBar`, `InsideFzBar`, etc.

### Fixed

- Fixed compilation and build failures in paths containing spaces or special characters (such as `&`).
- Re-applied letter spacing on every font registration to prevent intermittent wide spacing in English menus.
- Fixed a bug where the debug panel stopped following the main window while dragging.
- Wrote the publish root path file in UTF-8 to prevent `FLfile` from truncating to a drive letter and scanning the entire disk.

### Removed

- Removed the unused `assets` directory.

## [3.7.0.0.10292026_alpha] - 2026-10-29

### Added

- Added `onHit` parameter to `Bullet` to support deferred callback invocation.

### Changed

- Migrated `select.xml` to `select.json`.
- Refactored the character pack architecture, splitting the monolithic fighter registry into modular per-character packs.
- Improved multilingual font loading flow and added `zh-CN` fallback when a locale fails to load or lacks a key.
- Strengthened the game's MVC architecture.

### Fixed

- Fixed garbled debug output in IntelliJ IDEA 2024.2 and newer.

### Removed

- Removed deprecated `salect.xml` and its associated handling.
- Removed duplicate `cancel.png` asset and its references.

## [3.7.0.0.08312026_alpha] - 2026-08-31

### Added

- Added picking game `Sprite` entities to inspect, edit, and lock detailed properties.
- Added input key history display in Training mode.

### Changed

- Refactored and optimized multiple performance bottlenecks.
- Reduced stuttering on the language selection screen.
- Consolidated and merged redundant designs.

### Fixed

- Hardened fix for an intermittent bug where the loading screen counter incremented by 1 after a load failure.
- Fixed all misspellings of **initialize**.
- Fixed intermittent font loading failure during initialization.

## [3.7.0.0.08112026_alpha] - 2026-08-11

### Added

- Added ASDoc build script `asdoc.bat`.
- Added complete `$effect_ctrler` components.

### Changed

- Fixed all misspellings of **destory** to **destroy**.
- Optimized caching for afterimage and glow effects.
- Cleaned up library methods to reduce duplication, delegate where appropriate, extract reusable utilities, and consolidate shared helpers into `LIB_KyoLib`.

### Fixed

- Fixed misspelled public APIs in `LIB_KyoLib`.

### Removed

- Removed all `INCLUDE` implementations.
- Removed `GetElement` and `SetElement` global functions.
- Removed constructors from all purely static utility classes.

## [3.7.0.0.07232026_alpha] - 2026-07-23

### Added

- Added command-line build script `build.bat` and publish script `publish.bat`.

### Changed

- Extracted `LIB_Other` as an independent git submodule.
- Updated FPS display to support decimal precision.
- Upgraded `feathersui-openfl` to version 1.3.1.
- Refactored `GithubUtils`.
- Refactored `AGENTS` rules into modular AI-focused docs for faster AI comprehension.

### Fixed

- Fixed an intermittent bug where the loading screen counter incremented by 1 after a load failure.

## [3.7.0.0.05252026_alpha] - 2026-05-25

### Changed

- Refactored `RunCheatCode` implementation, extracting and optimizing key logic.

### Fixed

- Fixed uninitialized global `STAGE` variable.
- Fixed an intermittent bug where keyboard input stopped responding after returning to the main menu.
- [#13] Fixed a bug where the spotlighted character disappeared on the arcade continue screen after losing.
- Fixed a bug where arcade character selection portraits were not reset (selecting 3v3 team mode then switching to 1v1 displayed 1v3 in the UI while running 1v1).

## [3.7.0.0.05212026_alpha] - 2026-05-21

### Added

- Added [AGENTS.md](../AGENTS.md) to help AI assistants understand the project.

### Changed

- Refactored `Format` implementation.
- Optimized `continuousAccess` in `ClassUtils`.

### Fixed

- Fixed and improved `debug_mob` script issues.
- Fixed missing default fallback language in `tools/script` scripts (now defaults to English when no matching locale is found).

### Removed

- Removed update-check path on mobile.

## [3.7.0.0.04232026_alpha] - 2026-04-23

### Changed

- Extracted `LIB_KyoLib` as an independent git submodule.
- Converted `SHELL_Dev` from Web target to AIR Application target, as Web no longer meets current needs.

## [3.7.0.0.01152026_alpha] - 2026-01-15

### Added

- Added Visual Studio Code project support.
- Added game version checking.

### Changed

- Refactored `CORE_Shared` module functionality.

## [3.7.0.0.01062026_alpha] - 2026-01-06

### Changed

- Refactored library linkage names for resource SWC components.

### Fixed

- Fixed a bug in `LIB_KyoLib` when running on devices without audio drivers.
- Fixed test stuttering in debug mode caused by disabled advanced telemetry (now enabled).

## [3.7.0.0.08242025_alpha] - 2025-08-24

### Changed

- Updated [as3corelib](https://github.com/mikechambers/as3corelib/tree/24c6c16aecbf0d8fcc043ae671e689b0d4b4c559) to the latest version.

### Fixed

- Fixed an accidentally deleted condition that caused Player 2 to always be recolored.

### Removed

- Removed FlashBuilder project support; builds now target IntelliJ IDEA (and later VS Code / CLI).

## [3.7.0.0.07062025_alpha] - 2025-07-06

### Added

- Displayed current commit hash in the bottom-left corner of development debug builds.
- Added click-to-copy support for the commit hash text.
- Added `currentFighterId` getter to `GameRunFighterGroup` for retrieving the active fighter's ID.
- Added `currentAssisterId` getter to `GameRunFighterGroup` for retrieving the active assister's ID.
- Added `changeSpColor` to `MCUtils` for tinting game sprites (default green offset `-85`).
- Added `isSameFighter` property to `GameRunDataVO` to detect mirror fighter matchups.
- Added `isSameAssister` property to `GameRunDataVO` to detect mirror assister matchups.
- Added recoloring logic for P2 mirror assisters.
- Added recoloring logic for standalone items spawned by P2 mirror fighters.
- Added recoloring logic for projectiles spawned by P2 mirror fighters.
- Added recoloring logic for follow effects spawned by P2 mirror fighters.

### Changed

- Ignored Error 2029 thrown when calling `stop`.
- Lifted `colorTransform` from `FighterMain` to all `IGameSprite` instances.
- Refactored P2 recoloring logic to support Team mode.
- Consolidated scattered recoloring logic into `MCUtils.autoChangeSpColor`.

### Fixed

- Fixed screen shake continuing into a new match if returning to the main menu during continuous camera shake.
- Fixed Bleach characters' Reiatsu Burst animation continuing into a new match if returning to the main menu between charge and burst animations.
- Fixed missing team-mode arcade victory bonus points when the player's first fighter was never defeated.

## [3.7.0.0.07032025_alpha] - 2025-07-03

### Added

- Added `hasWarning` property to `FighterVO` to control warning badge display on character select.
- Added map darkening effect when activating ultimate skills.

### Changed

- Upgraded HARMAN AIR SDK from `50.2.4.1` to `51.0.1.1`.
- Changed default UI and gameplay quality to `StageQuality.LOW`.

### Fixed

- Fixed missing touch controls on the mobile language selection screen.
- Fixed coordinate calculation bug when scrolling to the bottom of the mobile settings screen.
- Fixed slow-motion playback bug on sprites added via `addGameSprite` / `addGameSpriteAt`.

## [3.7.0.0.06302025_alpha] - 2025-06-30

### Added

- Added `targetApplyG` parameter to `HitVO` to control whether gravity applies to the opponent on hit.

## [3.7.0.0.06122025_alpha] - 2025-06-12

### Added

- Added `customEffect` parameter to `HitVO` (`{customMcCls: mc_cls, customSndCls: snd_cls, ...}`).

## [3.7.0.0.05072025_alpha] - 2025-05-07

### Fixed

- Fixed a freeze after selecting an assister in Team mode.

## [3.7.0.0.04162025_alpha] - 2025-04-16

### Added

- Added special thanks to Grimm of GreenHD in the credits screen.
- Displayed current commit hash on the credits screen.
- Added hitbox visualization toggle.

### Fixed

- Fixed the "Show HP" toggle not taking effect on Mobile.
- Fixed the "Show HP" toggle not taking effect on PC.

## [3.7.0.0.04092025_alpha] - 2025-04-09

### Added

- Added "Show HP" toggle in Settings.

### Changed

- Updated how quality settings apply on PC.
- Updated GreenSock library in `LIB_KyoLib`.

### Removed

- Removed "More Games" from the default menu.

## [3.7.0.0.04072025_alpha] - 2025-04-07

### Changed

- Always use Musou dialog styling while in Musou mode.

### Fixed

- Improved swipe/scroll feel on the mobile menu screen.

### Removed

- Removed "More Games" from the mobile menu.

## [3.7.0.0.03082025_alpha] - 2025-03-08

### Fixed

- Fixed text layout issues on the mobile credits screen.
- Fixed reference errors when global functions with `...args` parameters referenced each other.

## [3.7.0.0.03032025_alpha] - 2025-03-03

### Added

- Added Spectator mode on Mobile.

## [3.7.0.0.02122025_alpha] - 2025-02-12

### Added

- Initialized `CORE_Components` module.

## [3.7.0.0.12212024_alpha] - 2024-12-21

### Changed

- Changed guard-break stamina reduction from a fixed 90 points to 90%.

### Fixed

- Fixed being guard-broken while guarding under super armor.

## [3.7.0.0.12052024_alpha] - 2024-12-05

### Added

- Initialized `SHELL_Mob` module.

## [3.7.0.0.11252024_alpha] - 2024-11-25

### Added

- Added FlashBuilder project support for `SHELL_Pc`.

### Fixed

- Fixed default font for the selected language not being applied.

## [3.7.0.0.11192024_alpha] - 2024-11-19

### Added

- Added "Cancel/Discard Settings" option.

### Changed

- Changed `SHELL_Pc` default quality to Low.

### Fixed

- Fixed type cast failure caused by a dictionary traversal bug.
- Fixed variable declaration issues under `ui/fight`.

## [3.7.0.0.11132024_alpha] - 2024-11-13

### Changed

- Updated credits roster.
- Refactored main menu option button layout.

### Fixed

- Fixed AI not guarding against assisters (temporary fix).
- Fixed Musou mode missing from the `SHELL_Pc` main menu.

## [3.7.0.0.11112024_alpha] - 2024-11-11

### Fixed

- [#3] Fixed incorrect AI difficulty level reference when creating AI opponents.
- [#4] Fixed null pointer exception when selecting P2 team order before finishing P1 order in Team mode.

## [3.7.0.0.10222024_alpha] - 2024-10-22

### Added

- Added FlashBuilder project support.
- Added CPU vs CPU Spectator mode.

### Changed

- Migrated selected asset configs from XML to JSON.
- Changed extra character selection frame color to red.
- Refactored test components in `SHELL_Dev`.

## [3.7.0.0.10192024_alpha] - 2024-10-19

### Added

- Restored legacy (pre-3.3) keyboard event support for dialogs.

### Changed

- Refactored dialog logic to separate standard dialogs from special (Musou) dialogs.

## [3.7.0.0.10132024_alpha] - 2024-10-13

### Added

- Added game language selection stage.
- Initialized `LIB_PclLib` module.

### Changed

- Updated game loading flow to support the new language selection stage.

### Fixed

- Fixed back button appearing outside Mobile mode.
- Fixed font effects not taking effect when setting custom fonts.

## [3.7.0.0.10062024_alpha] - 2024-10-06

### Changed

- Changed default control scheme to Classic mode.
- Changed default window mode to windowed (non-fullscreen).

### Removed

- Removed health gaming advisory screen.

## [3.7.0.0.10042024_alpha] - 2024-10-04

### Added

- Initialized empty project.
- Initialized `LIB_KyoLib` module.
- Initialized `CORE_Shared` module.
- Initialized `CORE_Utils` module.
- Initialized `CORE_KernelLogic` module.
- Initialized `SHELL_Pc` module.
- Initialized `SHELL_Dev` module.

### Changed

- Changed default quality to Low.

### Fixed

- [#1] Fixed `5DPLAY_TOOLS` `SyncAssets` only cleaning the PC channel during pre-build asset cleanup.
- [#2] Fixed audio unexpectedly resuming when Musou mode is unavailable.

[3.7.0.0.12032026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10292026_alpha...3.7.0.0.12032026_alpha
[3.7.0.0.10292026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.08312026_alpha...3.7.0.0.10292026_alpha
[3.7.0.0.08312026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.08112026_alpha...3.7.0.0.08312026_alpha
[3.7.0.0.08112026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.07232026_alpha...3.7.0.0.08112026_alpha
[3.7.0.0.07232026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.05252026_alpha...3.7.0.0.07232026_alpha
[3.7.0.0.05252026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.05212026_alpha...3.7.0.0.05252026_alpha
[3.7.0.0.05212026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.04232026_alpha...3.7.0.0.05212026_alpha
[3.7.0.0.04232026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.01152026_alpha...3.7.0.0.04232026_alpha
[3.7.0.0.01152026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.01062026_alpha...3.7.0.0.01152026_alpha
[3.7.0.0.01062026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.08242025_alpha...3.7.0.0.01062026_alpha
[3.7.0.0.08242025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.07062025_alpha...3.7.0.0.08242025_alpha
[3.7.0.0.07062025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.07032025_alpha...3.7.0.0.07062025_alpha
[3.7.0.0.07032025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.06302025_alpha...3.7.0.0.07032025_alpha
[3.7.0.0.06302025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.06122025_alpha...3.7.0.0.06302025_alpha
[3.7.0.0.06122025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.05072025_alpha...3.7.0.0.06122025_alpha
[3.7.0.0.05072025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.04162025_alpha...3.7.0.0.05072025_alpha
[3.7.0.0.04162025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.04092025_alpha...3.7.0.0.04162025_alpha
[3.7.0.0.04092025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.04072025_alpha...3.7.0.0.04092025_alpha
[3.7.0.0.04072025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.03082025_alpha...3.7.0.0.04072025_alpha
[3.7.0.0.03082025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.03032025_alpha...3.7.0.0.03082025_alpha
[3.7.0.0.03032025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.02122025_alpha...3.7.0.0.03032025_alpha
[3.7.0.0.02122025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.12212024_alpha...3.7.0.0.02122025_alpha
[3.7.0.0.12212024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.12052024_alpha...3.7.0.0.12212024_alpha
[3.7.0.0.12052024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.11252024_alpha...3.7.0.0.12052024_alpha
[3.7.0.0.11252024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.11192024_alpha...3.7.0.0.11252024_alpha
[3.7.0.0.11192024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.11132024_alpha...3.7.0.0.11192024_alpha
[3.7.0.0.11132024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.11112024_alpha...3.7.0.0.11132024_alpha
[3.7.0.0.11112024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10222024_alpha...3.7.0.0.11112024_alpha
[3.7.0.0.10222024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10192024_alpha...3.7.0.0.10222024_alpha
[3.7.0.0.10192024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10132024_alpha...3.7.0.0.10192024_alpha
[3.7.0.0.10132024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10062024_alpha...3.7.0.0.10132024_alpha
[3.7.0.0.10062024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10042024_alpha...3.7.0.0.10062024_alpha
[3.7.0.0.10042024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/releases/tag/3.7.0.0.10042024_alpha

[#1]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/1
[#2]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/2
[#3]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/3
[#4]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/4
[#13]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/13
