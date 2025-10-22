-- Webhooks configurados
CREATE TABLE IF NOT EXISTS webhooks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  discord_webhook_url TEXT NOT NULL,
  mask_config TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT 1
);

-- Mensajes recibidos (cola circular de 100 por webhook)
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  webhook_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  forwarded BOOLEAN DEFAULT 0,
  FOREIGN KEY (webhook_id) REFERENCES webhooks(id) ON DELETE CASCADE
);

-- Índice para mejorar consultas por webhook
CREATE INDEX IF NOT EXISTS idx_messages_webhook_id ON messages(webhook_id);
CREATE INDEX IF NOT EXISTS idx_messages_received_at ON messages(received_at);

-- Mensajes fallidos para inspección
CREATE TABLE IF NOT EXISTS failed_forwards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  webhook_id TEXT NOT NULL,
  message_id INTEGER,
  original_payload TEXT NOT NULL,
  transformed_payload TEXT,
  error_message TEXT NOT NULL,
  error_details TEXT,
  failed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  retry_count INTEGER DEFAULT 0,
  FOREIGN KEY (webhook_id) REFERENCES webhooks(id) ON DELETE CASCADE
);

-- Índice para consultas de fallos
CREATE INDEX IF NOT EXISTS idx_failed_forwards_webhook_id ON failed_forwards(webhook_id);
CREATE INDEX IF NOT EXISTS idx_failed_forwards_failed_at ON failed_forwards(failed_at);
