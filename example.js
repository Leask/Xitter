import { Xitter } from './src/index.js';

// 首次運行請將 headless 設為 false 以便手動登錄
const HEADLESS_MODE = false;

const client = new Xitter({
    headless: HEADLESS_MODE,
    checkInterval: 10000, // 每 10 秒檢查一次
    sessionPath: './my-session.json'
});

console.log('Starting Xitter...');
console.log(HEADLESS_MODE ? 'Headless mode: ON' : 'Headless mode: OFF (Please login manually)');

client.on('tweet', (tweet) => {
    console.log('------------------------------------------------');
    console.log(`New Tweet from ${tweet.authorHandle}:`);
    console.log(tweet.text);
    console.log(`ID: ${tweet.id}`);
});

client.on('error', (err) => {
    console.error('Xitter Error:', err);
});

// 啟動
await client.start();

// 保持進程運行
process.stdin.resume();
