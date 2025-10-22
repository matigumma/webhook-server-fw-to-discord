const express = require('express');
const parserService = require('../services/parserService');
const discordService = require('../services/discordService');

const router = express.Router();

module.exports = (db) => {
  // Obtener todos los forwards fallidos (opcionalmente filtrados por webhook)
  router.get('/', (req, res) => {
    try {
      const webhookId = req.query.webhook_id;
      const failedForwards = db.getFailedForwards(webhookId);

      res.json({
        success: true,
        failed_forwards: failedForwards
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Obtener un forward fallido específico
  router.get('/:id', (req, res) => {
    try {
      const failedForward = db.getFailedForward(req.params.id);
      
      if (!failedForward) {
        return res.status(404).json({
          success: false,
          error: 'Forward fallido no encontrado'
        });
      }

      res.json({
        success: true,
        failed_forward: failedForward
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Reintentar un forward fallido
  router.post('/:id/retry', async (req, res) => {
    try {
      const failedForward = db.getFailedForward(req.params.id);
      
      if (!failedForward) {
        return res.status(404).json({
          success: false,
          error: 'Forward fallido no encontrado'
        });
      }

      const webhook = db.getWebhook(failedForward.webhook_id);
      
      if (!webhook) {
        return res.status(404).json({
          success: false,
          error: 'Webhook asociado no encontrado'
        });
      }

      // Incrementar contador de reintentos
      db.incrementRetryCount(req.params.id);

      try {
        // Intentar reenviar
        let discordPayload;
        
        // Si hay un payload transformado guardado, usarlo
        if (failedForward.transformed_payload) {
          discordPayload = failedForward.transformed_payload;
        } else {
          // Si no, transformar de nuevo
          discordPayload = parserService.applyMasks(
            failedForward.original_payload,
            webhook.mask_config
          );
        }

        // Validar payload antes de enviar
        const validation = discordService.validateDiscordPayload(discordPayload);
        if (!validation.valid) {
          return res.status(400).json({
            success: false,
            error: 'Payload de Discord inválido',
            details: validation.errors
          });
        }

        // Enviar a Discord
        await discordService.sendToDiscord(webhook.discord_webhook_url, discordPayload);

        // Si fue exitoso, eliminar de la tabla de fallidos
        db.deleteFailedForward(req.params.id);

        res.json({
          success: true,
          message: 'Mensaje reenviado exitosamente'
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Error al reintentar el envío',
          details: error.message
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Reintentar con nueva configuración de máscaras
  router.post('/:id/retry-with-config', async (req, res) => {
    try {
      const failedForward = db.getFailedForward(req.params.id);
      
      if (!failedForward) {
        return res.status(404).json({
          success: false,
          error: 'Forward fallido no encontrado'
        });
      }

      const webhook = db.getWebhook(failedForward.webhook_id);
      
      if (!webhook) {
        return res.status(404).json({
          success: false,
          error: 'Webhook asociado no encontrado'
        });
      }

      const { mask_config } = req.body;
      
      if (!mask_config) {
        return res.status(400).json({
          success: false,
          error: 'Se requiere una nueva configuración de máscaras'
        });
      }

      // Validar nueva configuración
      const maskValidation = parserService.validateMaskConfig(mask_config);
      if (!maskValidation.valid) {
        return res.status(400).json({
          success: false,
          error: 'Configuración de máscaras inválida',
          details: maskValidation.errors
        });
      }

      // Incrementar contador de reintentos
      db.incrementRetryCount(req.params.id);

      try {
        // Aplicar nueva configuración
        const discordPayload = parserService.applyMasks(
          failedForward.original_payload,
          mask_config
        );

        // Validar payload
        const validation = discordService.validateDiscordPayload(discordPayload);
        if (!validation.valid) {
          return res.status(400).json({
            success: false,
            error: 'Payload de Discord inválido',
            details: validation.errors
          });
        }

        // Enviar a Discord
        await discordService.sendToDiscord(webhook.discord_webhook_url, discordPayload);

        // Si fue exitoso, eliminar de la tabla de fallidos
        db.deleteFailedForward(req.params.id);

        res.json({
          success: true,
          message: 'Mensaje reenviado exitosamente con nueva configuración'
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Error al reintentar el envío',
          details: error.message
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Eliminar un forward fallido
  router.delete('/:id', (req, res) => {
    try {
      const failedForward = db.getFailedForward(req.params.id);
      
      if (!failedForward) {
        return res.status(404).json({
          success: false,
          error: 'Forward fallido no encontrado'
        });
      }

      db.deleteFailedForward(req.params.id);

      res.json({
        success: true,
        message: 'Forward fallido eliminado correctamente'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  return router;
};
