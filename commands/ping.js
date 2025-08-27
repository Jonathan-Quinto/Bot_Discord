module.exports = {
    name: 'ping',
    description: 'Muestra la latencia del bot',
    async execute(message) {
        const sent = await message.reply({
            embeds: [{
                title: '🏓 Pong!',
                description: 'Calculando latencia...',
                color: 0xFEE75C
            }]
        });

        const apiLatency = sent.createdTimestamp - message.createdTimestamp;
        const wsLatency = message.client.ws.ping;

        // Determinar color basado en latencia
        let color = 0x3BA55C; // Verde (buena)
        if (apiLatency > 200 || wsLatency > 200) color = 0xFEE75C; // Amarillo (regular)
        if (apiLatency > 500 || wsLatency > 500) color = 0xED4245; // Rojo (mala)

        const embed = {
            title: '🏓 Pong!',
            color: color,
            fields: [
                {
                    name: '📡 Latencia API',
                    value: `${apiLatency}ms`,
                    inline: true
                },
                {
                    name: '🌐 Latencia WebSocket',
                    value: `${wsLatency}ms`,
                    inline: true
                },
                {
                    name: '📊 Estado',
                    value: getStatusText(Math.max(apiLatency, wsLatency)),
                    inline: true
                }
            ],
            timestamp: new Date().toISOString()
        };

        await sent.edit({ embeds: [embed] });
    }
};

function getStatusText(latency) {
    if (latency < 100) return '🟢 Excelente';
    if (latency < 200) return '🟡 Buena';
    if (latency < 500) return '🟠 Regular';
    return '🔴 Lenta';
}