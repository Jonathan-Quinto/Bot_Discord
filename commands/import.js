const { queues, playMusic } = require('../musicPlayer');
const play = require('play-dl');
const fetch = require('node-fetch');

module.exports = {
    name: 'import',
    aliases: ['playlist-import', 'load'],
    description: 'Importa playlists de YouTube, Spotify o archivos',
    async execute(message, args) {
        if (!args[0]) {
            return showImportHelp(message);
        }

        const service = args[0].toLowerCase();
        const url = args.slice(1).join(' ');

        switch (service) {
            case 'youtube':
            case 'yt':
                await importYouTubePlaylist(message, url);
                break;
            case 'spotify':
                await importSpotifyPlaylist(message, url);
                break;
            case 'file':
            case 'txt':
                await importFromFile(message, url);
                break;
            case 'search':
                await importFromSearch(message, url);
                break;
            default:
                await showImportHelp(message);
        }
    }
};

async function showImportHelp(message) {
    const embed = {
        title: '📥 Importar Playlists',
        description: 'Importa playlists desde diferentes servicios',
        color: 0x5865F2,
        fields: [
            {
                name: '🎵 YouTube',
                value: '`!import youtube [URL de playlist]`\nImporta playlist completa de YouTube',
                inline: false
            },
            {
                name: '🎧 Spotify',
                value: '`!import spotify [URL de playlist]`\nBusca canciones equivalentes en YouTube',
                inline: false
            },
            {
                name: '📄 Archivo de Texto',
                value: '`!import file`\nSube un archivo .txt con lista de canciones (una por línea)',
                inline: false
            },
            {
                name: '🔍 Lista de Búsquedas',
                value: '`!import search [canción1, canción2, canción3...]`\nImporta múltiples búsquedas separadas por comas',
                inline: false
            }
        ],
        footer: {
            text: 'Las canciones se agregarán a la cola actual'
        }
    };

    await message.reply({ embeds: [embed] });
}

async function importYouTubePlaylist(message, playlistUrl) {
    if (!playlistUrl) {
        return message.reply({
            embeds: [{
                title: '❌ URL Requerida',
                description: 'Proporciona la URL de la playlist de YouTube.\n**Ejemplo:** `!import youtube https://youtube.com/playlist?list=...`',
                color: 0xED4245
            }]
        });
    }

    const voiceChannel = message.member.voice.channel;
    if (!voiceChannel) {
        return message.reply({
            embeds: [{
                title: '❌ Canal de Voz Requerido',
                description: 'Debes estar en un canal de voz para importar playlists.',
                color: 0xED4245
            }]
        });
    }

    try {
        // Validar URL de playlist
        if (!play.yt_validate(playlistUrl) === 'playlist') {
            return message.reply({
                embeds: [{
                    title: '❌ URL Inválida',
                    description: 'Proporciona una URL válida de playlist de YouTube.',
                    color: 0xED4245
                }]
            });
        }

        const loadingMessage = await message.reply({
            embeds: [{
                title: '📥 Importando Playlist...',
                description: 'Obteniendo información de la playlist de YouTube...',
                color: 0xFEE75C
            }]
        });

        // Obtener playlist
        const playlist = await play.playlist_info(playlistUrl, { incomplete: true });
        const videos = await playlist.all_videos();

        if (!videos || videos.length === 0) {
            return loadingMessage.edit({
                embeds: [{
                    title: '❌ Playlist Vacía',
                    description: 'La playlist no contiene videos o es privada.',
                    color: 0xED4245
                }]
            });
        }

        // Filtrar videos válidos
        const validVideos = videos.filter(video => 
            video.title && 
            video.url && 
            !video.private &&
            video.durationInSec > 0 &&
            video.durationInSec < 3600 // Máximo 1 hora
        ).slice(0, 50); // Máximo 50 videos

        if (validVideos.length === 0) {
            return loadingMessage.edit({
                embeds: [{
                    title: '❌ Sin Videos Válidos',
                    description: 'No se encontraron videos válidos en la playlist.',
                    color: 0xED4245
                }]
            });
        }

        // Configurar cola
        let queue = queues.get(message.guild.id);
        
        if (!queue) {
            queue = {
                textChannel: message.channel,
                voiceChannel: voiceChannel,
                songs: [],
                volume: 0.5,
                playing: false,
                repeat: false
            };
            queues.set(message.guild.id, queue);
        }

        // Agregar videos a la cola
        const addedSongs = [];
        for (const video of validVideos) {
            const song = {
                query: video.title,
                url: video.url,
                videoUrl: video.url,
                title: video.title,
                duration: video.durationInSec,
                thumbnail: video.thumbnails?.[0]?.url,
                requester: `${message.author.tag} (playlist import)`,
                voiceChannel: voiceChannel,
                textChannel: message.channel
            };
            
            queue.songs.push(song);
            addedSongs.push(video.title);
        }

        // Actualizar mensaje
        await loadingMessage.edit({
            embeds: [{
                title: '✅ Playlist Importada',
                description: `**${playlist.title}**\n\n**Videos importados:** ${validVideos.length}\n**Por:** ${playlist.channel?.name || 'Desconocido'}`,
                color: 0x3BA55C,
                fields: [
                    {
                        name: '📋 Primeras Canciones',
                        value: addedSongs.slice(0, 5).map((song, i) => 
                            `${i + 1}. ${song.length > 50 ? song.substring(0, 50) + '...' : song}`
                        ).join('\n') + (addedSongs.length > 5 ? `\n*... y ${addedSongs.length - 5} más*` : ''),
                        inline: false
                    }
                ],
                footer: {
                    text: `Total en cola: ${queue.songs.length} canciones`
                }
            }]
        });

        // Iniciar reproducción si no está reproduciéndose
        if (!queue.playing) {
            try {
                await playMusic(message.guild, queue);
            } catch (error) {
                console.error('[Import] Error starting playback:', error);
            }
        }

    } catch (error) {
        console.error('[YouTube Import] Error:', error);
        await message.reply({
            embeds: [{
                title: '❌ Error de Importación',
                description: `No se pudo importar la playlist: ${error.message}`,
                color: 0xED4245
            }]
        });
    }
}

