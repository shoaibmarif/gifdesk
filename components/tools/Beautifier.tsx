"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { trackEvent } from "#shared/core";
import { Select, Slider, Toggle } from "#shared/ui";
import { context2d, IMAGE_ACCEPT, isRtl, loadImages, makeCanvas, safeScale, wrapText, type LoadedImage } from "../../lib/export/canvas.ts";
import { chromeHeight, chromeUnit, drawCard, paintBackdrop, paintTilted, paintWithShadow, type Backdrop, type ShadowName, type WindowChrome } from "../../lib/mockup/draw.ts";
import { cardLayout, MAX_ENLARGE } from "../../lib/mockup/geometry.ts";
import { ColorField, Desk, FileButton, NumberField, PanelSection, Segmented, TextField, UndoButtons } from "../desk/Desk.tsx";
import { ExportBar } from "../desk/ExportBar.tsx";
import { useUndoable } from "../desk/hooks.ts";
import { sampleScreenshot } from "../desk/samples.ts";
import { Stage } from "../desk/Stage.tsx";
import { BackdropFields, PINK_TO_MINT, ShadowField } from "./BackdropFields.tsx";

const MAX_STYLES = 10;
const RATIOS = { auto: null, "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1, "4:5": 4 / 5, custom: null };

interface Style extends Backdrop {
  padding: number;
  radius: number;
  shadow: ShadowName;
  aspect: keyof typeof RATIOS;
  width: number;
  height: number;
  border: boolean;
  chrome: "none" | "light" | "dark";
  yaw: number;
  pitch: number;
  captionPlace: "above" | "below";
  captionColor: string;
}
const DEFAULTS: Style = {
  ...PINK_TO_MINT,
  padding: 64,
  radius: 12,
  shadow: "soft",
  aspect: "auto",
  width: 1600,
  height: 900,
  border: false,
  chrome: "none",
  yaw: 0,
  pitch: 0,
  captionPlace: "above",
  captionColor: "#241a20",
};

interface SavedStyle {
  name: string;
  style: Style;
}
type Edit = Style & { caption: string };

/** Works out where everything goes; the preview and the export both draw from this. */
function compose(picture: HTMLCanvasElement, edit: Edit) {
  const measure = context2d(makeCanvas(1, 1));
  const ratio = RATIOS[edit.aspect];
  const height = edit.aspect === "auto" ? null : edit.aspect === "custom" || !ratio ? edit.height : Math.round(edit.width / ratio);
  const size = Math.round(Math.min(edit.width, height ?? edit.width) / 26);
  const font = `650 ${size}px system-ui, sans-serif`;
  measure.font = font;
  const lines = edit.caption.trim() ? wrapText(measure, edit.caption.trim(), edit.width * 0.86) : [];
  const captionHeight = lines.length ? lines.length * size * 1.3 + size : 0;
  const chrome: WindowChrome | null =
    edit.chrome === "none" ? null : { style: edit.chrome, tabs: false, address: "example.com", title: "", icon: null };
  const bar = chromeHeight(chrome) * chromeUnit(picture.width, picture.height);
  const layout = cardLayout(
    { width: picture.width, height: picture.height + bar },
    { width: edit.width, height, padding: edit.padding, caption: captionHeight },
  );
  const above = edit.captionPlace === "above";
  const card = { ...layout.card, y: layout.top + (above ? captionHeight : 0) };
  const draw = (context: CanvasRenderingContext2D, backdropPicture: HTMLCanvasElement | null) => {
    paintBackdrop(context, edit, backdropPicture, layout.width, layout.height);
    paintWithShadow(context, edit.shadow, (layer) =>
      paintTilted(layer, card, edit.yaw, edit.pitch, (flat) =>
        drawCard(flat, card, { picture, view: { top: 0, height: picture.height }, radius: edit.radius, border: edit.border, chrome }),
      ),
    );
    context.font = font;
    context.fillStyle = edit.captionColor;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.direction = isRtl(edit.caption) ? "rtl" : "ltr";
    const start = above ? layout.top : card.y + card.height + size;
    lines.forEach((line, i) => context.fillText(line, layout.width / 2, start + (i + 0.5) * size * 1.3));
  };
  return { ...layout, draw };
}

export default function Beautifier() {
  const [sample] = useState(() => sampleScreenshot());
  const [shot, setShot] = useState<LoadedImage | null>(null);
  const [backdropPicture, setBackdropPicture] = useState<HTMLCanvasElement | null>(null);
  const [saved, setSaved] = useState<SavedStyle[]>([]);
  const history = useUndoable<Edit>({ ...DEFAULTS, caption: "" });
  const [styleName, setStyleName] = useState("");
  const [exportScale, setExportScale] = useState(1);
  const [error, setError] = useState("");
  const loading = useRef(0);

  const edit = history.value;
  const { caption, ...style } = edit;
  const change = (part: Partial<Edit>, tag = "") => history.set((now) => ({ ...now, ...part }), tag);
  const slide = (name: "padding" | "radius" | "yaw" | "pitch") => (value: number) => change({ [name]: value }, name);

  const picture = shot ?? sample;
  const scene = useMemo(() => compose(picture.source, edit), [picture, edit]);
  const draw = useCallback((context: CanvasRenderingContext2D) => scene.draw(context, backdropPicture), [scene, backdropPicture]);

  const open = async (files: File[]) => {
    const turn = ++loading.current;
    setError("");
    const { images, errors } = await loadImages(files);
    if (turn !== loading.current) return;
    if (images[0]) setShot(images[0]);
    setError(errors.join(" "));
    if (errors.length) trackEvent("tool_error", { tool: "beautifier", error_code: "open" });
  };
  const reset = () => {
    loading.current++;
    history.set({ ...DEFAULTS, caption: "" });
    setShot(null);
    setBackdropPicture(null);
    setExportScale(1);
    setError("");
  };
  const scale = exportScale * safeScale(scene.width * exportScale, scene.height * exportScale);
  const render = () => {
    const canvas = makeCanvas(scene.width * scale, scene.height * scale);
    const context = context2d(canvas);
    context.scale(canvas.width / scene.width, canvas.height / scene.height);
    draw(context);
    return canvas;
  };
  const name = styleName.trim();

  return (
    <Desk
      label="Screenshot beautifier"
      accept={IMAGE_ACCEPT}
      onFiles={open}
      error={error}
      status={`${shot ? shot.name : "Sample screenshot. Paste or drop your own."} Output ${Math.round(scene.width * scale)} x ${Math.round(scene.height * scale)} px.`}
      toolbar={
        <>
          <FileButton label="Open screenshot" accept={IMAGE_ACCEPT} onFiles={open} primary />
          <UndoButtons history={history} />
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={reset}>
            Reset
          </button>
        </>
      }
      panel={
        <>
          <PanelSection title="Background" open>
            <BackdropFields value={edit} onChange={change} hasPicture={!!backdropPicture} onPicture={setBackdropPicture} />
          </PanelSection>
          <PanelSection title="Frame" open>
            <Slider label="Padding" value={edit.padding} min={0} max={200} unit="px" onChange={slide("padding")} />
            <Slider label="Corner radius" value={edit.radius} min={0} max={40} unit="px" onChange={slide("radius")} />
            <ShadowField value={edit.shadow} onChange={(shadow) => change({ shadow })} />
            <Toggle label="Thin border" checked={edit.border} onChange={(border) => change({ border })} />
          </PanelSection>
          <PanelSection title="Size" open>
            <Select
              label="Shape"
              value={edit.aspect}
              options={Object.keys(RATIOS).map((value) => ({
                value,
                label: value === "auto" ? "Auto, follows the screenshot" : value === "custom" ? "Custom size" : value,
              }))}
              onChange={(aspect) => change({ aspect: aspect as Style["aspect"] })}
            />
            <div className="gd-row">
              <NumberField label="Width" value={edit.width} min={200} max={4000} unit="px" onChange={(width) => change({ width })} />
              {edit.aspect === "custom" && (
                <NumberField label="Height" value={edit.height} min={200} max={4000} unit="px" onChange={(height) => change({ height })} />
              )}
            </div>
            {scene.scale >= MAX_ENLARGE && (
              <p className="gd-warning">This screenshot is small. It is shown at twice its size and not larger, so it stays readable.</p>
            )}
          </PanelSection>
          <PanelSection title="Window bar">
            <Segmented
              label="Window bar"
              value={edit.chrome}
              options={[
                { value: "none", label: "None" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              onChange={(chrome) => change({ chrome })}
            />
            <p className="tk-muted">
              For your own address, tabs and icon, use the <Link href="/browser-window-frame/">Browser Window Frame</Link>.
            </p>
          </PanelSection>
          <PanelSection title="Tilt and caption">
            <Slider label="Turn left or right" value={edit.yaw} min={-15} max={15} unit="°" onChange={slide("yaw")} />
            <Slider label="Lean back or forward" value={edit.pitch} min={-15} max={15} unit="°" onChange={slide("pitch")} />
            <TextField label="Caption" value={caption} maxLength={140} placeholder="What changed in this version" onChange={(text) => change({ caption: text }, "caption")} />
            <Segmented
              label="Caption position"
              value={edit.captionPlace}
              options={[
                { value: "above", label: "Above" },
                { value: "below", label: "Below" },
              ]}
              onChange={(captionPlace) => change({ captionPlace })}
            />
            <ColorField label="Caption colour" value={edit.captionColor} onChange={(captionColor) => change({ captionColor }, "captionColor")} />
          </PanelSection>
          <PanelSection title="My styles">
            {saved.map((item) => (
              <div className="tk-actions" key={item.name}>
                <button type="button" className="gd-mini" onClick={() => change({ ...DEFAULTS, ...item.style })}>
                  {item.name}
                </button>
                <button type="button" className="gd-mini" aria-label={`Delete style ${item.name}`} onClick={() => setSaved(saved.filter((other) => other !== item))}>
                  Delete
                </button>
              </div>
            ))}
            <TextField label="Style name" value={styleName} maxLength={30} placeholder="Release notes" onChange={setStyleName} />
            <button
              type="button"
              className="tk-btn tk-btn-ghost tk-btn-sm"
              disabled={!name || (saved.length >= MAX_STYLES && !saved.some((item) => item.name === name))}
              onClick={() => {
                setSaved([...saved.filter((item) => item.name !== name), { name, style }]);
                setStyleName("");
              }}
            >
              Save this style
            </button>
            <p className="tk-muted">
              {saved.length} of {MAX_STYLES} styles. They are cleared when you refresh the page. Pictures and captions are not included.
            </p>
          </PanelSection>
          <ExportBar tool="beautifier" name="screenshot" render={render} signature={JSON.stringify([edit, exportScale, picture.id, backdropPicture?.width, backdropPicture?.height])}>
            <Segmented
              label="Export size"
              value={exportScale}
              options={[
                { value: 1, label: "1x" },
                { value: 2, label: "2x" },
              ]}
              onChange={setExportScale}
            />
          </ExportBar>
        </>
      }
    >
      <Stage
        width={scene.width}
        height={scene.height}
        draw={draw}
        className={edit.bgType === "none" ? "gd-checker" : undefined}
        label={`Preview of ${shot ? shot.name : "the sample screenshot"} on its background`}
      />
    </Desk>
  );
}
