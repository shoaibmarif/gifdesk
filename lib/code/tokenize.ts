export type TokenType = "plain" | "keyword" | "string" | "comment" | "number" | "punct" | "name" | "type";
export interface Token {
  type: TokenType;
  text: string;
}

export const LANGUAGES = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  python: "Python",
  html: "HTML",
  css: "CSS",
  json: "JSON",
  sql: "SQL",
  bash: "Bash",
  go: "Go",
  rust: "Rust",
  java: "Java",
  php: "PHP",
  c: "C",
  csharp: "C#",
} as const;
export type LanguageId = keyof typeof LANGUAGES;

interface Grammar {
  rules: [TokenType, RegExp][];
  words: Set<string>;
  ignoreCase?: boolean;
  /** JavaScript only: nested `${}` templates and regex literals need to know what came before. */
  script?: boolean;
}

// Every string and comment pattern also matches when the closing mark is missing.
const LINE = /\/\/[^\n]*/;
const BLOCK = /\/\*[\s\S]*?(?:\*\/|$)/;
const HASH = /#[^\n]*/;
const DOUBLE = /"(?:[^"\\\n]+|\\[\s\S])*"?/;
const SINGLE = /'(?:[^'\\\n]+|\\[\s\S])*'?/;
const DOUBLE_LINES = /"(?:[^"\\]+|\\[\s\S])*"?/;
const SINGLE_LINES = /'(?:[^'\\]+|\\[\s\S])*'?/;
const ANNOTATION = /@[\p{L}_][\p{L}\p{N}_.]*/u;
const DIRECTIVE = /#[ \t]*[a-z]+/;
const NUMBER = /(?:0[xX][\da-fA-F_]+|0[bBoO][\d_]+|(?:\d[\d_]*(?:\.\d[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?)[a-zA-Z]*/;
const PUNCT = /[{}()[\].,;:?!=<>+\-*/%&|^~]+/;
const WORD = /[\p{L}_$][\p{L}\p{M}\p{N}_$]*/uy;

const words = (text: string) => new Set(text.split(" "));
const cStyle = (keywords: string, rules: Grammar["rules"] = [], extra: Partial<Grammar> = {}): Grammar =>
  grammar(keywords, [["comment", LINE], ["comment", BLOCK], ...rules, ["string", DOUBLE], ["string", SINGLE]], extra);

function grammar(keywords: string, rules: Grammar["rules"], extra: Partial<Grammar> = {}): Grammar {
  const flags = extra.ignoreCase ? "iuy" : "uy";
  const all: Grammar["rules"] = [...rules, ["number", NUMBER]];
  return { ...extra, words: words(keywords), rules: all.map(([type, rule]) => [type, new RegExp(rule.source, flags)]) };
}

const JS_WORDS =
  "as async await break case catch class const continue debugger default delete do else export extends false finally for from function get if import in instanceof let new null of return set static super switch this throw true try typeof undefined var void while with yield";

const GRAMMARS: Record<Exclude<LanguageId, "html">, Grammar> = {
  // shortcut: JSX text is read as code, so an apostrophe in it colours to the end of the line. Add a JSX mode if users ask.
  javascript: cStyle(JS_WORDS, [["name", ANNOTATION]], { script: true }),
  typescript: cStyle(
    `${JS_WORDS} abstract any asserts bigint boolean declare enum implements infer interface is keyof namespace never number object override private protected public readonly satisfies string symbol type unknown`,
    [["name", ANNOTATION]],
    { script: true },
  ),
  python: grammar(
    "False None True and as assert async await break case class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return self try while with yield",
    [
      ["comment", HASH],
      ["string", /[rRbBuUfF]{0,2}"""(?:\\[\s\S]|[^\\])*?(?:"""|$)/],
      ["string", /[rRbBuUfF]{0,2}'''(?:\\[\s\S]|[^\\])*?(?:'''|$)/],
      ["string", new RegExp(`[rRbBuUfF]{0,2}${DOUBLE.source}`, "u")],
      ["string", new RegExp(`[rRbBuUfF]{0,2}${SINGLE.source}`, "u")],
      ["name", ANNOTATION],
    ],
  ),
  css: {
    words: new Set(),
    rules: (
      [
        ["comment", BLOCK],
        ["string", DOUBLE],
        ["string", SINGLE],
        ["keyword", /@[\w-]+|!important/],
        ["number", /#(?:[\da-fA-F]{8}|[\da-fA-F]{6}|[\da-fA-F]{3,4})(?![\w-])(?![^;{}]{0,200}\{)/],
        ["type", /[.#][\p{L}_-][\p{L}\p{N}_-]*|::?[a-z-]+(?=[^;{}]{0,200}\{)/u],
        ["name", /--[\w-]+|[a-zA-Z-]+(?=\s{0,20}:(?!:)[^{};]{0,300}(?:[;}]|$))/],
        ["number", /[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:%|[a-zA-Z]+)?/],
        ["keyword", /[a-zA-Z][\w-]*(?=\()/],
        ["plain", /[\p{L}_-][\p{L}\p{N}_-]*/u],
        ["punct", PUNCT],
      ] as Grammar["rules"]
    ).map(([type, rule]) => [type, new RegExp(rule.source, "uy")]),
  },
  json: grammar("true false null", [
    // No + inside the group: this one can fail, and nested repeats would then take forever.
    ["name", /"(?:[^"\\\n]|\\[^\n])*"(?=\s*:)/],
    ["string", DOUBLE],
    ["comment", LINE],
    ["comment", BLOCK],
  ]),
  sql: grammar(
    "add all alter and as asc between bigint boolean by case char check column commit constraint create cross date decimal default delete desc distinct drop else end exists false foreign from full group having if in index inner insert int integer into is join key left like limit not null numeric offset on or order outer over partition primary references returning right rollback select set table text then timestamp true union unique update using values varchar view when where with",
    [
      ["comment", /--[^\n]*/],
      ["comment", BLOCK],
      ["string", /'(?:[^']+|'')*'?/],
      ["name", /"[^"\n]*"?|`[^`\n]*`?/],
    ],
    { ignoreCase: true },
  ),
  bash: grammar(
    "alias break case cd continue declare do done echo elif else esac eval exec exit export fi for function if in local read readonly return set shift source sudo test then trap unset until while",
    [
      ["comment", /(?<![^\s;(|&])#[^\n]*/],
      ["string", /'[^']*'?/],
      ["string", DOUBLE_LINES],
      ["name", /\$(?:\{[^}\n]*\}?|\w+|[?$!#@*-])/],
      ["type", /(?<=\s)--?[a-zA-Z][\w-]*/],
    ],
  ),
  go: cStyle(
    "any bool break byte case chan const continue default defer else error fallthrough false float32 float64 for func go goto if import int int32 int64 interface iota make map new nil package range return rune select string struct switch true type uint uint64 var",
    [["string", /`[^`]*`?/]],
  ),
  // shortcut: nested /* /* */ */ comments end at the first close. Count depth if a real snippet needs it.
  rust: grammar(
    "Self as async await bool break char const continue crate dyn else enum extern f32 f64 false fn for i32 i64 if impl in let loop match mod move mut pub ref return self static str struct super trait true type u8 u32 u64 unsafe use usize where while",
    [
      ["comment", LINE],
      ["comment", BLOCK],
      ["string", /b?r(#*)"[\s\S]*?(?:"\1|$)/],
      ["string", new RegExp(`b?${DOUBLE_LINES.source}`, "u")],
      ["string", /b?'(?:\\(?:u\{[^}\n]*\}|x[\da-fA-F]{2}|[^\n])|[^'\\\n])'/],
      ["type", /'[\p{L}_][\p{L}\p{N}_]*/u],
      ["name", /#!?\[[^\]\n]*\]?/],
      ["name", /[\p{L}_][\p{L}\p{N}_]*!(?!=)/u],
    ],
  ),
  java: cStyle(
    "abstract assert boolean break byte case catch char class const continue default do double else enum extends false final finally float for if implements import instanceof int interface long native new null package private protected public record return sealed short static super switch synchronized this throw throws transient true try var void volatile while yield",
    [["string", /"""(?:\\[\s\S]|[^\\])*?(?:"""|$)/], ["name", ANNOTATION]],
  ),
  php: grammar(
    "abstract and array as bool break callable case catch class clone const continue declare default do echo else elseif empty enum extends false final finally fn for foreach function global if implements include instanceof int interface isset list match mixed namespace new null or print private protected public readonly require require_once return self static string switch this throw trait true try unset use var void while yield",
    [
      ["keyword", /<\?(?:php|=)?|\?>/],
      ["comment", LINE],
      ["comment", BLOCK],
      ["comment", /#(?!\[)[^\n]*/],
      ["string", DOUBLE_LINES],
      ["string", SINGLE_LINES],
      ["name", /\$[\p{L}_][\p{L}\p{N}_]*/u],
    ],
  ),
  c: cStyle(
    "NULL auto bool break case char const continue default do double else enum extern false float for goto if inline int long register restrict return short signed sizeof static struct switch true typedef union unsigned void volatile while",
    [
      ["keyword", DIRECTIVE],
      ["string", /(?<=#[ \t]*include[ \t]*)<[^>\n]*>?/],
    ],
  ),
  csharp: cStyle(
    "abstract as async await base bool break byte case catch char class const continue decimal default delegate do double else enum event explicit false finally fixed float for foreach get if implicit in init int interface internal is lock long namespace new null object operator out override params private protected public readonly record ref required return sealed set short static string struct switch this throw true try typeof uint using var virtual void volatile when where while yield",
    [
      ["keyword", DIRECTIVE],
      ["string", /\$*"""[\s\S]*?(?:"""|$)/],
      ["string", /(?:\$@|@\$|@)"(?:[^"]+|"")*"?/],
      ["string", new RegExp(`\\$${DOUBLE.source}`, "u")],
    ],
  ),
};

/** Collects tokens; neighbours that look the same are joined so there is less to draw. */
class Tokens {
  list: Token[] = [];
  add(type: TokenType, text: string) {
    if (!text) return;
    const last = this.list.at(-1);
    if (last?.type === type && (type === "plain" || type === "punct")) last.text += text;
    else this.list.push({ type, text });
  }
}

const matchAt = (rule: RegExp, code: string, at: number) => {
  rule.lastIndex = at;
  return rule.exec(code)?.[0] ?? "";
};

const TEMPLATE_BODY = /(?:[^\\`$]+|\\[\s\S]?|\$(?!\{))*/y;
const REGEX = /\/(?![*/])(?:\\[^\n]|\[(?:\\[^\n]|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*/y;
const SPACE = /\s+/y;
const SOME_PUNCT = new RegExp(PUNCT.source, "uy");
const BEFORE_REGEX = /^(?:return|typeof|case|in|of|delete|void|throw|new|else|do|await|yield)$/;

function lex(code: string, { rules, words: keywords, ignoreCase, script }: Grammar, out: Tokens) {
  let at = 0;
  let before = "";
  /** Open `${` levels: how many plain braces are open inside each one. */
  const holes: number[] = [];
  let inTemplate = false;
  const take = (type: TokenType, text: string) => {
    out.add(type, text);
    at += text.length;
    if (type !== "comment" && text.trim()) before = text;
  };
  scan: while (at < code.length) {
    if (inTemplate) {
      take("string", matchAt(TEMPLATE_BODY, code, at));
      if (code[at] === "`") take("string", "`");
      else if (at < code.length) {
        take("punct", "${");
        holes.push(0);
      }
      inTemplate = false;
      continue;
    }
    const space = matchAt(SPACE, code, at);
    if (space) {
      take("plain", space);
      continue;
    }
    if (script) {
      const char = code[at];
      if (char === "`") {
        take("string", "`");
        inTemplate = true;
        continue;
      }
      if (holes.length && (char === "{" || char === "}")) {
        const level = holes.length - 1;
        inTemplate = char === "}" && holes[level] === 0;
        if (inTemplate) holes.pop();
        else holes[level] += char === "{" ? 1 : -1;
        take("punct", char);
        continue;
      }
      if (char === "/" && (!/[\p{L}\p{N}_$)\]}"'`]$/u.test(before) || BEFORE_REGEX.test(before))) {
        const literal = matchAt(REGEX, code, at);
        if (literal) {
          take("string", literal);
          continue;
        }
      }
    }
    for (const [type, rule] of rules) {
      const text = matchAt(rule, code, at);
      if (text) {
        take(type, text);
        continue scan;
      }
    }
    const word = matchAt(WORD, code, at);
    if (word) {
      const next = code.slice(at + word.length, at + word.length + 20);
      if (keywords.has(ignoreCase ? word.toLowerCase() : word)) take("keyword", word);
      else if (/^\s*\(/.test(next)) take("name", word);
      else if (!ignoreCase && /^\p{Lu}/u.test(word)) take("type", word);
      else take("plain", word);
      continue;
    }
    // One mark at a time, so a comment, brace or regex right after it is still seen.
    if (matchAt(SOME_PUNCT, code, at)) take("punct", code[at]);
    // A whole code point: a "u" pattern started inside an emoji would step back and match it twice.
    else take("plain", String.fromCodePoint(code.codePointAt(at) ?? 0));
  }
}

const HTML_PARTS: [TokenType, RegExp][] = [
  ["comment", /<!--[\s\S]*?(?:-->|$)/y],
  ["keyword", /<![^>]*>?/y],
  ["number", /&#?\w+;/y],
  ["plain", /[^<&]+/y],
];
const TAG = /<\/?[a-zA-Z][\w:-]*/y;
const TAG_PARTS: [TokenType, RegExp][] = [
  ["plain", /\s+/y],
  ["string", /"[^"]*"?|'[^']*'?/y],
  ["name", /[^\s"'<>/=]+/y],
  ["punct", /[=/]/y],
];

function lexHtml(code: string, out: Tokens) {
  let at = 0;
  const first = (parts: [TokenType, RegExp][]) => {
    for (const [type, rule] of parts) {
      const text = matchAt(rule, code, at);
      if (!text) continue;
      out.add(type, text);
      at += text.length;
      return true;
    }
    return false;
  };
  while (at < code.length) {
    const tag = matchAt(TAG, code, at);
    if (!tag) {
      if (!first(HTML_PARTS)) out.add("plain", code[at++]);
      continue;
    }
    out.add("keyword", tag);
    at += tag.length;
    while (at < code.length && first(TAG_PARTS));
    if (code[at] !== ">") continue;
    out.add("keyword", ">");
    at++;
    const inner = /^<(script|style)$/i.exec(tag)?.[1].toLowerCase();
    if (!inner) continue;
    const length = code.slice(at).search(new RegExp(`</${inner}`, "i"));
    const body = length < 0 ? code.slice(at) : code.slice(at, at + length);
    lex(body, GRAMMARS[inner === "style" ? "css" : "javascript"], out);
    at += body.length;
  }
}

/** Splits code into coloured pieces. Joining the pieces always gives back exactly the same code. */
export function tokenize(code: string, language: LanguageId): Token[] {
  const out = new Tokens();
  if (language === "html") lexHtml(code, out);
  else if (language === "php" && code.includes("<?")) {
    for (const part of code.split(/(<\?[\s\S]*?(?:\?>|$))/)) {
      if (part.startsWith("<?")) lex(part, GRAMMARS.php, out);
      else lexHtml(part, out);
    }
  } else lex(code, GRAMMARS[language], out);
  return out.list;
}

const SIGNS: [LanguageId, RegExp, number][] = [
  ["typescript", /\b(?:interface|enum|namespace)\s+\w+[^\n;(]*\{|^\s*(?:export\s+)?type\s+\w+(?:<[^\n>]*>)?\s*=|\bimport type\b|\bas const\b|\bsatisfies\b/gm, 4],
  ["typescript", /[\w)\]]\??:\s*(?:string|number|boolean|unknown|any|void|never|Promise<|Record<|Array<)/g, 4],
  ["javascript", /\b(?:const|let|var)\s+[\w${[]|=>|===|!==|\bfunction\b|\bconsole\.|\brequire\(|\bexport\s+(?:default|const)|\bimport\b[^\n]*\bfrom\s*["']|\bdocument\./g, 2],
  ["python", /^\s*(?:async\s+)?(?:def\s+\w+\s*\(|class\s+\w+[^\n{]*:\s*$|(?:if|elif|else|for|while|with|try|except)\b[^\n{]*:\s*(?:#.*)?$)|^\s*(?:from\s+[\w.]+\s+import\b|import\s+[\w.]+(?:\s+as\s+\w+)?\s*$)|\bself\.|\bprint\(/gm, 3],
  ["css", /^[^\n{}=();]*\{\s*(?:--)?[\w-]+\s*:[^;{}=]+[;}]|@(?:media|keyframes|font-face|supports)\b/gm, 5],
  ["sql", /\bselect\b[\s\S]{1,2000}?\bfrom\b|\binsert\s+into\b|\bcreate\s+(?:table|index|view)\b|\bupdate\s+\w+\s+set\b|\bdelete\s+from\b|\balter\s+table\b/gi, 5],
  ["bash", /^\s*(?:echo|sudo|cd|export|npm|npx|git|curl|apt(?:-get)?|mkdir|chmod|docker|ls|grep|cat|rm|cp|mv|set -)\s*[^\s=(:]|\bthen\s*$|^\s*(?:fi|done|esac)\b|\$\(|\$\{?\w+\}?"/gm, 3],
  ["go", /^\s*package\s+\w+\s*$|\bfunc\s+(?:\(|\w+\()|:=|\bfmt\.|\bdefer\b|\bchan\b/gm, 4],
  ["rust", /\bfn\s+\w+|\blet\s+mut\b|\bimpl\b|\w+!\(|&(?:mut|str)\b|^\s*use\s+[\w:]+|#\[derive/gm, 4],
  ["java", /\bimport\s+java|\bSystem\.out\b|\bpublic\s+static\s+void\s+main\b|@Override\b|\bString\s*(?:\[\]\s*)?\w+|\b(?:private|public|protected)\s+(?:static\s+)?(?:final\s+)?\w+|\bfinal\s+\w+/g, 3],
  ["csharp", /\busing\s+[A-Z][\w.]*;|\bnamespace\s+[A-Z]|\bConsole\.|\{\s*get;|\bforeach\s*\(\s*var\b|\b(?:private|public|protected|internal)\s+(?:static\s+)?(?:async\s+)?\w+|\$"/g, 3.5],
  ["php", /\$\w+\s*(?:=|->|\[)|\becho\s+["'$]|\bfunction\s+\w+\([^)]*\$/g, 4],
  ["c", /^\s*#\s*(?:include|define|ifdef|ifndef)\b|\bprintf\(|\bint\s+main\s*\(|\bsizeof\b|\bmalloc\(|\b(?:char|int|void)\s*\*|\bstruct\s+\w+\s*\{/gm, 4],
];

/** Best guess from telltale words and marks; JavaScript when nothing stands out. */
export function detectLanguage(code: string): LanguageId {
  const text = code.slice(0, 20_000);
  const start = text.trimStart();
  const shebang = /^#!.*\b(python|node|bash|zsh|sh)/.exec(start)?.[1];
  if (shebang) return shebang === "python" ? "python" : shebang === "node" ? "javascript" : "bash";
  if (/<\?(?:php|=)/.test(text)) return "php";
  if (/^<(?:!doctype|!--|\/?[a-z][\w-]*[\s/>])/i.test(start)) return "html";
  if (/^(?:\{\s*(?:"(?:[^"\\\n]|\\.)*"\s*:|\})|\[\s*(?:[[{"\]\d-]|true|false|null))/.test(start) && !/[;=]\s*$/.test(start)) return "json";
  const scores = new Map<LanguageId, number>();
  for (const [language, sign, weight] of SIGNS) {
    // Ten hits are proof enough; it stops one common mark from drowning the rest.
    const hits = Math.min(10, text.match(sign)?.length ?? 0);
    scores.set(language, (scores.get(language) ?? 0) + hits * weight);
  }
  // TypeScript is JavaScript plus types, so any type evidence builds on the JavaScript score.
  if (scores.get("typescript")) scores.set("typescript", (scores.get("typescript") ?? 0) + (scores.get("javascript") ?? 0));
  let best: LanguageId = "javascript";
  for (const [language, score] of scores) if (score > (scores.get(best) ?? 0)) best = language;
  return best;
}
