const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

class DatabaseManager {
  constructor(dbPath) {
    // Crear directorio si no existe
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    
    this.initializeSchema();
  }

  initializeSchema() {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    this.db.exec(schema);
  }

  // Webhooks
  createWebhook(id, name, discordWebhookUrl, maskConfig) {
    const stmt = this.db.prepare(`
      INSERT INTO webhooks (id, name, discord_webhook_url, mask_config)
      VALUES (?, ?, ?, ?)
    `);
    return stmt.run(id, name, discordWebhookUrl, JSON.stringify(maskConfig));
  }

  getWebhook(id) {
    const stmt = this.db.prepare('SELECT * FROM webhooks WHERE id = ?');
    const webhook = stmt.get(id);
    if (webhook) {
      webhook.mask_config = JSON.parse(webhook.mask_config);
    }
    return webhook;
  }

  getAllWebhooks() {
    const stmt = this.db.prepare('SELECT * FROM webhooks ORDER BY created_at DESC');
    const webhooks = stmt.all();
    return webhooks.map(w => ({
      ...w,
      mask_config: JSON.parse(w.mask_config)
    }));
  }

  updateWebhook(id, name, discordWebhookUrl, maskConfig) {
    const stmt = this.db.prepare(`
      UPDATE webhooks 
      SET name = ?, discord_webhook_url = ?, mask_config = ?
      WHERE id = ?
    `);
    return stmt.run(name, discordWebhookUrl, JSON.stringify(maskConfig), id);
  }

  deleteWebhook(id) {
    const stmt = this.db.prepare('DELETE FROM webhooks WHERE id = ?');
    return stmt.run(id);
  }

  toggleWebhook(id, isActive) {
    const stmt = this.db.prepare('UPDATE webhooks SET is_active = ? WHERE id = ?');
    return stmt.run(isActive ? 1 : 0, id);
  }

  // Messages
  createMessage(webhookId, payload) {
    // Primero, mantener solo los últimos 100 mensajes
    this.cleanupOldMessages(webhookId);
    
    const stmt = this.db.prepare(`
      INSERT INTO messages (webhook_id, payload)
      VALUES (?, ?)
    `);
    return stmt.run(webhookId, JSON.stringify(payload));
  }

  cleanupOldMessages(webhookId) {
    const maxMessages = process.env.MAX_MESSAGES_PER_WEBHOOK || 100;
    const stmt = this.db.prepare(`
      DELETE FROM messages 
      WHERE webhook_id = ? 
      AND id NOT IN (
        SELECT id FROM messages 
        WHERE webhook_id = ? 
        ORDER BY received_at DESC 
        LIMIT ?
      )
    `);
    return stmt.run(webhookId, webhookId, maxMessages);
  }

  getMessages(webhookId, limit = 100) {
    const stmt = this.db.prepare(`
      SELECT * FROM messages 
      WHERE webhook_id = ? 
      ORDER BY received_at DESC 
      LIMIT ?
    `);
    const messages = stmt.all(webhookId, limit);
    return messages.map(m => ({
      ...m,
      payload: JSON.parse(m.payload)
    }));
  }

  getMessage(id) {
    const stmt = this.db.prepare('SELECT * FROM messages WHERE id = ?');
    const message = stmt.get(id);
    if (message) {
      message.payload = JSON.parse(message.payload);
    }
    return message;
  }

  markMessageForwarded(id) {
    const stmt = this.db.prepare('UPDATE messages SET forwarded = 1 WHERE id = ?');
    return stmt.run(id);
  }

  getMessageStats(webhookId) {
    const stmt = this.db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN forwarded = 1 THEN 1 ELSE 0 END) as forwarded,
        SUM(CASE WHEN forwarded = 0 THEN 1 ELSE 0 END) as pending
      FROM messages 
      WHERE webhook_id = ?
    `);
    return stmt.get(webhookId);
  }

  // Failed Forwards
  createFailedForward(webhookId, messageId, originalPayload, transformedPayload, errorMessage, errorDetails) {
    const stmt = this.db.prepare(`
      INSERT INTO failed_forwards 
      (webhook_id, message_id, original_payload, transformed_payload, error_message, error_details)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    return stmt.run(
      webhookId,
      messageId,
      JSON.stringify(originalPayload),
      transformedPayload ? JSON.stringify(transformedPayload) : null,
      errorMessage,
      errorDetails
    );
  }

  getFailedForwards(webhookId = null) {
    let stmt;
    let results;
    
    if (webhookId) {
      stmt = this.db.prepare(`
        SELECT * FROM failed_forwards 
        WHERE webhook_id = ? 
        ORDER BY failed_at DESC
      `);
      results = stmt.all(webhookId);
    } else {
      stmt = this.db.prepare('SELECT * FROM failed_forwards ORDER BY failed_at DESC');
      results = stmt.all();
    }

    return results.map(f => ({
      ...f,
      original_payload: JSON.parse(f.original_payload),
      transformed_payload: f.transformed_payload ? JSON.parse(f.transformed_payload) : null
    }));
  }

  getFailedForward(id) {
    const stmt = this.db.prepare('SELECT * FROM failed_forwards WHERE id = ?');
    const failed = stmt.get(id);
    if (failed) {
      failed.original_payload = JSON.parse(failed.original_payload);
      failed.transformed_payload = failed.transformed_payload ? JSON.parse(failed.transformed_payload) : null;
    }
    return failed;
  }

  incrementRetryCount(id) {
    const stmt = this.db.prepare('UPDATE failed_forwards SET retry_count = retry_count + 1 WHERE id = ?');
    return stmt.run(id);
  }

  deleteFailedForward(id) {
    const stmt = this.db.prepare('DELETE FROM failed_forwards WHERE id = ?');
    return stmt.run(id);
  }

  getFailedForwardsCount(webhookId = null) {
    let stmt;
    if (webhookId) {
      stmt = this.db.prepare('SELECT COUNT(*) as count FROM failed_forwards WHERE webhook_id = ?');
      return stmt.get(webhookId).count;
    } else {
      stmt = this.db.prepare('SELECT COUNT(*) as count FROM failed_forwards');
      return stmt.get().count;
    }
  }

  close() {
    this.db.close();
  }
}

module.exports = DatabaseManager;
