import { getVaultStore, checkAuth, json, buildKey } from "./lib/blobs.mjs";

// GET  /api/files?folder=docs/2026   -> { blobs, directories, prefix }
// POST /api/files                     -> 上传（multipart: file, folder, tags）
export default async function handler(request) {
  const store = getVaultStore();

  if (request.method === "GET") {
    const url = new URL(request.url);
    const folder = (url.searchParams.get("folder") || "").replace(/^\/+|\/+$/g, "");
    const prefix = folder ? `${folder}/` : "";

    const { blobs, directories } = await store.list({
      prefix,
      directories: true,
      paginate: false, // 一次拿完；超 1000 条需自己做分页
    });

    // 过滤掉“文件夹占位”对象本身，只留文件
    const files = blobs
      .filter((b) => !b.key.endsWith("/"))
      .map((b) => ({
        key: b.key,
        etag: b.etag,
        name: b.key.slice(prefix.length),
        metadata: b.metadata || null,
      }));

    return json({ blobs: files, directories, prefix: folder });
  }

  if (request.method === "POST") {
    if (!checkAuth(request)) return json({ error: "unauthorized" }, { status: 401 });

    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") return json({ error: "file required" }, { status: 400 });

    const folder = (form.get("folder") || "").toString().replace(/^\/+|\/+$/g, "");
    const tagsRaw = (form.get("tags") || "").toString();
    const tags = tagsRaw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean).slice(0, 16);

    const key = buildKey(folder, file.name || "unnamed");
    if (key.length > 600) return json({ error: "key too long (>600 bytes)" }, { status: 400 });

    // metadata ≤ 2KB，别往里塞大字段
    const metadata = {
      tags,
      uploadedAt: new Date().toISOString(),
      contentType: file.type || "application/octet-stream",
      size: file.size,
    };

    await store.set(key, file, { metadata });

    return json({ ok: true, key, etag: (await store.getMetadata(key))?.etag || null });
  }

  return json({ error: "method not allowed" }, { status: 405 });
}
