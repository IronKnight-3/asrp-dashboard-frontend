"use client";
import { useCallback, useState } from "react";

// One owner-password login per browser session for the gated admin tabs.
//
// Web Control and Bot Control stay hidden until the owner (or a developer
// with ownership access) enters the owner password once. The password is
// kept in sessionStorage - never in a cookie or on the server - so it
// lasts for this tab and is gone when the browser closes, and every
// owner-gated request can reuse it without asking again.
//
// There is no server "login" session: the gate validates the password once
// against /api/admin/verify-owner-password (no side effects), and every
// owner-gated action re-sends it so the API can check it again against the
// hash. The client never decides on its own that a password is right.
const KEY = "aksrp_owner_pw";

export function useOwnerLogin() {
  const [password, setPasswordState] = useState(() => {
    if (typeof window === "undefined") return "";
    try { return window.sessionStorage.getItem(KEY) || ""; } catch { return ""; }
  });

  const setPassword = useCallback((pw) => {
    setPasswordState(pw || "");
    try {
      if (pw) window.sessionStorage.setItem(KEY, pw);
      else window.sessionStorage.removeItem(KEY);
    } catch { /* private mode - keep it in memory only */ }
  }, []);

  const logout = useCallback(() => setPassword(""), [setPassword]);
  return { password, setPassword, logout, loggedIn: !!password };
}
