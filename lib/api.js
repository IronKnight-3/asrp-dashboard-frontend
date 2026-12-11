export async function apiFetch(path, opts = {}) {
  const method = opts.method || 'GET';
  let body = null;
  if (opts.body != null) {
    if (typeof opts.body === 'string') {
      try { body = JSON.parse(opts.body); } catch { body = null; }
    } else {
      body = opts.body;
    }
  }

  // Call our own Next.js proxy, NOT Render directly
  const res = await fetch('/api/proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, method, body, cadToken: opts.cadToken || undefined }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Request failed with status ${res.status}`);
  }

  return res;
}
