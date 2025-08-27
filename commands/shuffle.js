const { queues } = require('../musicPlayer');

module.exports = {
    name: 'shuffle',
    description: 'Mezcla las canciones en la cola',
    async execute(message) {
        const queue = queues.get(message.guild.id);
        
        if (!queue || queue.songs.length <= 2) {
            return message.reply({
                embeds: [{
                    title: '❌ Cola Insuficiente',
                    description: 'Necesitas al menos 3 canciones para mezclar',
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

        // Mezclar cola (manteniendo la canción actual)
        const currentSong = queue.songs[0];
        const restOfQueue = queue.songs.slice(1);
        
        // Algoritmo Fisher-Yates para mezclar
        for (let i = restOfQueue.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [restOfQueue[i], restOfQueue[j]] = [restOfQueue[j], restOfQueue[i]];
        }
        
        queue.songs = [currentSong, ...restOfQueue];
        
        await message.reply({
            embeds: [{
                title: '🔀 Cola Mezclada',
                description: `Se mezclaron ${restOfQueue.length} canciones`,
                color: 0x3BA55C
            }]
        });
    }
};
