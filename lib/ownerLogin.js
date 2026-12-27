"use client";
import { useCallback, useEffect, useState } from "react";

// Keep the owner password in React memory only. Reloading the page asks for
// it again instead of leaving a reusable secret in browser storage.

export function useOwnerLogin() {
  const [password, setPasswordState] = useState("");
  useEffect(() => {
    try { window.sessionStorage.removeItem("aksrp_owner_pw"); } catch { /* storage may be disabled */ }
  }, []);

  const setPassword = useCallback((pw) => {
    setPasswordState(typeof pw === "string" ? pw : "");
  }, []);

  const logout = useCallback(() => setPassword(""), [setPassword]);
  return { password, setPassword, logout, loggedIn: !!password };
}
