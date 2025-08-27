const { queues } = require('../musicPlayer');

module.exports = {
    name: 'lyrics',
    aliases: ['letra'],
    description: 'Busca la letra de una canción',
    async execute(message, args) {
        let songTitle;
        
        // Si no se proporciona título, usar la canción actual
        if (!args.length) {
            const queue = queues.get(message.guild.id);
            if (!queue || !queue.songs.length) {
                return message.reply({
                    embeds: [{
                        title: '❌ Sin Canción',
                        description: 'No hay música reproduciéndose o especifica el título de la canción\n**Uso:** `!lyrics [título de canción]`',
                        color: 0xED4245
                    }]
                });
            }
            songTitle = queue.songs[0].title;
        } else {
            songTitle = args.join(' ');
        }

        if (songTitle.length > 100) {
            return message.reply({
                embeds: [{
                    title: '❌ Título Muy Largo',
                    description: 'El título de la canción debe tener menos de 100 caracteres',
                    color: 0xED4245
                }]
            });
        }

        await message.channel.sendTyping();

        try {
            // Simular búsqueda de letras (puedes integrar con APIs como Genius, Musixmatch)
            const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(songTitle + ' lyrics')}`;
            
            const embed = {
                title: '🎤 Búsqueda de Letras',
                description: `**Canción:** ${songTitle}\n\n⚠️ **Nota:** Este bot no puede mostrar letras completas por derechos de autor.\n\n🔍 **Búsqueda sugerida:**\n[Buscar en Google](${searchUrl})\n[Buscar en Genius](https://genius.com/search?q=${encodeURIComponent(songTitle)})\n[Buscar en AZLyrics](https://search.azlyrics.com/search.php?q=${encodeURIComponent(songTitle)})`,
                color: 0x5865F2,
                footer: {
                    text: 'Las letras están protegidas por derechos de autor'
                }
            };

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('❌ Error en comando lyrics:', error);
            await message.reply({
                embeds: [{
                    title: '❌ Error',
                    description: 'No se pudo procesar la búsqueda de letras',
                    color: 0xED4245
                }]
            });
        }
    }
};