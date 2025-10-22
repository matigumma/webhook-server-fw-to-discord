require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const DatabaseManager = require('./database/db');
const parserService = require('./services/parserService');
const discordService = require('./services/discordService');

// Inicializar Express
const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || './datos/webhooks.db';

// Inicializar base de datos
const db = new DatabaseManager(DB_PATH);

// Middleware
app.use(cors());
app.use(express.json({ limit: process.env.MAX_PAYLOAD_SIZE || '1mb' }));
app.use(express.static(path.join(__dirname, '../public')));

// Logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Rutas de API
const webhooksRouter = require('./routes/webhooks')(db);
const messagesRouter = require('./routes/messages')(db);
const failedForwardsRouter = require('./routes/failedForwards')(db);

app.use('/api/webhooks', webhooksRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/failed-forwards', failedForwardsRouter);

// Endpoint principal para recibir webhooks
app.post('/webhook/:id', async (req, res) => {
  const webhookId = req.params.id;
  const payload = req.body;

  try {
    // Verificar que el webhook existe y está activo
    const webhook = db.getWebhook(webhookId);
    
    if (!webhook) {
      return res.status(404).json({
        success: false,
        error: 'Webhook no encontrado'
      });
    }

    if (!webhook.is_active) {
      return res.status(403).json({
        success: false,
        error: 'Webhook desactivado'
      });
    }

    // Guardar mensaje en la base de datos
    const messageResult = db.createMessage(webhookId, payload);
    const messageId = messageResult.lastInsertRowid;

    // Responder inmediatamente al cliente
    res.status(200).json({
      success: true,
      message: 'Mensaje recibido',
      message_id: messageId
    });

    // Procesar el mensaje de forma asíncrona
    processWebhookMessage(webhookId, messageId, payload, webhook);

  } catch (error) {
    console.error('Error procesando webhook:', error);
    res.status(500).json({
      success: false,
      error: 'Error interno del servidor'
    });
  }
});

// Función para procesar el mensaje de forma asíncrona
async function processWebhookMessage(webhookId, messageId, payload, webhook) {
  try {
    // Aplicar máscaras para transformar el payload
    const discordPayload = parserService.applyMasks(payload, webhook.mask_config);

    // Validar el payload de Discord
    const validation = discordService.validateDiscordPayload(discordPayload);
    if (!validation.valid) {
      throw new Error(`Payload inválido: ${validation.errors.join(', ')}`);
    }

    // Enviar a Discord
    await discordService.sendToDiscord(webhook.discord_webhook_url, discordPayload);

    // Marcar mensaje como enviado
    db.markMessageForwarded(messageId);

    console.log(`✓ Mensaje ${messageId} enviado exitosamente a Discord`);

  } catch (error) {
    console.error(`✗ Error enviando mensaje ${messageId} a Discord:`, error.message);

    // Guardar en tabla de fallidos
    try {
      const discordPayload = parserService.applyMasks(payload, webhook.mask_config);
      
      db.createFailedForward(
        webhookId,
        messageId,
        payload,
        discordPayload,
        error.message,
        error.details ? JSON.stringify(error.details) : null
      );
    } catch (parseError) {
      // Si falla el parsing, guardar sin payload transformado
      db.createFailedForward(
        webhookId,
        messageId,
        payload,
        null,
        error.message,
        parseError.message
      );
    }
  }
}

// Endpoint de salud
app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
});

// Endpoint para obtener configuración de ejemplo
app.get('/api/example-config', (req, res) => {
  res.json({
    success: true,
    example_mask_config: parserService.getExampleMaskConfig(),
    example_payload: {
      event: {
        type: 'Email Enviado'
      },
      message: {
        body: 'Tu cuenta ha sido creada exitosamente'
      },
      recipient: {
        email: 'usuario@ejemplo.com'
      },
      status: 'delivered',
      user: {
        avatar_url: 'https://ejemplo.com/avatar.png'
      }
    }
  });
});

// Ruta principal - servir el dashboard
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Manejo de errores 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint no encontrado'
  });
});

// Manejo de errores global
app.use((err, req, res, next) => {
  console.error('Error no manejado:', err);
  res.status(500).json({
    success: false,
    error: 'Error interno del servidor'
  });
});

// Iniciar servidor
const server = app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║  Webhook to Discord Service                                ║
║  Servidor iniciado en http://localhost:${PORT}              ║
║  Base de datos: ${DB_PATH}                    ║
╚════════════════════════════════════════════════════════════╝
  `);
});

// Manejo de cierre graceful
process.on('SIGTERM', () => {
  console.log('SIGTERM recibido, cerrando servidor...');
  server.close(() => {
    console.log('Servidor cerrado');
    db.close();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\nSIGINT recibido, cerrando servidor...');
  server.close(() => {
    console.log('Servidor cerrado');
    db.close();
    process.exit(0);
  });
});

module.exports = app;
