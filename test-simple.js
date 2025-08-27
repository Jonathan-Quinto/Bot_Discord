const play = require('play-dl');

async function testSimple() {
    try {
        console.log('1. Buscando...');
        const results = await play.search('never gonna give you up', { limit: 1 });
        
        console.log('2. Resultado:', results[0]?.title);
        
        console.log('3. Creando stream...');
        const stream = await play.stream(results[0].url);
        
        console.log('4. ✅ Todo funciona!');
    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

testSimple();
