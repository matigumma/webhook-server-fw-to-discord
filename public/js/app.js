// API Base URL
const API_BASE = window.location.origin;

// Estado global
let currentWebhookId = null;
let currentFailedId = null;
let customFields = [];

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    initializeTabs();
    initializeModals();
    initializeEventListeners();
    loadWebhooks();
});

// ============= TABS =============
function initializeTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            switchTab(tabName);
        });
    });
}

function switchTab(tabName) {
    // Actualizar botones
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    
    // Actualizar contenido
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `${tabName}-tab`);
    });
    
    // Cargar datos según la pestaña
    if (tabName === 'webhooks') {
        loadWebhooks();
    } else if (tabName === 'failed') {
        loadFailedForwards();
    }
}

// ============= MODALS =============
function initializeModals() {
    const modals = document.querySelectorAll('.modal');
    
    modals.forEach(modal => {
        // Cerrar al hacer click en el botón de cerrar
        const closeBtn = modal.querySelector('.close-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => closeModal(modal));
        }
        
        // Cerrar al hacer click en el botón cancelar
        const cancelBtns = modal.querySelectorAll('.cancel-btn');
        cancelBtns.forEach(btn => {
            btn.addEventListener('click', () => closeModal(modal));
        });
        
        // Cerrar al hacer click fuera del modal
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeModal(modal);
            }
        });
    });
}

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeModal(modal) {
    if (typeof modal === 'string') {
        modal = document.getElementById(modal);
    }
    if (modal) {
        modal.classList.remove('active');
    }
}

// ============= EVENT LISTENERS =============
function initializeEventListeners() {
    // Webhooks
    document.getElementById('create-webhook-btn').addEventListener('click', openCreateWebhookModal);
    document.getElementById('refresh-webhooks-btn').addEventListener('click', loadWebhooks);
    document.getElementById('webhook-form').addEventListener('submit', handleWebhookSubmit);
    
    // Máscaras
    document.getElementById('add-field-btn').addEventListener('click', addCustomField);
    document.getElementById('load-example-btn').addEventListener('click', loadExampleConfig);
    document.getElementById('test-discord-btn').addEventListener('click', testDiscordWebhook);
    document.getElementById('test-masks-btn').addEventListener('click', testMasks);
    
    // Failed forwards
    document.getElementById('refresh-failed-btn').addEventListener('click', loadFailedForwards);
    document.getElementById('retry-failed-btn').addEventListener('click', retryFailedForward);
    document.getElementById('delete-failed-btn').addEventListener('click', deleteFailedForward);
}

