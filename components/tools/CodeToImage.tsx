"use client";

import "./code-to-image.css";
import { useCallback, useDeferredValue, useEffect, useId, useMemo, useState } from "react";
import { downloadBlob, downloadText, formatNumber, trackEvent, zipBlobs } from "#shared/core";
import { Select, Slider, Toggle } from "#shared/ui";
import { codeRows, codeSvg, drawCode, parseRanges, planCode, renderCode } from "../../lib/code/render.ts";
import { cleanCode, decodeShare, DEFAULTS, encodeShare, MAX_CODE, type CodeSettings } from "../../lib/code/settings.ts";
import { THEMES, type ThemeId } from "../../lib/code/themes.ts";
import { detectLanguage, LANGUAGES, type LanguageId } from "../../lib/code/tokenize.ts";
import { canvasToBlob, context2d, makeCanvas, safeScale } from "../../lib/export/canvas.ts";
import { Desk, PanelSection, Segmented, TextField, UndoButtons } from "../desk/Desk.tsx";
import { ExportBar, messageOf } from "../desk/ExportBar.tsx";
import { useUndoable } from "../desk/hooks.ts";
import { Stage } from "../desk/Stage.tsx";
import { BackdropFields } from "./BackdropFields.tsx";

const TOOL = "code-to-image";
const TALL = 200;
const PART = 100;

const EXAMPLE = `// Minutes to brew each kind of tea
const minutes = { green: 2, black: 4, mint: 5 };

export function brew(tea) {
  const time = minutes[tea] ?? 3;
  console.log(\`Your \${tea} tea needs \${time} minutes.\`);
  return time * 60;
}
`;
const EXAMPLE_TITLE = "tea-timer.js";

let ruler: CanvasRenderingContext2D | undefined;
function measure(text: string, font: string) {
  ruler ??= context2d(makeCanvas(1, 1));
  ruler.font = font;
  return ruler.measureText(text).width;
}

type Doc = CodeSettings & { code: string };

function start(): { doc: Doc; error: string } {
  const example = { ...DEFAULTS, title: EXAMPLE_TITLE, highlight: "", code: EXAMPLE };
  try {
    const shared = decodeShare(location.hash);
    return { doc: shared ? { ...shared.settings, code: shared.code } : example, error: "" };
  } catch (cause) {
    return { doc: example, error: messageOf(cause) };
  }
}
/** Takes the code out of the address bar once it is open, so it does not stay in a copied address. */
const clearHash = () => {
  if (location.hash.startsWith("#code=")) window.history.replaceState(null, "", location.pathname + location.search);
};

