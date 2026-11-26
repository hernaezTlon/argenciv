"""Flag UI text in web/js that is not routed through the i18n dictionary, and check the dictionary itself.

    python3 tools/i18n_audit.py            # report; exit 1 if anything is flagged
    python3 tools/i18n_audit.py --list F   # every flagged literal in files matching F

A literal is flagged when it looks like words a person reads (letters and a space, or a capitalised word) and is
not the key of a t()/tr() call. Lines can opt out with `// i18n-ignore` (for example console messages, CSS, URLs).
The dictionary check needs every key in web/js/i18n/strings.js to have both "es" and "en", and every tr("key")
used in the code to exist.
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS = ROOT / "web" / "js"
SKIP_DIRS = {"render/art", "dev", "i18n/"}
SKIP_FILES = {"icons.js", "i18n/strings.js"}
STR = re.compile(r"""(?P<q>["'])(?P<s>(?:\\.|(?!(?P=q)).)*)(?P=q)|`(?P<t>(?:\\.|[^`\\])*)`""", re.S)
WORDY = re.compile(r"[A-Za-zÁÉÍÓÚÑáéíóúñü]{3,}")
CODEISH = re.compile(r"^[\w\-./:#?=&%@\[\]()*>+~^$|,;]*$")  # ids, classes, selectors, paths


# Proper nouns and codes that read the same in both languages.
PROPER = {"Zonaprop", "INDEC", "EPH", "IGN", "CEPAL", "OEDE", "SIPA", "EMAE", "Argentina", "Escape", "Enter", "Tab", "ArrowLeft",
          "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown", "Backspace", "Delete", "Shift", "Control", "Meta", "Alt"}


def human(s: str) -> bool:
    s = re.sub(r"\$\{[^}]*\}", " ", s)          # template holes
    s = re.sub(r"<[^>]*>", " ", s)                # html tags
    s = re.sub(r"^[^<>]*>", " ", s)               # the tail of a tag opened before a ${} hole
    s = re.sub(r"<[^<>]*$", " ", s)               # a tag left open at a ${} hole
    s = re.sub(r"""[\w-]+=(["'])[^"']*\1?""", " ", s)  # attribute fragments
    if s.strip() in PROPER or re.fullmatch(r"[a-z]\w*(\.\w+)+", s.strip()):  # proper nouns, storage keys
        return False
    s = re.sub(r"&[a-z]+;|&#\d+;", " ", s)
    s = s.strip()
    if not s or not WORDY.search(s):
        return False
    if CODEISH.match(s) and not re.search(r"[A-ZÁÉÍÓÚ][a-záéíóúñ]+", s):
        return False
    if re.fullmatch(r"[a-z][\w-]*(\s+[a-z][\w-]*)*", s) and ("-" in s or "_" in s):  # class lists
        return False
    if ":not(" in s or re.search(r"\[[\w-]+(=[^\]]*)?\]", s):  # CSS selectors
        return False
    if re.fullmatch(r"[a-z]+[A-Z]\w*", s) or re.search(r"\b(sans-)?serif\b|\d+px\b", s):  # API names, font stacks
        return False
    if re.match(r"^(https?:|data:|M\s?-?\d|rgba?\(|#[0-9a-f]{3,8}\b|\d)", s):
        return False
    if re.fullmatch(r"[a-z]+(\s[a-z]+)*", s) and len(s.split()) <= 2 and len(s) < 16:  # short lower ids: "auto", "mouse move"
        return False
    return True


def tokens(text: str):
    """(line, kind, value, code_before) for every string literal and every literal run of a template literal.
    A small JS lexer: comments, strings, templates with nested ${...} (scanned as code) and regex literals."""
    i, n, line = 0, len(text), 1
    out = []
    stack = []  # brace depth per open template hole
    depth = 0
    last = ""  # last significant code char, to tell a regex from a division
    code_start = 0

    def before(pos):
        return text[max(0, pos - 80):pos]

    while i < n:
        c = text[i]
        if c == "\n":
            line += 1
        if c == "/" and text.startswith("//", i):
            j = text.find("\n", i)
            i = n if j < 0 else j
            continue
        if c == "/" and text.startswith("/*", i):
            j = text.find("*/", i + 2)
            j = n if j < 0 else j + 2
            line += text.count("\n", i, j)
            i = j
            continue
        if c in "'\"":
            j, buf = i + 1, []
            while j < n and text[j] != c:
                if text[j] == "\\":
                    buf.append(text[j:j + 2]); j += 2; continue
                if text[j] == "\n":
                    break
                buf.append(text[j]); j += 1
            out.append((line, "str", "".join(buf), before(i)))
            i, last = j + 1, "a"
            continue
        if c == "`" or (c == "}" and stack and stack[-1] == depth):
            if c == "}":
                stack.pop()
            start = i
            j, buf = i + 1, []
            while j < n:
                if text[j] == "\\":
                    buf.append(text[j:j + 2]); j += 2; continue
                if text[j] == "`":
                    break
                if text.startswith("${", j):
                    break
                if text[j] == "\n":
                    line += 1
                buf.append(text[j]); j += 1
            out.append((line, "tpl", "".join(buf), before(start) if c == "`" else ""))
            if j < n and text[j] == "`":
                i, last = j + 1, "a"
            else:
                stack.append(depth)
                i, last = j + 2, "("
            continue
        if c == "/" and (last in "(,=:[!&|?{};+-*%<>~^" or last == "" or re.search(r"\b(return|typeof|case)\s*$", text[max(0, i - 12):i])):
            j, cls = i + 1, False
            while j < n and text[j] != "\n":
                if text[j] == "\\":
                    j += 2; continue
                if text[j] == "[":
                    cls = True
                elif text[j] == "]":
                    cls = False
                elif text[j] == "/" and not cls:
                    break
                j += 1
            i = j + 1
            while i < n and text[i].isalpha():
                i += 1
            last = "a"
            continue
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
        if not c.isspace():
            last = c if not (c.isalnum() or c in "_$") else "a"
            if c.isalpha():
                # keywords that precede a regex
                pass
        i += 1
    return out


def scan(path: Path):
    out = []
    text = path.read_text(encoding="utf-8")
    lines = text.split("\n")
    for ln, kind, s, before in tokens(text):
        src = lines[ln - 1] if ln - 1 < len(lines) else ""
        if "i18n-ignore" in src or re.search(r"console\.\w+\(|new Error\(|\.font\s*=", src):  # logs, thrown errors, canvas fonts
            continue
        if kind == "str" and re.search(r"\b(?:t|tr|tn|tOr|T|L)\(\s*$", before):  # the key of a t() call
            continue
        if kind == "str" and re.search(r"\b(from|import)\s*\(?\s*$", before):  # module paths
            continue
        if re.search(r"(querySelector(All)?|closest|getElementById|addEventListener|removeEventListener|createElement|classList\.\w+|setAttribute|getAttribute|dataset\.?\w*|console\.\w+|import|matchMedia|new Error|Error)\(\s*$", before):
            continue
        if human(s):
            out.append((ln, s.strip()[:110]))
    return out


def dictionary_check():
    p = JS / "i18n" / "strings.js"
    if not p.exists():
        return ["web/js/i18n/strings.js missing"]
    js = f"import('{p.as_posix()}').then(m=>console.log(JSON.stringify(m.STRINGS)))"
    r = subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True)
    if r.returncode:
        return [f"strings.js does not load: {r.stderr[:300]}"]
    table = json.loads(r.stdout)
    errs = [f"{k}: missing {l}" for k, v in table.items() for l in ("es", "en") if not isinstance(v, dict) or not v.get(l)]
    used = set()
    for f in JS.rglob("*.js"):
        used |= set(re.findall(r"\btr?\(\s*\"([\w.:-]+)\"", f.read_text(encoding="utf-8")))
    errs += [f"key used but not defined: {k}" for k in sorted(used - set(table)) if "." in k]
    return errs


def main():
    files = [p for p in sorted(JS.rglob("*.js"))
             if not any(p.relative_to(JS).as_posix().startswith(d) for d in SKIP_DIRS)
             and p.relative_to(JS).as_posix() not in SKIP_FILES and not p.name.endswith(".test.js")]
    pat = sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == "--list" else None
    total = 0
    for f in files:
        hits = scan(f)
        total += len(hits)
        rel = f.relative_to(ROOT).as_posix()
        if pat is not None and re.search(pat, rel):
            for ln, s in hits:
                print(f"{rel}:{ln}: {s}")
        elif pat is None and hits:
            print(f"{len(hits):4d}  {rel}")
    errs = dictionary_check()
    for e in errs:
        print("DICT", e)
    print(f"\n{total} untranslated literals, {len(errs)} dictionary problems")
    return 1 if total or errs else 0


if __name__ == "__main__":
    sys.exit(main())
