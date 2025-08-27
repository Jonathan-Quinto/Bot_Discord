const { queues } = require('../musicPlayer');
const fs = require('fs');
const path = require('path');

// Archivo para almacenar estadísticas
const statsPath = path.join(__dirname, '..', 'stats.json');

module.exports = {
    name: 'stats',
    aliases: ['statistics', 'info-server'],
    description: 'Muestra estadísticas del bot, servidor o usuario',
    async execute(message, args) {
        const type = args[0]?.toLowerCase() || 'bot';
        
        switch (type) {
            case 'bot':
            case 'global':
                await showBotStats(message);
                break;
            case 'server':
            case 'guild':
                await showServerStats(message);
                break;
            case 'user':
            case 'me':
                const targetUser = message.mentions.users.first() || message.author;
                await showUserStats(message, targetUser);
                break;
            case 'music':
                await showMusicStats(message);
                break;
            case 'top':
                await showTopStats(message);
                break;
            default:
                await showHelp(message);
        }
    }
};

async function showBotStats(message) {
    const client = message.client;
    const stats = getStats();
    
    // Calcular estadísticas en tiempo real
    const totalGuilds = client.guilds.cache.size;
    const totalUsers = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
    const totalChannels = client.channels.cache.size;
    const activeQueues = queues.size;
    const uptime = formatUptime(client.uptime);
    const memoryUsage = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
    
    // Estadísticas de uso
    const totalSongsPlayed = stats.global?.songsPlayed || 0;
    const totalCommandsUsed = stats.global?.commandsUsed || 0;
    const averageSongsPerDay = Math.round(totalSongsPlayed / Math.max(1, getDaysSinceStart()));
    
    const embed = {
        title: '📊 Estadísticas del Bot',
        color: 0x5865F2,
        fields: [
            {
                name: '🤖 Info General',
                value: [
                    `**Servidores:** ${totalGuilds.toLocaleString()}`,
                    `**Usuarios:** ${totalUsers.toLocaleString()}`,
                    `**Canales:** ${totalChannels.toLocaleString()}`,
                    `**Uptime:** ${uptime}`,
                    `**RAM:** ${memoryUsage} MB`
                ].join('\n'),
                inline: true
            },
            {
                name: '🎵 Música',
                value: [
                    `**Colas Activas:** ${activeQueues}`,
                    `**Canciones Reproducidas:** ${totalSongsPlayed.toLocaleString()}`,
                    `**Promedio/día:** ${averageSongsPerDay}`,
                    `**Total en Cola:** ${getTotalSongsInQueues()}`
                ].join('\n'),
                inline: true
            },
            {
                name: '⚡ Uso',
                value: [
                    `**Comandos Ejecutados:** ${totalCommandsUsed.toLocaleString()}`,
                    `**Servidor Más Activo:** ${getMostActiveGuild(stats)}`,
                    `**Comando Más Usado:** ${getMostUsedCommand(stats)}`,
                    `**Ping:** ${Math.round(client.ws.ping)}ms`
                ].join('\n'),
                inline: true
            }
        ],
        footer: {
            text: `Bot iniciado hace ${uptime} • Node.js ${process.version}`,
            icon_url: client.user.displayAvatarURL()
        },
        timestamp: new Date().toISOString()
    };

    await message.reply({ embeds: [embed] });
}

