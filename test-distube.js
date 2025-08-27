const play = require('play-dl');
const ytdl = require('@distube/ytdl-core');

async function testDistube() {
    try {
        console.log('🔍 1. Buscando en YouTube...');
        const results = await play.search('never gonna give you up', { limit: 1 });
        console.log('✅ Búsqueda exitosa:', results[0].title);
        
        const videoUrl = results[0].url;
        console.log('📺 URL:', videoUrl);
        
        console.log('🔗 2. Validando URL con @distube/ytdl-core...');
        const isValid = ytdl.validateURL(videoUrl);
        console.log('✅ URL válida:', isValid ? 'Sí' : 'No');
        
        if (isValid) {
            console.log('📋 3. Obteniendo info básica del video...');
            const basicInfo = await ytdl.getBasicInfo(videoUrl);
            console.log('✅ Título:', basicInfo.videoDetails.title);
            console.log('✅ Duración:', basicInfo.videoDetails.lengthSeconds, 'segundos');
            console.log('✅ Disponible:', basicInfo.videoDetails.isLiveContent ? 'Live' : 'Normal');
            
            console.log('🎵 4. Verificando formatos...');
            try {
                const fullInfo = await ytdl.getInfo(videoUrl);
                const audioFormats = ytdl.filterFormats(fullInfo.formats, 'audioonly');
                console.log('✅ Formatos de audio disponibles:', audioFormats.length);
                
                if (audioFormats.length > 0) {
                    console.log('✅ Mejor formato:', audioFormats[0].container);
                    console.log('✅ Bitrate:', audioFormats[0].audioBitrate || 'N/A', 'kbps');
                    console.log('🎉 ¡@distube/ytdl-core funciona perfectamente!');
                    
                    // Test rápido de stream
                    console.log('🧪 5. Test de stream...');
                    const stream = ytdl(videoUrl, {
                        filter: 'audioonly',
                        quality: 'highestaudio'
                    });
                    
                    let streamWorking = false;
                    const timeout = setTimeout(() => {
                        if (!streamWorking) {
                            console.log('❌ Stream timeout después de 5 segundos');
                            stream.destroy();
                        }
                    }, 5000);
                    
                    stream.on('response', () => {
                        streamWorking = true;
                        clearTimeout(timeout);
                        console.log('✅ Stream funcionando correctamente');
                        stream.destroy();
                    });
                    
                    stream.on('error', (error) => {
                        clearTimeout(timeout);
                        console.log('❌ Error en stream:', error.message);
                    });
                    
                } else {
                    console.log('⚠️ No se encontraron formatos de audio puros');
                    
                    // Intentar con formatos mixtos
                    const mixedFormats = ytdl.filterFormats(fullInfo.formats, 'audio');
                    console.log('📹 Formatos con audio:', mixedFormats.length);
                    
                    if (mixedFormats.length > 0) {
                        console.log('✅ Formato alternativo disponible');
                        console.log('🎉 ¡Funciona con formatos alternativos!');
                    }
                }
            } catch (infoError) {
                console.log('⚠️ Error obteniendo info completa:', infoError.message);
                console.log('💡 Pero info básica funciona, debería poder reproducir');
            }
        } else {
            console.log('❌ URL no válida para @distube/ytdl-core');
        }
        
    } catch (error) {
        console.error('❌ Error:', error.message);
        
        // Sugerencias específicas
        if (error.message.includes('Sign in to confirm')) {
            console.log('💡 Video con restricción de edad - intenta con otro');
        } else if (error.message.includes('Private video')) {
            console.log('💡 Video privado o eliminado');
        } else if (error.message.includes('unavailable')) {
            console.log('💡 Video no disponible en tu región');
        } else if (error.message.includes('extract')) {
            console.log('💡 Error temporal de YouTube, intenta de nuevo más tarde');
        } else {
            console.log('💡 Intenta con otro video o verifica tu conexión');
        }
    }
}

console.log('🧪 Testing @distube/ytdl-core...');
testDistube();