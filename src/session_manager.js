import fs from 'node:fs/promises';
import path from 'node:path';

export class SessionManager {
    /**
     * @param {string} filePath - Path to the session file
     */
    constructor(filePath) {
        this.filePath = filePath;
    }

    /**
     * Save cookies to the session file safely (Atomic Write).
     * @param {Array<Object>} cookies 
     */
    async saveSession(cookies) {
        const tmpPath = `${this.filePath}.tmp`;
        const content = JSON.stringify(cookies, null, 2);
        
        // Ensure the directory exists
        const dir = path.dirname(this.filePath);
        await fs.mkdir(dir, { recursive: true });
        
        // Write to temp file first
        await fs.writeFile(tmpPath, content, 'utf-8');
        
        // Atomic rename
        await fs.rename(tmpPath, this.filePath);
    }

    /**
     * Load cookies from the session file.
     * @returns {Promise<Array<Object>|null>} Cookies array or null if file doesn't exist
     */
    async loadSession() {
        try {
            const content = await fs.readFile(this.filePath, 'utf-8');
            return JSON.parse(content);
        } catch (error) {
            // Return null if file does not exist
            if (error.code === 'ENOENT') {
                return null;
            }
            throw error;
        }
    }
}
