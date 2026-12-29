"use client";

import { useState } from "react";
import { Select, Slider } from "#shared/ui";
import { IMAGE_ACCEPT, loadImage } from "../../lib/export/canvas.ts";
import type { Backdrop, ShadowName } from "../../lib/mockup/draw.ts";
import { ColorField, FileButton, Segmented } from "../desk/Desk.tsx";
import { messageOf } from "../desk/ExportBar.tsx";

const GRADIENTS: [name: string, color: string, color2: string][] = [
  ["Pink to mint", "#ffd3dd", "#b8f2dc"],
  ["Peach", "#ffe3c9", "#ffb3a7"],
  ["Sky", "#d6ecff", "#9cc4ff"],
  ["Lilac", "#ece0ff", "#c3b1f7"],
  ["Lemon", "#fff6c2", "#ffd97d"],
  ["Sea", "#b9f3ee", "#5fb8c9"],
  ["Rose", "#ffc1d0", "#ff4f79"],
  ["Forest", "#4c9a7a", "#17443a"],
  ["Sunset", "#ffb36b", "#e0457b"],
  ["Ocean", "#3f7fd6", "#1b2f6b"],
  ["Night", "#454a63", "#15161f"],
  ["Paper", "#ffffff", "#e7e3e5"],
];

export const PINK_TO_MINT: Backdrop = { bgType: "gradient", color: "#ffd3dd", color2: "#b8f2dc", angle: 45 };

const SHADOW_OPTIONS: { value: ShadowName; label: string }[] = [
  { value: "none", label: "None" },
  { value: "soft", label: "Soft" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

export function ShadowField({ value, onChange }: { value: ShadowName; onChange: (value: ShadowName) => void }) {
  return <Segmented label="Shadow" value={value} options={SHADOW_OPTIONS} onChange={onChange} />;
}

/** Background choices shared by the mockup tools. Leave out `onPicture` to hide the image option. */
export function BackdropFields({
  value,
  onChange,
  hasPicture = false,
  onPicture,
}: {
  value: Backdrop;
  onChange: (change: Partial<Backdrop>, tag?: string) => void;
  hasPicture?: boolean;
  onPicture?: (picture: HTMLCanvasElement) => void;
}) {
  const [error, setError] = useState("");
  const { bgType, color, color2, angle } = value;
  return (
    <>
      <div className="gd-swatches" role="group" aria-label="Gradient presets">
        {GRADIENTS.map(([name, from, to]) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            title={name}
            aria-pressed={bgType === "gradient" && color === from && color2 === to}
            style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
            onClick={() => onChange({ bgType: "gradient", color: from, color2: to })}
          />
        ))}
      </div>
      <Select
        label="Background type"
        value={bgType}
        options={[
          { value: "gradient", label: "Gradient" },
          { value: "solid", label: "One colour" },
          ...(onPicture ? [{ value: "image", label: "Picture" }] : []),
          { value: "none", label: "Transparent" },
        ]}
        onChange={(type) => onChange({ bgType: type as Backdrop["bgType"] })}
      />
      {(bgType === "gradient" || bgType === "solid") && (
        <ColorField label={bgType === "solid" ? "Colour" : "From"} value={color} onChange={(next) => onChange({ color: next }, "color")} />
      )}
      {bgType === "gradient" && (
        <>
          <ColorField label="To" value={color2} onChange={(next) => onChange({ color2: next }, "color2")} />
          <Slider label="Direction" value={angle} min={0} max={360} step={15} unit="°" onChange={(next) => onChange({ angle: next }, "angle")} />
        </>
      )}
      {bgType === "image" && onPicture && (
        <>
          <FileButton
            label={hasPicture ? "Change background picture" : "Choose background picture"}
            accept={IMAGE_ACCEPT}
            onFiles={async ([file]) => {
              if (!file) return;
              setError("");
              try {
                onPicture((await loadImage(file, file.name)).source);
              } catch (cause) {
                setError(messageOf(cause));
              }
            }}
          />
          {!hasPicture && <p className="tk-muted">The gradient shows until you choose a picture.</p>}
        </>
      )}
      {error && (
        <p className="tk-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
