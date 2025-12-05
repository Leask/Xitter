import { EventEmitter } from 'node:events';
import { SessionManager } from './session_manager.js';
import { BrowserEngine } from './browser_engine.js';
import { FeedWatcher } from './feed_watcher.js';

export class Xitter extends EventEmitter {
    /**
     * @param {Object} config
     * @param {boolean} [config.headless=true] - Run browser in headless mode
     * @param {number} [config.checkInterval=60000] - Interval to check for new tweets (ms)
     * @param {string} [config.sessionPath='./session.json'] - Path to store session/cookies
     * @param {string} [config.url='https://twitter.com/home'] - URL to scrape
     */
    constructor(config = {}) {
        super();
        this.config = {
            headless: true,
            checkInterval: 60000,
            sessionPath: './session.json',
            url: 'https://twitter.com/home',
            ...config
        };

        this.sessionManager = new SessionManager(this.config.sessionPath);
        this.browser = new BrowserEngine({
            headless: this.config.headless,
            sessionManager: this.sessionManager
        });
        this.watcher = new FeedWatcher(this.browser);

        // Relay events from watcher to Xitter instance
        this.watcher.on('tweet', (tweet) => this.emit('tweet', tweet));
        this.watcher.on('error', (err) => this.emit('error', err));
    }

    /**
     * Start the browser and the feed watcher.
     */
    async start() {
        try {
            await this.browser.start();
            const page = await this.browser.getPage();
            
            // Go to Twitter
            // networkidle2 is good for SPA like Twitter
            await page.goto(this.config.url, { waitUntil: 'networkidle2' });
            
            // Start the watcher loop
            await this.watcher.start(this.config.checkInterval);
        } catch (error) {
            this.emit('error', error);
        }
    }

    /**
     * Stop the watcher and close the browser.
     */
    async stop() {
        this.watcher.stop();
        await this.browser.close();
    }
    
    /**
     * Helper to expose the internal page for manual actions (like manual login)
     */
    async getPage() {
        return this.browser.getPage();
    }
}
