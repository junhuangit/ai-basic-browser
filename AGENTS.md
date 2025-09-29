# 仓库指南

## 项目结构与模块组织
- 应用源码位于 `ai-browser/`。
- Electron 主进程：`ai-browser/src/main/`（窗口生命周期、IPC、AI 编排）。
- 安全预加载桥：`ai-browser/src/preload/`，向 `window.api` 暴露 API。
- React 界面：`ai-browser/src/renderer/src/`，共享样式在 `ai-browser/src/renderer/style.css`。
- 构建产物输出至 `ai-browser/out/{main,preload,renderer}`；日志集中在 `logs/`。

## 构建、测试与开发命令
- `cd ai-browser && npm install` —— 安装 Node 18+ 依赖。
- `npm run dev` —— 启动带热重载的 Vite + Electron 开发环境。
- `npm run build` —— 生成产物到 `out/`。
- `npm start` —— 运行打包版本做冒烟测试。
- 仅在 `ai-browser/.env` 写入环境密钥（例如 `GOOGLE_GENERATIVE_AI_API_KEY`）。

## 编码风格与命名约定
- 主进程/渲染层使用 JavaScript ESM，预加载层使用 CommonJS；缩进 2 空格、单引号、保留分号。
- React 组件文件用 PascalCase（如 `SearchPanel.jsx`）；函数与变量用 camelCase；其他文件用短横线小写或 `index.js(x)`。
- 模块保持单一职责；通过 `window.api` 暴露最小 IPC 面。
- 保持 Electron 安全设置：`contextIsolation: true`、`nodeIntegration: false`。

## 测试指南
- 尚无正式测试框架——优先通过 `npm run dev` 进行手动冒烟测试，覆盖核心导航与 AI 流程。
- 确认 `window.api.sendQuery(...)` 能提取 `<webview>` 内容，并在麦克风被拒时优雅降级。
- 若新增测试，可就近放置单测或置于 `src/**/__tests__`；渲染层推荐 Vitest + React Testing Library，端到端建议 Playwright。

## 提交与 Pull Request 指南
- 遵循约定式提交（如 `feat:`, `fix:`, `docs:`, `chore:`），范围聚焦且描述明确。
- PR 须说明目的、范围、关联 Issue、风险，并在 UI 变更时附截图/GIF。
- 新增环境变量或迁移需在 PR 中说明，并注明已执行的手动验证。

## 安全与配置提示
- 不要提交 `.env` 或任何私钥；使用本地密钥管理或 CI Secrets。
- 导航前清洗并校验 URL，将网页内容视为不可信。
- 收敛 IPC 暴露面，新增桥接时遵守最小权限原则。
