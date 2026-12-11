import { getVaultStore, checkAuth, json } from "./lib/blobs.mjs";

// GET    /api/file?key=...            公开下载
// PATCH  /api/file  { key, newKey?, tags? }   重命名/移动/改标签（需鉴权）
// DELETE /api/file?key=...            删除（需鉴权）
export default async function handler(request) {
  const store = getVaultStore();
  const url = new URL(request.url);

  if (request.method === "GET") {
    const key = url.searchParams.get("key");
    if (!key) return json({ error: "key required" }, { status: 400 });

    const blob = await store.get(key, { type: "blob" });
    if (!blob) return json({ error: "not found" }, { status: 404 });

    const meta = await store.getMetadata(key);
    const headers = new Headers();
    headers.set("content-type", meta?.metadata?.contentType || "application/octet-stream");
    headers.set("content-disposition", `inline; filename*=UTF-8''${encodeURIComponent(key.split("/").pop())}`);
    if (meta?.etag) headers.set("etag", meta.etag);
    return new Response(blob, { headers });
  }

  if (request.method === "PATCH") {
    if (!checkAuth(request)) return json({ error: "unauthorized" }, { status: 401 });
    const body = await request.json().catch(() => null);
    if (!body?.key) return json({ error: "key required" }, { status: 400 });

    const current = await store.getWithMetadata(body.key, { type: "blob" });
    if (!current) return json({ error: "not found" }, { status: 404 });

    const nextKey = (body.newKey || body.key).replace(/^\/+/, "");
    if (nextKey.length > 600) return json({ error: "key too long" }, { status: 400 });

    const nextMeta = {
      ...(current.metadata || {}),
      ...(Array.isArray(body.tags) ? { tags: body.tags.slice(0, 16) } : {}),
      updatedAt: new Date().toISOString(),
    };

    if (nextKey !== body.key) {
      // 先写新 key 再删旧 key（非事务，极端情况可能短暂双份）
      await store.set(nextKey, current.data, { metadata: nextMeta });
      await store.delete(body.key);
    } else {
      await store.set(body.key, current.data, { metadata: nextMeta });
    }

    return json({ ok: true, key: nextKey });
  }

  if (request.method === "DELETE") {
    if (!checkAuth(request)) return json({ error: "unauthorized" }, { status: 401 });
    const key = url.searchParams.get("key");
    if (!key) return json({ error: "key required" }, { status: 400 });
    await store.delete(key);
    return json({ ok: true, key });
  }

  return json({ error: "method not allowed" }, { status: 405 });
}
