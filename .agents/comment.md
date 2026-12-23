# Code Comment Specification (AI)

Source standard: [ASDoc](https://airsdk.dev/docs/development/asdoc-comments). **Mandatory** when generating or completing AS3 comments. Write prose in **English**; preserve existing `@author`, `@version`, etc. See [`code_style.md`](code_style.md) for code formatting.

**When only adding documentation, never alter business logic** (do not delete implementations or remove dead code unless explicitly asked).

---

## MUST

| # | Rule |
|---|------|
| 1 | `public`/`protected` classes, interfaces, constructors, methods, properties, and events → **complete ASDoc** |
| 2 | `private` fields → `/** @private */` (optionally with a short note); full API doc not required |
| 3 | Structure = main description + `@` tag block; main description ends before the first line-leading `@` (except `@private`, which may appear anywhere) |
| 4 | Place doc comments directly above the declaration; never put `import` statements between a class comment and `class` |
| 5 | First sentence is a complete summary; no `<p>` around the first paragraph; wrap subsequent paragraphs in `<p>...</p>` |
| 6 | HTML must be well-formed XHTML pairs; use `<code>` for inline code; escape `<`, `>`, `@` as `&lt;`, `&gt;`, `&#64;` |
| 7 | `@param` names and order must match the signature; document return values with `@return`; document thrown errors with `@throws` |
| 8 | Cross-reference with `@see`, **not** `{@link}`; no HTML inside `@see`; never link private members |
| 9 | Wrap `@example` code in `<listing version="3.0">`, **not** `<pre>` |
| 10 | Include a short `@example` on simple utility/helper methods |
| 11 | Document the getter completely; mark the matching setter with `/** @private */` only |
| 12 | Events: comment above `[Event]` uses `@eventType Class.CONST`; constant uses `@eventType eventName` |
| 13 | Place `[Event]` metadata blocks before the class comment; place the class comment after all `[Event]` tags and immediately before `class` |
| 14 | Logic comments: use `//` on complex, critical, or non-obvious blocks to state what it does; use `/** */` (not `//`) for field/local descriptions |
| 15 | Use JSDoc (not ASDoc) for JS bridge code; see [`jsfl.md`](jsfl.md) for `tools/jsfl` |

## NEVER

- Force boilerplate templates ("N design principles / N steps / N performance notes")
- Reference business class names as part of the spec itself (keep spec self-contained)
- Pad simple utility classes with filler sections
- Write `//` comments that merely restate obvious code
- Reference `private` members from public descriptions or `@see`
- Put cross-module `@see` targets in `CORE_Shared` or `LIB_KyoLib` (standalone ASDoc builds cannot resolve them)

## Level of Detail

- Complex managers: richer main description + examples
- Algorithm classes: clear public API docs; private internals may be `@private` only
- Simple utilities: concise purpose + `@param`/`@return` is enough

---

## Form and Tag Order

```actionscript
/**
 * Concise first-sentence summary.
 *
 * <p>Second paragraph.</p>
 *
 * @param name Description.
 * @return Description.
 * @throws ErrorType Description.
 * @default value
 * @eventType ...
 * @example
 * <listing version="3.0">
 * // ...
 * </listing>
 * @see #otherMethod()
 * @author x
 * @version 1.0
 */
```

Recommended tag order: `@param` → `@return` → `@throws` → `@default` → `@eventType` → `@example` → `@see` → `@author`/`@version`/`@since`

| Tag | Notes |
|-----|-------|
| `@param name desc` | Name and order match signature |
| `@return desc` | Omit the type name (already in signature) |
| `@throws Type desc` | |
| `@see ref [text]` | See table below |
| `@default v` | When there is an explicit default value |
| `@example` + `<listing version="3.0">` | Required for simple methods |
| `@eventType` | Links `[Event]` doc ↔ constant |
| `@private` | Exclude from docs / private fields / setters |
| `@inheritDoc` | Preferred for overrides/implementations |
| `@copy Class#member` | Copy docs outside an inheritance chain |

### `@see`

| Syntax | Meaning |
|--------|---------|
| `@see #method()` | Method in same class (include `()`) |
| `@see #prop` | Property in same class |
| `@see OtherClass` | Class in same package |
| `@see flash.events.Event` | Fully qualified class in another package |
| `@see flash.events.Event#type` | Property on another class |
| `@see flash.events.Event#clone()` | Method on another class |
| `@see http://... Label` | External URL |

**Public shared modules** (`CORE_Shared`, `LIB_KyoLib`): `@see` may **only** point to symbols within the same module or Flash/AIR runtime APIs; **never** link to other project modules (such as `SHELL_*`, `CORE_KernelLogic`, `CORE_Components`), because standalone ASDoc builds cannot resolve them. Mention implementing modules in prose instead of cross-module `@see`.

---

## Member Patterns

```actionscript
// ----- Event + Class -----
/**
 * Dispatched when loading finishes.
 * @eventType DemoLoader.LOAD_COMPLETE
 */
[Event(name='loadComplete', type='flash.events.Event')]
/**
 * Example loader.
 * <p>Constraint description.</p>
 * @example
 * <listing version="3.0">
 * var L:DemoLoader = new DemoLoader(3);
 * L.load('a.xml');
 * </listing>
 * @see flash.events.EventDispatcher
 * @see #load()
 */
public class DemoLoader extends EventDispatcher {

// ----- Event Constant -----
/**
 * The <code>type</code> value for the <code>loadComplete</code> event.
 * @eventType loadComplete
 */
public static const LOAD_COMPLETE:String = 'loadComplete';

// ----- Property -----
/**
 * Most recent URL.
 * @default null
 */
public var lastUrl:String = null;

// ----- Private Fields -----
/** @private Timeout in milliseconds */
private var _timeout:int;
/** @private */
private var _busy:Boolean;

// ----- Getter / Setter -----
/**
 * Whether a load is currently in progress.
 * @return <code>true</code> if busy.
 * @default false
 */
public function get busy():Boolean { return _busy; }
/** @private */
public function set busy(value:Boolean):void { _busy = value; }

// ----- Simple Method + Short Example -----
/**
 * Formats a resource key.
 * @param id Numeric ID from 0–999.
 * @return Formatted key such as <code>res_007</code>.
 * @example
 * <listing version="3.0">
 * DemoLoader.formatKey(7); // 'res_007'
 * </listing>
 */
public static function formatKey(id:int):String { /*...*/ }

// ----- Complex Method -----
/**
 * Starts loading.
 * <p>Completes synchronously on cache hit; only one active load is allowed at a time.</p>
 * @param url Non-empty resource URL.
 * @throws ArgumentError If url is invalid.
 * @throws Error If already loading.
 * @see #busy
 * @example
 * <listing version="3.0">
 * loader.load('assets/demo.txt');
 * </listing>
 */
public function load(url:String):void {
    // Cache hit: complete synchronously
    if (_cache[url] != null) { /*...*/ }
}

// ----- Interface -----
/** Disposable resource. @see SomeImpl */
public interface IDisposable {}

// ----- File-Private Helper Class -----
/** Request slot. @private */
class RequestSlot { /*...*/ }

// ----- Override -----
/** @inheritDoc */
override public function toString():String { return '[DemoLoader]'; }
```

### Member Summary

| Member | Key Points |
|--------|------------|
| Class / Interface | First-sentence responsibility; interfaces `@see` implementations |
| Method / Constructor | `@param`/`@return`/`@throws`; simple → `@example`; complex → main prose as needed |
| Property | Constraints; explicit default → `@default` |
| Private method | One sentence or `@private` only; `//` inside body |
| Hidden `public`/`protected` | Mark `@private` (e.g. setters) |

---

## Logic Comments

```actionscript
/** Maximum retry count */
var maxRetry:int = 3;
// Hit the network only on cache miss
if (!_cache[url]) {
    fetchMerged(url);
}
```

---

## Batch Completion Workflow

1. Cover all `public`/`protected` APIs plus `/** @private */` on private fields
2. Add `@example` on simple methods; add `@param`/`@return`/`@throws`/`@see` on complex ones
3. Keep completion summaries to one sentence (e.g. "Completed ASDoc for `X`.")
