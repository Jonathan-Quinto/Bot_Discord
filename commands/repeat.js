const { queues } = require('../musicPlayer');

module.exports = {
    name: 'repeat',
    aliases: ['loop'],
    description: 'Activa/desactiva la repetición de la canción actual',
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

        queue.repeat = !queue.repeat;
        
        await message.reply({
            embeds: [{
                title: queue.repeat ? '🔁 Repetición Activada' : '❌ Repetición Desactivada',
                description: queue.repeat 
                    ? 'La canción actual se repetirá'
                    : 'La cola continuará normalmente',
                color: queue.repeat ? 0x3BA55C : 0x5865F2
            }]
        });
    }
};