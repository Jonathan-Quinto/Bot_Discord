// Middleware para rastrear estadísticas automáticamente
const { updateStats } = require('../commands/stats');

// Interceptar eventos de música en musicPlayer.js
function trackMusicEvent(eventType, data) {
    switch (eventType) {
        case 'songStarted':
            updateStats('songPlayed', {
                guildId: data.guildId,
                userId: data.userId,
                duration: data.duration,
                title: data.title,
                artist: data.artist
            });
            break;
        case 'commandUsed':
            updateStats('commandUsed', {
                guildId: data.guildId,
                userId: data.userId,
                command: data.command
            });
            break;
    }
}

// Función para agregar al index.js
function setupStatsTracking(client) {
    // Interceptar comandos
    const originalMessageCreate = client.listeners('messageCreate')[0];
    
    client.removeAllListeners('messageCreate');
    client.on('messageCreate', async (message) => {
        // Rastrear comando si es válido
        if (message.author.bot || !message.content.startsWith('!')) {
            return originalMessageCreate(message);
        }

        const commandName = message.content.slice(1).trim().split(/ +/)[0].toLowerCase();
        
        // Rastrear uso de comando
        trackMusicEvent('commandUsed', {
            guildId: message.guild?.id,
            userId: message.author.id,
            command: commandName
        });

        return originalMessageCreate(message);
    });
}

module.exports = {
    trackMusicEvent,
    setupStatsTracking
};