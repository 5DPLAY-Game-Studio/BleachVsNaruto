# CORE_Components (AI)

When to read: editing the Animate IDE component library, timeline effect components, or `$xxx_ctrler` injection contracts. Standard gameplay tasks do not belong here (see [`modules.md`](modules.md)).

---

## Role

| Item | Description |
|------|-------------|
| Role | Draggable Animate component classes for `BleachVsNaruto_FlashSrc/.../#swc/component` (`component.xfl`) |
| Not | An in-game ECS or `SHELL` runtime module |
| Compile deps | Merged `CORE_Shared` + `LIB_KyoLib`; **must not** depend on `CORE_KernelLogic` at compile time |
| Runtime contract | `FighterMain` `main_mc.initFighter` injects dynamic properties; components resolve them up the `parent` chain |

---

## MUST

| # | Rule |
|---|------|
| 1 | Effect/action/camera components target the **FighterMain timeline**: recognize only the corresponding `$xxx_ctrler` |
| 2 | Perform capability checks before dynamic calls (`hasMethod` / `requireMethods`); emit `trace` diagnostics when injection or method is missing — never fail silently without logging |
| 3 | Route calls through the corresponding base class: `invokeEffect`, `invokeFighter`, `invokeMc`, `invokeCamera` (all backed by `BaseIdeCtrler.invokeCtrler`) |
| 4 | New components: extend the matching base class; prefer `bindNoArgCall` for zero-arg effects; keep XFL linkage class names stable |
| 5 | Use standard ASDoc comments only (see [`comment.md`](comment.md)); no section banners and no redundant `//` comments |
| 6 | Keep injected property names aligned with KernelLogic `initFighter` params: `$fighter_ctrler`, `$mc_ctrler`, `$effect_ctrler`, `$camera_ctrler` |

---

## NEVER

- Add fragile fallbacks for `Assister` / `Bullet` / `FighterAttacker` inside effect components (not supported on current effect paths)
- Import `CORE_KernelLogic` types directly from `CORE_Components`
- Refactor this module first when working on gameplay logic
- Introduce an ECS or component registry (few effects; over-engineering)
- Rename XFL linkage classes (`ShineEffect`, `ShakeEffect`, etc.) unnecessarily

---

## Injection Contract (FighterMain)

KernelLogic `FighterCtrler.initFighter` → character `main_mc`:

```actionscript
var $fighter_ctrler:*;
var $mc_ctrler:*;
var $effect_ctrler:*;
var $camera_ctrler:*;
function initFighter(param:Object):void {
    $fighter_ctrler = param.fighter_ctrler;
    $mc_ctrler      = param.mc_ctrler;
    $effect_ctrler  = param.effect_ctrler;
    $camera_ctrler  = param.camera_ctrler;
}
```

Equivalent timeline usage: `parent.$effect_ctrler.shine()`; component side: `IdeRuntimeUtils.findXxxCtrler(this)`.

Skin convention (Animate):

```text
ComponentRoot
  └── mc        // Shared template instance
        ├── titleTxt
        ├── textTxt
        └── bg  // Background symbol instance; auto-widens to fit preview text
```

If `mc` is absent, the base class falls back to looking up children with the same names directly on the root.

---

## Class Responsibility Quick Reference

| Class | Responsibility |
|-------|----------------|
| `BaseComponent` | Single-frame lifecycle; lazily creates `GameSpriteEntity` only inside `bindContext` |
| `BaseIdeCtrler` | Skin preview + `validateParam` / `updateCallPreview` / `invokeCtrler` |
| `BaseEffect` | `$effect_ctrler`; zero-arg effects use `bindNoArgCall` |
| `BaseFighter` | `$fighter_ctrler` + `invokeFighter` |
| `BaseMc` | `$mc_ctrler` + `invokeMc` |
| `BaseCamera` | `$camera_ctrler` + `invokeCamera` |
| Zero-arg effects (`Walk`/`Jump`/…/`End*`) | `bindNoArgCall(title, method)` |
| Parameterized effects | `[Inspectable]` + `refreshPreview` → `updateCallPreview`; format colors via `ColorUtils.asLiteral` |
| `BaseIdeCtrler.validateParam` | Validates non-empty / exact value / enum; shows full red error message on failure |
| `BaseIdeCtrler.updateCallPreview` | Displays `parent.$xxx_ctrler.method(...)` |
| `IdeRuntimeUtils` | Walks `parent` chain and validates dynamic methods |
| `GameSpriteEntity` | `$self`/`$target`/`$owner` (not invoked on main `IdeCtrler` path) |
| `ColorUtils` | Preview helper; `dec2hex` → `KyoColor.toHex`; `asLiteral` → `0x…` |

---

## Build Notes

- IDEA / `compc`: outputs `CORE_Components.swc` (validation / library)
- Animate: separately publishes `shared/lib/swc/ide/component.swc`; changing injected field names requires republishing character SWFs
- Renaming package strings (`GamePKGName`) silently breaks reflection paths
