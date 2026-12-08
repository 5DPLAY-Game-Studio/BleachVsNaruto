# CORE_KernelLogic Quick Map (AI)

Root path: `CORE_KernelLogic/src/net/play5d/game/bvn/`
Use this table to pinpoint packages before reading source files.

| Topic | Look Here First |
|-------|-----------------|
| Startup entry | `MainGame.as` |
| Stages (Menu / Select / Fight / Loading / Map) | `stage/` → `MenuStage`, `SelectFighterStage`, `GameStage`, `Loading*`, `WorldMapStage` |
| Match lifecycle | `ctrler/game_ctrls/` → `GameCtrl` + `GameRoundCtrl` + `IFightSession` (`VersusFightSession` / `MusouFightSession`); spawning `GameRunFactory`; sprite tinting `GameSpriteUtil` |
| Musou / Arcade progression | `ctrler/musou_ctrls/`, `data/musou/`, `ui/musou/`, `ui/big_map/` |
| Fighters / Actions / Hurt | `fighter/`, `fighter/ctrler/`; timeline injection `fighter/api/` (`FighterApiFactory` loads `api/vN` by `API_VERSION`, default `v1`, `$fighter_ctrler` / `$mc_ctrler` / `$effect_ctrler` / `$camera_ctrler`; missing calls logged to `FighterApiProxy.records`) + `fighter/ctrler/mc/` (`FighterMcRuntime` / Hurt / Action + Floor/Air/Ghost handlers); `FighterActionLogic`; `fighter/models/` → `HitVO` |
| Assisters | `fighter/Assister.as`, `fighter/ctrler/AssisterCtrler.as`; `setAssistCtrler` injects `api/vN/AssisterApi` via `AssisterApiFactory` (default `v1`, `owner_*` returns owner facade) |
| AI | `fighter/ctrler/EnemyFighterAICtrl.as`, `fighter/ctrler/ai/` |
| Input | `input/`, `ctrler/KeyEvent.as`, `data/vos/KeyConfigVO.as` |
| Collision | `collision/` → `CollisionBridge` |
| Loading / Assets | `ctrler/GameLoader.as`, `ctrler/AssetManager.as`, `ctrler/game_stage_loader/` |
| Audio | `ctrler/SoundCtrl.as` |
| Effects | `ctrler/EffectCtrl.as` (facade) + `ctrler/effect/` (handlers + `EffectManager` / `EffectCacheVO` / `DisplayFrameBitmapCache`) + `views/effects/` |
| LAN Lockstep | `ctrler/lan/` (`LANUtils` / `LockFrameLogic`; invoked by shell `LAN*Ctrl`) |
| Startup Warmup (first-interaction stutter) | `ctrler/WarmupCtrl.as` → see [`.agents/warmup.md`](warmup.md) |
| Render loop | `ctrler/GameRender.as` |
| Data / VOs | `data/`, `data/vos/` (save/mode/general); pack registry `PackRegistry`; fighter hitbox VOs → `fighter/models`; fighter transient VOs → `fighter/vos`; effect frame cache → `ctrler/effect/BitmapDataCacheVO` (`EffectVO` stays in `data/vos`, owned by `EffectModel`) |
| Battle HUD | `ui/fight/` |
| Character Select UI | `ui/select/` → `SelectFighterListCtrl` (grid) + `SelectFighterCursorCtrl` (cursors / more fighters); `ui/select/flow/` (mode progression); `ui/dialog/select/` |
| Menu / Pause / Settings | `ui/menu/` (`MenuBtn*`), `ui/settings/` (`SetBtn*` / `JoyStickSetUI` / `KeyMapping`), `stage/SettingStage.as` |
| Musou UI | `ui/musou/` (incl. `enemy/MusouEnemyBarCtrl`); controllers go through `GameUI` facade only |
| Localization (i18n) | `utils/MultiLangUtils.as`, `ui/language/`, `stage/LanguageStage.as`; key rules in [`i18n.md`](i18n.md) |
| Cheat codes | `utils/CheatCodeManager.as` |
| Events | `events/`, `fighter/events/` |

