"use client";

import { useEffect, useState } from "react";

// What the server says about the photo read. "off" means GEMINI_API_KEY is not set there.
export type PhotoRead = "checking" | "off" | "on" | "unknown";

export function usePhotoRead(): PhotoRead {
  const [state, setState] = useState<PhotoRead>("checking");
  useEffect(() => {
    fetch("/api/read")
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => setState(b && typeof b.connected === "boolean" ? (b.connected ? "on" : "off") : "unknown"))
      .catch(() => setState("unknown"));
  }, []);
  return state;
}

// One short line for the page. With a key the server can read a photo, but this page has no photo button yet.
export const PHOTO_READ_LINE: Record<PhotoRead, string> = {
  checking: "Photo read: checking",
  off: "Photo read: not connected",
  on: "Photo read: key is set, no photo button on this page yet",
  unknown: "Photo read: could not be checked",
};

export const PHOTO_READ_WHY: Record<PhotoRead, string> = {
  checking: "Checking whether the photo read is connected.",
  off: "Photo read is not connected. GEMINI_API_KEY is not set on the server.",
  on: "The server has a key for the photo read, but this page has no photo button yet.",
  unknown: "The server did not say whether the photo read is connected.",
};
