const { consultarIA } = require('../utils/iaHelper');
const { guardarHistorial } = require('../utils/historial');

module.exports = {
    name: 'ia',
    description: 'Pregunta a la inteligencia artificial',
    async execute(message, args) {
        const pregunta = args.join(' ');
        
        if (!pregunta) {
            return message.reply({
                embeds: [{
                    title: '❌ Pregunta Vacía',
                    description: 'Debes hacer una pregunta\n**Ejemplo:** `!ia ¿Cómo funciona Discord?`',
                    color: 0xED4245
                }]
            });
        }

        if (pregunta.length > 500) {
            return message.reply({
                embeds: [{
                    title: '❌ Pregunta Muy Larga',
                    description: 'La pregunta debe tener menos de 500 caracteres',
                    color: 0xED4245
                }]
            });
        }

        // Mensaje de "escribiendo..."
        await message.channel.sendTyping();

        try {
            const respuesta = await consultarIA(pregunta);
            
            // Guardar en historial
            guardarHistorial(message.author.tag, pregunta, respuesta);

            // Dividir respuesta si es muy larga
            const maxLength = 1900;
            if (respuesta.length > maxLength) {
                const chunks = respuesta.match(/.{1,1900}/g) || [respuesta];
                
                for (let i = 0; i < chunks.length && i < 3; i++) { // Máximo 3 chunks
                    const embed = {
                        title: i === 0 ? '🤖 Respuesta de IA' : `🤖 Respuesta (${i + 1}/${chunks.length})`,
                        description: chunks[i],
                        color: 0x5865F2
                    };
                    
                    if (i === 0) {
                        embed.footer = { text: `Pregunta de: ${message.author.tag}` };
                    }
                    
                    await message.reply({ embeds: [embed] });
                }
            } else {
                await message.reply({
                    embeds: [{
                        title: '🤖 Respuesta de IA',
                        description: respuesta,
                        color: 0x5865F2,
                        footer: { text: `Pregunta de: ${message.author.tag}` }
                    }]
                });
            }

        } catch (error) {
            console.error('❌ Error en comando IA:', error);
            
            let errorMessage = '⚠️ Error técnico. Intenta más tarde.';
            
            if (error.message.includes('API Key')) {
                errorMessage = '❌ Servicio de IA no configurado';
            } else if (error.message.includes('quota')) {
                errorMessage = '⚠️ Límite de uso alcanzado. Intenta más tarde.';
            }
            
            await message.reply({
                embeds: [{
                    title: '❌ Error de IA',
                    description: errorMessage,
                    color: 0xED4245
                }]
            });
        }
    }
};