export default function CodeToImage() {
  const [first] = useState(start);
  const history = useUndoable<Doc>(first.doc);
  const { set } = history;
  const [error, setError] = useState(first.error);
  const [message, setMessage] = useState("");
  const [scale, setScale] = useState(2);
  const [split, setSplit] = useState(false);
  const [chosen, setPart] = useState(1);
  const [busy, setBusy] = useState(false);
  const editor = useId();

  const { code, ...edit } = history.value;
  const change = (part: Partial<Doc>, tag = "") => set((now) => ({ ...now, ...part }), tag);

  useEffect(() => {
    clearHash();
    const onHash = () => {
      try {
        const shared = decodeShare(location.hash);
        if (!shared) return;
        set({ ...shared.settings, code: shared.code });
        setError("");
      } catch (cause) {
        setError(messageOf(cause));
      }
      clearHash();
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [set]);

  // Typing stays quick: the picture follows a moment later when the code is long.
  const doc = useDeferredValue(history.value);
  const blank = !doc.code.trim();
  const shown = blank ? EXAMPLE : doc.code;
  // One closing line break is how editors save files, not an empty line to draw.
  const source = shown.replace(/\n$/, "");
  const lineCount = source.split("\n").length;
  const parts = Math.ceil(lineCount / PART);
  const splitting = split && lineCount > TALL;
  const part = splitting ? Math.min(chosen, parts) : 0;
  const planPart = useCallback(
    (index: number) => planCode(index ? codeRows(source, doc, (index - 1) * PART + 1, index * PART) : codeRows(source, doc), doc, measure),
    [source, doc],
  );
  const plan = useMemo(() => planPart(part), [planPart, part]);
  const draw = useCallback((context: CanvasRenderingContext2D) => drawCode(context, plan), [plan]);
  const detected = useMemo(() => detectLanguage(source), [source]);
  const { wrong } = parseRanges(edit.highlight, lineCount);
  const used = scale * safeScale(plan.width * scale, plan.height * scale);
  const pixels = `${formatNumber(Math.round(plan.width * used))} x ${formatNumber(Math.round(plan.height * used))} px`;
  const language = LANGUAGES[doc.language === "auto" ? detected : doc.language];
  const name = splitting ? `code-part-${part}` : "code";

  const run = async (work: () => string | Promise<string>, code: string) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await work());
    } catch (cause) {
      setError(messageOf(cause));
      trackEvent("tool_error", { tool: TOOL, error_code: code });
    } finally {
      setBusy(false);
    }
  };
  const saveSvg = () => {
    downloadText(codeSvg(plan), `${name}.svg`, "image/svg+xml");
    trackEvent("tool_download", { tool: TOOL, type: "single" });
    return `Saved ${name}.svg.`;
  };
  const saveParts = async () => {
    const files: { name: string; blob: Blob }[] = [];
    for (let index = 1; index <= parts; index++)
      files.push({ name: `code-part-${index}.png`, blob: await canvasToBlob(renderCode(planPart(index), scale).canvas, "png") });
    downloadBlob(await zipBlobs(files, 0), "code-parts.zip");
    trackEvent("tool_download", { tool: TOOL, type: "zip" });
    return `Saved ${parts} pictures in code-parts.zip.`;
  };
  const share = async () => {
    const { code: _code, ...settings } = history.value;
    const link = location.origin + location.pathname + encodeShare(code.trim() ? code : EXAMPLE, settings);
    try {
      await navigator.clipboard.writeText(link);
      return "Link copied. Anyone who has it can read the code inside.";
    } catch {
      // Not put in the address bar: analytics reports address changes, and the link holds the code.
      window.prompt("This browser blocked copying. Copy the link from here:", link);
      return "Anyone who has the link can read the code inside.";
    }
  };
  const reset = () => {
    set({ ...DEFAULTS, title: EXAMPLE_TITLE, code: EXAMPLE });
    setScale(2);
    setSplit(false);
    setPart(1);
    setError("");
    setMessage("");
  };

  return (
    <Desk
      label="Code to image"
      status={message || `${blank ? "The box is empty, so the example is shown. " : ""}${language}, ${formatNumber(lineCount)} ${lineCount === 1 ? "line" : "lines"}, ${pixels}.`}
      error={error}
      toolbar={
        <>
          <UndoButtons history={history} />
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={reset}>
            Reset
          </button>
        </>
      }
      tray={
        <>
          {lineCount > TALL && (
            <div className="gd-warning">
              <p>This code has {formatNumber(lineCount)} lines, so one picture will be very tall and hard to read.</p>
              <Toggle label={`Split into ${parts} pictures`} checked={split} onChange={setSplit} />
            </div>
          )}
          {splitting && (
            <Select
              label="Picture to show"
              value={String(part)}
              options={Array.from({ length: parts }, (_, index) => ({
                value: String(index + 1),
                label: `${index + 1} of ${parts}: lines ${index * PART + 1} to ${Math.min(lineCount, (index + 1) * PART)}`,
              }))}
              onChange={(value) => setPart(Number(value))}
            />
          )}
          <div className="tk-field ci-editor">
            <label htmlFor={editor} className="tk-field-label">
              Your code
            </label>
            <div className="tk-field-control">
              <textarea
                id={editor}
                dir="ltr"
                wrap="off"
                rows={9}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                value={code}
                placeholder="Paste or type your code here"
                onChange={(event) => {
                  const typed = event.target.value;
                  setMessage("");
                  setError(typed.length > MAX_CODE ? `Only the first ${formatNumber(MAX_CODE)} characters were kept.` : "");
                  change({ code: cleanCode(typed) }, "code");
                }}
              />
            </div>
          </div>
        </>
      }
      panel={
        <>
          <PanelSection title="Code" open>
            <Select
              label="Language"
              value={edit.language}
              options={[{ value: "auto", label: `Auto (${LANGUAGES[detected]})` }, ...Object.entries(LANGUAGES).map(([value, label]) => ({ value, label }))]}
              onChange={(value) => change({ language: value as LanguageId | "auto" })}
            />
            <TextField label="Highlight lines" value={edit.highlight} placeholder="2, 4-6" maxLength={200} onChange={(highlight) => change({ highlight }, "highlight")} />
            {wrong.length > 0 && (
              <p className="tk-error" role="alert">
                Not used: {wrong.slice(0, 5).join(", ")}. Type line numbers from 1 to {lineCount}, such as 2, 4-6.
              </p>
            )}
            <Toggle label="Line numbers" checked={edit.lineNumbers} onChange={(lineNumbers) => change({ lineNumbers })} />
          </PanelSection>
          <PanelSection title="Look" open>
            <Select
              label="Theme"
              value={edit.theme}
              options={Object.entries(THEMES).map(([value, theme]) => ({ value, label: theme.name }))}
              onChange={(value) => change({ theme: value as ThemeId })}
            />
            <Slider label="Font size" value={edit.fontSize} min={12} max={24} unit="px" onChange={(fontSize) => change({ fontSize }, "fontSize")} />
            <Slider label="Space around" value={edit.padding} min={16} max={96} step={4} unit="px" onChange={(padding) => change({ padding }, "padding")} />
            <TextField label="Window title" value={edit.title} placeholder="File name" maxLength={60} onChange={(title) => change({ title }, "title")} />
          </PanelSection>
          <PanelSection title="Background">
            <BackdropFields value={edit} onChange={(next, tag) => change(next as Partial<CodeSettings>, tag)} />
          </PanelSection>
          <PanelSection title="Tabs, wrapping and diff">
            <Segmented
              label="Tab width"
              value={edit.tab}
              options={[
                { value: 2, label: "2 spaces" },
                { value: 4, label: "4 spaces" },
              ]}
              onChange={(tab) => change({ tab })}
            />
            <Toggle label="Wrap long lines" checked={edit.wrap} onChange={(wrap) => change({ wrap })} />
            {edit.wrap && <Slider label="Wrap at column" value={edit.column} min={40} max={120} onChange={(column) => change({ column }, "column")} />}
            <Toggle label="Diff colours" hint="Lines that start with + turn green. Lines that start with - turn red." checked={edit.diff} onChange={(diff) => change({ diff })} />
          </PanelSection>
          <PanelSection title="Export" open>
            <ExportBar
              tool={TOOL}
              name={scale === 1 ? name : `${name}@${scale}x`}
              formats={["png"]}
              signature={`${plan.width}x${plan.height}x${scale}${JSON.stringify(doc)}`}
              render={() => renderCode(plan, scale).canvas}
            >
              <Segmented label="PNG size" value={scale} options={[1, 2, 3].map((value) => ({ value, label: `${value}x` }))} onChange={setScale} />
              {used < scale && <p className="gd-warning">This picture is too large for the browser at {scale}x. It will be saved at {pixels}.</p>}
            </ExportBar>
            <div className="tk-actions">
              <button type="button" className="tk-btn tk-btn-ghost" disabled={busy} onClick={() => run(saveSvg, "svg")}>
                Download SVG
              </button>
              <button type="button" className="tk-btn tk-btn-ghost" disabled={busy} onClick={() => run(share, "share")}>
                Copy share link
              </button>
              {splitting && (
                <button type="button" className="tk-btn tk-btn-ghost" disabled={busy} onClick={() => run(saveParts, "zip")}>
                  {busy ? "Working..." : "Download all as ZIP"}
                </button>
              )}
            </div>
            <p className="tk-muted">The share link holds the code itself. Do not share passwords or keys this way.</p>
          </PanelSection>
        </>
      }
    >
      <Stage width={plan.width} height={plan.height} draw={draw} label={`Picture of ${language} code, ${lineCount} lines`} />
    </Desk>
  );
}
