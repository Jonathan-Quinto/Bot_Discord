const { getVoiceConnection } = require('@discordjs/voice');
const { queues, clearInactivityTimeout } = require('../musicPlayer');

module.exports = {
    name: 'skip',
    description: 'Salta la canción actual',
    async execute(message) {
        const queue = queues.get(message.guild.id);
        
        if (!queue || !queue.playing) {
            return message.reply({
                embeds: [{
                    title: '❌ Sin Música',
                    description: 'No hay música reproduciéndose actualmente',
                    color: 0xED4245
                }]
            });
        }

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
        
        const connection = getVoiceConnection(message.guild.id);
        if (connection?.state?.subscription?.player) {
            const currentSong = queue.songs[0];
            connection.state.subscription.player.stop();
            
            await message.reply({
                embeds: [{
                    title: '⏭️ Canción Saltada',
                    description: currentSong ? `**${currentSong.title}**` : 'Canción actual',
                    color: 0x5865F2
                }]
            });
        }
    }
};