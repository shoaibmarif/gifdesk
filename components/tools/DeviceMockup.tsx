"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { trackEvent } from "#shared/core";
import { Select, Slider, Toggle } from "#shared/ui";
import { context2d, fromCanvas, IMAGE_ACCEPT, loadImages, makeCanvas, safeScale, type LoadedImage, type Rect } from "../../lib/export/canvas.ts";
import { canTurn, deviceShape, drawDevice, FRAME_COLORS, type Cutout, type DeviceKind, type FrameColor } from "../../lib/mockup/devices.ts";
import { paintBackdrop, paintTilted, paintWithShadow, type Backdrop, type ShadowName } from "../../lib/mockup/draw.ts";
import { cropShare } from "../../lib/mockup/geometry.ts";
import { ColorField, Desk, FileButton, NumberField, PanelSection, Segmented, UndoButtons } from "../desk/Desk.tsx";
import { ExportBar } from "../desk/ExportBar.tsx";
import { useUndoable } from "../desk/hooks.ts";
import { sampleScreenshot } from "../desk/samples.ts";
import { Stage } from "../desk/Stage.tsx";
import { BackdropFields, PINK_TO_MINT, ShadowField } from "./BackdropFields.tsx";


interface Settings extends Backdrop {
  device: DeviceKind | "pair";
  cutout: Cutout;
  sideways: boolean;
  frame: FrameColor;
  fit: "cover" | "contain";
  fill: string;
  yaw: number;
  shadow: ShadowName;
  reflection: number;
  statusBar: boolean;
  statusColor: string;
  height: number;
  padding: number;
}
const DEFAULTS: Settings = {
  ...PINK_TO_MINT,
  bgType: "none",
  device: "phone",
  cutout: "punch",
  sideways: false,
  frame: "graphite",
  fit: "cover",
  fill: "#ffffff",
  yaw: 0,
  shadow: "none",
  reflection: 0,
  statusBar: false,
  statusColor: "#ffffff",
  height: 1200,
  padding: 60,
};

const DEVICES: { value: Settings["device"]; label: string }[] = [
  { value: "phone", label: "Phone" },
  { value: "tablet", label: "Tablet" },
  { value: "laptop", label: "Laptop" },
  { value: "desktop", label: "Desktop monitor" },
  { value: "watch", label: "Smartwatch" },
  { value: "pair", label: "Laptop and phone" },
];
type Slot = "upright" | "wide";
const slotOf = (kind: DeviceKind): Slot => (kind === "laptop" || kind === "desktop" ? "wide" : "upright");

/** Devices in the picture, in shared drawing units. */
function arrange(settings: Settings): { width: number; height: number; items: { kind: DeviceKind; box: Rect }[] } {
  if (settings.device !== "pair") {
    const { width, height } = deviceShape(settings.device, settings.cutout, settings.sideways);
    return { width, height, items: [{ kind: settings.device, box: { x: 0, y: 0, width, height } }] };
  }
  const laptop = deviceShape("laptop");
  const phone = deviceShape("phone", settings.cutout);
  const size = 0.62;
  return {
    width: 1640,
    height: 910,
    items: [
      { kind: "laptop", box: { x: 0, y: 0, width: laptop.width, height: laptop.height } },
      { kind: "phone", box: { x: 1640 - phone.width * size, y: 910 - phone.height * size, width: phone.width * size, height: phone.height * size } },
    ],
  };
}

/** The sample with free space on top, where the camera and the status bar sit. */
function samplePhone() {
  const { source, name } = sampleScreenshot(800, 1640);
  const context = context2d(makeCanvas(800, 1720));
  context.drawImage(source, 0, 0, 800, 1, 0, 0, 800, 80);
  context.drawImage(source, 0, 80);
  return fromCanvas(context.canvas, name);
}

