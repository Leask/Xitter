import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs/promises';
import { SessionManager } from '../src/session_manager.js';

const TEST_SESSION_FILE = './test_session.json';

describe('SessionManager', () => {
    
    afterEach(async () => {
        try {
            await fs.unlink(TEST_SESSION_FILE);
        } catch (e) {
            // Ignore if file doesn't exist
        }
    });

    it('should save cookies to a file', async () => {
        const manager = new SessionManager(TEST_SESSION_FILE);
        const mockCookies = [
            { name: 'auth_token', value: '12345', domain: '.twitter.com' },
            { name: 'ct0', value: 'abcdef', domain: '.twitter.com' }
        ];

        await manager.saveSession(mockCookies);

        // Verify file exists
        await assert.doesNotReject(async () => await fs.access(TEST_SESSION_FILE));

        // Verify content
        const content = await fs.readFile(TEST_SESSION_FILE, 'utf-8');
        const savedCookies = JSON.parse(content);
        assert.deepStrictEqual(savedCookies, mockCookies);
    });

    it('should load cookies from a file', async () => {
        const manager = new SessionManager(TEST_SESSION_FILE);
        const mockCookies = [
            { name: 'auth_token', value: 'saved_token', domain: '.twitter.com' }
        ];

        // Write initial file
        await fs.writeFile(TEST_SESSION_FILE, JSON.stringify(mockCookies));

        const loadedCookies = await manager.loadSession();
        assert.deepStrictEqual(loadedCookies, mockCookies);
    });

    it('should return null if session file does not exist', async () => {
        const manager = new SessionManager('./non_existent_file.json');
        const loadedCookies = await manager.loadSession();
        assert.strictEqual(loadedCookies, null);
    });
});