async function importSpotifyPlaylist(message, spotifyUrl) {
    if (!spotifyUrl) {
        return message.reply({
            embeds: [{
                title: '❌ URL Requerida',
                description: 'Proporciona la URL de la playlist de Spotify.\n**Ejemplo:** `!import spotify https://open.spotify.com/playlist/...`',
                color: 0xED4245
            }]
        });
    }

    const voiceChannel = message.member.voice.channel;
    if (!voiceChannel) {
        return message.reply({
            embeds: [{
                title: '❌ Canal de Voz Requerido',
                description: 'Debes estar en un canal de voz para importar playlists.',
                color: 0xED4245
            }]
        });
    }

    try {
        // Validar URL de Spotify
        if (!spotifyUrl.includes('spotify.com/playlist/')) {
            return message.reply({
                embeds: [{
                    title: '❌ URL Inválida',
                    description: 'Proporciona una URL válida de playlist de Spotify.',
                    color: 0xED4245
                }]
            });
        }

        const loadingMessage = await message.reply({
            embeds: [{
                title: '📥 Importando desde Spotify...',
                description: 'Obteniendo información de la playlist y buscando en YouTube...',
                color: 0xFEE75C
            }]
        });

        // Extraer ID de la playlist
        const playlistId = spotifyUrl.split('/playlist/')[1].split('?')[0];
        
        // Obtener información de la playlist usando play-dl
        let spotifyData;
        try {
            spotifyData = await play.spotify(spotifyUrl);
        } catch (spotifyError) {
            throw new Error('No se pudo acceder a la playlist de Spotify. Asegúrate de que sea pública.');
        }

        if (!spotifyData || !spotifyData.tracks || spotifyData.tracks.length === 0) {
            return loadingMessage.edit({
                embeds: [{
                    title: '❌ Playlist Vacía',
                    description: 'La playlist no contiene canciones o es privada.',
                    color: 0xED4245
                }]
            });
        }

        // Configurar cola
        let queue = queues.get(message.guild.id);
        
        if (!queue) {
            queue = {
                textChannel: message.channel,
                voiceChannel: voiceChannel,
                songs: [],
                volume: 0.5,
                playing: false,
                repeat: false
            };
            queues.set(message.guild.id, queue);
        }

        // Buscar cada canción en YouTube
        const foundSongs = [];
        const notFoundSongs = [];
        const maxSongs = Math.min(30, spotifyData.tracks.length); // Máximo 30 canciones

        for (let i = 0; i < maxSongs; i++) {
            const track = spotifyData.tracks[i];
            const searchQuery = `${track.name} ${track.artists[0]?.name || ''}`;
            
            try {
                // Actualizar progreso
                if (i % 5 === 0) {
                    await loadingMessage.edit({
                        embeds: [{
                            title: '📥 Importando desde Spotify...',
                            description: `Buscando canciones en YouTube...\n**Progreso:** ${i + 1}/${maxSongs}`,
                            color: 0xFEE75C
                        }]
                    });
                }

                const results = await play.search(searchQuery, { limit: 1 });
                
                if (results && results.length > 0) {
                    const song = {
                        query: searchQuery,
                        url: results[0].url,
                        videoUrl: results[0].url,
                        title: results[0].title,
                        duration: results[0].durationInSec,
                        thumbnail: results[0].thumbnails?.[0]?.url,
                        requester: `${message.author.tag} (Spotify import)`,
                        voiceChannel: voiceChannel,
                        textChannel: message.channel,
                        spotifyTrack: track.name
                    };
                    
                    queue.songs.push(song);
                    foundSongs.push(track.name);
                } else {
                    notFoundSongs.push(track.name);
                }

                // Pequeña pausa para no sobrecargar la API
                await new Promise(resolve => setTimeout(resolve, 100));

            } catch (searchError) {
                console.warn(`[Spotify Import] Error searching for ${searchQuery}:`, searchError);
                notFoundSongs.push(track.name);
            }
        }

        // Resultado final
        const embed = {
            title: '✅ Playlist de Spotify Importada',
            description: `**${spotifyData.name || 'Playlist de Spotify'}**`,
            color: 0x1DB954,
            fields: [
                {
                    name: '📊 Estadísticas',
                    value: [
                        `**Canciones encontradas:** ${foundSongs.length}`,
                        `**No encontradas:** ${notFoundSongs.length}`,
                        `**Total procesadas:** ${maxSongs}`,
                        `**En cola:** ${queue.songs.length}`
                    ].join('\n'),
                    inline: true
                }
            ]
        };

        if (foundSongs.length > 0) {
            embed.fields.push({
                name: '🎵 Primeras Canciones Encontradas',
                value: foundSongs.slice(0, 5).map((song, i) => 
                    `${i + 1}. ${song.length > 40 ? song.substring(0, 40) + '...' : song}`
                ).join('\n') + (foundSongs.length > 5 ? `\n*... y ${foundSongs.length - 5} más*` : ''),
                inline: false
            });
        }

        if (notFoundSongs.length > 0 && notFoundSongs.length <= 10) {
            embed.fields.push({
                name: '❌ No Encontradas',
                value: notFoundSongs.slice(0, 5).map(song => 
                    `• ${song.length > 40 ? song.substring(0, 40) + '...' : song}`
                ).join('\n') + (notFoundSongs.length > 5 ? `\n*... y ${notFoundSongs.length - 5} más*` : ''),
                inline: false
            });
        }

        await loadingMessage.edit({ embeds: [embed] });

        // Iniciar reproducción si no está reproduciéndose
        if (!queue.playing && foundSongs.length > 0) {
            try {
                await playMusic(message.guild, queue);
            } catch (error) {
                console.error('[Spotify Import] Error starting playback:', error);
            }
        }

    } catch (error) {
        console.error('[Spotify Import] Error:', error);
        await message.reply({
            embeds: [{
                title: '❌ Error de Importación',
                description: `No se pudo importar la playlist de Spotify: ${error.message}`,
                color: 0xED4245
            }]
        });
    }
}

