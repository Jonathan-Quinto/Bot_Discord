require('dotenv').config();
const { Client, GatewayIntentBits, Collection, ActivityType } = require('discord.js');
const fs = require('fs');
const path = require('path');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildVoiceStates, // ✅ Crucial para música
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ],
    allowedMentions: {
        parse: ['users', 'roles'],
        repliedUser: false
    }
});

client.commands = new Collection();

// ─── Validación de Variables de Entorno ───
if (!process.env.DISCORD_TOKEN) {
    console.error('❌ DISCORD_TOKEN no está definido en el archivo .env');
    process.exit(1);
}

if (!process.env.OPENROUTER_API_KEY) {
    console.warn('⚠️ OPENROUTER_API_KEY no está definido - Comando IA deshabilitado');
}

// ─── Cargar Comandos ───
const commandsPath = path.join(__dirname, 'commands');

// Verificar que la carpeta commands existe
if (!fs.existsSync(commandsPath)) {
    console.error('❌ La carpeta "commands" no existe');
    process.exit(1);
}

const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    try {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);
        
        // Verificar estructura del comando
        if ('name' in command && 'execute' in command) {
            client.commands.set(command.name, command);
            console.log(`✅ Comando cargado: ${command.name}`);
        } else if ('data' in command && 'execute' in command) {
            // Para comandos slash
            client.commands.set(command.data.name, command);
            console.log(`✅ Comando slash cargado: ${command.data.name}`);
        } else {
            console.warn(`⚠️ Comando en ${file} no tiene estructura válida`);
        }
    } catch (error) {
        console.error(`❌ Error cargando comando ${file}:`, error);
    }
}

// ─── Eventos del Cliente ───
client.once('ready', () => {
    console.log(`✅ Bot conectado como ${client.user.tag}`);
    console.log(`🎵 Comandos cargados: ${client.commands.size}`);
    console.log(`🔗 Invitado a ${client.guilds.cache.size} servidores`);
    
    // Establecer estado del bot (ActivityType corregido)
    client.user.setActivity('🎵 Música | !help', { type: ActivityType.Playing });
});

client.on('error', (error) => {
    console.error('❌ Error del cliente Discord:', error);
});

client.on('warn', (warning) => {
    console.warn('⚠️ Advertencia del cliente Discord:', warning);
});

// ─── Manejo de Estados de Voz (Para debugging) ───
client.on('voiceStateUpdate', (oldState, newState) => {
    const member = newState.member;
    
    // Bot se une/sale de canal de voz
    if (member.id === client.user.id) {
        if (oldState.channelId && !newState.channelId) {
            console.log(`🔊 Bot salió del canal de voz: ${oldState.channel.name}`);
        } else if (!oldState.channelId && newState.channelId) {
            console.log(`🔊 Bot se unió al canal de voz: ${newState.channel.name}`);
        }
    }
});

// ─── Bienvenida Automática ───
client.on('guildMemberAdd', async (member) => {
    try {
        const canal = member.guild.systemChannel;
        const rolAuto = member.guild.roles.cache.find(r => r.name === "Miembro");
        
        if (rolAuto) {
            await member.roles.add(rolAuto);
            console.log(`👤 Rol agregado a ${member.user.tag} en ${member.guild.name}`);
        }
        
        if (canal) {
            await canal.send({
                embeds: [{
                    title: '🎉 ¡Nuevo Miembro!',
                    description: `¡Bienvenido/a <@${member.id}> a **${member.guild.name}**!\n\nUsa \`!help\` para ver los comandos disponibles.`,
                    color: 0x3BA55C,
                    thumbnail: { url: member.user.displayAvatarURL() },
                    timestamp: new Date().toISOString()
                }]
            });
        }
    } catch (error) {
        console.error('❌ Error en bienvenida automática:', error);
    }
});

