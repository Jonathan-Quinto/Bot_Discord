const fetch = require('node-fetch');

const MODELOS = {
    principal: "anthropic/claude-3-haiku",
    reserva: "mistralai/mistral-7b-instruct",
    economico: "meta-llama/llama-3.1-8b-instruct"
};

let modeloActual = MODELOS.principal;
let contadorErrores = 0;

async function consultarIA(pregunta, reintentos = 2) {
    if (!process.env.OPENROUTER_API_KEY) {
        throw new Error('API Key de OpenRouter no configurada');
    }

    try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "https://github.com/tu-usuario/discord-bot",
                "X-Title": "Discord Music Bot"
            },
            body: JSON.stringify({
                model: modeloActual,
                messages: [
                    {
                        role: "system",
                        content: "Eres un asistente útil en un bot de Discord. Responde de manera concisa y amigable. Máximo 1500 caracteres."
                    },
                    {
                        role: "user",
                        content: pregunta
                    }
                ],
                temperature: 0.7,
                max_tokens: 1000,
                top_p: 1,
                frequency_penalty: 0,
                presence_penalty: 0
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `HTTP ${response.status}`);
        }

        const data = await response.json();
        
        if (!data.choices || !data.choices[0] || !data.choices[0].message) {
            throw new Error('Respuesta inválida de la API');
        }

        contadorErrores = 0; // Reset contador en éxito
        return data.choices[0].message.content || "[Sin respuesta]";

    } catch (error) {
        console.error(`❌ Error consultando IA (${modeloActual}):`, error);
        contadorErrores++;

        if (reintentos > 0) {
            // Cambiar modelo si hay muchos errores
            if (contadorErrores >= 3) {
                const modelos = Object.values(MODELOS);
                const currentIndex = modelos.indexOf(modeloActual);
                const nextIndex = (currentIndex + 1) % modelos.length;
                modeloActual = modelos[nextIndex];
                console.log(`🔄 Cambiando a modelo: ${modeloActual}`);
                contadorErrores = 0;
            }

            await new Promise(resolve => setTimeout(resolve, 1000));
            return consultarIA(pregunta, reintentos - 1);
        }

        throw error;
    }
}

function obtenerModeloActual() {
    return modeloActual;
}

function resetearModelo() {
    modeloActual = MODELOS.principal;
    contadorErrores = 0;
}

module.exports = {
    consultarIA,
    obtenerModeloActual,
    resetearModelo
};
