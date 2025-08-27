const { getVoiceConnection, AudioPlayerStatus } = require('@discordjs/voice');
const { queues } = require('../musicPlayer');

module.exports = {
    name: 'pause',
    description: 'Pausa o reanuda la música',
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

        // Verificar canal de voz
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

        const connection = getVoiceConnection(message.guild.id);
        const player = connection?.state?.subscription?.player;
        
        if (!player) {
            return message.reply({
                embeds: [{
                    title: '❌ Error',
                    description: 'No se pudo acceder al reproductor',
                    color: 0xED4245
                }]
            });
        }

        const currentStatus = player.state.status;
        
        if (currentStatus === AudioPlayerStatus.Playing) {
            player.pause();
            await message.reply({
                embeds: [{
                    title: '⏸️ Música Pausada',
                    description: 'Usa `!pause` nuevamente para reanudar',
                    color: 0xFEE75C
                }]
            });
        } else if (currentStatus === AudioPlayerStatus.Paused) {
            player.unpause();
            await message.reply({
                embeds: [{
                    title: '▶️ Música Reanudada',
                    description: 'Continuando reproducción...',
                    color: 0x3BA55C
                }]
            });
        } else {
            await message.reply({
                embeds: [{
                    title: '❌ Estado Inválido',
                    description: 'La música no está en un estado pausable',
                    color: 0xED4245
                }]
            });
        }
    }
};