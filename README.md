# AI 前端应用

该项目是一个基于 Vue 3 + TypeScript + Vite 构建的 AI 客服前端，提供对话与附件上传能力，并适配后台提供的 OTT → JWT 鉴权及分片上传接口。

## 功能概览

- **OTT 登录鉴权**：支持输入 OA 颁发的 OTT，完成兑换并缓存 JWT，自动在后续的 HTTP 与 WebSocket 请求中携带。支持自动刷新当前用户信息与注销。
- **实时对话**：通过 WebSocket 与大模型服务建立会话，展示流式回复、消息历史以及引用内容，支持继续追问。
- **附件上传**：内置 50 MB 限制的分片上传流程，覆盖上传任务初始化、分片校验、状态查询与合并；上传完成后可在对话中关联并查看附件。

## 环境要求

- Node.js ≥ 18
- npm ≥ 9

## 安装依赖

```bash
npm install
```

## 环境配置

在项目根目录创建 `.env`（或 `.env.local`）文件，可覆盖以下变量：

| 变量名 | 说明 | 默认值 |
| --- | --- | --- |
| `VITE_BACKEND_URL` | 后端服务地址，前端会通过 `/ai-api`、`/ai-api/sse` 和 `/ai-api/ws` 代理到该地址 | `http://172.31.11.100:18000` |

> 应用在生产环境下会以 `/ai/` 作为部署基准路径，若自定义反向代理请确保静态资源与接口路径保持一致。

## 本地开发

```bash
npm run dev
```

启动后默认监听 `http://localhost:5173`，通过内置代理访问后端服务。首次访问时根据提示输入 OTT 完成登录。

## 构建生产包

```bash
npm run build
```

命令会执行 TypeScript 校验与 Vite 打包，构建产物输出至 `dist/` 目录。

## 预览生产包

```bash
npm run preview
```

在本地以生产模式启动预览服务器，便于验证打包结果。

## 项目结构

```
├─ src/
│  ├─ apis/              # 封装的鉴权、对话、文件上传接口
│  ├─ components/        # UI 组件（如聊天区域、附件面板等）
│  ├─ composables/       # 组合式函数（useAuth、useChatSession、useUploader）
│  ├─ pages/             # 页面级组件（如主对话页）
│  ├─ store/             # Pinia 状态管理
│  └─ utils/             # 通用工具函数与 HTTP 封装
├─ public/               # 静态资源
└─ vite.config.ts        # Vite 配置
```

## 提示

- 若需要自定义上传大小限制或新增业务功能，可在对应的 composable 与接口模块中扩展逻辑。
- 服务器返回的响应中，`code` 字段用于判断业务状态；请根据后台约定的状态码执行前端流程控制。