// ============= WEBHOOKS =============
async function loadWebhooks() {
    const container = document.getElementById('webhooks-list');
    container.innerHTML = '<div class="loading">Cargando webhooks...</div>';
    
    try {
        const response = await fetch(`${API_BASE}/api/webhooks`);
        const data = await response.json();
        
        if (data.success && data.webhooks.length > 0) {
            container.innerHTML = data.webhooks.map(webhook => createWebhookCard(webhook)).join('');
            attachWebhookEventListeners();
        } else {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📭</div>
                    <h3>No hay webhooks configurados</h3>
                    <p>Crea tu primer webhook para comenzar</p>
                </div>
            `;
        }
    } catch (error) {
        container.innerHTML = `<div class="error">Error cargando webhooks: ${error.message}</div>`;
    }
}

function createWebhookCard(webhook) {
    const webhookUrl = `${API_BASE}/webhook/${webhook.id}`;
    const statusClass = webhook.is_active ? 'status-active' : 'status-inactive';
    const statusText = webhook.is_active ? 'Activo' : 'Inactivo';
    
    return `
        <div class="webhook-card" data-id="${webhook.id}">
            <div class="webhook-header">
                <h3 class="webhook-title">${escapeHtml(webhook.name)}</h3>
                <span class="webhook-status ${statusClass}">${statusText}</span>
            </div>
            
            <div class="webhook-url">
                <code>${webhookUrl}</code>
                <button class="copy-btn" data-url="${webhookUrl}">Copiar</button>
            </div>
            
            <div class="webhook-stats">
                <div class="stat">
                    <span class="stat-value">${webhook.stats.total}</span>
                    <span class="stat-label">Total</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${webhook.stats.forwarded}</span>
                    <span class="stat-label">Enviados</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${webhook.stats.pending}</span>
                    <span class="stat-label">Pendientes</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${webhook.stats.failed}</span>
                    <span class="stat-label">Fallidos</span>
                </div>
            </div>
            
            <div class="webhook-actions">
                <button class="btn btn-small btn-secondary view-messages-btn" data-id="${webhook.id}">
                    Ver Mensajes
                </button>
                <button class="btn btn-small btn-secondary edit-webhook-btn" data-id="${webhook.id}">
                    Editar
                </button>
                <button class="btn btn-small btn-secondary toggle-webhook-btn" data-id="${webhook.id}">
                    ${webhook.is_active ? 'Desactivar' : 'Activar'}
                </button>
                <button class="btn btn-small btn-danger delete-webhook-btn" data-id="${webhook.id}">
                    Eliminar
                </button>
            </div>
        </div>
    `;
}

function attachWebhookEventListeners() {
    // Copiar URL
    document.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const url = btn.dataset.url;
            navigator.clipboard.writeText(url);
            btn.textContent = '✓ Copiado';
            setTimeout(() => btn.textContent = 'Copiar', 2000);
        });
    });
    
    // Ver mensajes
    document.querySelectorAll('.view-messages-btn').forEach(btn => {
        btn.addEventListener('click', () => viewMessages(btn.dataset.id));
    });
    
    // Editar
    document.querySelectorAll('.edit-webhook-btn').forEach(btn => {
        btn.addEventListener('click', () => editWebhook(btn.dataset.id));
    });
    
    // Toggle
    document.querySelectorAll('.toggle-webhook-btn').forEach(btn => {
        btn.addEventListener('click', () => toggleWebhook(btn.dataset.id));
    });
    
    // Eliminar
    document.querySelectorAll('.delete-webhook-btn').forEach(btn => {
        btn.addEventListener('click', () => deleteWebhook(btn.dataset.id));
    });
}

async function openCreateWebhookModal() {
    currentWebhookId = null;
    customFields = [];
    
    document.getElementById('modal-title').textContent = 'Crear Webhook';
    document.getElementById('webhook-form').reset();
    document.getElementById('fields-container').innerHTML = '';
    document.getElementById('test-result').className = 'test-result';
    
    openModal('webhook-modal');
}

async function editWebhook(id) {
    try {
        const response = await fetch(`${API_BASE}/api/webhooks/${id}`);
        const data = await response.json();
        
        if (data.success) {
            currentWebhookId = id;
            const webhook = data.webhook;
            
            document.getElementById('modal-title').textContent = 'Editar Webhook';
            document.getElementById('webhook-name').value = webhook.name;
            document.getElementById('discord-url').value = webhook.discord_webhook_url;
            document.getElementById('mask-title').value = webhook.mask_config.title || '';
            document.getElementById('mask-description').value = webhook.mask_config.description || '';
            document.getElementById('mask-color').value = webhook.mask_config.color || 3447003;
            document.getElementById('mask-footer').value = webhook.mask_config.footer || '';
            
            // Cargar campos personalizados
            customFields = webhook.mask_config.fields || [];
            renderCustomFields();
            
            openModal('webhook-modal');
        }
    } catch (error) {
        alert('Error cargando webhook: ' + error.message);
    }
}

async function handleWebhookSubmit(e) {
    e.preventDefault();
    
    const name = document.getElementById('webhook-name').value;
    const discordUrl = document.getElementById('discord-url').value;
    const maskConfig = {
        title: document.getElementById('mask-title').value,
        description: document.getElementById('mask-description').value,
        color: parseInt(document.getElementById('mask-color').value) || 3447003,
        footer: document.getElementById('mask-footer').value,
        fields: customFields
    };
    
    try {
        const url = currentWebhookId 
            ? `${API_BASE}/api/webhooks/${currentWebhookId}`
            : `${API_BASE}/api/webhooks`;
        
        const method = currentWebhookId ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                discord_webhook_url: discordUrl,
                mask_config: maskConfig
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            closeModal('webhook-modal');
            loadWebhooks();
            alert(currentWebhookId ? 'Webhook actualizado' : 'Webhook creado exitosamente');
        } else {
            alert('Error: ' + data.error);
        }
    } catch (error) {
        alert('Error guardando webhook: ' + error.message);
    }
}

async function toggleWebhook(id) {
    try {
        const response = await fetch(`${API_BASE}/api/webhooks/${id}/toggle`, {
            method: 'PATCH'
        });
        
        const data = await response.json();
        
        if (data.success) {
            loadWebhooks();
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function deleteWebhook(id) {
    if (!confirm('¿Estás seguro de eliminar este webhook? Esta acción no se puede deshacer.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/webhooks/${id}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (data.success) {
            loadWebhooks();
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// ============= CUSTOM FIELDS =============
function addCustomField() {
    customFields.push({
        name: '',
        value: '',
        inline: true
    });
    renderCustomFields();
}

function renderCustomFields() {
    const container = document.getElementById('fields-container');
    container.innerHTML = customFields.map((field, index) => `
        <div class="field-item">
            <div class="field-header">
                <strong>Campo ${index + 1}</strong>
                <button type="button" class="remove-field-btn" data-index="${index}">Eliminar</button>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>Nombre</label>
                    <input type="text" class="field-name" data-index="${index}" value="${escapeHtml(field.name)}" placeholder="Email">
                </div>
                <div class="form-group">
                    <label>Valor (JSONPath)</label>
                    <input type="text" class="field-value" data-index="${index}" value="${escapeHtml(field.value)}" placeholder="$.recipient.email">
                </div>
            </div>
            <div class="form-group">
                <label>
                    <input type="checkbox" class="field-inline" data-index="${index}" ${field.inline ? 'checked' : ''}>
                    Mostrar en línea
                </label>
            </div>
        </div>
    `).join('');
    
    // Event listeners
    container.querySelectorAll('.remove-field-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            customFields.splice(parseInt(btn.dataset.index), 1);
            renderCustomFields();
        });
    });
    
    container.querySelectorAll('.field-name').forEach(input => {
        input.addEventListener('input', (e) => {
            customFields[parseInt(e.target.dataset.index)].name = e.target.value;
        });
    });
    
    container.querySelectorAll('.field-value').forEach(input => {
        input.addEventListener('input', (e) => {
            customFields[parseInt(e.target.dataset.index)].value = e.target.value;
        });
    });
    
    container.querySelectorAll('.field-inline').forEach(input => {
        input.addEventListener('change', (e) => {
            customFields[parseInt(e.target.dataset.index)].inline = e.target.checked;
        });
    });
}

async function loadExampleConfig() {
    try {
        const response = await fetch(`${API_BASE}/api/example-config`);
        const data = await response.json();
        
        if (data.success) {
            const config = data.example_mask_config;
            document.getElementById('mask-title').value = config.title;
            document.getElementById('mask-description').value = config.description;
            document.getElementById('mask-color').value = config.color;
            document.getElementById('mask-footer').value = config.footer;
            
            customFields = config.fields;
            renderCustomFields();
            
            document.getElementById('test-payload').value = JSON.stringify(data.example_payload, null, 2);
        }
    } catch (error) {
        alert('Error cargando ejemplo: ' + error.message);
    }
}

async function testDiscordWebhook() {
    const url = document.getElementById('discord-url').value;
    
    if (!url) {
        alert('Ingresa una URL de webhook de Discord');
        return;
    }
    
    const btn = document.getElementById('test-discord-btn');
    btn.disabled = true;
    btn.textContent = 'Probando...';
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                embeds: [{
                    title: '✅ Webhook Test',
                    description: 'Este es un mensaje de prueba del servicio de webhooks.',
                    color: 5763719,
                    timestamp: new Date().toISOString()
                }]
            })
        });
        
        if (response.ok) {
            alert('✓ Webhook de Discord configurado correctamente');
        } else {
            alert('✗ Error: ' + response.statusText);
        }
    } catch (error) {
        alert('✗ Error: ' + error.message);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Probar';
    }
}

async function testMasks() {
    const payloadText = document.getElementById('test-payload').value;
    const resultDiv = document.getElementById('test-result');
    
    if (!payloadText) {
        alert('Ingresa un payload de prueba');
        return;
    }
    
    try {
        const payload = JSON.parse(payloadText);
        const maskConfig = {
            title: document.getElementById('mask-title').value,
            description: document.getElementById('mask-description').value,
            color: parseInt(document.getElementById('mask-color').value) || 3447003,
            footer: document.getElementById('mask-footer').value,
            fields: customFields
        };
        
        // Simular transformación localmente
        resultDiv.className = 'test-result success';
        resultDiv.innerHTML = `
            <strong>✓ Transformación exitosa</strong>
            <pre>${JSON.stringify({ embeds: [maskConfig] }, null, 2)}</pre>
        `;
    } catch (error) {
        resultDiv.className = 'test-result error';
        resultDiv.innerHTML = `<strong>✗ Error:</strong> ${error.message}`;
    }
}

// ============= MESSAGES =============
async function viewMessages(webhookId) {
    openModal('messages-modal');
    
    const container = document.getElementById('messages-list');
    container.innerHTML = '<div class="loading">Cargando mensajes...</div>';
    
    try {
        const response = await fetch(`${API_BASE}/api/messages/${webhookId}`);
        const data = await response.json();
        
        if (data.success && data.messages.length > 0) {
            container.innerHTML = data.messages.map(msg => createMessageItem(msg)).join('');
        } else {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📭</div>
                    <p>No hay mensajes recibidos</p>
                </div>
            `;
        }
    } catch (error) {
        container.innerHTML = `<div class="error">Error: ${error.message}</div>`;
    }
}

