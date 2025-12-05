import { describe, it, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { FeedWatcher } from '../src/feed_watcher.js'; 
import { BrowserEngine } from '../src/browser_engine.js';
import { SessionManager } from '../src/session_manager.js';

// Absolute path for file:// protocol
const MOCK_FILE_PATH = path.resolve('./test/fixtures/mock_feed.html');
const MOCK_URL = `file://${MOCK_FILE_PATH}`;

describe('FeedWatcher', () => {
    let engine;
    let watcher;

    beforeEach(async () => {
        // Use a dummy session manager
        const sessionManager = new SessionManager('./test_session_dummy.json');
        engine = new BrowserEngine({ headless: true, sessionManager });
        await engine.start();
        
        // Navigate to mock page
        const page = await engine.getPage();
        await page.goto(MOCK_URL);

        watcher = new FeedWatcher(engine);
    });

    afterEach(async () => {
        if (watcher) watcher.stop();
        if (engine) await engine.close();
        try {
            await import('node:fs/promises').then(fs => fs.unlink('./test_session_dummy.json')).catch(() => {});
        } catch (e) {}
    });

    it('should extract tweets from the page', async () => {
        const tweets = [];
        watcher.on('tweet', (t) => tweets.push(t));

        // Manually trigger a scan
        await watcher.scan();

        assert.strictEqual(tweets.length, 2);
        assert.strictEqual(tweets[0].authorHandle, '@alice_wonderland');
        assert.strictEqual(tweets[0].text, 'This is the first tweet!');
        assert.strictEqual(tweets[0].id, '1001');
    });

    it('should verify that deduplication works', async () => {
        const tweets = [];
        watcher.on('tweet', (t) => tweets.push(t));

        // First scan
        await watcher.scan();
        assert.strictEqual(tweets.length, 2);

        // Second scan (nothing changed)
        await watcher.scan();
        assert.strictEqual(tweets.length, 2, 'Should not emit duplicate tweets');
    });
    
    // We will test dynamic adding of tweets by injecting JS into the page
    it('should detect new tweets when they appear', async () => {
        const tweets = [];
        watcher.on('tweet', (t) => tweets.push(t));

        await watcher.scan();
        assert.strictEqual(tweets.length, 2);

        // Inject a new tweet into the DOM
        const page = await engine.getPage();
        await page.evaluate(() => {
            const container = document.getElementById('timeline');
            const newTweet = document.createElement('div');
            newTweet.setAttribute('data-testid', 'cellInnerDiv');
            newTweet.innerHTML = `
                <article data-testid="tweet" role="article">
                    <div data-testid="User-Name"><span>Charlie</span><span>@charlie_chaplin</span></div>
                    <div data-testid="tweetText">Silent movie era.</div>
                    <a href="/charlie_chaplin/status/1003" role="link">Time</a>
                </article>
            `;
            container.appendChild(newTweet);
        });

        // Scan again
        await watcher.scan();
        
        assert.strictEqual(tweets.length, 3);
        assert.strictEqual(tweets[2].id, '1003');
    });
});