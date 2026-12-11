"use client";
import { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, XCircle, Info, AlertTriangle, X } from "lucide-react";

// Renders the toasts + modal dialogs triggered via lib/dialog.js.
// Mounted once in AppShell so every page can use notify()/confirmAction().

const TOAST_STYLES = {
  success: { icon: CheckCircle2, classes: "border-emerald-500/30 text-emerald-300", iconClass: "text-emerald-400" },
  error: { icon: XCircle, classes: "border-rose-500/40 text-rose-200", iconClass: "text-rose-400" },
  info: { icon: Info, classes: "border-sky-500/30 text-sky-200", iconClass: "text-sky-400" },
};

export default function DialogHost() {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [promptValue, setPromptValue] = useState("");
  // Rendered in a portal on document.body so no ancestor's transform/layout
  // can ever clip the fixed modal backdrop (the old half-page blur bug).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const onToast = (e) => {
      const toast = e.detail;
      setToasts((prev) => [...prev.slice(-4), toast]);
      setTimeout(() => dismissToast(toast.id), 4000);
    };
    const onDialog = (e) => { setDialog(e.detail); setPromptValue(e.detail?.prompt?.initial || ""); };
    window.addEventListener("aksrp:toast", onToast);
    window.addEventListener("aksrp:dialog", onDialog);
    return () => {
      window.removeEventListener("aksrp:toast", onToast);
      window.removeEventListener("aksrp:dialog", onDialog);
    };
  }, [dismissToast]);

  const closeDialog = useCallback((result) => {
    setDialog((current) => {
      if (current?.resolve) current.resolve(result);
      return null;
    });
  }, []);

  // Escape closes the modal (counts as cancel, or OK for info dialogs).
  useEffect(() => {
    if (!dialog) return;
    const onKey = (e) => {
      if (e.key === "Escape") closeDialog(dialog.prompt ? null : dialog.cancelText === null ? true : false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, closeDialog]);

  const ui = (
    <>
      {/* Toasts — bottom right stack */}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[min(360px,calc(100vw-2rem))] pointer-events-none">
        {toasts.map((t) => {
          const style = TOAST_STYLES[t.type] || TOAST_STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-2.5 bg-zinc-900/95 backdrop-blur-xl border rounded-2xl px-4 py-3 shadow-2xl shadow-black/50 animate-toast-in ${style.classes}`}
            >
              <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${style.iconClass}`} />
              <p className="flex-1 text-sm font-semibold leading-snug text-zinc-100 break-words">{t.message}</p>
              <button onClick={() => dismissToast(t.id)} className="text-zinc-500 hover:text-white transition-colors shrink-0" aria-label="Dismiss">
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Modal dialog */}
      {dialog && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-backdrop-in"
            onClick={() => closeDialog(dialog.prompt ? null : dialog.cancelText === null ? true : false)}
          />
          <div className="relative w-full max-w-md bg-zinc-900/95 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl shadow-black/60 p-6 animate-modal-pop overflow-hidden">
            <div className={`absolute inset-x-0 top-0 h-px ${dialog.danger ? "bg-gradient-to-r from-transparent via-rose-500/70 to-transparent" : "bg-gradient-to-r from-transparent via-rose-500/40 to-transparent"}`} />
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4 border ${dialog.danger ? "bg-rose-500/15 border-rose-500/40 shadow-lg shadow-rose-900/40" : "bg-white/5 border-white/10"}`}>
              <AlertTriangle className={`w-6 h-6 ${dialog.danger ? "text-rose-400" : "text-zinc-200"}`} />
            </div>
            <h2 className="text-lg font-extrabold text-white text-center tracking-tight">{dialog.title}</h2>
            {dialog.message && (
              <p className="text-sm text-zinc-400 text-center mt-2 leading-relaxed">{dialog.message}</p>
            )}
            {dialog.prompt && (
              <input
                autoFocus
                value={promptValue}
                onChange={(e) => setPromptValue(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { const v = promptValue.trim(); if (!dialog.required || v) closeDialog(v); } }}
                placeholder={dialog.prompt.placeholder || ""}
                className="mt-4 w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-500/50"
              />
            )}
            <div className="flex gap-2 mt-6">
              {dialog.cancelText !== null && (
                <button
                  onClick={() => closeDialog(dialog.prompt ? null : false)}
                  className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97]"
                >
                  {dialog.cancelText}
                </button>
              )}
              <button
                disabled={!!(dialog.prompt && dialog.required && !promptValue.trim())}
                onClick={() => { if (dialog.prompt) { const v = promptValue.trim(); if (!dialog.required || v) closeDialog(v); } else closeDialog(true); }}
                className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] shadow-lg ${dialog.danger ? "bg-rose-600 hover:bg-rose-500 text-white shadow-rose-900/40" : "bg-white hover:bg-zinc-200 text-zinc-900 shadow-black/30"}`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return mounted ? createPortal(ui, document.body) : null;
}
