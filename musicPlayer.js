const play = require('play-dl');
const ytdl = require('@distube/ytdl-core');
const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    entersState,
    VoiceConnectionStatus,
    getVoiceConnection,
    StreamType
} = require('@discordjs/voice');

// Configuración
const INACTIVITY_TIMEOUT = 300000; // 5 minutos
const DEFAULT_VOLUME = 0.5;

// Estructuras de datos
const queues = new Map();
const inactivityTimeouts = new Map();

async function playMusic(guild, queue) {
    console.log(`[PlayMusic] Iniciando reproducción para ${guild.name}`);
    
    clearInactivityTimeout(guild.id);

    if (!queue?.songs?.length) {
        console.log('[PlayMusic] No hay canciones en la cola');
        queue.playing = false;
        if (queue.voiceChannel) setInactivityTimeout(guild.id, queue.voiceChannel);
        return;
    }

    const song = queue.songs[0];
    queue.playing = true;

    try {
        console.log(`[PlayMusic] Procesando: ${song.title || song.query}`);

        // 1. Obtener información del video si no la tiene
        if (!song.title) {
            const videoInfo = await getVideoDetails(song.query || song.url);
            Object.assign(song, videoInfo);
        }

        // 2. Verificar canal de voz
        const voiceChannel = song.voiceChannel;
        if (!voiceChannel) {
            throw new Error('No se encontró canal de voz');
        }

        // 3. Verificar permisos
        const permissions = voiceChannel.permissionsFor(guild.members.me);
        if (!permissions.has('Connect') || !permissions.has('Speak')) {
            throw new Error('Sin permisos para conectar o hablar en el canal de voz');
        }

        // 4. Configurar conexión de voz
        let connection = getVoiceConnection(guild.id);
        
        if (!connection || connection.state.status === VoiceConnectionStatus.Destroyed) {
            console.log('[PlayMusic] Creando nueva conexión de voz');
            connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: guild.id,
                adapterCreator: guild.voiceAdapterCreator,
                selfDeaf: true,
                selfMute: false
            });
        }

        // 5. Esperar conexión lista
        try {
            await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
            console.log('[PlayMusic] Conexión de voz establecida');
        } catch (error) {
            console.error('[PlayMusic] Error al conectar:', error);
            throw new Error('No se pudo conectar al canal de voz');
        }

        // 6. Crear stream usando @distube/ytdl-core
        console.log('[PlayMusic] Creando stream con @distube/ytdl-core...');
        const stream = ytdl(song.videoUrl, {
            filter: 'audioonly',
            quality: 'highestaudio',
            highWaterMark: 1 << 25,
            dlChunkSize: 0 // Descargar todo de una vez para evitar cortes
        });

        // 7. Crear recurso de audio
        const resource = createAudioResource(stream, {
            inputType: StreamType.Arbitrary,
            inlineVolume: true
        });

        // 8. Aplicar volumen
        if (resource.volume) {
            resource.volume.setVolume(queue.volume || DEFAULT_VOLUME);
        }

        // 9. Crear y configurar reproductor
        const player = createAudioPlayer();
        setupPlayerEvents(player, guild, queue);
        setupConnectionEvents(connection, guild);

        // 10. Iniciar reproducción
        console.log('[PlayMusic] Iniciando reproducción');
        connection.subscribe(player);
        player.play(resource);

        // 11. Enviar notificación
        await sendNowPlayingMessage(queue, song);

    } catch (error) {
        console.error('[PlayMusic] Error:', error);
        await handlePlaybackError(guild, queue, error);
    }
}