async function showServerStats(message) {
    const guild = message.guild;
    const stats = getStats();
    const guildStats = stats.guilds?.[guild.id] || {};
    
    // Estadísticas del servidor
    const memberCount = guild.memberCount;
    const channelCount = guild.channels.cache.size;
    const roleCount = guild.roles.cache.size;
    const emojiCount = guild.emojis.cache.size;
    const boostLevel = guild.premiumTier;
    const boostCount = guild.premiumSubscriptionCount || 0;
    
    // Estadísticas de música en este servidor
    const queue = queues.get(guild.id);
    const songsInQueue = queue?.songs?.length || 0;
    const isPlaying = queue?.playing || false;
    const currentSong = queue?.songs?.[0]?.title || 'Ninguna';
    
    // Estadísticas de uso
    const songsPlayed = guildStats.songsPlayed || 0;
    const commandsUsed = guildStats.commandsUsed || 0;
    const mostActiveUser = getMostActiveUserInGuild(stats, guild.id);
    const favoriteGenre = guildStats.favoriteGenre || 'Desconocido';
    
    const embed = {
        title: `📊 Estadísticas - ${guild.name}`,
        color: 0x3BA55C,
        thumbnail: { url: guild.iconURL() || null },
        fields: [
            {
                name: '🏠 Servidor',
                value: [
                    `**Miembros:** ${memberCount.toLocaleString()}`,
                    `**Canales:** ${channelCount}`,
                    `**Roles:** ${roleCount}`,
                    `**Emojis:** ${emojiCount}`,
                    `**Boost Level:** ${boostLevel} (${boostCount} boosts)`
                ].join('\n'),
                inline: true
            },
            {
                name: '🎵 Música Actual',
                value: [
                    `**Estado:** ${isPlaying ? '🎵 Reproduciendo' : '⏸️ Pausado/Detenido'}`,
                    `**Canción Actual:** ${currentSong.length > 30 ? currentSong.substring(0, 30) + '...' : currentSong}`,
                    `**En Cola:** ${songsInQueue} canciones`,
                    `**Volumen:** ${queue?.volume ? Math.round(queue.volume * 100) : 50}%`
                ].join('\n'),
                inline: true
            },
            {
                name: '📈 Estadísticas de Uso',
                value: [
                    `**Canciones Reproducidas:** ${songsPlayed.toLocaleString()}`,
                    `**Comandos Usados:** ${commandsUsed.toLocaleString()}`,
                    `**Usuario Más Activo:** ${mostActiveUser}`,
                    `**Género Favorito:** ${favoriteGenre}`
                ].join('\n'),
                inline: true
            }
        ],
        footer: {
            text: `Servidor creado: ${guild.createdAt.toLocaleDateString('es-ES')}`,
            icon_url: guild.iconURL()
        },
        timestamp: new Date().toISOString()
    };

    await message.reply({ embeds: [embed] });
}

async function showUserStats(message, targetUser) {
    const stats = getStats();
    const userId = targetUser.id;
    const userStats = stats.users?.[userId] || {};
    
    // Información básica del usuario
    const member = message.guild.members.cache.get(userId);
    const joinedAt = member?.joinedAt;
    const accountCreated = targetUser.createdAt;
    
    // Estadísticas de música
    const songsRequested = userStats.songsRequested || 0;
    const commandsUsed = userStats.commandsUsed || 0;
    const favoriteGenre = userStats.favoriteGenre || 'Desconocido';
    const totalListeningTime = userStats.listeningTime || 0;
    const favoriteArtist = userStats.favoriteArtist || 'Desconocido';
    
    // Rankings
    const userRank = getUserRank(stats, userId);
    const serverRank = getUserRankInGuild(stats, userId, message.guild.id);
    
    // Actividad reciente
    const lastSeen = userStats.lastSeen ? new Date(userStats.lastSeen).toLocaleDateString('es-ES') : 'Nunca';
    const streak = userStats.dailyStreak || 0;
    
    const embed = {
        title: `📊 Estadísticas - ${targetUser.tag}`,
        color: member?.displayHexColor || 0x5865F2,
        thumbnail: { url: targetUser.displayAvatarURL() },
        fields: [
            {
                name: '👤 Usuario',
                value: [
                    `**Cuenta Creada:** ${accountCreated.toLocaleDateString('es-ES')}`,
                    `**Se Unió:** ${joinedAt ? joinedAt.toLocaleDateString('es-ES') : 'Desconocido'}`,
                    `**Última Actividad:** ${lastSeen}`,
                    `**Racha Diaria:** ${streak} días`
                ].join('\n'),
                inline: true
            },
            {
                name: '🎵 Actividad Musical',
                value: [
                    `**Canciones Pedidas:** ${songsRequested.toLocaleString()}`,
                    `**Tiempo Escuchando:** ${formatDuration(totalListeningTime)}`,
                    `**Artista Favorito:** ${favoriteArtist}`,
                    `**Género Favorito:** ${favoriteGenre}`
                ].join('\n'),
                inline: true
            },
            {
                name: '🏆 Rankings',
                value: [
                    `**Comandos Usados:** ${commandsUsed.toLocaleString()}`,
                    `**Rank Global:** #${userRank}`,
                    `**Rank en Servidor:** #${serverRank}`,
                    `**Nivel de Actividad:** ${getActivityLevel(userStats)}`
                ].join('\n'),
                inline: true
            }
        ],
        footer: {
            text: targetUser.id === message.author.id ? 'Tus estadísticas' : `Estadísticas de ${targetUser.tag}`,
            icon_url: targetUser.displayAvatarURL()
        },
        timestamp: new Date().toISOString()
    };

    await message.reply({ embeds: [embed] });
}

