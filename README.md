# AI 前端应用

该项目基于 Vue 3 + TypeScript + Vite 构建，用于接入智慧办公后端提供的能力。当前版本已完整适配《智慧办公接口文档》中发布的 OTT→JWT 鉴权、对话历史管理、WebSocket 智能对话与 50 MB 分片附件上传能力，可直接与后端联调使用。

## 功能概览

- **OTT 登录鉴权**：支持输入 OA 系统发放的一次性票据（OTT），自动兑换 JWT、缓存有效期并在所有 HTTP 请求中携带 `Authorization: Bearer` 头。可在页面内重新兑换或退出登录。
- **分片附件上传**：完整适配 `/file/upload-init`、`/file/upload-chunk`、`/file/upload-status`、`/file/upload-merge` 流程，前端自动计算 SHA-256、限制文件大小 50 MB，并在 UI 中展示上传进度与失败重试提示。
- **对话与历史记录**：基于 `/history/create`、`/history/get-list`、`/history/get-detail`、`/history/edit`、`/history/delete` 与 `/ws` 流式接口，实现会话创建、重命名、删除、历史回放以及基于 `chat_agent` 的实时对话。

## 环境要求

- Node.js ≥ 18
- npm ≥ 9

## 安装依赖

```bash
npm install
```

## 环境变量

在项目根目录创建 `.env` 或 `.env.local` 文件，可按需覆盖下列变量：

| 变量名 | 说明 | 默认值 |
| --- | --- | --- |
| `VITE_BACKEND_URL` | 本地开发代理要转发到的智慧办公后端地址，仅 `npm run dev` 时生效 | `http://172.31.11.100:18000` |
| `VITE_API_BASE_URL` | axios 请求使用的基础路径或完整后端地址；留空表示与页面同源（例如 Nginx 反向代理 `/auth`、`/file` 到后端） | `''` |
| `VITE_SSE_BASE_PATH` | SSE 流式接口基础路径或完整地址；留空表示与页面同源 | `''` |
| `VITE_WS_BASE_PATH` | WebSocket 接口基础路径或完整地址；留空表示与页面同源 | `''` |
| `VITE_ENABLE_CHAT` | 若需临时关闭聊天接口，可设置为 `false`；留空或填入 `true`/`on` 则默认启用 `/ws` 对话能力 | `true` |

> 应用在生产环境以 `/ai/` 作为部署基准路径，请确保静态资源与接口代理路径保持一致。

## 本地开发

```bash
npm run dev
```

默认访问 `http://localhost:5173/ai/full?tab=qa`。首次进入页面若未登录，会自动弹出 OTT 输入框；按提示兑换后即可测试附件上传。开发服务器会根据 `VITE_BACKEND_URL` 将 `/auth`、`/file`、`/chat`、`/tasks`、`/speech`、`/sse`、`/ws` 等请求代理到智慧办公后端。

## 构建与预览

```bash
npm run build
npm run preview
```

`npm run build` 会输出产物至 `dist/`；`npm run preview` 以生产模式启动本地服务，便于检查部署效果。

## Nginx 反向代理参考配置

若沿用当前服务器部署结构，可保持静态资源规则（`/ai/` 指向前端构建目录），并将原来的 `/ai-api` 代理块替换为下列形式，避免在真实接口路径前附加多余前缀：

```nginx
# OTT、健康检查、上传等 HTTP 接口
location ^~ /auth/ {
    proxy_pass http://ai_backend;
    proxy_set_header Host              $http_host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
}
location = /health {
    proxy_pass http://ai_backend/health;
    proxy_set_header Host              $http_host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
}
location ^~ /file/ {
    proxy_pass http://ai_backend;
    proxy_http_version 1.1;
    proxy_set_header Host              $http_host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    client_max_body_size 200m;
    proxy_read_timeout 600s;
    proxy_send_timeout 600s;
}

# 预留：SSE/WebSocket 接口（后端上线后启用）
# location ^~ /sse/ { proxy_pass http://ai_backend; proxy_buffering off; }
# location ^~ /ws/  { proxy_pass http://ai_backend; proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; }
```

> 若之前存在 `location ^~ /ai-api/ { ... }` 配置，请删除或停用，以免请求路径被额外拼接造成 404。

## 测试智慧办公已完成功能

1. **访问页面**：打开 `http://<服务器域名或 IP>:8443/ai/full?tab=qa`。首次进入如未登录会弹出 OTT 输入框，也可点击页面顶部“输入 OTT”按钮手动触发。
2. **兑换 OTT**：在弹窗中粘贴 OA 系统发放的一次性票据后点击“兑换”。成功后页面右上方会显示当前用户信息，同时所有后续请求都会携带 JWT。
3. **上传附件**：点击输入区下方的“添加附件”，选择不超过 50 MB 的文件。上传任务会依次调用 `/file/upload-init` → `/file/upload-chunk`（支持并行）→ `/file/upload-merge`，并在页面左侧列出待发送附件、上传中与失败列表：
   - 绿色进度条表示分片上传进行中。
   - 上传失败时会在“上传失败”面板显示错误文案，可移除后重新选择。
   - 上传成功的附件会显示在“待发送附件”面板，可验证后端返回的 `file_id`、文件名、大小。
4. **校验请求**：可通过浏览器网络面板确认请求都命中 `/auth/...`、`/file/...` 接口而非 `/ai-api/...`，状态码 `code=2000` 代表成功。


## 项目结构

```
├─ src/
│  ├─ apis/              # 封装的鉴权、对话、上传等接口
│  ├─ components/        # 聊天区域、输入框、侧栏等 UI 组件
│  ├─ composables/       # useAuth / useUploader / useChatSession 等组合式函数
│  ├─ pages/             # 页面级组件（完整界面、迷你界面）
│  ├─ store/             # Pinia 状态管理
│  └─ utils/             # HTTP 客户端、通用工具方法
├─ public/               # 静态资源
└─ vite.config.ts        # Vite 配置
```

## 其他说明

- 后端返回的 `code` 字段用于业务状态判断：`2000` 成功、`3000` 参数错误、`400x/600x` 为鉴权或文件相关错误。前端已统一弹出提示，可根据需求进一步定制。
- 上传过程中若提供 `hash` 参数，前端会在分片完成后触发合并并校验整体 SHA-256；若校验失败会展示后端返回的期望值与实际值，方便排查。