async function getVideoDetails(query) {
    try {
        console.log(`[VideoDetails] Procesando: "${query}"`);
        
        const cleanQuery = query.trim();
        if (!cleanQuery) {
            throw new Error('Query vacío');
        }

        // Verificar si es URL directa de YouTube
        if (ytdl.validateURL(cleanQuery)) {
            console.log('[VideoDetails] URL directa detectada');
            try {
                const info = await ytdl.getInfo(cleanQuery);
                return {
                    videoUrl: cleanQuery,
                    title: info.videoDetails.title || 'Título no disponible',
                    duration: parseInt(info.videoDetails.lengthSeconds) || 0,
                    thumbnail: info.videoDetails.thumbnails?.[0]?.url || null,
                    url: info.videoDetails.video_url
                };
            } catch (urlError) {
                console.error('[VideoDetails] Error con URL directa:', urlError);
                throw new Error('URL de YouTube inválida o video no disponible');
            }
        }

        // Buscar en YouTube usando play-dl
        console.log('[VideoDetails] Buscando en YouTube...');
        const results = await play.search(cleanQuery, { 
            limit: 3, // Buscar más resultados para tener alternativas
            source: { youtube: "video" }
        });

        if (!results || results.length === 0) {
            throw new Error(`No se encontraron resultados para: "${cleanQuery}"`);
        }

        // Intentar con cada resultado hasta encontrar uno que funcione
        for (let i = 0; i < results.length; i++) {
            const video = results[i];
            console.log(`[VideoDetails] Intentando con resultado ${i + 1}: ${video.title}`);
            
            try {
                // Verificar que la URL sea válida para ytdl
                if (ytdl.validateURL(video.url)) {
                    // Intentar obtener info básica
                    const info = await ytdl.getBasicInfo(video.url);
                    
                    return {
                        videoUrl: video.url,
                        title: info.videoDetails.title || video.title || 'Título no disponible',
                        duration: parseInt(info.videoDetails.lengthSeconds) || video.durationInSec || 0,
                        thumbnail: info.videoDetails.thumbnails?.[0]?.url || video.thumbnails?.[0]?.url || null,
                        url: video.url
                    };
                }
            } catch (videoError) {
                console.warn(`[VideoDetails] Error con video ${i + 1}:`, videoError.message);
                continue; // Intentar con el siguiente
            }
        }

        throw new Error('Ningún video encontrado es compatible');

    } catch (error) {
        console.error('[VideoDetails] Error:', error);
        throw new Error(`Error obteniendo video: ${error.message}`);
    }
}

function setupPlayerEvents(player, guild, queue) {
    player.removeAllListeners();

    player.on(AudioPlayerStatus.Idle, () => {
        console.log('[Player] Canción terminada');
        
        if (queue.songs.length > 0) {
            if (queue.repeat) {
                console.log('[Player] Repitiendo canción');
                // Reset info para refrescar stream
                delete queue.songs[0].title;
            } else {
                queue.songs.shift();
            }
        }
        
        setTimeout(() => playMusic(guild, queue), 2000);
    });

    player.on(AudioPlayerStatus.Playing, () => {
        console.log('[Player] Reproducción iniciada exitosamente');
        queue.playing = true;
    });

    player.on(AudioPlayerStatus.Paused, () => {
        console.log('[Player] Reproducción pausada');
    });

    player.on('error', (error) => {
        console.error('[Player] Error durante reproducción:', error);
        
        if (queue.textChannel) {
            queue.textChannel.send({
                embeds: [{
                    title: '⚠️ Error de Reproductor',
                    description: 'Error durante la reproducción. Saltando a la siguiente canción...',
                    color: 0xED4245
                }]
            }).catch(console.error);
        }
        
        if (queue.songs.length > 0) {
            queue.songs.shift();
        }
        
        setTimeout(() => playMusic(guild, queue), 3000);
    });
}

function setupConnectionEvents(connection, guild) {
    connection.removeAllListeners();

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
        console.log('[Connection] Desconectado, intentando reconectar...');
        
        try {
            await Promise.race([
                entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
                entersState(connection, VoiceConnectionStatus.Connecting, 5_000)
            ]);
            console.log('[Connection] Reconectado exitosamente');
        } catch (error) {
            console.error('[Connection] Falló la reconexión:', error);
            cleanupGuild(guild.id);
        }
    });

    connection.on(VoiceConnectionStatus.Destroyed, () => {
        console.log('[Connection] Conexión destruida');
        cleanupGuild(guild.id);
    });

    connection.on('error', (error) => {
        console.error('[Connection] Error de conexión:', error);
        cleanupGuild(guild.id);
    });
}

async function sendNowPlayingMessage(queue, song) {
    if (!queue.textChannel) return;

    try {
        const embed = {
            title: '🎵 Reproduciendo Ahora',
            description: `[${song.title}](${song.url})`,
            color: 0x3BA55C,
            fields: [
                {
                    name: '👤 Pedido por',
                    value: song.requester || 'Usuario desconocido',
                    inline: true
                },
                {
                    name: '📋 En Cola',
                    value: `${queue.songs.length} canción${queue.songs.length !== 1 ? 'es' : ''}`,
                    inline: true
                }
            ],
            timestamp: new Date().toISOString()
        };

        if (song.duration && song.duration > 0) {
            embed.fields.push({
                name: '⏱️ Duración',
                value: formatDuration(song.duration),
                inline: true
            });
        }

        if (song.thumbnail) {
            embed.thumbnail = { url: song.thumbnail };
        }

        await queue.textChannel.send({ embeds: [embed] });
    } catch (error) {
        console.error('[Notification] Error enviando mensaje:', error);
    }
}

