import { getStore } from "@netlify/blobs";

// 站点级 store：跨部署持久。名字不含 / 和 :，≤64 字节
export const STORE_NAME = "vault";

// 用强一致，重命名/删除后立刻刷新列表能看到最新值
export function getVaultStore() {
  return getStore({ name: STORE_NAME, consistency: "strong" });
}

export function checkAuth(request) {
  const expected = Netlify.env?.get?.("UPLOAD_TOKEN") || process.env.UPLOAD_TOKEN || "";
  if (!expected) return true; // 未配置则完全公开
  const got = request.headers.get("x-vault-token") || new URL(request.url).searchParams.get("token") || "";
  return got === expected;
}

export function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: { "content-type": "application/json; charset=utf-8", ...(init.headers || {}) },
  });
}

// key 规则：非空、不以 / 开头、≤600 字节。用 encodeURIComponent 保留原始文件名安全
export function buildKey(folder, filename) {
  const clean = filename.replace(/^\/+/, "").replace(/\s+/g, "_");
  return folder ? `${folder.replace(/^\/+|\/+$/g, "")}/${clean}` : clean;
}

export function isFolderKey(key) {
  return key.endsWith("/");
}