export default function DeviceMockup() {
  const [samples] = useState(() => ({ upright: samplePhone(), wide: sampleScreenshot(1280, 800) }));
  const [shots, setShots] = useState<Record<Slot, LoadedImage | null>>({ upright: null, wide: null });
  const history = useUndoable<Settings>(DEFAULTS);
  const [exportScale, setExportScale] = useState(1);
  const [error, setError] = useState("");
  const loading = useRef(0);
  const settings = history.value;
  const { device } = settings;
  const pair = device === "pair";
  const change = (part: Partial<Settings>, tag = "") => history.set((now) => ({ ...now, ...part }), tag);

  const pictures = useMemo(() => {
    const pick = (slot: Slot) => shots[slot] ?? (pair ? null : shots[slot === "wide" ? "upright" : "wide"]) ?? samples[slot];
    return { upright: pick("upright"), wide: pick("wide") };
  }, [shots, samples, pair]);

  const scene = useMemo(() => {
    const group = arrange(settings);
    const { height } = settings;
    const padding = Math.min(settings.padding, height / 3);
    const unit = (height - 2 * padding) / group.height;
    const width = Math.round(group.width * unit + 2 * padding);
    const draw = (context: CanvasRenderingContext2D) => {
      paintBackdrop(context, settings, null, width, height);
      for (const { kind, box } of group.items) {
        const place = { x: padding + box.x * unit, y: padding + box.y * unit, width: box.width * unit, height: box.height * unit };
        const sideways = settings.sideways && !pair;
        const shape = deviceShape(kind, settings.cutout, sideways);
        paintWithShadow(context, settings.shadow, (layer) =>
          paintTilted(layer, place, settings.yaw, 0, (flat) => {
            flat.save();
            flat.translate(place.x, place.y);
            flat.scale(place.width / shape.width, place.height / shape.height);
            drawDevice(
              flat,
              { ...settings, kind, sideways, color: settings.frame, statusBar: settings.statusBar ? settings.statusColor : null },
              pictures[slotOf(kind)].source,
            );
            flat.restore();
          }),
        );
      }
    };
    return { width, height, draw };
  }, [settings, pair, pictures]);
  const draw = useCallback((context: CanvasRenderingContext2D) => scene.draw(context), [scene]);

  const open = async (files: File[], slot?: Slot) => {
    const turn = ++loading.current;
    setError("");
    const { images, errors } = await loadImages(files.slice(0, pair && !slot ? 2 : 1));
    if (turn !== loading.current) return;
    if (images.length)
      setShots((now) => {
        const next = { ...now };
        for (const image of images) next[slot ?? (pair ? (image.width > image.height ? "wide" : "upright") : slotOf(device))] = image;
        return next;
      });
    setError(errors.join(" "));
    if (errors.length) trackEvent("tool_error", { tool: "device-mockup", error_code: "open" });
  };
  const reset = () => {
    loading.current++;
    history.set(DEFAULTS);
    setShots({ upright: null, wide: null });
    setExportScale(1);
    setError("");
  };

  const kinds: DeviceKind[] = pair ? ["laptop", "phone"] : [device];
  const crops = kinds.flatMap((kind) => {
    const { width, height } = pictures[slotOf(kind)];
    const share = Math.round(cropShare(width, height, deviceShape(kind, settings.cutout, settings.sideways && !pair).screen) * 100);
    return settings.fit === "cover" && share > 0 ? [`${share}% of the ${kind} screenshot is cut off.`] : [];
  });
  const main = pictures.upright;
  const offerTurn = !pair && canTurn(device) && settings.sideways !== main.width > main.height;
  const scale = exportScale * safeScale(scene.width * exportScale, scene.height * exportScale);
  const render = () => {
    const canvas = makeCanvas(scene.width * scale, scene.height * scale);
    const context = context2d(canvas);
    context.scale(canvas.width / scene.width, canvas.height / scene.height);
    draw(context);
    return canvas;
  };
  const mine = shots.upright || shots.wide;

  return (
    <Desk
      label="Device mockup"
      accept={IMAGE_ACCEPT}
      multiple={pair}
      onFiles={(files) => open(files)}
      error={error}
      status={`${mine ? "Your screenshot." : "Sample screenshot. Paste or drop your own."} Output ${Math.round(scene.width * scale)} x ${Math.round(scene.height * scale)} px.`}
      toolbar={
        <>
          {pair ? (
            <>
              <FileButton label="Laptop screenshot" accept={IMAGE_ACCEPT} onFiles={(files) => open(files, "wide")} primary />
              <FileButton label="Phone screenshot" accept={IMAGE_ACCEPT} onFiles={(files) => open(files, "upright")} />
            </>
          ) : (
            <FileButton label="Open screenshot" accept={IMAGE_ACCEPT} onFiles={(files) => open(files)} primary />
          )}
          <UndoButtons history={history} />
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={reset}>
            Reset
          </button>
        </>
      }
      panel={
        <>
          <PanelSection title="Device" open>
            <Select label="Device" value={device} options={DEVICES} onChange={(value) => change({ device: value as Settings["device"] })} />
            {(device === "phone" || pair) && (
              <Segmented
                label="Phone front"
                value={settings.cutout}
                options={[
                  { value: "punch", label: "Punch hole" },
                  { value: "notch", label: "Notch" },
                  { value: "flat", label: "Flat" },
                ]}
                onChange={(cutout) => change({ cutout })}
              />
            )}
            <Segmented
              label="Frame colour"
              value={settings.frame}
              options={FRAME_COLORS.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))}
              onChange={(frame) => change({ frame })}
            />
            {!pair && canTurn(device) && <Toggle label="Turn device sideways" checked={settings.sideways} onChange={(sideways) => change({ sideways })} />}
          </PanelSection>
          <PanelSection title="Screenshot" open>
            <Segmented
              label="Fit"
              value={settings.fit}
              options={[
                { value: "cover", label: "Fill the screen" },
                { value: "contain", label: "Show all of it" },
              ]}
              onChange={(fit) => change({ fit })}
            />
            {settings.fit === "contain" && <ColorField label="Colour behind it" value={settings.fill} onChange={(fill) => change({ fill }, "fill")} />}
            {crops.length > 0 && <p className="gd-warning">{crops.join(" ")}</p>}
            {offerTurn && (
              <>
                <p className="tk-muted">
                  This screenshot is {main.width > main.height ? "wide and the device is upright" : "tall and the device is sideways"}.
                </p>
                <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => change({ sideways: !settings.sideways })}>
                  Rotate the device
                </button>
              </>
            )}
          </PanelSection>
          <PanelSection title="Angle and background" open>
            <Slider label="Turn left or right" value={settings.yaw} min={-20} max={20} unit="°" hint="0 is flat." onChange={(yaw) => change({ yaw }, "yaw")} />
            <BackdropFields value={settings} onChange={change} />
          </PanelSection>
          <PanelSection title="Shadow, glass and status bar">
            <ShadowField value={settings.shadow} onChange={(shadow) => change({ shadow })} />
            <Slider label="Glass reflection" value={settings.reflection} min={0} max={30} unit="%" onChange={(reflection) => change({ reflection }, "reflection")} />
            {(pair || canTurn(device)) && (
              <Toggle
                label="Clean status bar"
                hint="Covers the clock, battery and icons in a phone or tablet screenshot."
                checked={settings.statusBar}
                onChange={(statusBar) => change({ statusBar })}
              />
            )}
            {settings.statusBar && <ColorField label="Status bar colour" value={settings.statusColor} onChange={(statusColor) => change({ statusColor }, "statusColor")} />}
          </PanelSection>
          <PanelSection title="Size">
            <div className="gd-row">
              <NumberField label="Height" value={settings.height} min={300} max={3000} unit="px" onChange={(height) => change({ height })} />
              <NumberField label="Space around" value={settings.padding} min={0} max={400} unit="px" onChange={(padding) => change({ padding })} />
            </div>
          </PanelSection>
          <ExportBar tool="device-mockup" name={`${device === "pair" ? "laptop-and-phone" : device}-mockup`} render={render} signature={JSON.stringify([settings, exportScale, pictures.upright.id, pictures.wide.id])}>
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
        className={settings.bgType === "none" ? "gd-checker" : undefined}
        label={`Mockup preview: ${DEVICES.find((item) => item.value === device)?.label}, ${settings.frame}`}
      />
    </Desk>
  );
}
