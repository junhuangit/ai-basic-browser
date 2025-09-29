# 仓库指南

## 项目结构与模块组织
- 应用源码位于 `ai-browser/`。
- Electron 主进程逻辑：`ai-browser/src/main/`（窗口生命周期、IPC、代理编排）。
- 预加载安全桥：`ai-browser/src/preload/`，通过 `window.api` 暴露最小 API。
- React 渲染界面：`ai-browser/src/renderer/src/`，共享样式在 `ai-browser/src/renderer/style.css`。
- 构建产物输出到 `ai-browser/out/{main,preload,renderer}`；日志集中在 `ai-browser/logs/`。

## 构建、测试与开发命令
- `cd ai-browser && npm install` —— 安装 Node 18+ 依赖。
- `npm run dev` —— 启动 Vite + Electron 热重载开发模式。
- `npm run build` —— 生成生产构建至 `out/`。
- `npm start` —— 预览打包版本。
- `npm run mcp` —— 启动 electron-mcp 服务器（需在 `.env` 设置 `SCREENSHOT_ENCRYPTION_KEY`）。

## 编码风格与命名约定
- 主进程/渲染层使用 JavaScript ESM；预加载层使用 CommonJS。
- 统一 2 空格缩进、单引号、保留分号。
- React 组件文件用 PascalCase（如 `SearchPanel.jsx`）；函数/变量用 camelCase；工具类可用短横线或 `index.js(x)`。
- 模块保持单一职责，仅通过 `window.api` 暴露必要 IPC。
- 保持 Electron 安全默认：`contextIsolation: true`、`nodeIntegration: false`。
- **用户交互：界面和助手的回复一律使用中文，保持术语一致性。**

## 测试指南
- 暂无正式自动化测试；使用 `npm run dev` 手动覆盖核心浏览+AI 流程，确认麦克风拒绝场景优雅降级。
- 新增测试时，就近放置单测或置于 `src/**/__tests__`。渲染层推荐 Vitest + React Testing Library，端到端建议 Playwright（Electron）。
- PR 中记录手动验证步骤或覆盖情况。

## 提交与 Pull Request 指南
- 遵循约定式提交（`feat:`、`fix:`、`docs:`、`chore:` 等），范围小而明确。
- PR 需说明目的、范围、风险、关联 Issue，并在 UI 改动时附截图/GIF。
- 标注新增的环境变量、迁移或手动操作，确保文档与行为一致。

## 安全与配置提示
- 不要提交 `.env` 或任何密钥；使用本地密钥管理或 CI Secrets。
- 导航前清洗/验证 URL，将网页内容视为不可信。
- 收敛 IPC 暴露面，新增桥接时遵守最小权限原则并定期审查。
