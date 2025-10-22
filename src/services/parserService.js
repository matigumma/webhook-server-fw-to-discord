const { JSONPath } = require('jsonpath-plus');

class ParserService {
  /**
   * Aplica máscaras JSONPath a un payload y genera un objeto Discord embed
   * @param {Object} payload - El JSON original recibido
   * @param {Object} maskConfig - Configuración de máscaras
   * @returns {Object} - Objeto formateado para Discord webhook
   */
  applyMasks(payload, maskConfig) {
    try {
      const embed = {
        title: this.extractValue(payload, maskConfig.title) || 'Nuevo Mensaje',
        description: this.extractValue(payload, maskConfig.description) || '',
        color: maskConfig.color || 3447003, // Azul por defecto
        timestamp: new Date().toISOString(),
        fields: []
      };

      // Agregar campos personalizados
      if (maskConfig.fields && Array.isArray(maskConfig.fields)) {
        for (const field of maskConfig.fields) {
          const value = this.extractValue(payload, field.value);
          if (value !== null && value !== undefined) {
            embed.fields.push({
              name: field.name || 'Campo',
              value: String(value),
              inline: field.inline !== false // Por defecto true
            });
          }
        }
      }

      // Agregar footer si está configurado
      if (maskConfig.footer) {
        embed.footer = {
          text: this.extractValue(payload, maskConfig.footer) || maskConfig.footer
        };
      }

      // Agregar thumbnail si está configurado
      if (maskConfig.thumbnail) {
        const thumbnailUrl = this.extractValue(payload, maskConfig.thumbnail);
        if (thumbnailUrl) {
          embed.thumbnail = { url: thumbnailUrl };
        }
      }

      // Agregar imagen si está configurada
      if (maskConfig.image) {
        const imageUrl = this.extractValue(payload, maskConfig.image);
        if (imageUrl) {
          embed.image = { url: imageUrl };
        }
      }

      return { embeds: [embed] };
    } catch (error) {
      throw new Error(`Error aplicando máscaras: ${error.message}`);
    }
  }

  /**
   * Extrae un valor del payload usando JSONPath
   * @param {Object} payload - El JSON original
   * @param {String} path - La ruta JSONPath (ej: "$.user.email")
   * @returns {*} - El valor extraído o null
   */
  extractValue(payload, path) {
    if (!path) return null;

    // Si no es una ruta JSONPath, devolver el valor literal
    if (!path.startsWith('$')) {
      return path;
    }

    try {
      const result = JSONPath({ path, json: payload, wrap: false });
      
      // Si el resultado es un objeto o array, convertirlo a string JSON
      if (typeof result === 'object' && result !== null) {
        return JSON.stringify(result, null, 2);
      }
      
      return result;
    } catch (error) {
      console.error(`Error extrayendo valor con path "${path}":`, error.message);
      return null;
    }
  }

  /**
   * Valida que la configuración de máscaras sea válida
   * @param {Object} maskConfig - Configuración a validar
   * @returns {Object} - { valid: boolean, errors: string[] }
   */
  validateMaskConfig(maskConfig) {
    const errors = [];

    if (!maskConfig || typeof maskConfig !== 'object') {
      errors.push('La configuración de máscaras debe ser un objeto');
      return { valid: false, errors };
    }

    // Validar campos opcionales
    if (maskConfig.fields && !Array.isArray(maskConfig.fields)) {
      errors.push('El campo "fields" debe ser un array');
    }

    if (maskConfig.fields) {
      maskConfig.fields.forEach((field, index) => {
        if (!field.name) {
          errors.push(`El campo en índice ${index} debe tener un "name"`);
        }
        if (!field.value) {
          errors.push(`El campo en índice ${index} debe tener un "value"`);
        }
      });
    }

    if (maskConfig.color && typeof maskConfig.color !== 'number') {
      errors.push('El campo "color" debe ser un número');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Genera una configuración de máscaras de ejemplo
   * @returns {Object} - Configuración de ejemplo
   */
  getExampleMaskConfig() {
    return {
      title: '$.event.type',
      description: '$.message.body',
      color: 3447003,
      fields: [
        {
          name: 'Email',
          value: '$.recipient.email',
          inline: true
        },
        {
          name: 'Status',
          value: '$.status',
          inline: true
        }
      ],
      footer: 'Webhook Service',
      thumbnail: '$.user.avatar_url'
    };
  }

  /**
   * Prueba las máscaras con un payload de ejemplo
   * @param {Object} payload - Payload de prueba
   * @param {Object} maskConfig - Configuración de máscaras
   * @returns {Object} - Resultado de la transformación
   */
  testMasks(payload, maskConfig) {
    try {
      const validation = this.validateMaskConfig(maskConfig);
      if (!validation.valid) {
        return {
          success: false,
          errors: validation.errors
        };
      }

      const result = this.applyMasks(payload, maskConfig);
      return {
        success: true,
        result
      };
    } catch (error) {
      return {
        success: false,
        errors: [error.message]
      };
    }
  }
}

module.exports = new ParserService();
