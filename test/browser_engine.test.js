import { describe, it, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import fs from 'node:fs/promises';
import { BrowserEngine } from '../src/browser_engine.js'; // We will create this
import { SessionManager } from '../src/session_manager.js';

const TEST_SESSION_FILE = './test_browser_session.json';

describe('BrowserEngine', () => {
    let server;
    let baseUrl;

    // 啟動一個簡單的本地服務器，用於測試 Cookie
    beforeEach(async () => {
        server = http.createServer((req, res) => {
            if (req.url === '/set-cookie') {
                res.writeHead(200, {
                    'Set-Cookie': 'new_auth_token=updated_123; Path=/; Domain=localhost',
                    'Content-Type': 'text/plain'
                });
                res.end('Cookie Set');
            } else if (req.url === '/check-cookie') {
                res.writeHead(200, { 'Content-Type': 'text/plain' });
                res.end(req.headers.cookie || 'No Cookie');
            } else {
                res.writeHead(200);
                res.end('Hello');
            }
        });
        await new Promise(resolve => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;
    });

    afterEach(async () => {
        if (server) server.close();
        try {
            await fs.unlink(TEST_SESSION_FILE);
        } catch (e) {}
    });

    it('should load existing cookies on start', async () => {
        // 1. 準備一個已有的 Session
        const manager = new SessionManager(TEST_SESSION_FILE);
        const initialCookies = [{
            name: 'existing_token',
            value: 'pre_loaded',
            domain: 'localhost',
            path: '/'
        }];
        await manager.saveSession(initialCookies);

        // 2. 啟動瀏覽器
        const engine = new BrowserEngine({
            headless: true,
            sessionManager: manager
        });
        await engine.start();

        // 3. 訪問頁面並驗證 Cookie 是否被發送
        const page = await engine.getPage();
        await page.goto(`${baseUrl}/check-cookie`);
        const content = await page.content();
        
        assert.ok(content.includes('existing_token=pre_loaded'), 'Page should receive loaded cookies');
        
        await engine.close();
    });

    it('should save new cookies when they are set by the server', async () => {
        const manager = new SessionManager(TEST_SESSION_FILE);
        const engine = new BrowserEngine({
            headless: true,
            sessionManager: manager
        });

        await engine.start();
        const page = await engine.getPage();

        // 3. 訪問設置 Cookie 的頁面
        // 我們需要等待一下，確保 puppeteer 的 Network 事件被觸發並且我們的 listener 處理完畢
        await page.goto(`${baseUrl}/set-cookie`);
        
        // 給一點時間讓事件循環處理文件寫入 (Debounce 機制通常會有延遲)
        await new Promise(resolve => setTimeout(resolve, 1000));

        // 4. 驗證文件是否被更新
        const savedCookies = await manager.loadSession();
        const newToken = savedCookies.find(c => c.name === 'new_auth_token');
        
        assert.ok(newToken, 'New cookie should be saved to session file');
        assert.strictEqual(newToken.value, 'updated_123');

        await engine.close();
    });
});
