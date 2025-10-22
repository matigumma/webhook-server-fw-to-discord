const axios = require('axios');

class DiscordService {
  /**
   * Envía un mensaje a un webhook de Discord
   * @param {String} webhookUrl - URL del webhook de Discord
   * @param {Object} payload - Payload formateado para Discord
   * @returns {Promise<Object>} - Resultado del envío
   */
  async sendToDiscord(webhookUrl, payload) {
    try {
      const response = await axios.post(webhookUrl, payload, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000 // 10 segundos timeout
      });

      return {
        success: true,
        status: response.status,
        data: response.data
      };
    } catch (error) {
      const errorInfo = {
        success: false,
        message: error.message,
        details: null
      };

      if (error.response) {
        // El servidor respondió con un código de error
        errorInfo.status = error.response.status;
        errorInfo.details = error.response.data;
        errorInfo.message = `Discord API error: ${error.response.status} - ${JSON.stringify(error.response.data)}`;
      } else if (error.request) {
        // La petición se hizo pero no hubo respuesta
        errorInfo.message = 'No se recibió respuesta del servidor de Discord';
        errorInfo.details = 'Timeout o error de red';
      }

      throw errorInfo;
    }
  }

  /**
   * Valida que una URL sea un webhook válido de Discord
   * @param {String} url - URL a validar
   * @returns {Boolean} - true si es válida
   */
  isValidDiscordWebhook(url) {
    if (!url || typeof url !== 'string') {
      return false;
    }

    // Patrón para webhooks de Discord
    const discordWebhookPattern = /^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[\w-]+$/;
    return discordWebhookPattern.test(url);
  }

  /**
   * Prueba un webhook de Discord enviando un mensaje de prueba
   * @param {String} webhookUrl - URL del webhook
   * @returns {Promise<Object>} - Resultado de la prueba
   */
  async testWebhook(webhookUrl) {
    const testPayload = {
      embeds: [{
        title: '✅ Webhook Test',
        description: 'Este es un mensaje de prueba del servicio de webhooks.',
        color: 5763719, // Verde
        timestamp: new Date().toISOString(),
        footer: {
          text: 'Webhook Service Test'
        }
      }]
    };

    try {
      await this.sendToDiscord(webhookUrl, testPayload);
      return {
        success: true,
        message: 'Webhook de Discord configurado correctamente'
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
        details: error.details
      };
    }
  }

  /**
   * Valida el formato de un payload de Discord
   * @param {Object} payload - Payload a validar
   * @returns {Object} - { valid: boolean, errors: string[] }
   */
  validateDiscordPayload(payload) {
    const errors = [];

    if (!payload || typeof payload !== 'object') {
      errors.push('El payload debe ser un objeto');
      return { valid: false, errors };
    }

    if (!payload.embeds || !Array.isArray(payload.embeds)) {
      errors.push('El payload debe contener un array "embeds"');
      return { valid: false, errors };
    }

    if (payload.embeds.length === 0) {
      errors.push('El array "embeds" no puede estar vacío');
    }

    if (payload.embeds.length > 10) {
      errors.push('Discord permite máximo 10 embeds por mensaje');
    }

    // Validar cada embed
    payload.embeds.forEach((embed, index) => {
      if (embed.title && embed.title.length > 256) {
        errors.push(`Embed ${index}: El título no puede exceder 256 caracteres`);
      }

      if (embed.description && embed.description.length > 4096) {
        errors.push(`Embed ${index}: La descripción no puede exceder 4096 caracteres`);
      }

      if (embed.fields) {
        if (!Array.isArray(embed.fields)) {
          errors.push(`Embed ${index}: "fields" debe ser un array`);
        } else if (embed.fields.length > 25) {
          errors.push(`Embed ${index}: Discord permite máximo 25 campos`);
        }

        embed.fields.forEach((field, fieldIndex) => {
          if (!field.name || !field.value) {
            errors.push(`Embed ${index}, Campo ${fieldIndex}: Debe tener "name" y "value"`);
          }
          if (field.name && field.name.length > 256) {
            errors.push(`Embed ${index}, Campo ${fieldIndex}: El nombre no puede exceder 256 caracteres`);
          }
          if (field.value && field.value.length > 1024) {
            errors.push(`Embed ${index}, Campo ${fieldIndex}: El valor no puede exceder 1024 caracteres`);
          }
        });
      }

      if (embed.footer && embed.footer.text && embed.footer.text.length > 2048) {
        errors.push(`Embed ${index}: El footer no puede exceder 2048 caracteres`);
      }

      if (embed.author && embed.author.name && embed.author.name.length > 256) {
        errors.push(`Embed ${index}: El nombre del autor no puede exceder 256 caracteres`);
      }
    });

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Crea un mensaje de error formateado para Discord
   * @param {String} title - Título del error
   * @param {String} description - Descripción del error
   * @returns {Object} - Payload de Discord
   */
  createErrorEmbed(title, description) {
    return {
      embeds: [{
        title: `❌ ${title}`,
        description: description,
        color: 15158332, // Rojo
        timestamp: new Date().toISOString()
      }]
    };
  }

  /**
   * Crea un mensaje de éxito formateado para Discord
   * @param {String} title - Título del mensaje
   * @param {String} description - Descripción
   * @returns {Object} - Payload de Discord
   */
  createSuccessEmbed(title, description) {
    return {
      embeds: [{
        title: `✅ ${title}`,
        description: description,
        color: 5763719, // Verde
        timestamp: new Date().toISOString()
      }]
    };
  }
}

module.exports = new DiscordService();
