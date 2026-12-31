"use client";
import { type ReactNode, useEffect, useId, useRef } from "react";

/** The browser's own dialog: it keeps the focus inside, closes with Escape and gives the focus back. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = box.current;
    if (open && d && !d.open) d.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  // Escape: "cancel" comes before the dialog closes, "close" a moment later. By then a quick second press may have opened it again.
  return (
    <dialog ref={box} className="sheet" aria-labelledby={id} onCancel={onClose} onClose={() => { if (!box.current?.open) onClose(); }} onClick={(e) => { if (e.target === box.current) onClose(); }}>
      {open && <div className="grid gap-5"><h2 id={id} className="text-lg">{title}</h2>{children}</div>}
    </dialog>
  );
}