// ─── Manejo de Comandos ───
client.on('messageCreate', async (message) => {
    // Ignorar bots y mensajes sin prefijo
    if (message.author.bot || !message.content.startsWith('!')) return;

    const args = message.content.slice(1).trim().split(/ +/);
    const commandName = args.shift().toLowerCase();

    // Buscar comando (incluyendo aliases)
    const command = client.commands.get(commandName) || 
                   client.commands.find(cmd => cmd.aliases && cmd.aliases.includes(commandName));

    if (!command) return;

    try {
        console.log(`🔧 Ejecutando comando: ${commandName} | Usuario: ${message.author.tag} | Servidor: ${message.guild?.name || 'DM'}`);
        
        // Verificar si el comando requiere estar en un servidor
        if (!message.guild && command.guildOnly) {
            return message.reply('❌ Este comando solo puede ser usado en servidores.');
        }
        
        await command.execute(message, args);
    } catch (error) {
        console.error(`❌ Error ejecutando comando ${commandName}:`, error);
        
        // Mensaje de error mejorado
        const errorEmbed = {
            title: '⚠️ Error de Comando',
            description: `Ocurrió un error al ejecutar el comando \`${commandName}\``,
            color: 0xED4245,
            fields: [
                {
                    name: 'Posibles soluciones:',
                    value: '• Verifica la sintaxis del comando\n• Asegúrate de estar en un canal de voz (para comandos de música)\n• Verifica que el bot tenga permisos necesarios'
                }
            ],
            footer: {
                text: 'Si el problema persiste, contacta al administrador'
            }
        };

        try {
            await message.reply({ embeds: [errorEmbed] });
        } catch (replyError) {
            console.error('❌ Error enviando mensaje de error:', replyError);
        }
    }
});

// ─── Manejo de Interacciones (Para comandos slash) ───
client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);

    if (!command) {
        console.error(`❌ Comando slash no encontrado: ${interaction.commandName}`);
        return;
    }

    try {
        console.log(`🔧 Ejecutando comando slash: ${interaction.commandName} | Usuario: ${interaction.user.tag} | Servidor: ${interaction.guild?.name || 'DM'}`);
        await command.execute(interaction);
    } catch (error) {
        console.error(`❌ Error ejecutando comando slash ${interaction.commandName}:`, error);
        
        const errorMessage = {
            embeds: [{
                title: '⚠️ Error de Comando',
                description: `Ocurrió un error al ejecutar el comando \`/${interaction.commandName}\``,
                color: 0xED4245
            }],
            ephemeral: true
        };

        try {
            if (interaction.replied || interaction.deferred) {
                await interaction.editReply(errorMessage);
            } else {
                await interaction.reply(errorMessage);
            }
        } catch (replyError) {
            console.error('❌ Error enviando respuesta de error:', replyError);
        }
    }
});

// ─── Manejo de Desconexión ───
client.on('disconnect', () => {
    console.log('🔌 Bot desconectado');
});

client.on('reconnecting', () => {
    console.log('🔄 Bot reconectando...');
});

// ─── Limpieza al cerrar el proceso ───
process.on('SIGINT', async () => {
    console.log('🛑 Cerrando bot...');
    
    // Limpiar conexiones de voz
    const { cleanupGuild } = require('./musicPlayer');
    for (const [guildId] of client.guilds.cache) {
        cleanupGuild(guildId);
    }
    
    client.destroy();
    process.exit(0);
});

// ─── Manejo de Errores No Capturados ───
process.on('unhandledRejection', (error) => {
    console.error('❌ Unhandled Promise Rejection:', error);
    
    // No cerrar el proceso, solo loggear
    if (error.code === 'ECONNRESET' || error.code === 'ENOTFOUND') {
        console.log('🔄 Error de conexión, el bot continuará funcionando...');
    }
});

process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    
    // Solo cerrar si es un error crítico
    if (error.code !== 'ECONNRESET' && error.code !== 'ENOTFOUND') {
        process.exit(1);
    }
});

// ─── Inicio del Bot ───
console.log('🚀 Iniciando bot...');
client.login(process.env.DISCORD_TOKEN);