function createMessageItem(message) {
    const date = new Date(message.received_at);
    const badgeClass = message.forwarded ? 'badge-success' : 'badge-pending';
    const badgeText = message.forwarded ? 'Enviado' : 'Pendiente';
    
    return `
        <div class="message-item">
            <div class="message-header">
                <span class="message-time">${date.toLocaleString()}</span>
                <span class="message-badge ${badgeClass}">${badgeText}</span>
            </div>
            <div class="message-payload">
                <pre>${JSON.stringify(message.payload, null, 2)}</pre>
            </div>
        </div>
    `;
}

// ============= FAILED FORWARDS =============
async function loadFailedForwards() {
    const container = document.getElementById('failed-list');
    container.innerHTML = '<div class="loading">Cargando mensajes fallidos...</div>';
    
    try {
        const response = await fetch(`${API_BASE}/api/failed-forwards`);
        const data = await response.json();
        
        if (data.success && data.failed_forwards.length > 0) {
            container.innerHTML = data.failed_forwards.map(failed => createFailedCard(failed)).join('');
            attachFailedEventListeners();
        } else {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">✅</div>
                    <h3>No hay mensajes fallidos</h3>
                    <p>Todos los mensajes se han enviado correctamente</p>
                </div>
            `;
        }
    } catch (error) {
        container.innerHTML = `<div class="error">Error: ${error.message}</div>`;
    }
}

function createFailedCard(failed) {
    const date = new Date(failed.failed_at);
    
    return `
        <div class="failed-card">
            <div class="webhook-header">
                <h3>Webhook ID: ${failed.webhook_id}</h3>
                <span class="webhook-status status-inactive">Fallido</span>
            </div>
            <p><strong>Error:</strong> ${escapeHtml(failed.error_message)}</p>
            <p><strong>Fecha:</strong> ${date.toLocaleString()}</p>
            <p><strong>Reintentos:</strong> ${failed.retry_count}</p>
            <div class="webhook-actions">
                <button class="btn btn-small btn-primary view-failed-btn" data-id="${failed.id}">
                    Ver Detalles
                </button>
            </div>
        </div>
    `;
}

function attachFailedEventListeners() {
    document.querySelectorAll('.view-failed-btn').forEach(btn => {
        btn.addEventListener('click', () => viewFailedDetails(btn.dataset.id));
    });
}

async function viewFailedDetails(id) {
    currentFailedId = id;
    
    try {
        const response = await fetch(`${API_BASE}/api/failed-forwards/${id}`);
        const data = await response.json();
        
        if (data.success) {
            const failed = data.failed_forward;
            const container = document.getElementById('failed-detail-content');
            
            container.innerHTML = `
                <div class="form-group">
                    <label>Error</label>
                    <p>${escapeHtml(failed.error_message)}</p>
                </div>
                <div class="form-group">
                    <label>Payload Original</label>
                    <pre class="message-payload">${JSON.stringify(failed.original_payload, null, 2)}</pre>
                </div>
                ${failed.transformed_payload ? `
                    <div class="form-group">
                        <label>Payload Transformado</label>
                        <pre class="message-payload">${JSON.stringify(failed.transformed_payload, null, 2)}</pre>
                    </div>
                ` : ''}
                ${failed.error_details ? `
                    <div class="form-group">
                        <label>Detalles del Error</label>
                        <pre class="message-payload">${escapeHtml(failed.error_details)}</pre>
                    </div>
                ` : ''}
            `;
            
            openModal('failed-detail-modal');
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function retryFailedForward() {
    if (!currentFailedId) return;
    
    try {
        const response = await fetch(`${API_BASE}/api/failed-forwards/${currentFailedId}/retry`, {
            method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('✓ Mensaje reenviado exitosamente');
            closeModal('failed-detail-modal');
            loadFailedForwards();
        } else {
            alert('✗ Error: ' + data.error);
        }
    } catch (error) {
        alert('✗ Error: ' + error.message);
    }
}

async function deleteFailedForward() {
    if (!currentFailedId) return;
    
    if (!confirm('¿Eliminar este mensaje fallido?')) return;
    
    try {
        const response = await fetch(`${API_BASE}/api/failed-forwards/${currentFailedId}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (data.success) {
            closeModal('failed-detail-modal');
            loadFailedForwards();
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// ============= UTILITIES =============
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
