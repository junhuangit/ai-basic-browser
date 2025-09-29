import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { navigateTo, getPageContent, getPageTitle, getPageURL, takeScreenshot } from './browser-controller.js';
import { runBrowserAgent } from './agent/browser-agent.js';

dotenv.config();

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const googleApiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();

// Expose Chrome DevTools Protocol for electron-mcp (port 9222)
try {
  app.commandLine.appendSwitch('remote-debugging-port', '9222');
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
} catch {}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(currentDir, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
      webviewTag: true
    }
  });

  // Load React frontend
  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(currentDir, '../renderer/index.html'));
  }
}

// Handle AI Agent queries with multi-step tools
ipcMain.handle('ai-query', async (event, { query, pageContent, currentUrl }) => {
  console.log('AI Query received:', query);
  try {
    if (!googleApiKey) {
      console.error('AI Agent Error: GOOGLE_GENERATIVE_AI_API_KEY environment variable is missing.');
      return JSON.stringify({ action: 'answer', content: '❌ Google Generative AI API key 未配置；请在 ai-browser/.env 中设置 GOOGLE_GENERATIVE_AI_API_KEY 后重试。' });
    }
    const progressEmitter = (payload) => {
      const sender = event?.sender;
      if (!sender || sender.isDestroyed?.()) return;
      sender.send('ai-agent-event', payload);
    };

    const agentResult = await runBrowserAgent(
      { query, currentUrl, pageContent },
      { onEvent: progressEmitter }
    );

    console.log('Agent result:', {
      textLength: agentResult.text?.length ?? 0,
      usedNavigate: agentResult.usedNavigate,
      usedReadPage: agentResult.usedReadPage,
      tokenUsage: agentResult.usage
    });

    const responsePayload = {
      action: 'answer',
      content: agentResult.text || '',
      url: agentResult.url,
      meta: {
        usedNavigate: agentResult.usedNavigate,
        usedReadPage: agentResult.usedReadPage
      }
    };

    // Signal renderer to clear any pending status indicator
    progressEmitter({ type: 'status', message: '' });

    return JSON.stringify(responsePayload);
  } catch (error) {
    console.error('AI Agent Error:', error);
    const sender = event?.sender;
    if (sender && !sender.isDestroyed?.()) {
      sender.send('ai-agent-event', { type: 'status', message: '' });
    }
    return JSON.stringify({ action: 'answer', content: '❌ 发生错误：处理失败，请稍后重试。' });
  }
});

// Handle browser navigation
ipcMain.handle('navigate-browser', async (event, url) => {
  try {
    await navigateTo(url);
    const content = await getPageContent();
    const title = await getPageTitle();
    const currentUrl = await getPageURL();
    const screenshot = await takeScreenshot();
    
    return {
      success: true,
      url: currentUrl,
      title,
      content,
      screenshot: screenshot // Already converted to dataURL in takeScreenshot()
    };
  } catch (error) {
    console.error('Navigation error:', error);
    return { success: false, error: error.message };
  }
});

// Get current browser state
ipcMain.handle('get-browser-state', async () => {
  try {
    const content = await getPageContent();
    const title = await getPageTitle();
    const url = await getPageURL();
    
    return {
      url,
      title,
      content
    };
  } catch (error) {
    return { url: '', title: '', content: '' };
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
