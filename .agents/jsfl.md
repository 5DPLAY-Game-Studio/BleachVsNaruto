# JSFL Script Conventions (AI)

When to read: creating or editing `tools/jsfl/*.jsfl`, or driving Adobe Animate from bat via `-run-jsfl`. See [`modules.md`](modules.md) (`tools`) for layout and [`bat_script.md`](bat_script.md) for the bat side.

Reference implementations: `tools/jsfl/publish_flashsrc.jsfl` (non-interactive), `tools/jsfl/Batch Release.jsfl` (interactive).

---

## MUST

| # | Rule |
|---|------|
| 1 | Path: `tools/jsfl/<name>.jsfl`; line endings: **CRLF**; engine is **ES3 + JSFL extensions** (no `let`/`const`/`=>`/`Promise`; use `var` + indexed `for`) |
| 2 | File header: GPL license block + file-level JSDoc (responsibility, caller, interactive vs non-interactive, result contract) |
| 3 | Comments use **JSDoc (English)**, not ASDoc; document functions with `@param` / `@return`; use short `//` on key branches; avoid debug comment clutter |
| 4 | Use double-quoted strings `"..."` (matching existing JSFL; **do not** apply AS3 single-quote style) |
| 5 | Put `else` / `catch` on a **new line**; always use braces for `if`/`for`/`while`/`try` |
| 6 | Check `FLfile.listFolder` results for null/empty before iterating; never assume an array is returned |
| 7 | Wrap document open/publish/close in `try`/`catch`; **always attempt** `doc.close(false)` regardless of success/failure to prevent lingering tabs |
| 8 | Keep batch-publish collection rules consistent with existing scripts: `*.fla` in current folder; if `subdir/subdir.xfl` exists, add it as a whole package without recursing inside; otherwise recurse into subdirectories |
| 9 | Keep reusable URI helpers in the same file: `normalizeDirURI` (strip trailing `/`/`\`), `toRelPath`, `dirnameURI`, `winPathToURI`; compute relative paths with `split(root).join("")` rather than single-occurrence `replace` |
| 10 | Non-interactive scripts: **never** call `browseForFolderURL`; read root path from `tools/script/log/_*.txt` written by bat or fall back relative to `fl.scriptURI`; call `fl.quit()` before exit (wrapped in `try`) |
| 11 | Result files read by bat: write failure code (e.g. `"1"`) on startup, overwrite with success code (e.g. `"0"`) only when all items succeed; first line must be the code for `for /f` parsing |
| 12 | Interactive scripts may keep `browseForFolderURL` + `langObj` (`zh_CN`/`en_US`/`ja_JP`/`ko_KR`, default `en_US`); `getLangText` must fall back safely |

## NEVER

- Open a folder picker dialog in a non-interactive batch script
- Call `openDocument` / `publish` / `close` without `try`/`catch` (one bad file should not abort the batch)
- Use `for each` over a potentially `null` `listFolder` return value
- Force AS3 [`code_style.md`](code_style.md) single quotes or package syntax onto JSFL
- Re-implement bat's `INIT_LANG` / bat language resources inside JSFL (interactive i18n uses in-script `langObj`)
- Skip `fl.quit()` after writing the result file in non-interactive mode (causes `-run-jsfl` to hang)

---

## Script Responsibilities

| Script | Scenario | Root Path | Result |
|--------|----------|-----------|--------|
| `publish_flashsrc.jsfl` | `publish.bat` / `-run-jsfl` | `_publish_root.txt` or relative fallback | `_publish_result.txt` first line `0`/`1` |
| `Batch Release.jsfl` | Manual run inside IDE | `browseForFolderURL` | `fl.trace` only |

Log/temp directory: `tools/script/log/` (see [`bat_script.md`](bat_script.md)).

---

## Pattern Quick Reference

```javascript
/**
 * One-sentence file responsibility.
 * Caller / interactivity / result contract.
 */

var LOG_TAG = "[my_jsfl]";
var trace = fl.trace;

main();

/**
 * Entry point description.
 */
function main() {
	// ...
}

/**
 * @param {string} dirUrl Search directory URI
 * @return {string[]} List of publishable file URIs
 */
function getFilesByDir(dirUrl) {
	var files = [];
	var flaFileList = FLfile.listFolder(dirUrl + "/*.fla", "files");
	if (flaFileList) {
		for (var i = 0; i < flaFileList.length; i++) {
			files.push(dirUrl + "/" + flaFileList[i]);
		}
	}
	// ... matching .xfl package / recursion
	return files;
}

/**
 * @param {string} file File URI
 * @return {boolean} Whether publishing succeeded
 */
function publishFile(file) {
	var doc = null;
	try {
		doc = fl.openDocument(file);
	}
	catch (e) {
		return false;
	}
	if (!doc) {
		return false;
	}
	var ok = false;
	try {
		doc.publish();
		ok = true;
	}
	catch (e) {
		// Log error
	}
	try {
		doc.close(false);
	}
	catch (e) {
		// Close failure does not change publish outcome
	}
	return ok;
}
```

---

## Bat Integration (Non-Interactive)

1. Bat writes `tools/script/log/_publish_root.txt` (Windows path or `file://` URI, UTF-8 without BOM)
2. Bat deletes old `_publish_result.txt`, then runs `Animate.exe -run-jsfl "...\publish_flashsrc.jsfl"`
3. JSFL writes `"1"` on startup → overwrites with `"0"` if all succeed → calls `fl.quit()`
4. Bat reads the first line of the result file; **never rely on** Animate's process exit code

When adding a new batch tool of this kind, pair `_xxx_root.txt` / `_xxx_result.txt` consistently and document it in both the `.bat` header and the JSFL header JSDoc.
