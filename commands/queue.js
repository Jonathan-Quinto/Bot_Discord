const { queues } = require('../musicPlayer');

module.exports = {
    name: 'queue',
    description: 'Muestra la cola de reproducción',
    async execute(message) {
        const queue = queues.get(message.guild.id);
        
        if (!queue || queue.songs.length === 0) {
            return message.reply({
                embeds: [{
                    title: '📋 Cola Vacía',
                    description: 'No hay canciones en la cola\nUsa `!play [búsqueda]` para agregar música',
                    color: 0xED4245
                }]
            });
        }

        const current = queue.songs[0];
        const upcoming = queue.songs.slice(1, 11); // Máximo 10 canciones siguientes

        let description = `**🎵 Reproduciendo:**\n${current.title}\n*Pedido por: ${current.requester}*\n`;
        
        if (upcoming.length > 0) {
            description += `\n**📋 Próximas canciones:**\n`;
            upcoming.forEach((song, index) => {
                description += `${index + 2}. ${song.title}\n   *Pedido por: ${song.requester}*\n`;
            });
        }

        if (queue.songs.length > 11) {
            description += `\n*... y ${queue.songs.length - 11} más*`;
        }

        const embed = {
            title: `🎵 Cola de Reproducción - ${message.guild.name}`,
            description: description,
            color: 0x5865F2,
            footer: {
                text: `Total: ${queue.songs.length} canción${queue.songs.length !== 1 ? 'es' : ''}`
            },
            timestamp: new Date().toISOString()
        };

        await message.reply({ embeds: [embed] });
    }
};