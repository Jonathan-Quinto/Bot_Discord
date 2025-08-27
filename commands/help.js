module.exports = {
    name: 'help',
    description: 'Muestra todos los comandos disponibles',
    async execute(message) {
        const embed = {
            title: '🤖 Comandos Disponibles',
            description: 'Lista completa de comandos del bot',
            color: 0x5865F2,
            fields: [
                {
                    name: '🎵 Música',
                    value: '`!play [búsqueda/URL]` - Reproduce música\n`!skip` - Salta canción actual\n`!stop` - Detiene música y limpia cola\n`!pause` - Pausa/reanuda música\n`!queue` - Muestra cola de reproducción\n`!nowplaying` - Canción actual\n`!volume [1-100]` - Ajusta volumen',
                    inline: true
                },
                {
                    name: '🎛️ Gestión de Cola',
                    value: '`!shuffle` - Mezcla la cola\n`!clear` - Limpia cola\n`!remove [posición]` - Remueve canción\n`!repeat` - Activa/desactiva repetición',
                    inline: true
                },
                {
                    name: '🤖 IA',
                    value: '`!ia [pregunta]` - Pregunta a la IA\n`!historial` - Ver historial de IA',
                    inline: true
                },
                {
                    name: '📋 Información',
                    value: '`!help` - Muestra este mensaje\n`!ping` - Latencia del bot\n`!info` - Información del bot',
                    inline: true
                }
            ],
            footer: {
                text: 'Prefijo: ! | Desarrollado para Discord'
            },
            timestamp: new Date().toISOString()
        };

        await message.reply({ embeds: [embed] });
    }
};
