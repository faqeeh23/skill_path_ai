import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
const listeners = new Set();
let media;

function getMedia() {
  return media ??= window.matchMedia(query);
}

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  const preference = getMedia();
  if (!listeners.size) preference.addEventListener("change", notify);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) preference.removeEventListener("change", notify);
  };
}

export default function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => getMedia().matches, () => false);
}
