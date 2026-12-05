/** One fetch helper: JSON in and out, and errors a person can read. */
export async function request(ctx, url, { method = "GET", headers = {}, json, form, body, raw = false } = {}) {
  // Uploads get longer. Both stay under the engine's 30 minute "interrupted" mark.
  const upload = form !== undefined || Buffer.isBuffer(body);
  const init = { method, headers: { ...headers }, signal: AbortSignal.timeout(upload ? 20 * 60_000 : 120_000), redirect: "error" };
  if (json !== undefined) {
    init.headers["Content-Type"] ??= "application/json";
    init.body = JSON.stringify(json);
  } else if (form) init.body = form;
  else if (body !== undefined) init.body = body;

  const res = await ctx.fetch(url, init);
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const detail = data?.error?.message || data?.error_description || data?.message || data?.description
      || data?.detail || (typeof data?.error === "string" ? data.error : "") || text.slice(0, 200);
    const error = new Error(`${new URL(url).hostname} said ${res.status}: ${detail}`);
    error.status = res.status;
    error.code = data?.error;
    throw error;
  }
  return raw ? { data, res } : data;
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

export function formData(fields) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    if (value?.bytes) form.append(key, new Blob([value.bytes], { type: value.type }), value.name);
    else form.append(key, String(value));
  }
  return form;
}
