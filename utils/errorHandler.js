const fs = require('fs');
const path = require('path');

class ErrorHandler {
    constructor() {
        this.errorLog = path.join(__dirname, '..', 'error.log');
        this.setupGlobalHandlers();
    }

    setupGlobalHandlers() {
        // Manejo de promesas rechazadas
        process.on('unhandledRejection', (reason, promise) => {
            const error = {
                type: 'UnhandledRejection',
                reason: reason?.message || reason,
                stack: reason?.stack,
                timestamp: new Date().toISOString()
            };
            
            this.logError(error);
            
            // No crashear el bot por errores de conexión comunes
            if (this.isNetworkError(reason)) {
                console.warn('⚠️ Error de red detectado, continuando...');
                return;
            }
            
            console.error('❌ Unhandled Rejection:', reason);
        });

        // Manejo de excepciones no capturadas
        process.on('uncaughtException', (error) => {
            const errorData = {
                type: 'UncaughtException',
                message: error.message,
                stack: error.stack,
                timestamp: new Date().toISOString()
            };
            
            this.logError(errorData);
            
            // Solo crashear en errores críticos
            if (this.isCriticalError(error)) {
                console.error('❌ Critical error detected, shutting down:', error);
                process.exit(1);
            }
            
            console.error('❌ Uncaught Exception (recovered):', error);
        });
    }

    isNetworkError(error) {
        if (!error) return false;
        
        const networkCodes = [
            'ECONNRESET', 'ENOTFOUND', 'ECONNREFUSED', 
            'ETIMEDOUT', 'EHOSTUNREACH', 'EPIPE'
        ];
        
        return networkCodes.includes(error.code) || 
               error.message?.includes('socket') ||
               error.message?.includes('network') ||
               error.message?.includes('timeout');
    }

    isCriticalError(error) {
        const criticalMessages = [
            'EACCES', 'EMFILE', 'ENOMEM', 'ENOSPC'
        ];
        
        return criticalMessages.some(msg => 
            error.code === msg || error.message?.includes(msg)
        );
    }

    logError(error) {
        try {
            const logEntry = `[${error.timestamp}] ${error.type}: ${error.reason || error.message}\n${error.stack || ''}\n\n`;
            fs.appendFileSync(this.errorLog, logEntry);
        } catch (logError) {
            console.error('Failed to write error log:', logError);
        }
    }

    async handleCommandError(interaction, error, commandName) {
        console.error(`❌ Error en comando ${commandName}:`, error);
        
        const errorData = {
            type: 'CommandError',
            command: commandName,
            user: interaction.user?.tag || 'Unknown',
            guild: interaction.guild?.name || 'DM',
            message: error.message,
            stack: error.stack,
            timestamp: new Date().toISOString()
        };
        
        this.logError(errorData);

        const errorEmbed = {
            title: '⚠️ Error de Comando',
            color: 0xED4245,
            timestamp: new Date().toISOString()
        };

        // Errores específicos con mensajes personalizados
        if (error.message.includes('Missing Permissions')) {
            errorEmbed.description = 'No tengo los permisos necesarios para ejecutar este comando.';
            errorEmbed.fields = [{
                name: 'Permisos requeridos',
                value: 'Conectar, Hablar, Enviar Mensajes, Embeds'
            }];
        } else if (error.message.includes('channel')) {
            errorEmbed.description = 'Debes estar en un canal de voz para usar comandos de música.';
        } else if (error.message.includes('queue') || error.message.includes('music')) {
            errorEmbed.description = 'Error en el sistema de música. Intenta de nuevo.';
        } else if (error.message.includes('API')) {
            errorEmbed.description = 'Error de conexión con servicios externos. Intenta más tarde.';
        } else {
            errorEmbed.description = 'Ocurrió un error inesperado. El equipo ha sido notificado.';
            errorEmbed.fields = [{
                name: 'ID de Error',
                value: `\`${Date.now().toString(36)}\``,
                inline: true
            }];
        }

        try {
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ embeds: [errorEmbed] });
            } else {
                await interaction.reply({ 
                    embeds: [errorEmbed], 
                    ephemeral: true 
                });
            }
        } catch (replyError) {
            console.error('❌ Error enviando mensaje de error:', replyError);
        }
    }

    async handleMusicError(guild, queue, error, context = 'music') {
        console.error(`❌ Error de música en ${guild.name}:`, error);
        
        const errorData = {
            type: 'MusicError',
            guild: guild.name,
            context: context,
            message: error.message,
            stack: error.stack,
            timestamp: new Date().toISOString()
        };
        
        this.logError(errorData);

        if (!queue?.textChannel) return;

        let errorMessage = 'Error desconocido en el reproductor';
        let suggestion = 'Intenta de nuevo más tarde';

        // Categorizar errores de música
        if (error.message.includes('video')) {
            errorMessage = 'Video no disponible o privado';
            suggestion = 'Intenta con otra canción';
        } else if (error.message.includes('stream') || error.message.includes('ffmpeg')) {
            errorMessage = 'Error de transmisión de audio';
            suggestion = 'Saltando a la siguiente canción...';
        } else if (error.message.includes('permission')) {
            errorMessage = 'Sin permisos para el canal de voz';
            suggestion = 'Verifica mis permisos';
        } else if (error.message.includes('connection')) {
            errorMessage = 'Error de conexión al canal de voz';
            suggestion = 'Reintentando conexión...';
        }

        try {
            await queue.textChannel.send({
                embeds: [{
                    title: '⚠️ Error de Música',
                    description: `**Error:** ${errorMessage}\n**Sugerencia:** ${suggestion}`,
                    color: 0xED4245,
                    footer: {
                        text: `Error ID: ${Date.now().toString(36)}`
                    }
                }]
            });
        } catch (sendError) {
            console.error('❌ Error enviando notificación de error:', sendError);
        }
    }

    getErrorStats() {
        try {
            if (!fs.existsSync(this.errorLog)) {
                return { totalErrors: 0, recentErrors: [] };
            }

            const logContent = fs.readFileSync(this.errorLog, 'utf8');
            const errors = logContent.split('\n\n').filter(Boolean);
            
            const recentErrors = errors
                .slice(-10)
                .map(errorEntry => {
                    const lines = errorEntry.split('\n');
                    const timestampMatch = lines[0].match(/\[(.*?)\]/);
                    const typeMatch = lines[0].match(/\] (.*?):/);
                    
                    return {
                        timestamp: timestampMatch?.[1] || 'Unknown',
                        type: typeMatch?.[1] || 'Unknown',
                        preview: lines[0].slice(0, 100)
                    };
                });

            return {
                totalErrors: errors.length,
                recentErrors: recentErrors
            };
        } catch (error) {
            console.error('Error reading error stats:', error);
            return { totalErrors: 0, recentErrors: [] };
        }
    }
}

module.exports = ErrorHandler;