| Symptom | Open First |
|---------|------------|
| Stuck loading | `stage/Loading*`, `GameLoader`, `AssetManager` |
| Main menu | `MenuStage`, `ui/menu/MenuBtn*` |
| Broken character select | `SelectFighterStage`, `ui/select/` (incl. `SelectFighterCursorCtrl`), `ui/select/flow/`, `data/vos/SelectVO` |
| Settings / keybind UI | `SettingStage`, `ui/settings/` |
| Fighter / skills | `fighter/`, `GameCtrl`, `input/` |
| Hit detection | `collision/`, `HitVO`, `FighterActionLogic` |
| Musou / continue | `musou_*`, `WorldMapStage` |
| HP bar UI | `ui/fight/` or `ui/musou/` |
| Controls / keys | `input/`, `KeyConfigVO` |
| Camera | `GameCamera`, `FighterCameraCtrler` |

## Dependency Boundaries (Incremental Cleanup)

| NEVER | Do Instead |
|-------|------------|
| Write back to `ui/` static fields or add concrete UI imports in `ctrler`/`fighter`/`data` | Write to `GameConfig` / dispatch events / update data; existing `GameUI` facade calls excepted (transitions use `GameUI.trans*` / `StateCtrl`) |
| Put domain business logic (effects, LAN, fighter state machines) inside `utils/` | Place in the matching domain package (`ctrler/effect`, `ctrler/lan`, `fighter/ctrler`) |
| Mutate `GameCtrl.gameRunData` / `MusouCtrl.gameRunData` or call `GameCtrl.I.destroy()` directly from `stage/` or `ui/` | Call `GameCtrl` command methods (`setupMusouGame`, `prepareFight`, `finishContinue`, etc.); views express intent without touching internals |

### Singleton Access Allowlist

| Singleton / State | Category | Allowed Access |
|-------------------|----------|----------------|
| `SoundCtrl`, `AssetManager`, `GameRender`, `GameInputter` | Infrastructure services (Service Locator) | Anywhere globally |
| `GameData` (`config`/`score`/`select`/`musouData`) | Model | Read anywhere; match-state fields written only by their owning flow (select flow / `GameCtrl` / `GameLogic` scoring), not scattered across stages |
| `GameCtrl.gameRunData` / `MusouCtrl.gameRunData` | Controller internal state | Only `GameCtrl` and its sub-controllers; never written by Views |
| `EffectCtrl` | Domain service | Access via facade/injection; avoid scattering singleton calls |

## Controller Layer Split

| Layer | Package | Responsibility |
|-------|---------|----------------|
| Global | `ctrler.*` | Match lifecycle, effects, loading, LAN, Musou sessions |
| Entity | `fighter.ctrler.*` | Per-fighter MC / input / AI / camera / voice; internal MC coordination in `fighter.ctrler.mc.*` |

## Naming Conventions (`Ctrl` / `Handler` / `Flow` / `Session`)

| Suffix | Meaning | Examples |
|--------|---------|----------|
| `Ctrl` | Controller / facade with independent lifecycle | `GameCtrl`, `TrainingCtrl`, `GameMainLogicCtrl` |
| `Handler` | Collaborator under a facade (no standalone session) | `Effect*Handler`, `FighterMc*Handler` |
| `Flow` | Stepwise state machine | `ISelectModeFlow` |
| `Session` | Match mode session | `VersusFightSession` |
| `Util` / `Factory` | Stateless static utility | `GameSpriteUtil`, `GameRunFactory`, `LANUtils` |

Keep existing `*Ctrler` names on Flash IDE timeline surfaces (`FighterCtrler`, etc.) — do not rename them.

## Flash IDE Frozen Surface

Do **not** change `FighterCtrler.initFighter` → `main_mc.initFighter({ fighter_ctrler, mc_ctrler, effect_ctrler, camera_ctrler })` injected names or `$mc_ctrler` timeline APIs unless coordinated across all fighter SWFs.
