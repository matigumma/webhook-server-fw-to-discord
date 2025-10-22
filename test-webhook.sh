#!/bin/bash

# Script de prueba para el servicio de webhook
# Reemplaza WEBHOOK_ID con el ID de tu webhook

WEBHOOK_ID="your-webhook-id-here"
BASE_URL="http://localhost:3000"

echo "🧪 Probando Webhook to Discord Service"
echo "========================================"
echo ""

# Ejemplo 1: Email de confirmación de registro
echo "📧 Enviando ejemplo 1: Confirmación de registro..."
curl -X POST "${BASE_URL}/webhook/${WEBHOOK_ID}" \
  -H "Content-Type: application/json" \
  -d '{
    "event": {
      "type": "Confirmación de Registro"
    },
    "message": {
      "body": "Tu cuenta ha sido creada exitosamente. Bienvenido a nuestra plataforma."
    },
    "recipient": {
      "email": "usuario@ejemplo.com",
      "name": "Juan Pérez"
    },
    "status": "delivered",
    "timestamp": "2025-10-22T14:30:00Z"
  }'

echo -e "\n\n"

# Ejemplo 2: Notificación de invitación
echo "📨 Enviando ejemplo 2: Invitación enviada..."
curl -X POST "${BASE_URL}/webhook/${WEBHOOK_ID}" \
  -H "Content-Type: application/json" \
  -d '{
    "event": {
      "type": "Invitación Enviada"
    },
    "message": {
      "body": "Has sido invitado a unirte al equipo de desarrollo."
    },
    "recipient": {
      "email": "desarrollador@ejemplo.com",
      "name": "María García"
    },
    "status": "sent",
    "inviter": {
      "name": "Admin",
      "email": "admin@ejemplo.com"
    }
  }'

echo -e "\n\n"

# Ejemplo 3: Recuperación de contraseña
echo "🔑 Enviando ejemplo 3: Recuperación de contraseña..."
curl -X POST "${BASE_URL}/webhook/${WEBHOOK_ID}" \
  -H "Content-Type: application/json" \
  -d '{
    "event": {
      "type": "Recuperación de Contraseña"
    },
    "message": {
      "body": "Se ha solicitado un restablecimiento de contraseña para tu cuenta."
    },
    "recipient": {
      "email": "usuario@ejemplo.com"
    },
    "status": "delivered",
    "reset_link": "https://ejemplo.com/reset/abc123",
    "expires_at": "2025-10-22T16:30:00Z"
  }'

echo -e "\n\n✅ Pruebas completadas!"
echo "Revisa tu canal de Discord para ver los mensajes."