async function importFromFile(message, fileName) {
    const voiceChannel = message.member.voice.channel;
    if (!voiceChannel) {
        return message.reply({
            embeds: [{
                title: '❌ Canal de Voz Requerido',
                description: 'Debes estar en un canal de voz para importar playlists.',
                color: 0xED4245
            }]
        });
    }

    // Verificar si hay archivos adjuntos
    if (!message.attachments.size) {
        return message.reply({
            embeds: [{
                title: '📄 Sube un Archivo',
                description: 'Sube un archivo .txt con la lista de canciones (una por línea).\n\n**Formato del archivo:**\n```\nNever Gonna Give You Up\nBohemian Rhapsody - Queen\nImagine - John Lennon\nHotel California\n```',
                color: 0x5865F2,
                footer: {
                    text: 'El archivo debe ser menor a 8MB y formato .txt'
                }
            }]
        });
    }

    const attachment = message.attachments.first();
    
    // Validar tipo de archivo
    if (!attachment.name.endsWith('.txt')) {
        return message.reply({
            embeds: [{
                title: '❌ Tipo de Archivo Inválido',
                description: 'Solo se aceptan archivos .txt',
                color: 0xED4245
            }]
        });
    }

    // Validar tamaño (máximo 1MB para listas de canciones)
    if (attachment.size > 1024 * 1024) {
        return message.reply({
            embeds: [{
                title: '❌ Archivo Muy Grande',
                description: 'El archivo debe ser menor a 1MB',
                color: 0xED4245
            }]
        });
    }

    try {
        const loadingMessage = await message.reply({
            embeds: [{
                title: '📄 Procesando Archivo...',
                description: 'Leyendo lista de canciones...',
                color: 0xFEE75C
            }]
        });

        // Descargar y leer archivo
        const response = await fetch(attachment.url);
        const fileContent = await response.text();
        
        // Procesar líneas
        const lines = fileContent
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0 && !line.startsWith('#'))
            .slice(0, 50); // Máximo 50 canciones

        if (lines.length === 0) {
            return loadingMessage.edit({
                embeds: [{
                    title: '❌ Archivo Vacío',
                    description: 'El archivo no contiene canciones válidas.',
                    color: 0xED4245
                }]
            });
        }

        // Configurar cola
        let queue = queues.get(message.guild.id);
        
        if (!queue) {
            queue = {
                textChannel: message.channel,
                voiceChannel: voiceChannel,
                songs: [],
                volume: 0.5,
                playing: false,
                repeat: false
            };
            queues.set(message.guild.id, queue);
        }

        // Buscar cada canción
        const foundSongs = [];
        const notFoundSongs = [];

        for (let i = 0; i < lines.length; i++) {
            const searchQuery = lines[i];
            
            try {
                // Actualizar progreso cada 5 canciones
                if (i % 5 === 0) {
                    await loadingMessage.edit({
                        embeds: [{
                            title: '📄 Procesando Archivo...',
                            description: `Buscando canciones...\n**Progreso:** ${i + 1}/${lines.length}`,
                            color: 0xFEE75C
                        }]
                    });
                }

                const results = await play.search(searchQuery, { limit: 1 });
                
                if (results && results.length > 0) {
                    const song = {
                        query: searchQuery,
                        url: results[0].url,
                        videoUrl: results[0].url,
                        title: results[0].title,
                        duration: results[0].durationInSec,
                        thumbnail: results[0].thumbnails?.[0]?.url,
                        requester: `${message.author.tag} (file import)`,
                        voiceChannel: voiceChannel,
                        textChannel: message.channel
                    };
                    
                    queue.songs.push(song);
                    foundSongs.push(searchQuery);
                } else {
                    notFoundSongs.push(searchQuery);
                }

                // Pausa breve
                await new Promise(resolve => setTimeout(resolve, 100));

            } catch (searchError) {
                console.warn(`[File Import] Error searching for ${searchQuery}:`, searchError);
                notFoundSongs.push(searchQuery);
            }
        }

        // Resultado
        const embed = {
            title: '✅ Archivo Procesado',
            description: `**${attachment.name}**`,
            color: 0x3BA55C,
            fields: [
                {
                    name: '📊 Resultados',
                    value: [
                        `**Canciones encontradas:** ${foundSongs.length}`,
                        `**No encontradas:** ${notFoundSongs.length}`,
                        `**Total procesadas:** ${lines.length}`,
                        `**En cola:** ${queue.songs.length}`
                    ].join('\n'),
                    inline: true
                }
            ]
        };

        if (foundSongs.length > 0) {
            embed.fields.push({
                name: '🎵 Canciones Agregadas',
                value: foundSongs.slice(0, 8).map((song, i) => 
                    `${i + 1}. ${song.length > 35 ? song.substring(0, 35) + '...' : song}`
                ).join('\n') + (foundSongs.length > 8 ? `\n*... y ${foundSongs.length - 8} más*` : ''),
                inline: false
            });
        }

        await loadingMessage.edit({ embeds: [embed] });

        // Iniciar reproducción
        if (!queue.playing && foundSongs.length > 0) {
            try {
                await playMusic(message.guild, queue);
            } catch (error) {
                console.error('[File Import] Error starting playback:', error);
            }
        }

    } catch (error) {
        console.error('[File Import] Error:', error);
        await message.reply({
            embeds: [{
                title: '❌ Error Procesando Archivo',
                description: `No se pudo procesar el archivo: ${error.message}`,
                color: 0xED4245
            }]
        });
    }
}

