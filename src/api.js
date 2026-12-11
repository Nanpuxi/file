// 前端调用 /api/* （netlify.toml 里重定向到 Functions）
const BASE = "/api";

function authHeaders(extra = {}) {
  const token = localStorage.getItem("vault_token") || "";
  return token ? { ...extra, "x-vault-token": token } : extra;
}

export async function listFiles({ prefix = "", folder = "" } = {}) {
  const p = new URLSearchParams();
  if (prefix) p.set("prefix", prefix);
  if (folder) p.set("folder", folder);
  const r = await fetch(`${BASE}/files?${p.toString()}`);
  if (!r.ok) throw new Error(`list failed: ${r.status}`);
  return r.json(); // { blobs, directories, prefix }
}

export async function uploadFile(file, { folder = "", tags = [] } = {}) {
  const form = new FormData();
  form.append("file", file);
  if (folder) form.append("folder", folder);
  if (tags.length) form.append("tags", tags.join(","));
  const r = await fetch(`${BASE}/files`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });
  if (!r.ok) throw new Error(`upload failed: ${r.status} ${await r.text()}`);
  return r.json();
}

export function downloadUrl(key) {
  const token = localStorage.getItem("vault_token") || "";
  return `${BASE}/file?key=${encodeURIComponent(key)}${token ? `&token=${encodeURIComponent(token)}` : ""}`;
}

export async function renameFile(key, { newKey, tags } = {}) {
  const r = await fetch(`${BASE}/file`, {
    method: "PATCH",
    headers: authHeaders({ "content-type": "application/json" }),
    body: JSON.stringify({ key, newKey, tags }),
  });
  if (!r.ok) throw new Error(`rename failed: ${r.status} ${await r.text()}`);
  return r.json();
}

export async function deleteFile(key) {
  const r = await fetch(`${BASE}/file?key=${encodeURIComponent(key)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(`delete failed: ${r.status}`);
  return r.json();
}
