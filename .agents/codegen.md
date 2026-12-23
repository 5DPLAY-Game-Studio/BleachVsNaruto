# Code Generation Conventions (AI)

When to read: creating/editing classes, naming, singletons, reuse, and task workflow. See [`code_style.md`](code_style.md) for formatting, [`comment.md`](comment.md) for comments, and [`modules.md`](modules.md) / [`map.md`](map.md) for module/package placement.

---

## MUST

| # | Rule |
|---|------|
| 1 | Prefer singletons for manager/tool classes with static accessor **`ClassName.I`**; write lazy init as **`_i ||= new ClassName()`** (consistent with existing managers) |
| 2 | Naming: classes `PascalCase`; methods/variables `camelCase`; constants `UPPER_SNAKE_CASE`; private members prefixed with `_` |
| 3 | Strong typing; avoid unnecessary `*` |
| 4 | Include appropriate error handling for critical operations (validation, throwing, or recoverable fallback matching neighboring code) |
| 5 | Prefer reusing `LIB_KyoLib`, `CORE_Utils`, and existing module utilities; do not reinvent the wheel |
| 6 | Keep it simple and solve the current problem; avoid over-engineering |
| 7 | Follow [`modules.md`](modules.md) for module placement (default: `CORE_KernelLogic`) |
| 8 | Proactively use local tools (read/search/read-only git) when context is needed; break large tasks into explicit steps |
| 9 | **Omit useless empty constructors**: never write parameterless empty constructors on static classes, singletons, or regular classes (including ones containing only `super();`), and do not write filler "constructor / do not instantiate" ASDoc. Put direct field initializers on field declarations instead of constructors |
| 10 | VO placement: save/mode/general → `data` / `data/vos`; fighter hitbox/model → `fighter/models`; fighter transient → `fighter/vos`; effect frame cache → `ctrler/effect`; input config stays in `input` |
| 11 | Keep new logic in its domain package; **never** dump domain logic into `utils/`. Only generic string/display/loading helpers belong in `utils` |

## NEVER

- Instantiate multiple copies via `new` when a manager/tool should be a singleton (unless existing API explicitly isn't a singleton)
- Write singleton lazy init as `if (!_i) { _i = new …; }` (use `_i ||= new …`)
- Break repo consistency (private fields without `_`, non-`UPPER_SNAKE_CASE` constants, etc.)
- Abuse `*` when a concrete type is known
- Introduce unnecessary abstraction layers or frameworks just for "elegance"
- Start broad changes on large tasks without a step plan
- Generate empty parameterless constructors `public function Xxx() { }` (including `super();`-only or boilerplate constructor ASDoc)
- Add new imports of concrete UI controls in `ctrler` / `fighter` / `data`, or mutate `ui/` static fields (write to `GameConfig`, dispatch events, or update data; existing `GameUI` facade calls excepted)
- Rename `main_mc.initFighter` injected property names or break `$mc_ctrler` / `$fighter_ctrler` / `$effect_ctrler` / `$camera_ctrler` timeline contracts (unless explicitly updating all fighter SWFs in sync)
- Create domain logic such as effect managers, LAN lockstep, or fighter state machines inside `utils/`

---

## Pure Static Utility Class

Omit the constructor when a class exposes only static APIs; AS3's implicit default constructor is sufficient.

```actionscript
public class FooUtils {
    public static function bar():void {
    }
}
```

---

## Singleton Pattern

Always use **`_i ||= new Xxx()`** for lazy initialization (not `if (!_i) { _i = new …; }`).

```actionscript
public class FooCtrl {
    private static var _i:FooCtrl;

    public static function get I():FooCtrl {
        _i ||= new FooCtrl();
        return _i;
    }
}
```

(Do not write an empty constructor when there is no initialization logic; expose **`FooCtrl.I`**. Initialize fields inline on declarations whenever possible.)

---

## Known Deviations from General Conventions

| Repo Convention | Compared to Standard AS3 / Common Practice |
|-----------------|--------------------------------------------|
| `ClassName.I` singleton | Repo-specific convention, not a language standard |
| Private `_` prefix | Not enforced by AS3; common in Flex/AS communities |
| Avoid `*` | Stricter than language defaults (AS3 permits `*`) |
| Prefer designated libs / Kernel | Project-specific architecture convention |
