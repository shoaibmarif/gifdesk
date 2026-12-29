"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { formatNumber, trackEvent } from "#shared/core";
import { Select, Toggle } from "#shared/ui";
import { context2d, IMAGE_ACCEPT, loadImage, loadImages, makeCanvas, type LoadedImage } from "../../lib/export/canvas.ts";
import { graphemes } from "../../lib/graphemes.ts";
import { composePost, CUT_AFTER, LAYOUTS, WIDTH, type Layout, type Post } from "../../lib/social/card.ts";
import { Desk, FileButton, PanelSection, Segmented, TextField, UndoButtons } from "../desk/Desk.tsx";
import { ExportBar, messageOf } from "../desk/ExportBar.tsx";
import { FilmStrip, thumbUrl } from "../desk/FilmStrip.tsx";
import { moveItem, useUndoable } from "../desk/hooks.ts";
import { sampleScene } from "../desk/samples.ts";
import { Stage } from "../desk/Stage.tsx";

const TOOL = "social-post-mockup";
const MOST_IMAGES = 10;
const MOST_LETTERS = 2200;

const STORED = { layout: "photo" as Layout, name: "Example Cafe", dark: false, cut: true };
const TEXTS = {
  handle: "@example.cafe",
  time: "2 hours ago",
  caption: "Our new mint tea is here. Come in after four and the first small cup is on us.\n\nOpen every day until ten.",
  linkTitle: "The tea menu for this season",
  linkSite: "example.com",
  likes: "",
  comments: "",
  badge: false,
};
/** The story frame looks most like a real screenshot, so its mark starts on. */
const MARKS: Record<Layout, boolean> = { photo: false, text: false, link: false, story: true };

interface Doc extends Omit<Post, "watermark"> {
  marks: Record<Layout, boolean>;
  images: LoadedImage[];
  /** True until the user adds a picture, which then replaces the sample. */
  sample: boolean;
  avatar: LoadedImage | null;
}

function start(): Doc {
  return { ...TEXTS, ...STORED, marks: MARKS, images: [sampleScene("tea")], sample: true, avatar: null };
}

let ruler: CanvasRenderingContext2D | undefined;

