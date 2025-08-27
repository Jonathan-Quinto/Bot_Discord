const fs = require('fs');
const path = require('path');

module.exports = {
    name: 'historial',
    aliases: ['history'],
    description: 'Muestra el historial de preguntas a la IA',
    async execute(message, args) {
        const historialPath = path.join(__dirname, '..', 'utils', 'historial.json');
        
        if (!fs.existsSync(historialPath)) {
            return message.reply({
                embeds: [{
                    title: '📝 Historial Vacío',
                    description: 'No hay historial de preguntas a la IA aún',
                    color: 0xED4245
                }]
            });
        }

        try {
            const historial = JSON.parse(fs.readFileSync(historialPath));
            
            if (!historial.length) {
                return message.reply({
                    embeds: [{
                        title: '📝 Historial Vacío',
                        description: 'No hay historial de preguntas a la IA aún',
                        color: 0xED4245
                    }]
                });
            }

            // Filtrar por usuario si se especifica
            const usuario = args[0];
            let historialFiltrado = historial;
            
            if (usuario) {
                historialFiltrado = historial.filter(entry => 
                    entry.usuario.toLowerCase().includes(usuario.toLowerCase())
                );
                
                if (!historialFiltrado.length) {
                    return message.reply({
                        embeds: [{
                            title: '❌ Usuario No Encontrado',
                            description: `No se encontraron preguntas del usuario: ${usuario}`,
                            color: 0xED4245
                        }]
                    });
                }
            }

            // Obtener las últimas 5 entradas
            const recientes = historialFiltrado.slice(-5).reverse();
            
            const embed = {
                title: `📝 Historial de IA ${usuario ? `- ${usuario}` : ''}`,
                description: `Últimas ${recientes.length} consultas:`,
                color: 0x5865F2,
                fields: [],
                footer: {
                    text: `Total: ${historialFiltrado.length} consulta${historialFiltrado.length !== 1 ? 's' : ''}`
                }
            };

            recientes.forEach((entry, index) => {
                const fecha = new Date(entry.fecha).toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                });

                embed.fields.push({
                    name: `${index + 1}. ${entry.usuario} - ${fecha}`,
                    value: `**P:** ${entry.pregunta.slice(0, 100)}${entry.pregunta.length > 100 ? '...' : ''}\n**R:** ${entry.respuesta.slice(0, 150)}${entry.respuesta.length > 150 ? '...' : ''}`,
                    inline: false
                });
            });

            await message.reply({ embeds: [embed] });

        } catch (error) {
            console.error('❌ Error leyendo historial:', error);
            await message.reply({
                embeds: [{
                    title: '❌ Error',
                    description: 'No se pudo leer el historial',
                    color: 0xED4245
                }]
            });
        }
    }
};