"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { acceptMatches } from "#shared/core";
import { Icon } from "#shared/ui";

/** Splits files by the accept list; HEIC and other wrong types reach `onFiles` never silently. */
function sortFiles(files: File[], accept: string, multiple: boolean) {
  const good = files.filter((file) => acceptMatches(file, accept));
  const bad = files.filter((file) => !good.includes(file));
  return { good: multiple ? good : good.slice(0, 1), bad };
}

export function FileButton({
  label,
  accept,
  multiple = false,
  onFiles,
  primary = false,
  slim = false,
}: {
  label: string;
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  primary?: boolean;
  slim?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={`tk-btn tk-btn-sm ${primary ? "" : "tk-btn-ghost"} ${slim ? "gd-add" : ""}`} onClick={() => input.current?.click()}>
        {slim ? (
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 16l5-5 8.5 8.5M14 16.5l2.5-2.5 4.5 4M15.5 8.5h.01" />
          </svg>
        ) : primary ? (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12.5 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7.5M18 2.5v6M15 5.5h6M3 17l5-5 9 9M13.5 17l2-2 4.5 4.5" />
          </svg>
        ) : (
          <Icon name="upload" />
        )}{" "}
        {label}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}

/**
 * The work area every tool shares: toolbar, canvas on a cutting mat, film-strip tray and settings
 * panel. The whole desk accepts dropped and pasted files.
 */
export function Desk({
  label,
  toolbar,
  children,
  tray,
  panel,
  status,
  error,
  accept,
  multiple = false,
  onFiles,
}: {
  label: string;
  toolbar?: ReactNode;
  children: ReactNode;
  tray?: ReactNode;
  panel: ReactNode;
  /** Plain sentence read out by screen readers when it changes. */
  status?: ReactNode;
  error?: ReactNode;
  accept?: string;
  multiple?: boolean;
  onFiles?: (files: File[]) => void;
}) {
  const [over, setOver] = useState(false);
  const [refused, setRefused] = useState("");
  const take = (files: File[]) => {
    if (!onFiles || !accept || !files.length) return;
    const { good, bad } = sortFiles(files, accept, multiple);
    setRefused(bad.length ? `${bad.map((file) => file.name).join(", ")}: this tool cannot open that kind of file.` : "");
    if (good.length) onFiles(good);
  };
  const latest = useRef(take);
  useEffect(() => {
    latest.current = take;
  });
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (!files.length) return;
      event.preventDefault();
      latest.current(files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);
  return (
    <div
      className={`gd-desk ${over ? "is-over" : ""}`}
      role="group"
      aria-label={label}
      onDragOver={(event) => {
        if (!onFiles || !event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(false);
        take([...event.dataTransfer.files]);
      }}
    >
      {toolbar && <div className="gd-toolbar">{toolbar}</div>}
      <div className="gd-work">
        <div className="gd-main">
          <div className="gd-mat">{children}</div>
          {tray}
          <p className="gd-status" role="status" aria-live="polite">
            {status}
          </p>
          {(error || refused) && (
            <p className="tk-error" role="alert">
              {error || refused}
            </p>
          )}
        </div>
        <div className="gd-panel">{panel}</div>
      </div>
    </div>
  );
}

export function PanelSection({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="gd-section" open={open}>
      <summary>{title}</summary>
      <div className="gd-section-body">{children}</div>
    </details>
  );
}

const noSubscription = () => () => {};
const findUndo = () => document.querySelector(".gd-undo");

/** Puts buttons in the toolbar next to undo and redo, from anywhere in a tool. */
export function BesideUndo({ children }: { children: ReactNode }) {
  const target = useSyncExternalStore(noSubscription, findUndo, () => null);
  return target && createPortal(children, target);
}

export function UndoButtons({
  history,
}: {
  history: { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean };
}) {
  const latest = useRef(history);
  useEffect(() => {
    latest.current = history;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if ((event.target as HTMLElement).closest?.("input:not([type=range]):not([type=checkbox]), textarea, [contenteditable]")) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) latest.current.redo();
      else latest.current.undo();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="gd-undo">
      <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" onClick={history.undo} disabled={!history.canUndo}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </svg>
      </button>
      <button type="button" aria-label="Redo" title="Redo (Ctrl+Y)" onClick={history.redo} disabled={!history.canRedo}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
        </svg>
      </button>
    </div>
  );
}

/** One choice out of a few, shown as joined buttons (native radios underneath). */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="gd-segmented">
      <legend className="tk-field-label">{label}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="gd-color">
      <label htmlFor={id} className="tk-field-label">
        {label}
      </label>
      <input id={id} type="color" value={value} onChange={(event) => onChange(event.target.value)} />
      <code>{value}</code>
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  rows,
  maxLength = 500,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** More than one row makes it a multi-line box. */
  rows?: number;
  maxLength?: number;
}) {
  const id = useId();
  const shared = {
    id,
    value,
    placeholder,
    maxLength,
    dir: "auto" as const,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  return (
    <div className="tk-field">
      <label htmlFor={id} className="tk-field-label">
        {label}
      </label>
      <div className="tk-field-control">{rows ? <textarea rows={rows} {...shared} /> : <input type="text" {...shared} />}</div>
    </div>
  );
}

/** Number box that only commits a valid value, on blur or Enter, clamped to its range. */
export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const parsed = Number(draft);
    if (draft !== null && draft.trim() !== "" && Number.isFinite(parsed)) {
      const stepped = Math.round(parsed / step) * step;
      onChange(Number(Math.min(max, Math.max(min, stepped)).toFixed(4)));
    }
    setDraft(null);
  };
  return (
    <div className="tk-field">
      <label htmlFor={id} className="tk-field-label">
        {label}
      </label>
      <div className="tk-field-control">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={draft ?? value}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => event.key === "Enter" && commit()}
        />
        {unit && <span className="tk-field-unit">{unit}</span>}
      </div>
    </div>
  );
}