export default function SocialMockup() {
  const history = useUndoable<Doc>(start);
  const { value: doc, set } = history;
  const [selected, setSelected] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const loading = useRef(0);
  const { layout, name, dark, cut, images } = doc;
  const change = (part: Partial<Doc>, tag = "") => {
    setMessage("");
    set((now) => ({ ...now, ...part }), tag);
  };

  const current = Math.max(0, Math.min(selected, images.length - 1));
  const card = useMemo(() => {
    ruler ??= context2d(makeCanvas(1, 1));
    return composePost(ruler, { ...doc, watermark: doc.marks[doc.layout] }, doc.images, current, doc.avatar);
  }, [doc, current]);
  const { height, shownLetters } = card;
  const draw = useCallback((context: CanvasRenderingContext2D) => card.draw(context), [card]);

  const addImages = async (files: File[]) => {
    const turn = ++loading.current;
    setMessage("Opening...");
    setError("");
    const { images: added, errors } = await loadImages(files.slice(0, MOST_IMAGES));
    if (turn !== loading.current) return;
    setMessage("");
    const kept = doc.sample ? [] : images;
    const room = MOST_IMAGES - kept.length;
    if (files.length > room) errors.push(`A post can hold ${MOST_IMAGES} images here, so the rest were left out.`);
    setError(errors.join(" "));
    if (errors.length) trackEvent("tool_error", { tool: TOOL, error_code: "load" });
    if (!added.length || room < 1) return;
    set((now) => ({
      ...now,
      images: [...(now.sample ? [] : now.images), ...added].slice(0, MOST_IMAGES),
      sample: false,
      layout: now.layout === "text" ? "photo" : now.layout,
    }));
    setSelected(kept.length);
  };
  const setAvatar = async ([file]: File[]) => {
    setError("");
    try {
      const avatar = await loadImage(file, file.name);
      set((now) => ({ ...now, avatar }));
    } catch (cause) {
      setError(messageOf(cause));
    }
  };
  const remove = (index: number) => {
    change({ images: images.filter((_, at) => at !== index), sample: false });
    setSelected(Math.max(0, index - 1));
  };
  const reset = () => {
    loading.current++;
    set(start());
    setSelected(0);
    setMessage("");
    setError("");
  };

  const letters = graphemes(doc.caption).length;
  const captionNote = !letters
    ? "No caption."
    : shownLetters === null
      ? `The whole caption is visible (${formatNumber(letters)} characters).`
      : `About ${formatNumber(Math.min(shownLetters, letters))} of ${formatNumber(letters)} caption characters show before ${cut ? '"more"' : "the frame is full"}.`;
  const usesImage = layout !== "text";

  return (
    <Desk
      label="Social post mockup"
      accept={IMAGE_ACCEPT}
      multiple
      onFiles={addImages}
      status={message || `${LAYOUTS[layout]}, ${formatNumber(WIDTH)} x ${formatNumber(height)} px. ${captionNote}`}
      error={error}
      toolbar={
        <>
          <FileButton label="Add images" accept={IMAGE_ACCEPT} multiple primary onFiles={addImages} />
          <UndoButtons history={history} />
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={reset}>
            Reset
          </button>
        </>
      }
      tray={
        <>
          {usesImage && images.length > 0 && (
            <FilmStrip
              label="Images in this post"
              items={images.map((image) => ({ id: image.id, thumb: thumbUrl(image.source), label: image.name }))}
              selected={current}
              onSelect={setSelected}
              onMove={(from, to) => change({ images: moveItem(images, from, to) })}
              onRemove={remove}
            />
          )}
          <p className="gd-warning">This tool is for planning and design previews. Do not use it to fake posts by real people.</p>
        </>
      }
      panel={
        <>
          <PanelSection title="Layout" open>
            <Select
              label="Layout"
              value={layout}
              options={Object.entries(LAYOUTS).map(([value, label]) => ({ value, label }))}
              onChange={(value) => change({ layout: value as Layout })}
            />
            {layout !== "story" && (
              <Segmented
                label="Card style"
                value={dark ? "dark" : "light"}
                options={[
                  { value: "light", label: "Light" },
                  { value: "dark", label: "Dark" },
                ]}
                onChange={(value) => change({ dark: value === "dark" })}
              />
            )}
            <Toggle
              label="Mockup watermark"
              hint="Writes Mockup across the picture. It starts on for the story frame."
              checked={doc.marks[layout]}
              onChange={(on) => change({ marks: { ...doc.marks, [layout]: on } })}
            />
          </PanelSection>
          <PanelSection title="Account" open>
            <TextField label="Display name" value={name} maxLength={60} onChange={(value) => change({ name: value }, "name")} />
            <TextField label="Handle" value={doc.handle} maxLength={60} onChange={(handle) => change({ handle }, "handle")} />
            <TextField label="Time text" value={doc.time} maxLength={40} onChange={(time) => change({ time }, "time")} />
            <div className="tk-actions">
              <FileButton label={doc.avatar ? "Change avatar" : "Add avatar image"} accept={IMAGE_ACCEPT} onFiles={setAvatar} />
              {doc.avatar && (
                <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => change({ avatar: null })}>
                  Remove avatar
                </button>
              )}
            </div>
            <Toggle label="Tick badge" hint="A plain green tick. It is not the mark of any platform." checked={doc.badge} onChange={(badge) => change({ badge })} />
          </PanelSection>
          <PanelSection title="Caption" open>
            <TextField
              label={`Caption, up to ${formatNumber(MOST_LETTERS)} characters`}
              value={doc.caption}
              rows={5}
              maxLength={MOST_LETTERS}
              onChange={(caption) => change({ caption }, "caption")}
            />
            <Toggle
              label="Cut long captions"
              hint={`Shows "more" after ${CUT_AFTER[layout]} lines. Real feeds differ.`}
              checked={cut}
              onChange={(next) => change({ cut: next })}
            />
          </PanelSection>
          {layout === "link" && (
            <PanelSection title="Link" open>
              <TextField label="Page title" value={doc.linkTitle} maxLength={120} onChange={(linkTitle) => change({ linkTitle }, "linkTitle")} />
              <TextField label="Website" value={doc.linkSite} maxLength={80} onChange={(linkSite) => change({ linkSite }, "linkSite")} />
            </PanelSection>
          )}
          {layout !== "story" && (
            <PanelSection title="Counts">
              <TextField label="Likes" value={doc.likes} placeholder="Blank" maxLength={12} onChange={(likes) => change({ likes }, "likes")} />
              <TextField label="Comments" value={doc.comments} placeholder="Blank" maxLength={12} onChange={(comments) => change({ comments }, "comments")} />
            </PanelSection>
          )}
          <PanelSection title="Export" open>
            <ExportBar
              tool={TOOL}
              name={`post-mockup-${layout}`}
              formats={["png", "jpg"]}
              signature={card}
              render={() => {
                const canvas = makeCanvas(WIDTH, height);
                card.draw(context2d(canvas));
                return canvas;
              }}
            />
          </PanelSection>
        </>
      }
    >
      <Stage width={WIDTH} height={height} draw={draw} label={`${LAYOUTS[layout]} mockup for ${name.trim() || "Display name"}`} />
    </Desk>
  );
}
