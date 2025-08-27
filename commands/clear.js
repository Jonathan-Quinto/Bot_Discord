const { queues } = require('../musicPlayer');

module.exports = {
    name: 'clear',
    description: 'Limpia la cola sin detener la canción actual',
    async execute(message) {
        const queue = queues.get(message.guild.id);
        
        if (!queue || queue.songs.length <= 1) {
            return message.reply({
                embeds: [{
                    title: '❌ Cola Vacía',
                    description: 'No hay canciones en la cola para limpiar',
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

        const clearedCount = queue.songs.length - 1;
        queue.songs = queue.songs.slice(0, 1); // Mantener solo la canción actual
        
        await message.reply({
            embeds: [{
                title: '🧹 Cola Limpiada',
                description: `Se removieron ${clearedCount} canciones de la cola`,
                color: 0x5865F2
            }]
        });
    }
};