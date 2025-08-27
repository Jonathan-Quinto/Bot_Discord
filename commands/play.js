const { SlashCommandBuilder } = require('discord.js');
const { queues, playMusic } = require('../musicPlayer');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('play')
        .setDescription('Reproduce música desde YouTube')
        .addStringOption(option =>
            option.setName('song')
                .setDescription('Nombre de la canción o URL de YouTube')
                .setRequired(true)
        ),

    async execute(interaction) {
        await interaction.deferReply();
        
        const voiceChannel = interaction.member.voice.channel;
        if (!voiceChannel) {
            return interaction.editReply({
                embeds: [{
                    title: '❌ Error',
                    description: 'Debes estar en un canal de voz para usar este comando.',
                    color: 0xED4245
                }]
            });
        }

        const permissions = voiceChannel.permissionsFor(interaction.guild.members.me);
        if (!permissions.has('Connect') || !permissions.has('Speak')) {
            return interaction.editReply({
                embeds: [{
                    title: '❌ Sin Permisos',
                    description: 'No tengo permisos para conectarme o hablar en este canal de voz.',
                    color: 0xED4245
                }]
            });
        }

        const songQuery = interaction.options.getString('song');
        let queue = queues.get(interaction.guild.id);

        if (!queue) {
            queue = {
                textChannel: interaction.channel,
                voiceChannel: voiceChannel,
                songs: [],
                volume: 0.5,
                playing: false,
                repeat: false
            };
            queues.set(interaction.guild.id, queue);
        }

        const song = {
            url: songQuery,
            requester: interaction.user.tag,
            voiceChannel: voiceChannel,
            textChannel: interaction.channel
        };

        await interaction.editReply({
            embeds: [{
                title: '🔍 Buscando...',
                description: `Procesando: **${songQuery}**`,
                color: 0xFEE75C
            }]
        });

        queue.songs.push(song);

        if (!queue.playing) {
            try {
                await playMusic(interaction.guild, queue);
            } catch (error) {
                console.error('[Play Command] Error:', error);
                queue.songs.pop();
                
                await interaction.editReply({
                    embeds: [{
                        title: '❌ Error',
                        description: `No se pudo reproducir la canción: ${error.message}`,
                        color: 0xED4245
                    }]
                });
            }
        } else {
            await interaction.editReply({
                embeds: [{
                    title: '✅ Agregado a la Cola',
                    description: `**${songQuery}**\nPosición en cola: ${queue.songs.length}`,
                    color: 0x3BA55C
                }]
            });
        }
    }
};