const { queues, playMusic } = require('../musicPlayer');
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
const fetch = require('node-fetch');

// Estaciones de radio predefinidas
const RADIO_STATIONS = {
    lofi: {
        name: 'Lofi Hip Hop Radio 24/7',
        url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
        genre: 'Lofi',
        description: 'Música relajante para estudiar y trabajar',
        emoji: '🎧'
    },
    rock: {
        name: 'Classic Rock Radio',
        url: 'http://198.58.98.83:8258/stream',
        genre: 'Rock',
        description: 'Los mejores clásicos del rock',
        emoji: '🎸'
    },
    pop: {
        name: 'Pop Hits Radio',
        url: 'http://streaming.radio.co:80/sc7d364fce/listen',
        genre: 'Pop',
        description: 'Los hits más populares del momento',
        emoji: '🎤'
    },
    jazz: {
        name: 'Smooth Jazz Radio',
        url: 'http://jazz.streamserver24.com:9100/live.mp3',
        genre: 'Jazz',
        description: 'Jazz suave las 24 horas',
        emoji: '🎷'
    },
    electronic: {
        name: 'Electronic Dance Music',
        url: 'http://listen.181fm.com/181-power_128k.mp3',
        genre: 'Electronic',
        description: 'Música electrónica y dance',
        emoji: '🎛️'
    },
    chill: {
        name: 'Chill Out Radio',
        url: 'http://uk7.internet-radio.com:8226/live.mp3',
        genre: 'Ambient',
        description: 'Música relajante y ambiental',
        emoji: '🌊'
    },
    reggae: {
        name: 'Reggae Vibes',
        url: 'http://192.99.8.192:3006/stream',
        genre: 'Reggae',
        description: 'Ritmos jamaiquinos 24/7',
        emoji: '🇯🇲'
    },
    country: {
        name: 'Country Music Radio',
        url: 'http://104.131.93.162:8000/stream',
        genre: 'Country',
        description: 'Lo mejor de la música country',
        emoji: '🤠'
    }
};

module.exports = {
    name: 'radio',
    aliases: ['stream', 'live'],
    description: 'Reproduce radio o streams en vivo',
    async execute(message, args) {
        if (!args[0]) {
            return showRadioList(message);
        }

        const action = args[0].toLowerCase();

        switch (action) {
            case 'list':
            case 'stations':
                await showRadioList(message);
                break;
            case 'stop':
                await stopRadio(message);
                break;
            case 'info':
                await showCurrentRadio(message);
                break;
            case 'custom':
                await playCustomStream(message, args.slice(1).join(' '));
                break;
            default:
                await playRadioStation(message, action);
        }
    }
};

async function showRadioList(message) {
    const embed = {
        title: '📻 Estaciones de Radio Disponibles',
        description: 'Selecciona una estación para reproducir 24/7',
        color: 0xFF6B6B,
        fields: [],
        footer: {
            text: 'Usa !radio [estación] para reproducir • !radio custom [url] para stream personalizado'
        }
    };

    // Organizar por categorías
    const categories = {
        'Relajante': ['lofi', 'chill', 'jazz'],
        'Energética': ['rock', 'pop', 'electronic'],
        'Alternativa': ['reggae', 'country']
    };

    for (const [category, stations] of Object.entries(categories)) {
        const stationList = stations.map(key => {
            const station = RADIO_STATIONS[key];
            return `${station.emoji} **${key}** - ${station.name}`;
        }).join('\n');

        embed.fields.push({
            name: `🎵 ${category}`,
            value: stationList,
            inline: false
        });
    }

    embed.fields.push({
        name: '⚡ Comandos Adicionales',
        value: [
            '`!radio list` - Ver todas las estaciones',
            '`!radio custom [url]` - Stream personalizado',
            '`!radio stop` - Detener radio',
            '`!radio info` - Info de la estación actual'
        ].join('\n'),
        inline: false
    });

    await message.reply({ embeds: [embed] });
}

async function playRadioStation(message, stationKey) {
    const station = RADIO_STATIONS[stationKey];
    
    if (!station) {
        return message.reply({
            embeds: [{
                title: '❌ Estación No Encontrada',
                description: `La estación "${stationKey}" no existe.\nUsa \`!radio list\` para ver estaciones disponibles.`,
                color: 0xED4245
            }]
        });
    }

    const voiceChannel = message.member.voice.channel;
    if (!voiceChannel) {
        return message.reply({
            embeds: [{
                title: '❌ Canal de Voz Requerido',
                description: 'Debes estar en un canal de voz para reproducir radio.',
                color: 0xED4245
            }]
        });
    }

    const permissions = voiceChannel.permissionsFor(message.guild.members.me);
    if (!permissions.has('Connect') || !permissions.has('Speak')) {
        return message.reply({
            embeds: [{
                title: '❌ Sin Permisos',
                description: 'No tengo permisos para conectarme o hablar en este canal.',
                color: 0xED4245
            }]
        });
    }

    try {
        await message.reply({
            embeds: [{
                title: '📻 Conectando a Radio...',
                description: `Conectando a **${station.name}**\n${station.emoji} ${station.description}`,
                color: 0xFEE75C
            }]
        });

        // Limpiar cola actual
        let queue = queues.get(message.guild.id);
        if (queue) {
            queue.songs = [];
            queue.playing = false;
            queue.isRadio = true;
            queue.radioStation = station;
        } else {
            queue = {
                textChannel: message.channel,
                voiceChannel: voiceChannel,
                songs: [],
                volume: 0.5,
                playing: false,
                repeat: false,
                isRadio: true,
                radioStation: station
            };
            queues.set(message.guild.id, queue);
        }

        await startRadioStream(message.guild, queue, station);

    } catch (error) {
        console.error('[Radio] Error:', error);
        await message.reply({
            embeds: [{
                title: '❌ Error de Radio',
                description: `No se pudo conectar a la estación: ${error.message}`,
                color: 0xED4245
            }]
        });
    }
}

