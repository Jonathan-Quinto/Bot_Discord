const { queues } = require('../musicPlayer');

module.exports = {
    name: 'nowplaying',
    aliases: ['np', 'current'],
    description: 'Muestra la canción actual',
    async execute(message) {
        const queue = queues.get(message.guild.id);
        
        if (!queue || !queue.playing || !queue.songs.length) {
            return message.reply({
                embeds: [{
                    title: '❌ Sin Música',
                    description: 'No hay música reproduciéndose actualmente',
                    color: 0xED4245
                }]
            });
        }

        const song = queue.songs[0];
        
        const embed = {
            title: '🎵 Reproduciendo Ahora',
            description: `**${song.title}**`,
            color: 0x3BA55C,
            fields: [
                {
                    name: '👤 Pedido por',
                    value: song.requester,
                    inline: true
                },
                {
                    name: '📋 Posición en Cola',
                    value: `1 de ${queue.songs.length}`,
                    inline: true
                }
            ],
            timestamp: new Date().toISOString()
        };

        if (song.duration) {
            embed.fields.push({
                name: '⏱️ Duración',
                value: formatDuration(song.duration),
                inline: true
            });
        }

        if (song.thumbnail) {
            embed.thumbnail = { url: song.thumbnail };
        }

        if (song.url && (song.url.includes('youtube.com') || song.url.includes('youtu.be'))) {
            embed.url = song.url;
        }

        await message.reply({ embeds: [embed] });
    }
};

function formatDuration(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}
