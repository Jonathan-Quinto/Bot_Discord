const { getVoiceConnection } = require('@discordjs/voice');
const { queues, clearInactivityTimeout, cleanupGuild } = require('../musicPlayer');

module.exports = {
    name: 'stop',
    description: 'Detiene la música y limpia la cola',
    async execute(message) {
        const queue = queues.get(message.guild.id);
        
        if (!queue) {
            return message.reply({
                embeds: [{
                    title: '❌ Sin Música',
                    description: 'No hay música reproduciéndose actualmente',
                    color: 0xED4245
                }]
            });
        }

        // Verificar si el usuario está en el mismo canal
        const userChannel = message.member.voice.channel;
        if (!userChannel || userChannel.id !== queue.voiceChannel.id) {
            return message.reply({
                embeds: [{
                    title: '🔊 Canal Incorrecto',
                    description: 'Debes estar en el mismo canal de voz que el bot',
                    color: 0xED4245
                }]
            });
        }

        clearInactivityTimeout(message.guild.id);
        
        const songsCount = queue.songs.length;
        cleanupGuild(message.guild.id);
        
        await message.reply({
            embeds: [{
                title: '🛑 Música Detenida',
                description: `Cola limpiada (${songsCount} canciones removidas)`,
                color: 0x5865F2
            }]
        });
    }
};
