# Authoring `.agents` Docs (AI)

Audience: AI only. Neither `AGENTS.md` nor `.agents/*.md` is meant for human readers. Follow this spec when **creating or updating** files in `.agents/`. Human-facing docs live in `docs/CHANGELOG.md`, `docs/HOW2BUILD.md`, and `README.md`.

Existing docs: `AGENTS.md` (entry index) ← `modules.md`, `build_order.md`, `map.md`, `components.md`, `code_style.md`, `json_style.md`, `packs.md`, `comment.md`, `codegen.md`, `kyolib.md`, `warmup.md`, `i18n.md`, `bat_script.md`, `jsfl.md`, `doc_rules.md`.

---

## MUST

| # | Rule |
|---|------|
| 1 | Tag titles with their purpose, e.g. `(AI)` or `Quick Reference (AI)`, and open with 1–2 sentences explaining **when to read and what it solves** |
| 2 | Optimize for decisions and execution: hard rules, lookup tables, minimal examples; no tutorial prose, storytelling, or padding |
| 3 | Prefer tables over paragraphs; lead with `MUST` / `NEVER` / topic→entry tables |
| 4 | Keep rules intact: be concise without dropping semantics; when unsure, retain the constraint and link to its source (e.g. `Project.xml`, ASDoc) |
| 5 | One purpose per file; short lowercase snake_case filenames: `topic.md` |
| 6 | Place files directly under `.agents/` **root** (unless explicitly asked to create a subdirectory) |
| 7 | Use relative paths for cross-references; add a row in `AGENTS.md` for any doc that needs session-level discovery |
| 8 | Line separator `CRLF`; **English prose**; tag fenced code blocks with language (`actionscript`, `json`, `bat`, etc.) |
| 9 | Code examples must conform to [`code_style.md`](code_style.md); comment examples must conform to [`comment.md`](comment.md) |
| 10 | Index docs (like [`map.md`](map.md)) record entry points and boundaries only — never a class-by-class dump |

## NEVER

- Write human tutorials, long "why" essays, or filler templates ("N design principles", etc.)
- Duplicate large blocks across `AGENTS.md` and `.agents/*.md` (edit one place and link to it)
- Create unnecessary per-class "memory cache" docs
- Leave stale paths in place (fix index drift immediately instead of opening a shadow doc)
- Copy the verbose structure of human-facing docs (`README.md`, `docs/CHANGELOG.md`) into `.agents/`

---

## Recommended Skeleton

```markdown
# Topic (AI)

One sentence: when to read + source of truth (optional link).

---

## MUST
| # | Rule |
|---|------|
| 1 | ... |

## NEVER
- ...

## Pattern Quick Reference / Lookup Table
(Shortest useful code or table)

## (Optional) Source Config Keys
(Only when mapping 1:1 to an external config file)
```

Quick-reference / map docs can be even shorter: opening line + 1–2 tables (see [`map.md`](map.md)).

---

## Where Things Belong

| Need | Approach |
|------|----------|
| Hard formatting / commenting constraints | Dedicated spec file (`code_style.md` / `comment.md`) |
| Code structure / naming / singletons / workflow | [`codegen.md`](codegen.md) |
| Fuzzy issue lookup | Single compact index table (`map.md`); default to primary active module |
| Hidden gotchas & prohibitions | Short note or fold into `map.md` / relevant spec; few and sharp |
| Class-level responsibilities | Put in source ASDoc, not `.agents/` caches |

Before creating a new doc, ask: can this extend an existing file? If yes, don't create a new one.

---

## Final Checklist

- [ ] Opening tells you in 5 seconds whether to read it
- [ ] No long duplication with `AGENTS.md` or sibling docs
- [ ] Linked from `AGENTS.md` if global discovery is needed
- [ ] Concise without losing any constraint
