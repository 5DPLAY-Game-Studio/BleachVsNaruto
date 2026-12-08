# Code Style (AI)

Source: [`.idea/codeStyles/Project.xml`](../.idea/codeStyles/Project.xml). **Mandatory** when generating or editing AS3 code. Concise ruleset for AI, not a human tutorial.

For ASDoc conventions, see [`comment.md`](comment.md).

---

## MUST

| # | Rule |
|---|------|
| 1 | Line separator: `CRLF` |
| 2 | Single-quoted strings `'...'`; terminate statements with `;` |
| 3 | End-of-line `{`: `package`, `class`, `interface`, methods, `if`, `else`, `while`, `for`, `do`, `try`, `catch`, `finally`, `switch` all open `{` at the end of the same line |
| 4 | `if`, `while`, `for`, `do-while` **always** use braces (even for single-line bodies) |
| 5 | `else`, `catch`, `finally` start on a **new line** (never on the same line after `}`) |
| 6 | Inside `switch`, `case` and `default` are **not** indented relative to `switch` |
| 7 | Adjacent `var` declarations align on **`=`** (do not align `:` or trailing `;`) |
| 8 | Object literal properties align on **`:`** |
| 9 | Multiline method **parameters** align on **`:`** (authoring convention; IDEA has no setting for this) |
| 10 | All wrapping rules are **wrap if long** (`*_WRAP=1`); keep short expressions on one line |
| 11 | `for`: **only wrap when the header condition is long**; short loops must stay single-line |
| 12 | When wrapped: `(` of calls/params/`for` stays at the **end of the opening line**; `)` goes on its **own line** |
| 13 | Wrapped arrays: `[` stays at the end of the assignment line; `]` goes on its own line |
| 14 | Wrapped assignment: `=` goes at the **start of the next line** |
| 15 | Align continuation lines for chained calls, binary/ternary ops, and `extends`/`implements` |
| 16 | **Post-edit check**: reopen edited files and verify no accidental blank lines were introduced (double-spaced lines, `\n\n` runs, CRLF doubling); strip unintended blank lines immediately |
| 17 | Simplify unnecessary temporary variables (inline if used once and does not aid readability) |
| 18 | Separate logically related code blocks with a **blank line** (e.g. assignment group / call group / listener setup) |
| 19 | Add a **blank line** before a `return` with a value (except when `return` is the sole statement in its block) |

## NEVER

- Double-quoted `"` strings (unless strictly required)
- Opening `{` on a new line (Allman style)
- Braceless `if (x) stmt;`
- `} else {` / `} catch` / `} finally` on the same line
- Splitting short `for` loops across multiple lines for no reason
- Putting `(` on a new line (`foo\n(` — must be `foo(`)
- Leaving extra blank lines after every line or other unintended blank lines after edits or batch replacements

---

## Pattern Quick Reference

```actionscript
// Quotes / semicolons / end-of-line {
package p {
public class C extends Sprite
    implements IDisposable, IUpdatable {
    public function f():void {
        if (ok) {
            a();
        }
        else {
            b();
        }
    }
}
}

// var aligned on = ; object properties aligned on :
var id:int             = 1;
var displayName:String = 'naruto';
var cfg:Object = {
    x    : 10,
    y    : 20,
    width: 100
};

// else/catch/finally on new line; case unindented
try {
    load();
}
catch (e:Error) {
    handle(e);
}
finally {
    cleanup();
}
switch (state) {
case STATE_IDLE:
    idle();
    break;
default:
    reset();
    break;
}

// Short for: single line; long for: wrap
for (var i:int = 0; i < list.length; i++) {
    process(list[i]);
}
for (
    var i:int = 0;
    i < team.fighters[slot].comboHistory.length;
    i++
) {
    process(team.fighters[slot].comboHistory[i]);
}

// Long calls/params: ( at EOL + aligned args + ) on own line; params aligned on :
fighter.attack(
    target,
    damage,
    hitType
);
public function bind(
    key    :String,
    handler:Function,
    once   :Boolean = false
):void {
}

// Long assignment / binary / ternary
var message:String
    = 'load complete: ' + fileName;
value = left
      + middle
      + right;
label = ready
    ? 'ok'
    : 'wait';

// Aligned chain; wrapped array
result = service
    .load(id)
    .then(parse)
    .done();
var ids:Array = [
    1,
    2,
    3
];
```

---

## IDEA Config Keys (Mapped to Conventions)

| Key | Value | Meaning |
|-----|-------|---------|
| `LINE_SEPARATOR` | CRLF | |
| `USE_DOUBLE_QUOTES` | false | Single quotes |
| `FORCE_QUOTE_STYlE` / `FORCE_SEMICOLON_STYLE` | true | |
| `BRACE_STYLE` / `CLASS_BRACE_STYLE` / `METHOD_BRACE_STYLE` | 1 | End-of-line `{` |
| `IF/WHILE/FOR/DOWHILE_BRACE_FORCE` | 3 | Always use braces |
| `ELSE/CATCH/FINALLY_ON_NEW_LINE` | true | |
| `INDENT_CASE_FROM_SWITCH` | false | |
| `ALIGN_OBJECT_PROPERTIES` | 1 | Align objects on `:` |
| `ALIGN_VAR_STATEMENTS` | 2 | Align `var` on `=` |
| `ALIGN_MULTILINE_*` (chain/call args/binary/ternary/extends/array) | true | |
| All `*_WRAP` | 1 | Wrap if long |
| `CALL/METHOD/FOR_*_LPAREN_ON_NEXT_LINE` | false | `(` at EOL |
| `CALL/METHOD/FOR_*_RPAREN_ON_NEXT_LINE` | true | `)` on new line |
| `ARRAY_INITIALIZER_LBRACE_ON_NEXT_LINE` | false | `[` at EOL |
| `ARRAY_INITIALIZER_RBRACE_ON_NEXT_LINE` | true | `]` on new line |
| `PLACE_ASSIGNMENT_SIGN_ON_NEXT_LINE` | true | `=` on next line start |
| `REFORMAT_C_STYLE_COMMENTS` / `WRAP_COMMENTS` | true | |
| (No IDEA key) Align multiline params on `:` | Authoring rule | Must align manually when writing |
