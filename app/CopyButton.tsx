"use client";
import { useState } from "react";

export default function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="actions">
      <button type="button" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>
        {done ? "Copied" : "Copy report text"}
      </button>
      <button type="button" onClick={() => window.print()}>Print or save as PDF</button>
    </span>
  );
}
