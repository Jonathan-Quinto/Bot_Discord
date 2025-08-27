// test-versions.js
const play = require('play-dl');

async function testVersions() {
    console.log('play-dl version:', require('play-dl/package.json').version);
    
    try {
        console.log('1. Testing search...');
        const results = await play.search('test', { limit: 1 });
        console.log('✅ Search works');
        
        console.log('2. Testing video_info...');
        const info = await play.video_info(results[0].url);
        console.log('✅ video_info works');
        
        console.log('3. Testing stream...');
        const stream = await play.stream(results[0].url);
        console.log('✅ Stream works!');
        
    } catch (error) {
        console.log('❌ Failed at:', error.message);
    }
}

testVersions();