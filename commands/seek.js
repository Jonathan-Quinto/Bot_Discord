const { queues, playMusic } = require('../musicPlayer');
const { getVoiceConnection } = require('@discordjs/voice');

module.exports = {
    name: 'seek',
    aliases: ['jump'],
    description: 'Salta a un tiempo específico en la canción (formato: mm:ss o segundos)',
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
                    title: '❌ Tiempo Requerido',
                    description: 'Especifica el tiempo al que saltar\n**Ejemplos:**\n`!seek 1:30` (1 minuto 30 segundos)\n`!seek 90` (90 segundos)',
                    color: 0xED4245
                }]
            });
        }

        const timeInput = args[0];
        let seekSeconds;

        // Parsear tiempo (mm:ss o segundos)
        if (timeInput.includes(':')) {
            const parts = timeInput.split(':');
            if (parts.length !== 2) {
                return message.reply({
                    embeds: [{
                        title: '❌ Formato Inválido',
                        description: 'Usa el formato mm:ss (ej: 1:30) o segundos (ej: 90)',
                        color: 0xED4245
                    }]
                });
            }
            
            const minutes = parseInt(parts[0]);
            const seconds = parseInt(parts[1]);
            
            if (isNaN(minutes) || isNaN(seconds) || seconds >= 60) {
                return message.reply({
                    embeds: [{
                        title: '❌ Tiempo Inválido',
                        description: 'Los segundos deben ser menores a 60',
                        color: 0xED4245
                    }]
                });
            }
            
            seekSeconds = minutes * 60 + seconds;
        } else {
            seekSeconds = parseInt(timeInput);
            if (isNaN(seekSeconds)) {
                return message.reply({
                    embeds: [{
                        title: '❌ Número Inválido',
                        description: 'Especifica un número válido de segundos',
                        color: 0xED4245
                    }]
                });
            }
        }

        if (seekSeconds < 0) {
            return message.reply({
                embeds: [{
                    title: '❌ Tiempo Inválido',
                    description: 'El tiempo no puede ser negativo',
                    color: 0xED4245
                }]
            });
        }

        const currentSong = queue.songs[0];
        if (currentSong.duration && seekSeconds > currentSong.duration) {
            return message.reply({
                embeds: [{
                    title: '❌ Tiempo Excedido',
                    description: `El tiempo especificado excede la duración de la canción (${formatDuration(currentSong.duration)})`,
                    color: 0xED4245
                }]
            });
        }

        try {
            await message.reply({
                embeds: [{
                    title: '🔍 Saltando...',
                    description: `Saltando a ${formatDuration(seekSeconds)}`,
                    color: 0xFEE75C
                }]
            });

            // Agregar información de seek al objeto de la canción
            currentSong.seekTime = seekSeconds;
            
            // Detener reproductor actual
            const connection = getVoiceConnection(message.guild.id);
            if (connection?.state?.subscription?.player) {
                connection.state.subscription.player.stop();
            }

            // Reiniciar reproducción desde el tiempo especificado
            setTimeout(() => playMusic(message.guild, queue), 1000);

        } catch (error) {
            console.error('[Seek Command] Error:', error);
            await message.reply({
                embeds: [{
                    title: '❌ Error',
                    description: 'No se pudo saltar al tiempo especificado',
                    color: 0xED4245
                }]
            });
        }
    }
};

function formatDuration(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}