async function showMusicStats(message) {
    const stats = getStats();
    const musicStats = stats.music || {};
    
    // Estadísticas globales de música
    const totalSongs = musicStats.totalSongs || 0;
    const totalPlaytime = musicStats.totalPlaytime || 0;
    const averageSongLength = totalSongs > 0 ? Math.round(totalPlaytime / totalSongs) : 0;
    const popularTimes = musicStats.popularTimes || {};
    const topGenres = musicStats.topGenres || {};
    
    // Top canciones y artistas
    const topSongs = Object.entries(musicStats.topSongs || {})
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5);
    
    const topArtists = Object.entries(musicStats.topArtists || {})
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5);

    const embed = {
        title: '🎵 Estadísticas Musicales',
        color: 0xFF6B6B,
        fields: [
            {
                name: '📈 Generales',
                value: [
                    `**Total Canciones:** ${totalSongs.toLocaleString()}`,
                    `**Tiempo Total:** ${formatDuration(totalPlaytime)}`,
                    `**Duración Promedio:** ${formatDuration(averageSongLength)}`,
                    `**Hora Más Popular:** ${getMostPopularHour(popularTimes)}`
                ].join('\n'),
                inline: true
            },
            {
                name: '🎤 Top Artistas',
                value: topArtists.length > 0 ? 
                    topArtists.map(([artist, count], i) => 
                        `${i + 1}. ${artist} (${count})`
                    ).join('\n') : 'Sin datos',
                inline: true
            },
            {
                name: '🎶 Top Canciones',
                value: topSongs.length > 0 ? 
                    topSongs.map(([song, count], i) => 
                        `${i + 1}. ${song.length > 30 ? song.substring(0, 30) + '...' : song} (${count})`
                    ).join('\n') : 'Sin datos',
                inline: true
            }
        ],
        footer: {
            text: 'Estadísticas desde el inicio del bot'
        },
        timestamp: new Date().toISOString()
    };

    await message.reply({ embeds: [embed] });
}

async function showTopStats(message) {
    const stats = getStats();
    
    // Top usuarios por canciones
    const topUsers = Object.entries(stats.users || {})
        .map(([userId, userData]) => ({
            userId,
            songs: userData.songsRequested || 0,
            commands: userData.commandsUsed || 0
        }))
        .sort((a, b) => b.songs - a.songs)
        .slice(0, 10);

    // Top servidores por actividad
    const topGuilds = Object.entries(stats.guilds || {})
        .map(([guildId, guildData]) => ({
            guildId,
            songs: guildData.songsPlayed || 0,
            commands: guildData.commandsUsed || 0
        }))
        .sort((a, b) => b.songs - a.songs)
        .slice(0, 5);

    const embed = {
        title: '🏆 Top Rankings',
        color: 0xFFD700,
        fields: [
            {
                name: '👑 Top Usuarios (Canciones)',
                value: await formatTopUsers(message.client, topUsers),
                inline: true
            },
            {
                name: '🏠 Top Servidores',
                value: await formatTopGuilds(message.client, topGuilds),
                inline: true
            }
        ],
        footer: {
            text: 'Rankings globales del bot'
        },
        timestamp: new Date().toISOString()
    };

    await message.reply({ embeds: [embed] });
}

