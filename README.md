# Webhook to Discord Service

Servicio para recibir webhooks con mensajes JSON, parsearlos con máscaras JSONPath y reenviarlos a Discord con formato de embeds.

## Características

- ✅ Crear webhooks dinámicos con URLs únicas
- ✅ Recibir cualquier mensaje JSON
- ✅ Parsear JSON con máscaras JSONPath
- ✅ Transformar a formato Discord Embed
- ✅ Reenvío automático a Discord
- ✅ Cola circular de 100 mensajes por webhook
- ✅ Registro de mensajes fallidos con inspección
- ✅ Dashboard web para gestión
- ✅ Reintentos manuales de mensajes fallidos
- ✅ Base de datos SQLite persistente
- ✅ Dockerizado con volumes

## Requisitos

- Node.js 18+ (para desarrollo local)
- Docker y Docker Compose (para producción)

## Instalación

### Opción 1: Docker (Recomendado)

1. Clonar el repositorio:
```bash
git clone <repo-url>
cd mailtrap-webhook-to-discord
```

2. Crear el archivo `.env` (opcional, usa valores por defecto):
```bash
cp .env.example .env
```

3. Iniciar con Docker Compose:
```bash
docker-compose up -d
```

4. Acceder al dashboard:
```
http://localhost:3000
```

### Opción 2: Desarrollo Local

1. Instalar dependencias:
```bash
npm install
```

2. Crear archivo `.env`:
```bash
cp .env.example .env
```

3. Iniciar el servidor:
```bash
npm start
# o para desarrollo con auto-reload:
npm run dev
```

## Uso

### 1. Crear un Webhook

1. Accede al dashboard en `http://localhost:3000`
2. Click en "Crear Webhook"
3. Configura:
   - **Nombre**: Identificador del webhook
   - **URL Discord**: Tu webhook de Discord
   - **Máscaras**: Configuración JSONPath para transformar el JSON

### 2. Configurar Máscaras JSONPath

Las máscaras permiten extraer datos del JSON recibido usando JSONPath:

```json
{
  "title": "$.event.type",
  "description": "$.message.body",
  "color": 3447003,
  "fields": [
    {
      "name": "Email",
      "value": "$.recipient.email",
      "inline": true
    },
    {
      "name": "Status",
      "value": "$.status",
      "inline": true
    }
  ],
  "footer": "Webhook Service"
}
```

**Sintaxis JSONPath:**
- `$.field` - Campo de nivel superior
- `$.nested.field` - Campo anidado
- `$.array[0]` - Primer elemento de array
- Texto literal sin `$` se usa tal cual

### 3. Enviar Mensajes al Webhook

Una vez creado, obtendrás una URL como:
```
http://localhost:3000/webhook/abc123xyz456
```

Envía un POST con cualquier JSON:

```bash
curl -X POST http://localhost:3000/webhook/abc123xyz456 \
  -H "Content-Type: application/json" \
  -d '{
    "event": {
      "type": "Nuevo Registro"
    },
    "message": {
      "body": "Usuario registrado exitosamente"
    },
    "recipient": {
      "email": "usuario@ejemplo.com"
    },
    "status": "success"
  }'
```

### 4. Ver Mensajes Recibidos

En el dashboard:
- Click en "Ver Mensajes" en cualquier webhook
- Verás los últimos 100 mensajes recibidos
- Estado: Enviado o Pendiente

### 5. Gestionar Mensajes Fallidos

Si un mensaje falla al enviarse a Discord:
1. Se guarda en la tabla de fallidos
2. Accede a la pestaña "Mensajes Fallidos"
3. Click en "Ver Detalles" para inspeccionar:
   - Payload original
   - Payload transformado
   - Error detallado
4. Opciones:
   - **Reintentar**: Intenta enviar nuevamente
   - **Eliminar**: Quita el mensaje de la lista

## API Endpoints

### Webhooks

- `GET /api/webhooks` - Listar todos los webhooks
- `GET /api/webhooks/:id` - Obtener webhook específico
- `POST /api/webhooks` - Crear webhook
- `PUT /api/webhooks/:id` - Actualizar webhook
- `DELETE /api/webhooks/:id` - Eliminar webhook
- `PATCH /api/webhooks/:id/toggle` - Activar/desactivar
- `POST /api/webhooks/:id/test` - Probar webhook Discord

### Mensajes

- `GET /api/messages/:webhookId` - Obtener mensajes de un webhook
- `POST /webhook/:id` - Recibir mensaje (endpoint público)

### Mensajes Fallidos

- `GET /api/failed-forwards` - Listar todos los fallidos
- `GET /api/failed-forwards/:id` - Obtener detalles
- `POST /api/failed-forwards/:id/retry` - Reintentar envío
- `DELETE /api/failed-forwards/:id` - Eliminar

### Utilidades

- `GET /health` - Health check
- `GET /api/example-config` - Obtener configuración de ejemplo

## Estructura del Proyecto

```
mailtrap-webhook-to-discord/
├── src/
│   ├── database/
│   │   ├── db.js              # Gestor de base de datos
│   │   └── schema.sql         # Esquema SQLite
│   ├── services/
│   │   ├── parserService.js   # Parsing y máscaras JSONPath
│   │   └── discordService.js  # Integración con Discord
│   ├── routes/
│   │   ├── webhooks.js        # Rutas de webhooks
│   │   ├── messages.js        # Rutas de mensajes
│   │   └── failedForwards.js  # Rutas de fallidos
│   └── server.js              # Servidor Express
├── public/
│   ├── index.html             # Dashboard
│   ├── css/
│   │   └── styles.css         # Estilos
│   └── js/
│       └── app.js             # Lógica del dashboard
├── datos/                     # Base de datos (volume Docker)
├── Dockerfile
├── docker-compose.yml
└── package.json
```

## Configuración Avanzada

### Variables de Entorno

```env
PORT=3000
NODE_ENV=production
DB_PATH=./datos/webhooks.db
MAX_MESSAGES_PER_WEBHOOK=100
RATE_LIMIT_PER_MINUTE=100
MAX_PAYLOAD_SIZE=1mb
```

### Colores Discord

Algunos colores útiles para embeds:
- `3447003` - Azul (por defecto)
- `5763719` - Verde (éxito)
- `15158332` - Rojo (error)
- `16776960` - Amarillo (advertencia)
- `10181046` - Púrpura

### Persistencia de Datos

Los datos se guardan en SQLite en la carpeta `datos/`:
- Con Docker: El volume `./datos` persiste entre reinicios
- Sin Docker: La carpeta local `datos/` contiene la base de datos

## Troubleshooting

### El webhook no recibe mensajes

1. Verifica que el webhook esté activo (estado verde)
2. Confirma que la URL sea correcta
3. Revisa los logs del servidor

### Mensajes no llegan a Discord

1. Verifica la URL del webhook de Discord
2. Usa el botón "Probar" en la configuración
3. Revisa la pestaña "Mensajes Fallidos" para ver errores
4. Confirma que las máscaras JSONPath sean correctas

### Error de parsing

1. Verifica que el JSON enviado sea válido
2. Usa el botón "Probar Transformación" para validar máscaras
3. Revisa que las rutas JSONPath coincidan con tu estructura

## Desarrollo

### Instalar dependencias de desarrollo

```bash
npm install
```

### Ejecutar en modo desarrollo

```bash
npm run dev
```

### Estructura de la base de datos

Ver `src/database/schema.sql` para el esquema completo.

## Licencia

ISC

## Soporte

Para reportar problemas o solicitar funcionalidades, abre un issue en el repositorio.
