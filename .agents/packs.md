# Character & Map Packs (AI)

When to read: creating or editing `shared/assets/assets/packs/**`, `config/packs.json`, or pack merge/validation scripts.
JSON formatting must still follow [`json_style.md`](json_style.md).

---

## MUST

| # | Rule |
|---|------|
| 1 | Character granularity is per **SWF pack** (one folder = one `.swf` + multiple `start_frame` variants); maps are **one ID per pack** |
| 2 | Fighters: `packs/fighters/<pack>/`; Assisters: `packs/assists/<pack>/`; Maps: `packs/maps/<id>/` |
| 3 | Source of truth is each pack + [`config/packs.json`](../shared/assets/assets/config/packs.json); `fighter.json`, `assist.json`, and `map.json` are no longer maintained |
| 4 | Characters: `meta.path.face` + bare filenames; Maps: `file` and `img` are filenames inside the pack, `bgm` is relative to global `bgm/` |
| 5 | Discovery: built-in manifest first; AIR also scans `assets/mods/fighters|assists|maps/` (matching IDs **override**) |
| 6 | Missing packs degrade gracefully: never throw and crash the game over a missing ID |
| 7 | Display text lives under **`language.{locale}`**: fighters/assisters use `language.{locale}.name` / `says` (keyed by variant `id`); maps use `language.{locale}.name`; **do not** move pack text into global `language/*.json` |

## NEVER

- Split `select.json` or `mission.json` into character/map packs
- Use AIR `File` APIs directly inside Kernel generic loading paths (shells inject `PackRegistry.extraPackRootsProvider`)
- Share the same pack directory tree between assisters and fighters
- Move character names or quotes into `config/language/*.json` (pack copy stays in `meta.json`)
- Put `name` or `says` inside `variants[]` or at the `meta.json` root (they belong under `language.{locale}`)

---

## Directory Layout

```text
packs/fighters/<pack>/meta.json + <file>.swf + face/
packs/assists/<pack>/...
packs/maps/<id>/meta.json + <id>.swf + <id>.png
config/packs.json          # { fighters, assists, maps }
mods/maps/<id>/            # AIR external overrides
```

## Map `meta.json` Example

```json
{
  "pack": "xianshi",
  "kind": "map",
  "id"  : "xianshi",
  "language": {
    "zh-CN": {
      "name": "Karakura Town"
    },
    "en": {
      "name": "Karakura Town"
    }
  },
  "file": "xianshi.swf",
  "img" : "xianshi.png",
  "bgm" : "city.mp3"
}
```

Map-select entries without an SWF (like `random`) omit `file`. `language.zh-CN.name` may be a string; additional locales sit alongside it.

## `meta.json` Localization (Fighters / Assisters)

`language` is grouped by **locale** (e.g. `zh-CN`, `en`), and each locale block indexes `name` and `says` by variant `id`. `PackRegistry` + [`PackLangUtil`](../CORE_KernelLogic/src/net/play5d/game/bvn/utils/PackLangUtil.as) resolve in order: active `LANGUAGE` → `zh-CN` → first available block. Individual fields may still use a locale map for fine-grained overrides.

```json
{
  "pack": "aizen",
  "kind": "fighter",
  "file": "aizen.swf",
  "path": { "face": "face/" },
  "language": {
    "zh-CN": {
      "name": {
        "aizen"   : "Sosuke Aizen",
        "aizen_gz": "Aizen (Betrayal)"
      },
      "says": {
        "aizen": [
          "Quote 1"
        ],
        "aizen_gz": [
          "Quote 1"
        ]
      }
    },
    "en": {
      "name": {
        "aizen"   : "Sosuke Aizen",
        "aizen_gz": "Aizen (Betrayal)"
      }
    }
  },
  "variants": [{
      "id"         : "aizen",
      "comic_type" : 0,
      "start_frame": 1,
      "faces"      : { "face": "aizen_captain.png" }
    }, {
      "id"         : "aizen_gz",
      "comic_type" : 0,
      "start_frame": 2,
      "faces"      : { "face": "aizen.png" }
    }]
}
```

The `lift-i18n` tool moves legacy root/`variants`/`language.name|says` fields into `language.zh-CN`.

## CLI Tools

| Command | Purpose |
|---------|---------|
| `python tools/script/py/pack_fighters.py migrate\|merge\|shorten\|lift-i18n\|doctor` | Character packs |
| `python tools/script/py/pack_maps.py migrate\|merge\|lift-i18n\|doctor` | Map packs |

## Loading

| Config | Loader | Parser |
|--------|--------|--------|
| `packs.json` + each `meta.json` | `PackRegistry` | `FighterModel` / `AssisterModel` / `MapModel` |