async function showHelp(message) {
    const embed = {
        title: '📊 Ayuda de Estadísticas',
        description: 'Comandos disponibles para ver estadísticas',
        color: 0x5865F2,
        fields: [
            {
                name: 'Comandos Disponibles',
                value: [
                    '`!stats` o `!stats bot` - Estadísticas del bot',
                    '`!stats server` - Estadísticas del servidor',
                    '`!stats user [@usuario]` - Estadísticas de usuario',
                    '`!stats music` - Estadísticas musicales',
                    '`!stats top` - Rankings globales'
                ].join('\n')
            }
        ]
    };

    await message.reply({ embeds: [embed] });
}

// Funciones auxiliares
function getStats() {
    try {
        if (fs.existsSync(statsPath)) {
            return JSON.parse(fs.readFileSync(statsPath, 'utf8'));
        }
    } catch (error) {
        console.error('Error loading stats:', error);
    }
    return {};
}

function saveStats(stats) {
    try {
        fs.writeFileSync(statsPath, JSON.stringify(stats, null, 2));
    } catch (error) {
        console.error('Error saving stats:', error);
    }
}

function formatUptime(uptime) {
    const seconds = Math.floor(uptime / 1000);
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
}

function formatDuration(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
        return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getTotalSongsInQueues() {
    let total = 0;
    for (const queue of queues.values()) {
        total += queue.songs?.length || 0;
    }
    return total;
}

function getMostActiveGuild(stats) {
    const guilds = stats.guilds || {};
    let maxGuild = { id: 'Ninguno', songs: 0 };
    
    for (const [guildId, guildData] of Object.entries(guilds)) {
        if ((guildData.songsPlayed || 0) > maxGuild.songs) {
            maxGuild = { id: guildId, songs: guildData.songsPlayed };
        }
    }
    
    return maxGuild.id !== 'Ninguno' ? `Guild ${maxGuild.id.slice(0, 8)}...` : 'Ninguno';
}

function getMostUsedCommand(stats) {
    const commands = stats.commands || {};
    const entries = Object.entries(commands);
    if (entries.length === 0) return 'Ninguno';
    
    const [command] = entries.reduce((a, b) => a[1] > b[1] ? a : b);
    return command;
}

function getMostActiveUserInGuild(stats, guildId) {
    const users = stats.users || {};
    let maxUser = { id: 'Ninguno', activity: 0 };
    
    for (const [userId, userData] of Object.entries(users)) {
        const guildActivity = userData.guilds?.[guildId]?.songsRequested || 0;
        if (guildActivity > maxUser.activity) {
            maxUser = { id: userId, activity: guildActivity };
        }
    }
    
    return maxUser.id !== 'Ninguno' ? `<@${maxUser.id}>` : 'Ninguno';
}

function getUserRank(stats, userId) {
    const users = Object.entries(stats.users || {});
    const sorted = users.sort(([,a], [,b]) => (b.songsRequested || 0) - (a.songsRequested || 0));
    const index = sorted.findIndex(([id]) => id === userId);
    return index === -1 ? 'N/A' : index + 1;
}

function getUserRankInGuild(stats, userId, guildId) {
    const users = stats.users || {};
    const guildUsers = Object.entries(users)
        .filter(([, userData]) => userData.guilds?.[guildId])
        .sort(([,a], [,b]) => (b.guilds?.[guildId]?.songsRequested || 0) - (a.guilds?.[guildId]?.songsRequested || 0));
    
    const index = guildUsers.findIndex(([id]) => id === userId);
    return index === -1 ? 'N/A' : index + 1;
}

function getActivityLevel(userStats) {
    const songs = userStats.songsRequested || 0;
    if (songs >= 1000) return '🔥 Súper Activo';
    if (songs >= 500) return '⭐ Muy Activo';
    if (songs >= 100) return '✨ Activo';
    if (songs >= 10) return '🌟 Casual';
    return '👶 Novato';
}

function getDaysSinceStart() {
    const stats = getStats();
    const startDate = stats.global?.startDate ? new Date(stats.global.startDate) : new Date();
    const now = new Date();
    return Math.max(1, Math.floor((now - startDate) / (1000 * 60 * 60 * 24)));
}

function getMostPopularHour(popularTimes) {
    const entries = Object.entries(popularTimes);
    if (entries.length === 0) return 'N/A';
    
    const [hour] = entries.reduce((a, b) => a[1] > b[1] ? a : b);
    return `${hour}:00`;
}

async function formatTopUsers(client, topUsers) {
    const formatted = [];
    for (let i = 0; i < Math.min(5, topUsers.length); i++) {
        const user = topUsers[i];
        try {
            const discordUser = await client.users.fetch(user.userId);
            const medal = ['🥇', '🥈', '🥉', '🏅', '🏅'][i];
            formatted.push(`${medal} ${discordUser.tag.split('#')[0]} (${user.songs})`);
        } catch {
            formatted.push(`${i + 1}. Usuario Desconocido (${user.songs})`);
        }
    }
    return formatted.length > 0 ? formatted.join('\n') : 'Sin datos';
}

async function formatTopGuilds(client, topGuilds) {
    const formatted = [];
    for (let i = 0; i < Math.min(5, topGuilds.length); i++) {
        const guildData = topGuilds[i];
        try {
            const guild = await client.guilds.fetch(guildData.guildId);
            const medal = ['🥇', '🥈', '🥉', '🏅', '🏅'][i];
            formatted.push(`${medal} ${guild.name} (${guildData.songs})`);
        } catch {
            formatted.push(`${i + 1}. Servidor Desconocido (${guildData.songs})`);
        }
    }
    return formatted.length > 0 ? formatted.join('\n') : 'Sin datos';
}

// Función para actualizar estadísticas (llamar desde otros comandos)
function updateStats(type, data) {
    const stats = getStats();
    
    switch (type) {
        case 'songPlayed':
            if (!stats.global) stats.global = {};
            if (!stats.guilds) stats.guilds = {};
            if (!stats.users) stats.users = {};
            if (!stats.music) stats.music = {};
            
            // Global
            stats.global.songsPlayed = (stats.global.songsPlayed || 0) + 1;
            if (!stats.global.startDate) stats.global.startDate = new Date().toISOString();
            
            // Guild
            if (!stats.guilds[data.guildId]) stats.guilds[data.guildId] = {};
            stats.guilds[data.guildId].songsPlayed = (stats.guilds[data.guildId].songsPlayed || 0) + 1;
            
            // User
            if (!stats.users[data.userId]) stats.users[data.userId] = {};
            stats.users[data.userId].songsRequested = (stats.users[data.userId].songsRequested || 0) + 1;
            stats.users[data.userId].lastSeen = new Date().toISOString();
            
            // Music
            stats.music.totalSongs = (stats.music.totalSongs || 0) + 1;
            stats.music.totalPlaytime = (stats.music.totalPlaytime || 0) + (data.duration || 0);
            
            break;
            
        case 'commandUsed':
            if (!stats.global) stats.global = {};
            if (!stats.commands) stats.commands = {};
            if (!stats.users) stats.users = {};
            if (!stats.guilds) stats.guilds = {};
            
            // Global
            stats.global.commandsUsed = (stats.global.commandsUsed || 0) + 1;
            
            // Command
            stats.commands[data.command] = (stats.commands[data.command] || 0) + 1;
            
            // User
            if (!stats.users[data.userId]) stats.users[data.userId] = {};
            stats.users[data.userId].commandsUsed = (stats.users[data.userId].commandsUsed || 0) + 1;
            stats.users[data.userId].lastSeen = new Date().toISOString();
            
            // Guild
            if (!stats.guilds[data.guildId]) stats.guilds[data.guildId] = {};
            stats.guilds[data.guildId].commandsUsed = (stats.guilds[data.guildId].commandsUsed || 0) + 1;
            
            break;
    }
    
    saveStats(stats);
}

module.exports.updateStats = updateStats;