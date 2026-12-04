"use client";
import { useEffect, useRef } from "react";
export function Editor({
  title,
  close,
  save,
  children,
}: {
  title: string;
  close: () => void;
  save: (form: FormData) => Promise<boolean>;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await save(new FormData(e.currentTarget))) close();
        }}
      >
        <div className="section-head">
          <h2>{title}</h2>
          <button
            className="small"
            type="button"
            onClick={close}
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>
        {children}
        <button className="primary">Save changes</button>
      </form>
    </dialog>
  );
}
export function Field({
  name,
  label,
  value,
  type = "text",
  optional = false,
  min = 0,
  max,
}: {
  name: string;
  label: string;
  value?: string | number;
  type?: string;
  optional?: boolean;
  min?: number;
  max?: number;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        required={!optional}
        min={type === "number" ? min : undefined}
        max={max}
        step={type === "number" ? "0.01" : undefined}
        maxLength={160}
      />
    </label>
  );
}
export const str = (f: FormData, key: string) =>
  String(f.get(key) || "").trim();
export const num = (f: FormData, key: string) => Number(f.get(key));
