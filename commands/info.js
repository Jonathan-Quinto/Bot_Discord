const { version } = require('discord.js');
const { queues } = require('../musicPlayer');

module.exports = {
    name: 'info',
    aliases: ['about', 'stats'],
    description: 'Muestra información del bot',
    async execute(message) {
        const client = message.client;
        
        // Calcular estadísticas
        const totalGuilds = client.guilds.cache.size;
        const totalUsers = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
        const activeQueues = queues.size;
        const uptime = formatUptime(client.uptime);
        const memoryUsage = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);

        const embed = {
            title: '🤖 Información del Bot',
            color: 0x5865F2,
            thumbnail: {
                url: client.user.displayAvatarURL()
            },
            fields: [
                {
                    name: '📊 Estadísticas',
                    value: `**Servidores:** ${totalGuilds}\n**Usuarios:** ${totalUsers.toLocaleString()}\n**Comandos:** ${client.commands.size}`,
                    inline: true
                },
                {
                    name: '🎵 Música',
                    value: `**Colas Activas:** ${activeQueues}\n**Total Canciones:** ${getTotalSongs()}`,
                    inline: true
                },
                {
                    name: '⚙️ Sistema',
                    value: `**Uptime:** ${uptime}\n**RAM:** ${memoryUsage} MB\n**Node.js:** ${process.version}`,
                    inline: true
                },
                {
                    name: '📚 Tecnologías',
                    value: `**Discord.js:** v${version}\n**@discordjs/voice:** ✅\n**play-dl:** ✅`,
                    inline: true
                },
                {
                    name: '🔗 Enlaces',
                    value: '[Invitar Bot](https://discord.com/oauth2/authorize?client_id=' + client.user.id + '&permissions=2150943808&scope=bot)\n[Soporte](https://discord.gg/ejemplo)',
                    inline: true
                },
                {
                    name: '👨‍💻 Desarrollador',
                    value: 'Bot desarrollado con ❤️\nPara Discord',
                    inline: true
                }
            ],
            footer: {
                text: `Bot ID: ${client.user.id}`,
                icon_url: client.user.displayAvatarURL()
            },
            timestamp: new Date().toISOString()
        };

        await message.reply({ embeds: [embed] });
    }
};

function formatUptime(uptime) {
    const days = Math.floor(uptime / (1000 * 60 * 60 * 24));
    const hours = Math.floor((uptime % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((uptime % (1000 * 60 * 60)) / (1000 * 60));
    
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
}

function getTotalSongs() {
    let total = 0;
    for (const queue of queues.values()) {
        total += queue.songs.length;
    }
    return total;
}