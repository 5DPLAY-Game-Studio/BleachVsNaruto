# Config JSON Style (AI)

When to read: creating or editing `shared/assets/assets/config/*.json` (including new configs or XML migrations).
Examples: `mission.json`, `select.json`, pack `meta.json` / `packs.json`.
For character/map pack layout and loading rules, see [`packs.md`](packs.md). Language pack format is covered in [`i18n.md`](i18n.md) and does not use these layout rules.

---

## MUST

| # | Rule |
|---|------|
| 1 | Indentation: **2 spaces**; UTF-8; **CRLF** (`\r\n`) line endings; data field keys in **`snake_case`** |
| 2 | Compact object arrays: `"key": [{` … `}, {` … `}]` (`[` on same line as first `{`, `}, {` between elements) |
| 3 | Properties of objects inside `[{` indent **+4** relative to the key line (matches `mission`, `map`, `select`) |
| 4 | When keys in the same object have different lengths, **align on `:`** (pad spaces between closing `"` and `:`) |
| 5 | String arrays (such as `fighter`, `more_fighter`, `says`) put **one item per line** |
| 6 | Short numeric arrays may stay on a single line: `[-10, 0]` |
| 7 | Put one blank line between logical sections (e.g. between `path` and `data`, or top-level blocks) |
| 8 | On the parser side, use `initByObject` + `AssetManager.I.loadJSON`; do not add XML fallback paths for migrated configs |
| 9 | Explicitly write CRLF when generating JSON from scripts (e.g. Python `Path.write_text(..., newline='\r\n')`) |
| 10 | Batch formatter: `python tools/script/py/format_json.py` (defaults to `shared/assets/assets/**/*.json`) |

## NEVER

- Use stock `json.dump` fully expanded object arrays: `"key": [\n  {\n    ...\n  },\n  {` (unless the file contains no object arrays)
- Use `camelCase` for config data fields (keep legacy exceptions like `hasWarning` untouched)
- Apply `language/*.json` key rules to gameplay configs (or vice versa)
- Save with LF (`\n`) or mixed line endings; always use CRLF

---

## Layout Quick Reference

```json
{
  "stage_setting": {
    "layout": {
      "x"     : 0,
      "width" : 800,
      "height": 600
    }
  },
  
  "char_list": [{
      "offset": [40, -40],
      "item"  : [{
          "id"          : "ichigo",
          "more_fighter": [
            "ichigo_bankai",
            "ichigo_vizored"
          ],
          "offset"      : [-10, 0]
        }, {
          "id"    : "renji",
          "offset": [-20, 0]
        }, {}, {}]
    }]
}
```

| Detail | Convention |
|--------|------------|
| Empty slots | `{}` is valid; keep empty placeholders inside `item` arrays |
| Optional fields | Omit the key when absent (do not pad with `null` or `""` unless semantically required) |
| Path block | Asset configs may have `"path": { ... }` followed by `"data": [{ ... }]` |

---

## Loading Map

| Config | Loader | Parser |
|--------|--------|--------|
| `packs.json` + `packs/**/meta.json` | `PackRegistry` | `FighterModel` / `AssisterModel` / `MapModel` |
| `select.json` | `loadJSON` | `SelectStageConfigVO.initByObject` |
| `mission.json` | `loadJSON` | `MissionModel.initByObject` |

---

## Fighter Pack `meta.json` / `packs.json`

```json
{
  "pack": "ichigo",
  "kind": "fighter",
  "file": "ichigo.swf",
  "path": {
    "face": "face/"
  },
  "variants": [{
      "id"         : "ichigo",
      "name"       : "Ichigo Kurosaki",
      "comic_type" : 0,
      "start_frame": 1,
      "faces": {
        "face"    : "ichigo.png",
        "face_big": "ichigo_b.png",
        "face_bar": "ichigo_m.png",
        "face_win": "ichigo_w.png"
      },
      "says": [
        "..."
      ],
      "bgm": {
        "url" : "character/ichigo.mp3",
        "rate": 70
      },
      "hasWarning": true
    }]
}
```

```json
{
  "fighters": [
    "ichigo"
  ],
  "assists": [
    "kon"
  ],
  "maps": [
    "xianshi"
  ]
}
```

| Detail | Convention |
|--------|------------|
| `path.face` | Defaults to `face/`; `faces.*` uses bare filenames (legacy `face/xxx.png` still tolerated) |
| `file` | SWF filename inside the pack |
| `kind` | `fighter` / `assist` / `map` |
| Generated registry | Characters: `path = packs/fighters\|assists/`; Maps: `path.map = packs/maps/` |

---

## Map Pack `meta.json`

```json
{
  "pack": "xianshi",
  "kind": "map",
  "id"  : "xianshi",
  "name": "Karakura Town",
  "file": "xianshi.swf",
  "img" : "xianshi.png",
  "bgm" : "city.mp3"
}
```

| Detail | Convention |
|--------|------------|
| `file` | Optional (e.g. `random` has no SWF) |
| `img` | Map-select thumbnail; defaults to `<id>.png` if omitted |
| `bgm` | Relative to global `bgm/`; optional |
