const express = require('express');
const parserService = require('../services/parserService');
const discordService = require('../services/discordService');

const router = express.Router();

module.exports = (db) => {
  // Obtener mensajes de un webhook
  router.get('/:webhookId', (req, res) => {
    try {
      const webhook = db.getWebhook(req.params.webhookId);
      
      if (!webhook) {
        return res.status(404).json({
          success: false,
          error: 'Webhook no encontrado'
        });
      }

      const limit = parseInt(req.query.limit) || 100;
      const messages = db.getMessages(req.params.webhookId, limit);

      res.json({
        success: true,
        messages
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Obtener un mensaje específico
  router.get('/:webhookId/:messageId', (req, res) => {
    try {
      const message = db.getMessage(req.params.messageId);
      
      if (!message || message.webhook_id !== req.params.webhookId) {
        return res.status(404).json({
          success: false,
          error: 'Mensaje no encontrado'
        });
      }

      res.json({
        success: true,
        message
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