async function importFromSearch(message, searchList) {
    if (!searchList) {
        return message.reply({
            embeds: [{
                title: '❌ Lista Requerida',
                description: 'Proporciona una lista de canciones separadas por comas.\n**Ejemplo:** `!import search Never Gonna Give You Up, Bohemian Rhapsody, Hotel California`',
                color: 0xED4245
            }]
        });
    }

    const voiceChannel = message.member.voice.channel;
    if (!voiceChannel) {
        return message.reply({
            embeds: [{
                title: '❌ Canal de Voz Requerido',
                description: 'Debes estar en un canal de voz para importar canciones.',
                color: 0xED4245
            }]
        });
    }

    try {
        // Procesar lista
        const searches = searchList
            .split(',')
            .map(search => search.trim())
            .filter(search => search.length > 0)
            .slice(0, 25); // Máximo 25 canciones

        if (searches.length === 0) {
            return message.reply({
                embeds: [{
                    title: '❌ Lista Vacía',
                    description: 'No se encontraron búsquedas válidas.',
                    color: 0xED4245
                }]
            });
        }

        const loadingMessage = await message.reply({
            embeds: [{
                title: '🔍 Importando Búsquedas...',
                description: `Procesando ${searches.length} búsquedas...`,
                color: 0xFEE75C
            }]
        });

        // Configurar cola
        let queue = queues.get(message.guild.id);
        
        if (!queue) {
            queue = {
                textChannel: message.channel,
                voiceChannel: voiceChannel,
                songs: [],
                volume: 0.5,
                playing: false,
                repeat: false
            };
            queues.set(message.guild.id, queue);
        }

        // Buscar cada canción
        const foundSongs = [];
        const notFoundSongs = [];

        for (let i = 0; i < searches.length; i++) {
            const searchQuery = searches[i];
            
            try {
                // Actualizar progreso
                if (i % 3 === 0) {
                    await loadingMessage.edit({
                        embeds: [{
                            title: '🔍 Importando Búsquedas...',
                            description: `Buscando...\n**Progreso:** ${i + 1}/${searches.length}`,
                            color: 0xFEE75C
                        }]
                    });
                }

                const results = await play.search(searchQuery, { limit: 1 });
                
                if (results && results.length > 0) {
                    const song = {
                        query: searchQuery,
                        url: results[0].url,
                        videoUrl: results[0].url,
                        title: results[0].title,
                        duration: results[0].durationInSec,
                        thumbnail: results[0].thumbnails?.[0]?.url,
                        requester: `${message.author.tag} (search import)`,
                        voiceChannel: voiceChannel,
                        textChannel: message.channel
                    };
                    
                    queue.songs.push(song);
                    foundSongs.push({ search: searchQuery, found: results[0].title });
                } else {
                    notFoundSongs.push(searchQuery);
                }

                // Pausa breve
                await new Promise(resolve => setTimeout(resolve, 200));

            } catch (searchError) {
                console.warn(`[Search Import] Error searching for ${searchQuery}:`, searchError);
                notFoundSongs.push(searchQuery);
            }
        }

        // Resultado
        const embed = {
            title: '✅ Búsquedas Procesadas',
            color: 0x3BA55C,
            fields: [
                {
                    name: '📊 Resultados',
                    value: [
                        `**Canciones encontradas:** ${foundSongs.length}`,
                        `**No encontradas:** ${notFoundSongs.length}`,
                        `**Total buscadas:** ${searches.length}`,
                        `**En cola:** ${queue.songs.length}`
                    ].join('\n'),
                    inline: true
                }
            ]
        };

        if (foundSongs.length > 0) {
            embed.fields.push({
                name: '🎵 Canciones Encontradas',
                value: foundSongs.slice(0, 6).map((item, i) => 
                    `${i + 1}. **${item.search}**\n   → ${item.found.length > 40 ? item.found.substring(0, 40) + '...' : item.found}`
                ).join('\n') + (foundSongs.length > 6 ? `\n*... y ${foundSongs.length - 6} más*` : ''),
                inline: false
            });
        }

        if (notFoundSongs.length > 0 && notFoundSongs.length <= 5) {
            embed.fields.push({
                name: '❌ No Encontradas',
                value: notFoundSongs.map(song => `• ${song}`).join('\n'),
                inline: false
            });
        }

        await loadingMessage.edit({ embeds: [embed] });

        // Iniciar reproducción
        if (!queue.playing && foundSongs.length > 0) {
            try {
                await playMusic(message.guild, queue);
            } catch (error) {
                console.error('[Search Import] Error starting playback:', error);
            }
        }

    } catch (error) {
        console.error('[Search Import] Error:', error);
        await message.reply({
            embeds: [{
                title: '❌ Error de Importación',
                description: `No se pudieron procesar las búsquedas: ${error.message}`,
                color: 0xED4245
            }]
        });
    }
}

// Función auxiliar para validar URLs
function isValidUrl(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
}