# Netlify File Vault

一个基于 **Netlify Blobs + Netlify Functions + React** 的公开共享文件库。

## 功能

- 上传 / 下载文件（走 Function 中转，Blobs 无公开 URL）
- 文件列表：按文件夹前缀浏览、按时间排序
- 预览：图片、PDF、文本直接在浏览器打开
- 重命名 / 删除
- 文件夹：用 key 前缀模ni（如 `docs/2026/a.pdf`）
- 标签：存在 blob metadata 里，可筛选
- 上传鉴权：设置 `UPLOAD_TOKEN` 环境变量，上传/重命名/删除需带 token；下载和列表公开

## 目录

```
.
├── netlify/
│   └── functions/
│       ├── lib/
│       │   └── blobs.mjs         # store 封装、鉴权、路径工具
│       ├── files.mjs             # GET 列表 / POST 上传
│       ├── file.mjs              # GET 下载 / PATCH 重命名改标签 / DELETE
│       └── health.mjs
├── src/
│   ├── App.jsx
│   ├── api.js
│   └── components/
│       ├── FileList.jsx
│       ├── Uploader.jsx
│       └── Preview.jsx
├── public/
│   └── index.html
├── netlify.toml
├── package.json
└── vite.config.js
```

## 本地开发

```bash
npm install
# 可选：设置上传口令
export UPLOAD_TOKEN=changeme
npx netlify dev
```

打开 http://localhost:8888

> 本地 `netlify dev` 用的是沙盒 Blobs，**读不到生产数据**，这是 Netlify 的刻意设计。

## 部署

```bash
npm install -g netlify-cli
netlify login
netlify init      # 或 netlify deploy --prod
# 在 Netlify 控制台 Site settings → Environment variables 里加 UPLOAD_TOKEN
```

## Blobs 关键约束（已在代码里照顾）

- 单对象 ≤ 5 GB，metadata ≤ 2 KB
- store 名不能含 `/` 和 `:`，≤ 64 字节
- key 不能以 `/` 开头，≤ 600 字节
- 无服务端 TTL，需要自己写过期逻辑
- 默认最终一致（≤ 60 s 传播）；列表/重命名后立即可见用 `{ consistency: "strong" }`
- 后写覆盖先写，无并发锁

## CLI 快速查看

```bash
netlify blobs:list vault
netlify blobs:get vault docs/2026/a.pdf --output ./a.pdf
```