async function startRadioStream(guild, queue, station) {
    try {
        console.log(`[Radio] Iniciando stream: ${station.name}`);

        // Configurar conexión de voz
        let connection = getVoiceConnection(guild.id);
        
        if (!connection || connection.state.status === VoiceConnectionStatus.Destroyed) {
            console.log('[Radio] Creando conexión de voz');
            connection = joinVoiceChannel({
                channelId: queue.voiceChannel.id,
                guildId: guild.id,
                adapterCreator: guild.voiceAdapterCreator,
                selfDeaf: true,
                selfMute: false
            });
        }

        // Esperar conexión
        await entersState(connection, VoiceConnectionStatus.Ready, 15_000);

        // Crear stream
        let resource;
        
        if (station.url.includes('youtube.com') || station.url.includes('youtu.be')) {
            // Stream de YouTube (para lofi)
            const ytdl = require('@distube/ytdl-core');
            const stream = ytdl(station.url, {
                filter: 'audioonly',
                quality: 'highestaudio',
                highWaterMark: 1 << 25
            });
            
            resource = createAudioResource(stream, {
                inputType: StreamType.Arbitrary,
                inlineVolume: true
            });
        } else {
            // Stream de radio HTTP
            resource = createAudioResource(station.url, {
                inputType: StreamType.Arbitrary,
                inlineVolume: true
            });
        }

        // Aplicar volumen
        if (resource.volume) {
            resource.volume.setVolume(queue.volume || 0.5);
        }

        // Crear reproductor
        const player = createAudioPlayer();
        setupRadioPlayerEvents(player, guild, queue);

        // Iniciar reproducción
        connection.subscribe(player);
        player.play(resource);
        queue.playing = true;

        // Enviar confirmación
        await queue.textChannel.send({
            embeds: [{
                title: `📻 ${station.emoji} Radio Iniciada`,
                description: `**${station.name}**\n${station.description}`,
                color: 0x3BA55C,
                fields: [
                    {
                        name: '🎵 Género',
                        value: station.genre,
                        inline: true
                    },
                    {
                        name: '📡 Estado',
                        value: 'Transmitiendo en vivo',
                        inline: true
                    },
                    {
                        name: '🔊 Volumen',
                        value: `${Math.round(queue.volume * 100)}%`,
                        inline: true
                    }
                ],
                footer: {
                    text: 'Usa !radio stop para detener la transmisión'
                },
                timestamp: new Date().toISOString()
            }]
        });

    } catch (error) {
        console.error('[Radio Stream] Error:', error);
        throw new Error('No se pudo iniciar el stream de radio');
    }
}

function setupRadioPlayerEvents(player, guild, queue) {
    player.removeAllListeners();

    player.on(AudioPlayerStatus.Playing, () => {
        console.log('[Radio Player] Transmisión iniciada');
        queue.playing = true;
    });

    player.on(AudioPlayerStatus.Idle, () => {
        console.log('[Radio Player] Stream terminado, reintentando...');
        
        // Reintentar conexión para radios
        if (queue.isRadio && queue.radioStation) {
            setTimeout(() => {
                startRadioStream(guild, queue, queue.radioStation).catch(error => {
                    console.error('[Radio Reconnect] Error:', error);
                    if (queue.textChannel) {
                        queue.textChannel.send({
                            embeds: [{
                                title: '📻 Radio Desconectada',
                                description: 'La transmisión se ha perdido. Usa `!radio [estación]` para reconectar.',
                                color: 0xED4245
                            }]
                        });
                    }
                });
            }, 5000);
        }
    });

    player.on('error', (error) => {
        console.error('[Radio Player] Error:', error);
        
        if (queue.textChannel) {
            queue.textChannel.send({
                embeds: [{
                    title: '📻 Error de Radio',
                    description: 'Error en la transmisión. Reintentando conexión...',
                    color: 0xED4245
                }]
            });
        }

        // Reintentar después de error
        if (queue.isRadio && queue.radioStation) {
            setTimeout(() => {
                startRadioStream(guild, queue, queue.radioStation).catch(console.error);
            }, 10000);
        }
    });
}

