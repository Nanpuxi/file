import React, { useEffect, useState } from "react";
import { listFiles, uploadFile, renameFile, deleteFile, downloadUrl } from "./api.js";

const PREVIEWABLE = /\.(png|jpe?g|gif|webp|svg|mp4|webm|pdf|txt|md|json)$/i;

export default function App() {
  const [folder, setFolder] = useState("");
  const [data, setData] = useState({ blobs: [], directories: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState(localStorage.getItem("vault_token") || "");
  const [preview, setPreview] = useState(null);

  async function refresh() {
    setLoading(true); setError("");
    try {
      const d = await listFiles({ folder });
      setData(d);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, [folder]);

  function saveToken(v) {
    setToken(v);
    if (v) localStorage.setItem("vault_token", v);
    else localStorage.removeItem("vault_token");
  }

  async function onUpload(file, tags) {
    setError("");
    try {
      await uploadFile(file, { folder, tags });
      await refresh();
    } catch (e) { setError(e.message); }
  }

  async function onRename(key) {
    const next = prompt("新文件名（可含 / 移动到文件夹）", key);
    if (!next || next === key) return;
    try { await renameFile(key, { newKey: next }); await refresh(); }
    catch (e) { setError(e.message); }
  }

  async function onDelete(key) {
    if (!confirm(`确认删除 ${key} ？`)) return;
    try { await deleteFile(key); await refresh(); if (preview === key) setPreview(null); }
    catch (e) { setError(e.message); }
  }

  const parts = folder ? folder.split("/").filter(Boolean) : [];
  const crumbs = [{ label: "根目录", path: "" }, ...parts.map((p, i) => ({ label: p, path: parts.slice(0, i + 1).join("/") }))];

  return (
    <div className="wrap">
      <header>
        <h1>📦 File Vault</h1>
        <div style={{ display: "flex", gap: 6 }}>
          <input placeholder="上传口令 (UPLOAD_TOKEN)" type="password" value={token}
                 onChange={(e) => saveToken(e.target.value)} style={{ width: 200 }} />
        </div>
      </header>

      <div className="card">
        <Uploader onUpload={onUpload} />
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="breadcrumb">
            {crumbs.map((c, i) => (
              <span key={c.path}>
                {i > 0 && <span className="muted"> / </span>}
                <a onClick={() => setFolder(c.path)}>{c.label}</a>
              </span>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <button onClick={refresh} disabled={loading}>{loading ? "刷新中…" : "刷新"}</button>
        </div>

        {data.directories?.length > 0 && (
          <div style={{ marginBottom: 8 }}>
            {data.directories.map((d) => (
              <button key={d} onClick={() => setFolder(folder ? `${folder}/${d}` : d)}
                      style={{ marginRight: 6, marginBottom: 6 }}>📁 {d}</button>
            ))}
          </div>
        )}

        <table>
          <thead>
            <tr><th>名称</th><th>大小</th><th>标签</th><th style={{ width: 180 }}>操作</th></tr>
          </thead>
          <tbody>
            {data.blobs?.length === 0 && (
              <tr><td colSpan={4} className="muted">（空文件夹）</td></tr>
            )}
            {data.blobs?.map((b) => {
              const name = b.key.slice(folder ? folder.length + 1 : 0);
              const isPreviewable = PREVIEWABLE.test(name);
              return (
                <tr key={b.key}>
                  <td>
                    <a onClick={() => isPreviewable && setPreview(b.key)} style={{ cursor: isPreviewable ? "pointer" : "default" }}>
                      {isPreviewable ? "📄" : "📎"} {name}
                    </a>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {b.metadata?.tags ? "" : ""}
                      {new Date(b.uploadedAt || Date.now()).toLocaleString()}
                    </div>
                  </td>
                  <td className="muted">{b.size ? formatSize(b.size) : "—"}</td>
                  <td>
                    {(b.metadata?.tags || []).map((t) => <span key={t} className="tag">{t}</span>)}
                  </td>
                  <td>
                    <div className="row-actions">
                      <a href={downloadUrl(b.key)}><button>下载</button></a>
                      {isPreviewable && <button onClick={() => setPreview(b.key)}>预览</button>}
                      <button onClick={() => onRename(b.key)}>重命名</button>
                      <button className="danger" onClick={() => onDelete(b.key)}>删除</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {error && <div className="error">{error}</div>}
      </div>

      {preview && (
        <div className="card">
          <div className="toolbar">
            <strong className="muted">{preview}</strong>
            <div style={{ flex: 1 }} />
            <a href={downloadUrl(preview)}><button>下载</button></a>
            <button onClick={() => setPreview(null)}>关闭</button>
          </div>
          <Preview key={preview} src={downloadUrl(preview)} name={preview} />
        </div>
      )}

      <p className="muted" style={{ fontSize: 12 }}>
        存储：Netlify Blobs（站点级 store <code>vault</code>）。默认最终一致，写后最多约 60s 传播。
      </p>
    </div>
  );
}

function Uploader({ onUpload }) {
  const [drag, setDrag] = useState(false);
  const [tags, setTags] = useState("");

  async function handle(files) {
    for (const f of files) {
      await onUpload(f, tags.split(/[,\s]+/).filter(Boolean));
    }
  }

  return (
    <>
      <div className={`drop ${drag ? "drag" : ""}`}
           onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
           onDragLeave={() => setDrag(false)}
           onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}>
       拖拽文件到这里，或 <label style={{ color: "var(--accent)", cursor: "pointer" }}>
         选择文件<input type="file" multiple style={{ display: "none" }}
           onChange={(e) => handle(e.target.files)} />
       </label>
      </div>
      <div className="toolbar" style={{ marginTop: 8 }}>
        <input placeholder="标签，逗号或空格分隔（可选）" value={tags}
               onChange={(e) => setTags(e.target.value)} style={{ flex: 1 }} />
      </div>
    </>
  );
}

function Preview({ src, name }) {
  if (/\.(png|jpe?g|gif|webp|svg)$/i.test(name)) return <div className="preview"><img src={src} alt="" /></div>;
  if (/\.(mp4|webm)$/i.test(name)) return <div className="preview"><video src={src} controls /></div>;
  if (/\.pdf$/i.test(name)) return <div className="preview"><iframe src={src} title="pdf" /></div>;
  return <TextPreview src={src} />;
}

function TextPreview({ src }) {
  const [text, setText] = useState("…");
  useEffect(() => { fetch(src).then((r) => r.text()).then(setText); }, [src]);
  return <pre style={{ maxHeight: "50vh", overflow: "auto", background: "#12161f", padding: 12, borderRadius: 8 }}>{text}</pre>;
}

function formatSize(n) {
  const u = ["B", "KB", "MB", "GB"];
  let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i ? 1 : 0)} ${u[i]}`;
}
