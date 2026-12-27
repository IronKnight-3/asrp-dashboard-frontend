"use client";
import { useEffect, useState } from "react";

// Persist simple list-filter values on this browser. Values are never sent
// to the API; this only restores the user's last local search/filter choice.
export function useSavedFilter(key, initialValue = "") {
  const [value, setValue] = useState(initialValue);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`aksrp.filter.${key}`);
      if (saved !== null) setValue(saved);
    } catch {}
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    try { window.localStorage.setItem(`aksrp.filter.${key}`, value); } catch {}
  }, [key, value, ready]);
  return [value, setValue];
}
