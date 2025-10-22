const express = require('express');
const { customAlphabet } = require('nanoid');
const parserService = require('../services/parserService');
const discordService = require('../services/discordService');

const nanoid = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 12);
const router = express.Router();

module.exports = (db) => {
  // Listar todos los webhooks
  router.get('/', (req, res) => {
    try {
      const webhooks = db.getAllWebhooks();
      
      // Agregar estadísticas a cada webhook
      const webhooksWithStats = webhooks.map(webhook => {
        const stats = db.getMessageStats(webhook.id);
        const failedCount = db.getFailedForwardsCount(webhook.id);
        return {
          ...webhook,
          stats: {
            total: stats.total || 0,
            forwarded: stats.forwarded || 0,
            pending: stats.pending || 0,
            failed: failedCount
          }
        };
      });

      res.json({
        success: true,
        webhooks: webhooksWithStats
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Obtener un webhook específico
  router.get('/:id', (req, res) => {
    try {
      const webhook = db.getWebhook(req.params.id);
      
      if (!webhook) {
        return res.status(404).json({
          success: false,
          error: 'Webhook no encontrado'
        });
      }

      const stats = db.getMessageStats(webhook.id);
      const failedCount = db.getFailedForwardsCount(webhook.id);

      res.json({
        success: true,
        webhook: {
          ...webhook,
          stats: {
            total: stats.total || 0,
            forwarded: stats.forwarded || 0,
            pending: stats.pending || 0,
            failed: failedCount
          }
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Crear un nuevo webhook
  router.post('/', async (req, res) => {
    try {
      const { name, discord_webhook_url, mask_config } = req.body;

      // Validaciones
      if (!name || !discord_webhook_url || !mask_config) {
        return res.status(400).json({
          success: false,
          error: 'Faltan campos requeridos: name, discord_webhook_url, mask_config'
        });
      }

      // Validar URL de Discord
      if (!discordService.isValidDiscordWebhook(discord_webhook_url)) {
        return res.status(400).json({
          success: false,
          error: 'URL de webhook de Discord inválida'
        });
      }

      // Validar configuración de máscaras
      const maskValidation = parserService.validateMaskConfig(mask_config);
      if (!maskValidation.valid) {
        return res.status(400).json({
          success: false,
          error: 'Configuración de máscaras inválida',
          details: maskValidation.errors
        });
      }

      // Generar ID único
      const id = nanoid();

      // Crear webhook en la base de datos
      db.createWebhook(id, name, discord_webhook_url, mask_config);

      const webhook = db.getWebhook(id);

      res.status(201).json({
        success: true,
        webhook,
        webhook_url: `${req.protocol}://${req.get('host')}/webhook/${id}`
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Actualizar un webhook
  router.put('/:id', (req, res) => {
    try {
      const { name, discord_webhook_url, mask_config } = req.body;

      // Verificar que el webhook existe
      const existing = db.getWebhook(req.params.id);
      if (!existing) {
        return res.status(404).json({
          success: false,
          error: 'Webhook no encontrado'
        });
      }

      // Validaciones
      if (!name || !discord_webhook_url || !mask_config) {
        return res.status(400).json({
          success: false,
          error: 'Faltan campos requeridos: name, discord_webhook_url, mask_config'
        });
      }

      // Validar URL de Discord
      if (!discordService.isValidDiscordWebhook(discord_webhook_url)) {
        return res.status(400).json({
          success: false,
          error: 'URL de webhook de Discord inválida'
        });
      }

      // Validar configuración de máscaras
      const maskValidation = parserService.validateMaskConfig(mask_config);
      if (!maskValidation.valid) {
        return res.status(400).json({
          success: false,
          error: 'Configuración de máscaras inválida',
          details: maskValidation.errors
        });
      }

      // Actualizar webhook
      db.updateWebhook(req.params.id, name, discord_webhook_url, mask_config);

      const webhook = db.getWebhook(req.params.id);

      res.json({
        success: true,
        webhook
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Eliminar un webhook
  router.delete('/:id', (req, res) => {
    try {
      const webhook = db.getWebhook(req.params.id);
      
      if (!webhook) {
        return res.status(404).json({
          success: false,
          error: 'Webhook no encontrado'
        });
      }

      db.deleteWebhook(req.params.id);

      res.json({
        success: true,
        message: 'Webhook eliminado correctamente'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Activar/desactivar webhook
  router.patch('/:id/toggle', (req, res) => {
    try {
      const webhook = db.getWebhook(req.params.id);
      
      if (!webhook) {
        return res.status(404).json({
          success: false,
          error: 'Webhook no encontrado'
        });
      }

      const newState = !webhook.is_active;
      db.toggleWebhook(req.params.id, newState);

      res.json({
        success: true,
        is_active: newState
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Probar webhook de Discord
  router.post('/:id/test', async (req, res) => {
    try {
      const webhook = db.getWebhook(req.params.id);
      
      if (!webhook) {
        return res.status(404).json({
          success: false,
          error: 'Webhook no encontrado'
        });
      }

      const result = await discordService.testWebhook(webhook.discord_webhook_url);

      res.json(result);
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Probar máscaras con un payload de ejemplo
  router.post('/:id/test-masks', (req, res) => {
    try {
      const webhook = db.getWebhook(req.params.id);
      
      if (!webhook) {
        return res.status(404).json({
          success: false,
          error: 'Webhook no encontrado'
        });
      }

      const { payload } = req.body;
      
      if (!payload) {
        return res.status(400).json({
          success: false,
          error: 'Se requiere un payload de prueba'
        });
      }

      const result = parserService.testMasks(payload, webhook.mask_config);

      res.json(result);
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  return router;
};
