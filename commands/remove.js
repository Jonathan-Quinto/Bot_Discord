const { queues } = require('../musicPlayer');

module.exports = {
    name: 'remove',
    description: 'Remueve una canción de la cola por posición',
    async execute(message, args) {
        const queue = queues.get(message.guild.id);
        
        if (!queue || queue.songs.length <= 1) {
            return message.reply({
                embeds: [{
                    title: '❌ Cola Vacía',
                    description: 'No hay canciones en la cola para remover',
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

        const position = parseInt(args[0]);
        if (!position || position < 2 || position > queue.songs.length) {
            return message.reply({
                embeds: [{
                    title: '❌ Posición Inválida',
                    description: `Especifica una posición entre 2 y ${queue.songs.length}`,
                    color: 0xED4245
                }]
            });
        }

        const removedSong = queue.songs.splice(position - 1, 1)[0];
        
        await message.reply({
            embeds: [{
                title: '🗑️ Canción Removida',
                description: `**${removedSong.title}**\nPosición: ${position}`,
                color: 0x5865F2
            }]
        });
    }
};
