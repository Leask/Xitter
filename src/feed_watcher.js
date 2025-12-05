import { EventEmitter } from 'node:events';

export class FeedWatcher extends EventEmitter {
    /**
     * @param {import('./browser_engine.js').BrowserEngine} browserEngine 
     */
    constructor(browserEngine) {
        super();
        this.engine = browserEngine;
        this.seenTweets = new Set();
        this.isRunning = false;
        this.timer = null;
    }

    /**
     * Start watching the feed.
     * @param {number} intervalMs - Poll interval in milliseconds
     */
    async start(intervalMs = 5000) {
        if (this.isRunning) return;
        this.isRunning = true;
        
        const loop = async () => {
            if (!this.isRunning) return;
            try {
                await this.scan();
            } catch (error) {
                this.emit('error', error);
            }
            // Schedule next run
            this.timer = setTimeout(loop, intervalMs);
        };
        // Start immediately
        loop();
    }

    stop() {
        this.isRunning = false;
        if (this.timer) clearTimeout(this.timer);
    }

    /**
     * Scans the current page for new tweets.
     * Public for testing.
     */
    async scan() {
        const page = await this.engine.getPage();
        if (!page) return;

        // Execute extraction logic inside the browser
        const rawTweets = await page.evaluate(() => {
            const nodes = document.querySelectorAll('article[data-testid="tweet"]');
            return Array.from(nodes).map(node => {
                const userDiv = node.querySelector('div[data-testid="User-Name"]');
                const textDiv = node.querySelector('div[data-testid="tweetText"]');
                const timeLink = node.querySelector('a[href*="/status/"]');

                // Extract handle
                let authorHandle = '';
                if (userDiv) {
                    // Try to find text starting with @
                    // In real Twitter and our mock, the handle is usually in a span
                    const spans = userDiv.querySelectorAll('span');
                    for (const span of spans) {
                        const txt = span.innerText || span.textContent;
                        if (txt && txt.trim().startsWith('@')) {
                            authorHandle = txt.trim();
                            break;
                        }
                    }
                }

                // Extract ID from URL
                let id = '';
                let permalink = '';
                if (timeLink) {
                    permalink = timeLink.getAttribute('href');
                    if (permalink) {
                        const parts = permalink.split('/');
                        id = parts[parts.length - 1];
                    }
                }

                return {
                    id,
                    permalink,
                    authorHandle,
                    text: textDiv ? (textDiv.innerText || textDiv.textContent) : '',
                };
            });
        });

        // Deduplicate and Emit
        for (const tweet of rawTweets) {
            // Basic validation
            if (!tweet.id) continue;
            
            if (!this.seenTweets.has(tweet.id)) {
                this.seenTweets.add(tweet.id);
                this.emit('tweet', tweet);
            }
        }
    }
}
