import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteer.use(StealthPlugin());

export class BrowserEngine {
    constructor(config) {
        /** 
         * @type {{ headless: boolean, sessionManager: import('./session_manager.js').SessionManager }} 
         */
        this.config = config;
        this.browser = null;
        this.page = null;
        this.saveTimer = null;
    }

    async start() {
        this.browser = await puppeteer.launch({
            headless: this.config.headless,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage', // Prevent crashes in limited resource envs
                '--disable-accelerated-2d-canvas',
                '--disable-gpu'
            ]
        });

        // Get the first page or create new
        const pages = await this.browser.pages();
        this.page = pages.length > 0 ? pages[0] : await this.browser.newPage();

        // Load Session
        if (this.config.sessionManager) {
            const cookies = await this.config.sessionManager.loadSession();
            if (cookies && Array.isArray(cookies) && cookies.length > 0) {
                await this.page.setCookie(...cookies);
            }
        }

        // Setup Dynamic Sync
        // We listen for any response that sets a cookie
        this.page.on('response', response => {
            const headers = response.headers();
            // Headers are lower-cased by puppeteer
            if (headers['set-cookie']) {
                this.scheduleSessionSave();
            }
        });
    }

    /**
     * Debounced save to prevent excessive disk I/O
     */
    scheduleSessionSave() {
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
        }
        
        this.saveTimer = setTimeout(async () => {
            await this.performSave();
        }, 500); // 500ms debounce
    }

    async performSave() {
        if (!this.page || !this.config.sessionManager) return;
        
        try {
            // Retrieve ALL cookies from the browser to ensure full state
            // Passing no arguments returns cookies for the current URL
            // But we might want *all* browser cookies? 
            // page.cookies() with no args returns cookies for the current page URL.
            // This is usually what we want for Twitter.
            const cookies = await this.page.cookies();
            await this.config.sessionManager.saveSession(cookies);
        } catch (err) {
            console.error('Failed to save session:', err);
        }
    }

    async getPage() {
        return this.page;
    }

    async close() {
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
        }
        
        // Final save on close
        await this.performSave();

        if (this.browser) {
            await this.browser.close();
        }
    }
}
