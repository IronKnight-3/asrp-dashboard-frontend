// In-website dialog/toast helpers (replaces window.alert / window.confirm).
// Renders nothing by itself — <DialogHost /> (mounted in AppShell) listens
// for these events and shows styled toasts/modals in the page.
//
//   notify("Punishment logged!")                 -> toast (auto-dismiss)
//   notify(err.message, "error")                 -> red toast
//   await confirmAction({ title, message, confirmText, danger })
//                                                  -> modal, resolves true/false
//   await alertAction("Something happened")      -> modal with a single OK

function dispatch(name, detail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function notify(message, type = "auto") {
  let resolved = type;
  if (resolved === "auto") {
    resolved = /error|failed|invalid|unauthorized|forbidden|not found/i.test(String(message || ""))
      ? "error"
      : "success";
  }
  dispatch("aksrp:toast", {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    message: String(message ?? ""),
    type: resolved,
  });
}

export function confirmAction({ title = "Are you sure?", message = "", confirmText = "Confirm", cancelText = "Cancel", danger = false } = {}) {
  return new Promise((resolve) => {
    dispatch("aksrp:dialog", { title, message, confirmText, cancelText, danger, resolve });
  });
}

export function promptAction({ title = "Enter text", message = "", placeholder = "", initial = "", confirmText = "OK", cancelText = "Cancel", danger = false, required = false } = {}) {
  return new Promise((resolve) => {
    dispatch("aksrp:dialog", { title, message, confirmText, cancelText, danger, required, prompt: { placeholder, initial }, resolve });
  });
}

export function alertAction(message, title = "Notice") {
  return confirmAction({ title, message, confirmText: "OK", cancelText: null });
}
