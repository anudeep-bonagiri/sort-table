"use client";

import { useEffect, useState } from "react";
import type { DoubleRead } from "../lib/compare.ts";

// Asked once per page. True only when the server says it holds a Gemini key, and the photo button is drawn only then.
let asked: Promise<boolean> | null = null;
export function usePhotoOn(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    asked ??= fetch("/api/read").then((r) => (r.ok ? r.json() : null)).then((b) => b?.connected === true).catch(() => false);
    void asked.then(setOn);
  }, []);
  return on;
}

const LONGEST = 1600;

/** A phone photo is bigger than the server takes and bigger than the read needs. */
async function shrink(file: Blob): Promise<Blob> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("That file is not a photo this browser can open. Try a JPEG or PNG, or type the stamp.");
  }
  const k = Math.min(1, LONGEST / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const out = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.9));
  if (!out) throw new Error("The photo could not be prepared. Type the stamp instead.");
  return out;
}

export async function readPhoto(file: Blob, chart: string, today: string): Promise<DoubleRead> {
  const form = new FormData();
  form.append("photo", await shrink(file), "stamp.jpg");
  form.append("chart", chart);
  form.append("today", today);
  let res: Response;
  try {
    res = await fetch("/api/read", { method: "POST", body: form });
  } catch {
    throw new Error("The photo could not be sent. Type the stamp instead.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(`The photo was not read. ${body?.error ?? ""} Type the stamp instead.`.replace(/\s+/g, " "));
  return body as DoubleRead;
}
