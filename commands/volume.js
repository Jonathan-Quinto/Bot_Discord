const { queues } = require('../musicPlayer');
const { getVoiceConnection } = require('@discordjs/voice');

module.exports = {
    name: 'volume',
    description: 'Ajusta el volumen de la música (1-100)',
    async execute(message, args) {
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

        // Verificar permisos o si es el que pidió la canción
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

        if (!args[0]) {
            return message.reply({
                embeds: [{
                    title: '🔊 Volumen Actual',
                    description: `Volumen: **${Math.round(queue.volume * 100)}%**`,
                    color: 0x5865F2
                }]
            });
        }

        const volume = parseInt(args[0]);
        if (isNaN(volume) || volume < 1 || volume > 100) {
            return message.reply({
                embeds: [{
                    title: '❌ Volumen Inválido',
                    description: 'El volumen debe estar entre 1 y 100',
                    color: 0xED4245
                }]
            });
        }

        const newVolume = volume / 100;
        queue.volume = newVolume;

        // Aplicar volumen al reproductor actual
        const connection = getVoiceConnection(message.guild.id);
        if (connection?.state?.subscription?.player?.state?.resource?.volume) {
            connection.state.subscription.player.state.resource.volume.setVolume(newVolume);
        }

        await message.reply({
            embeds: [{
                title: '🔊 Volumen Ajustado',
                description: `Volumen establecido a **${volume}%**`,
                color: 0x3BA55C
            }]
        });
    }
};