async function stopRadio(message) {
    const queue = queues.get(message.guild.id);
    
    if (!queue || !queue.isRadio) {
        return message.reply({
            embeds: [{
                title: '📻 Sin Radio Activa',
                description: 'No hay ninguna transmisión de radio en curso.',
                color: 0xED4245
            }]
        });
    }

    const userChannel = message.member.voice.channel;
    if (!userChannel || userChannel.id !== queue.voiceChannel.id) {
        return message.reply({
            embeds: [{
                title: '🔊 Canal Incorrecto',
                description: 'Debes estar en el mismo canal de voz que el bot.',
                color: 0xED4245
            }]
        });
    }

    const stationName = queue.radioStation?.name || 'Radio';
    
    // Limpiar cola y detener radio
    queue.isRadio = false;
    queue.radioStation = null;
    queue.songs = [];
    queue.playing = false;

    const connection = getVoiceConnection(message.guild.id);
    if (connection) {
        connection.destroy();
    }

    queues.delete(message.guild.id);

    await message.reply({
        embeds: [{
            title: '📻 Radio Detenida',
            description: `Transmisión de **${stationName}** finalizada.`,
            color: 0x5865F2
        }]
    });
}

async function showCurrentRadio(message) {
    const queue = queues.get(message.guild.id);
    
    if (!queue || !queue.isRadio || !queue.radioStation) {
        return message.reply({
            embeds: [{
                title: '📻 Sin Radio Activa',
                description: 'No hay ninguna transmisión de radio en curso.\nUsa `!radio list` para ver estaciones disponibles.',
                color: 0xED4245
            }]
        });
    }

    const station = queue.radioStation;
    const uptime = getRadioUptime(queue);

    const embed = {
        title: `📻 ${station.emoji} Radio Activa`,
        description: `**${station.name}**`,
        color: 0x3BA55C,
        fields: [
            {
                name: '🎵 Género',
                value: station.genre,
                inline: true
            },
            {
                name: '📡 Estado',
                value: queue.playing ? '🔴 En Vivo' : '⏸️ Pausado',
                inline: true
            },
            {
                name: '⏱️ Tiempo Activo',
                value: uptime,
                inline: true
            },
            {
                name: '🔊 Volumen',
                value: `${Math.round(queue.volume * 100)}%`,
                inline: true
            },
            {
                name: '👥 Oyentes',
                value: `${queue.voiceChannel.members.filter(m => !m.user.bot).size} usuarios`,
                inline: true
            },
            {
                name: '📝 Descripción',
                value: station.description,
                inline: false
            }
        ],
        footer: {
            text: 'Usa !radio stop para detener • !volume [1-100] para ajustar volumen'
        },
        timestamp: new Date().toISOString()
    };

    await message.reply({ embeds: [embed] });
}

async function playCustomStream(message, streamUrl) {
    if (!streamUrl) {
        return message.reply({
            embeds: [{
                title: '❌ URL Requerida',
                description: 'Debes proporcionar una URL de stream.\n**Ejemplo:** `!radio custom http://ejemplo.com/stream.mp3`',
                color: 0xED4245
            }]
        });
    }

    // Validar URL básica
    if (!streamUrl.startsWith('http://') && !streamUrl.startsWith('https://')) {
        return message.reply({
            embeds: [{
                title: '❌ URL Inválida',
                description: 'La URL debe comenzar con http:// o https://',
                color: 0xED4245
            }]
        });
    }

    const voiceChannel = message.member.voice.channel;
    if (!voiceChannel) {
        return message.reply({
            embeds: [{
                title: '❌ Canal de Voz Requerido',
                description: 'Debes estar en un canal de voz para reproducir streams.',
                color: 0xED4245
            }]
        });
    }

    try {
        await message.reply({
            embeds: [{
                title: '📡 Conectando a Stream...',
                description: `Conectando a stream personalizado:\n\`${streamUrl}\``,
                color: 0xFEE75C
            }]
        });

        // Crear estación personalizada
        const customStation = {
            name: 'Stream Personalizado',
            url: streamUrl,
            genre: 'Personalizado',
            description: 'Stream proporcionado por usuario',
            emoji: '📡'
        };

        // Configurar cola
        let queue = queues.get(message.guild.id);
        if (queue) {
            queue.songs = [];
            queue.playing = false;
            queue.isRadio = true;
            queue.radioStation = customStation;
        } else {
            queue = {
                textChannel: message.channel,
                voiceChannel: voiceChannel,
                songs: [],
                volume: 0.5,
                playing: false,
                repeat: false,
                isRadio: true,
                radioStation: customStation
            };
            queues.set(message.guild.id, queue);
        }

        await startRadioStream(message.guild, queue, customStation);

    } catch (error) {
        console.error('[Custom Stream] Error:', error);
        await message.reply({
            embeds: [{
                title: '❌ Error de Stream',
                description: `No se pudo conectar al stream:\n${error.message}`,
                color: 0xED4245
            }]
        });
    }
}

function getRadioUptime(queue) {
    if (!queue.radioStartTime) {
        queue.radioStartTime = new Date();
    }
    
    const uptime = Date.now() - queue.radioStartTime.getTime();
    const minutes = Math.floor(uptime / 60000);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
        return `${hours}h ${minutes % 60}m`;
    }
    return `${minutes}m`;
}