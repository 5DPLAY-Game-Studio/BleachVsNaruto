# AGENTS (AI)

Audience: AI only. Developers do not maintain or read this file. Session entry point: open the relevant doc below on demand; do not duplicate rules back into this file.

| When | Open |
|------|------|
| Unsure which top-level directory to edit | [`.agents/modules.md`](.agents/modules.md) |
| Checking/modifying build chain & ASDoc embed order | [`.agents/build_order.md`](.agents/build_order.md) |
| Fuzzy lookup inside `CORE_KernelLogic` | [`.agents/map.md`](.agents/map.md) |
| Writing/editing `CORE_Components` (Animate components) | [`.agents/components.md`](.agents/components.md) |
| Writing/editing AS3 code formatting | [`.agents/code_style.md`](.agents/code_style.md) |
| Writing/editing gameplay JSON in `shared/assets/.../config` | [`.agents/json_style.md`](.agents/json_style.md) |
| Writing/editing character/map packs (`packs/**` / `packs.json`) | [`.agents/packs.md`](.agents/packs.md) |
| After creating/editing files | Double-check for accidental blank lines → [`.agents/code_style.md`](.agents/code_style.md) |
| Writing/completing ASDoc & logic comments; **no cross-module `@see` in shared modules** | [`.agents/comment.md`](.agents/comment.md) |
| Preferred `LIB_KyoLib` APIs; **`kyo.air.*` is AIR-only** | [`.agents/kyolib.md`](.agents/kyolib.md) |
| Singletons/naming/types/reuse; **no empty constructors on static utility classes** | [`.agents/codegen.md`](.agents/codegen.md) |
| Adding first-interaction stutter sources / changing warmup | [`.agents/warmup.md`](.agents/warmup.md) |
| Writing/editing i18n keys, `GetLang` / `TraceLang`, dialog copy | [`.agents/i18n.md`](.agents/i18n.md) |
| Writing/editing `tools/script` bat / lang / func | [`.agents/bat_script.md`](.agents/bat_script.md) |
| Writing/editing `tools/jsfl` | [`.agents/jsfl.md`](.agents/jsfl.md) |
| Creating a new AI markdown doc in `.agents/` | [`.agents/doc_rules.md`](.agents/doc_rules.md) |

## Wrap-Up

When project files were modified during a task: draft one concise English git commit message matching recent `git log` conventions and include it at the end of your response. Provide the message only; do not run `git commit`.