async function handlePlaybackError(guild, queue, error) {
    console.error('[PlaybackError] Error detallado:', error);

    if (queue?.textChannel) {
        let errorMessage = 'Error desconocido de reproducción';
        let suggestion = 'Intenta con otra canción';
        
        if (error.message.includes('Sign in to confirm') || error.message.includes('age')) {
            errorMessage = 'Video con restricción de edad';
            suggestion = 'Intenta con otro video';
        } else if (error.message.includes('Private') || error.message.includes('unavailable')) {
            errorMessage = 'Video privado o no disponible';
            suggestion = 'El video fue eliminado o es privado';
        } else if (error.message.includes('extract') || error.message.includes('functions')) {
            errorMessage = 'Error técnico de YouTube';
            suggestion = 'Intenta de nuevo en unos minutos';
        } else if (error.message.includes('compatible')) {
            errorMessage = 'Video no compatible';
            suggestion = 'Intenta con una búsqueda diferente';
        }

        await queue.textChannel.send({
            embeds: [{
                title: '❌ Error de Reproducción',
                description: `**Error:** ${errorMessage}\n**Sugerencia:** ${suggestion}`,
                color: 0xED4245,
                footer: {
                    text: queue.songs.length > 1 ? 'Intentando con la siguiente canción...' : 'No hay más canciones en la cola'
                }
            }]
        }).catch(console.error);
    }

    if (queue?.songs?.length > 0) {
        queue.songs.shift();
        
        if (queue.songs.length > 0) {
            console.log('[PlaybackError] Intentando con la siguiente canción...');
            setTimeout(() => playMusic(guild, queue), 4000);
        } else {
            console.log('[PlaybackError] No hay más canciones, estableciendo timeout');
            queue.playing = false;
            setInactivityTimeout(guild.id, queue.voiceChannel);
        }
    } else {
        console.log('[PlaybackError] Cola vacía, limpiando guild');
        cleanupGuild(guild.id);
    }
}

function cleanupGuild(guildId) {
    console.log(`[Cleanup] Limpiando recursos para guild ${guildId}`);
    
    const connection = getVoiceConnection(guildId);
    if (connection) {
        try {
            connection.destroy();
            console.log('[Cleanup] Conexión destruida');
        } catch (error) {
            console.error('[Cleanup] Error destruyendo conexión:', error);
        }
    }
    
    const queue = queues.get(guildId);
    if (queue) {
        queue.playing = false;
    }
    
    queues.delete(guildId);
    clearInactivityTimeout(guildId);
    console.log('[Cleanup] Limpieza completada');
}

function setInactivityTimeout(guildId, voiceChannel) {
    clearInactivityTimeout(guildId);

    const timeout = setTimeout(() => {
        const queue = queues.get(guildId);
        console.log(`[Timeout] Desconectando por inactividad: ${guildId}`);
        
        if (queue?.textChannel) {
            queue.textChannel.send({
                embeds: [{
                    title: '🛑 Desconectado por Inactividad',
                    description: 'Bot desconectado después de 5 minutos sin actividad',
                    color: 0xED4245
                }]
            }).catch(console.error);
        }
        
        cleanupGuild(guildId);
    }, INACTIVITY_TIMEOUT);

    inactivityTimeouts.set(guildId, timeout);
    console.log(`[Timeout] Timeout de inactividad establecido para ${guildId}`);
}

function clearInactivityTimeout(guildId) {
    const timeout = inactivityTimeouts.get(guildId);
    if (timeout) {
        clearTimeout(timeout);
        inactivityTimeouts.delete(guildId);
        console.log(`[Timeout] Timeout de inactividad limpiado para ${guildId}`);
    }
}

function formatDuration(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

module.exports = {
    queues,
    playMusic,
    clearInactivityTimeout,
    setInactivityTimeout,
    cleanupGuild,
    formatDuration
};