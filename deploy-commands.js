require('dotenv').config();
const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');

// Validar token
if (!process.env.DISCORD_TOKEN || !process.env.CLIENT_ID) {
    console.error('❌ DISCORD_TOKEN y CLIENT_ID son requeridos en .env');
    console.log('Añade a tu .env:\nCLIENT_ID=tu_bot_client_id');
    process.exit(1);
}

const commands = [];
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

// Cargar comandos con data (slash commands)
for (const file of commandFiles) {
    try {
        const command = require(path.join(commandsPath, file));
        if (command.data) {
            commands.push(command.data.toJSON());
            console.log(`✅ Comando slash cargado: ${command.data.name}`);
        }
    } catch (error) {
        console.error(`❌ Error cargando ${file}:`, error);
    }
}

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async () => {
    try {
        console.log(`🚀 Registrando ${commands.length} comandos slash...`);

        // Registrar comandos globalmente
        const data = await rest.put(
            Routes.applicationCommands(process.env.CLIENT_ID),
            { body: commands }
        );

        console.log(`✅ ${data.length} comandos slash registrados exitosamente!`);
        
        // Mostrar comandos registrados
        data.forEach(cmd => {
            console.log(`   - /${cmd.name}: ${cmd.description}`);
        });

    } catch (error) {
        console.error('❌ Error registrando comandos:', error);
        
        if (error.code === 50001) {
            console.log('💡 Asegúrate de que el bot esté invitado al servidor con permisos de slash commands');
        }
    }
})();