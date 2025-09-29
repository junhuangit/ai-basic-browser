#!/usr/bin/env node
import { spawn } from 'child_process';
import path from 'path';
import process from 'process';
import dotenv from 'dotenv';

const projectRoot = process.cwd();
const envPath = path.join(projectRoot, '.env');

dotenv.config({ path: envPath, override: false });

const encryptionKey = process.env.SCREENSHOT_ENCRYPTION_KEY;
if (!encryptionKey) {
  console.error('❌ SCREENSHOT_ENCRYPTION_KEY 未設定。請在 ai-browser/.env 中新增該值，例如使用 `openssl rand -hex 32` 產生。');
  process.exit(1);
}

const chromiumEndpoint = process.env.CHROMIUM_ENDPOINT || 'ws://127.0.0.1:9222';
const npxBinary = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const child = spawn(
  npxBinary,
  ['electron-mcp-server', '--chromium-endpoint', chromiumEndpoint],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      SCREENSHOT_ENCRYPTION_KEY: encryptionKey
    }
  }
);

child.on('exit', (code) => {
  process.exit(code ?? 0);
});

child.on('error', (error) => {
  console.error('❌ 無法啟動 electron-mcp-server:', error);
  process.exit(1);
});
