// Lógica Principal de la Aplicación y Control de Interfaz Mantine UI

let currentClientFilter = 'todos';
let currentTechTab = 'cola';
let selectedBatchTickets = new Set();

// Inicialización al cargar el DOM
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    setupTheme();
    populateSelectOptions();
    checkSessionAndUpdateUI();
}

// Configuración de Tema (Dark / Light Mantine Mode)
function setupTheme() {
    const savedTheme = localStorage.getItem('mantine_theme') || 'light';
    document.documentElement.setAttribute('data-mantine-color-scheme', savedTheme);
    updateThemeButtonText(savedTheme);

    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-mantine-color-scheme');
            const next = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-mantine-color-scheme', next);
            localStorage.setItem('mantine_theme', next);
            updateThemeButtonText(next);
        });
    }
}

function updateThemeButtonText(theme) {
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
        btn.innerHTML = theme === 'dark' ? '☀️ Tema Claro' : '🌙 Tema Oscuro';
    }
}

// Poblar desplegables de dependencias y tipos de incidentes
function populateSelectOptions() {
    const selectDep = document.getElementById('ticketDependencia');
    if (selectDep) {
        selectDep.innerHTML = '<option value="">-- Seleccionar Dependencia Oficial --</option>';
        DEPENDENCIAS.forEach(dep => {
            const opt = document.createElement('option');
            opt.value = dep;
            opt.textContent = dep;
            selectDep.appendChild(opt);
        });
    }

    const selectTipo = document.getElementById('ticketTipo');
    if (selectTipo) {
        selectTipo.innerHTML = '<option value="">-- Seleccionar Categoría de Incidente --</option>';
        TIPOS_INCIDENTE.forEach(tipo => {
            const opt = document.createElement('option');
            opt.value = tipo.id;
            opt.textContent = `${tipo.icon} ${tipo.label}`;
            selectTipo.appendChild(opt);
        });
    }
}

// Control de Sesión y Renderizado de Vistas
function checkSessionAndUpdateUI() {
    const session = StorageManager.getCurrentSession();
    const headerSection = document.getElementById('userHeaderSection');

    // Ocultar todas las secciones de vista
    document.querySelectorAll('.view-section').forEach(sec => sec.style.display = 'none');

    if (!session) {
        // No hay usuario logueado -> Mostrar Login/Registro
        if (headerSection) {
            headerSection.innerHTML = `
                <span class="mantine-Text mantine-Text--dimmed" style="font-size: 13px;">Acceso General</span>
            `;
        }
        document.getElementById('viewAuth').style.display = 'block';
    } else {
        // Usuario logueado -> Renderizar cabecera con Badge
        let roleBadgeClass = 'mantine-Badge--pendiente';
        let roleLabel = 'Cliente';

        if (session.role === 'tecnico') {
            roleBadgeClass = 'mantine-Badge--tech';
            roleLabel = 'Técnico';
        } else if (session.role === 'admin') {
            roleBadgeClass = 'mantine-Badge--en_resolucion';
            roleLabel = 'Administrador';
        }

        if (headerSection) {
            headerSection.innerHTML = `
                <div style="text-align: right; line-height: 1.2;">
                    <div class="mantine-Text mantine-Text--bold">${escapeHtml(session.nombre)}</div>
                    <span class="mantine-Badge ${roleBadgeClass}" style="font-size: 10px; margin-top: 2px;">${roleLabel}</span>
                </div>
                <button class="mantine-Button mantine-Button--outline mantine-Button--sm" onclick="handleLogout()">
                    Cerrar Sesión 🚪
                </button>
            `;
        }

        // Cargar vista según rol
        if (session.role === 'cliente') {
            document.getElementById('viewClientDashboard').style.display = 'block';
            renderClientDashboard();
        } else {
            // técnico o admin
            document.getElementById('viewTechDashboard').style.display = 'block';
            renderTechDashboard();
        }
    }
}

// ----------------------------------------------------
// NAVEGACIÓN AUTH (LOGIN / REGISTRO)
// ----------------------------------------------------
function switchAuthTab(tab) {
    const loginBtn = document.getElementById('tabAuthLoginBtn');
    const regBtn = document.getElementById('tabAuthRegisterBtn');
    const formLogin = document.getElementById('formLogin');
    const formRegister = document.getElementById('formRegister');

    if (tab === 'login') {
        loginBtn.classList.add('active');
        regBtn.classList.remove('active');
        formLogin.style.display = 'block';
        formRegister.style.display = 'none';
    } else {
        regBtn.classList.add('active');
        loginBtn.classList.remove('active');
        formRegister.style.display = 'block';
        formLogin.style.display = 'none';
    }
}

function handleLoginSubmit(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const pass = document.getElementById('loginPassword').value;

    const res = AuthManager.login(email, pass);
    if (res.success) {
        showNotification('¡Bienvenido!', `Has ingresado correctamente como ${res.user.nombre}.`, 'success');
        checkSessionAndUpdateUI();
    } else {
        showNotification('Error de Autenticación', res.error, 'error');
    }
}

function handleRegisterSubmit(e) {
    e.preventDefault();
    const data = {
        nombre: document.getElementById('regNombre').value,
        cuit: document.getElementById('regCuit').value,
        email: document.getElementById('regEmail').value,
        password: document.getElementById('regPassword').value
    };

    const res = AuthManager.initiateClientRegistration(data);
    if (res.success) {
        document.getElementById('verifyEmailText').textContent = res.message;
        openModal('modalVerifyEmail');
        showNotification('Código Generado', `Se ha generado el código de prueba: ${res.code}`, 'warning');
    } else {
        showNotification('Error en Registro', res.error, 'error');
    }
}

function handleVerifyEmailSubmit(e) {
    e.preventDefault();
    const code = document.getElementById('verifyCodeInput').value;
    const res = AuthManager.verifyEmailCode(code);

    if (res.success) {
        closeModal('modalVerifyEmail');
        showNotification('Cuenta Verificada', res.message, 'success');
        checkSessionAndUpdateUI();
    } else {
        showNotification('Código Inválido', res.error, 'error');
    }
}

function handleLogout() {
    AuthManager.logout();
    showNotification('Sesión Finalizada', 'Has cerrado sesión correctamente.', 'info');
    checkSessionAndUpdateUI();
}

// ----------------------------------------------------
// VISTA CLIENTE
// ----------------------------------------------------
function renderClientDashboard() {
    const session = StorageManager.getCurrentSession();
    if (!session) return;

    const allTickets = StorageManager.getTickets();
    // Filtrar tickets pertenecientes al cliente logueado
    const clientTickets = allTickets.filter(t => t.cliente_id === session.id || t.cliente_email === session.email);

    // Actualizar Estadísticas
    const countTotal = clientTickets.length;
    const countPendientes = clientTickets.filter(t => t.estado === 'pendiente').length;
    const countProceso = clientTickets.filter(t => t.estado === 'en_resolucion').length;
    const countResueltos = clientTickets.filter(t => t.estado === 'resuelto').length;

    document.getElementById('statClientTotal').textContent = countTotal;
    document.getElementById('statClientPendientes').textContent = countPendientes;
    document.getElementById('statClientProceso').textContent = countProceso;
    document.getElementById('statClientResueltos').textContent = countResueltos;

    // Filtrar según tab activa
    let filtered = clientTickets;
    if (currentClientFilter !== 'todos') {
        filtered = clientTickets.filter(t => t.estado === currentClientFilter);
    }

    const container = document.getElementById('clientTicketsContainer');
    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="mantine-Card" style="text-align: center; padding: 40px;">
                <div style="font-size: 32px; margin-bottom: 8px;">📭</div>
                <h3 class="mantine-Title">No hay tickets registradas</h3>
                <p class="mantine-Text mantine-Text--dimmed">No se encontraron tickets con el filtro seleccionado.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(t => createClientTicketCardHtml(t)).join('');
}

function filterClientTickets(status, btnElement) {
    currentClientFilter = status;
    document.querySelectorAll('#viewClientDashboard .mantine-Tabs-tab').forEach(b => b.classList.remove('active'));
    if (btnElement) btnElement.classList.add('active');
    renderClientDashboard();
}

function createClientTicketCardHtml(ticket) {
    const badgeHtml = getStatusBadgeHtml(ticket.estado);
    const tipoObj = TIPOS_INCIDENTE.find(tp => tp.id === ticket.tipo_incidente) || { icon: '💻', label: ticket.tipo_incidente };

    let footerInfo = '';
    if (ticket.estado === 'en_resolucion') {
        footerInfo = `
            <div style="margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--mantine-color-border); font-size: 13px;">
                <strong>⚙️ En atención por:</strong> ${escapeHtml(ticket.tecnico_nombre || 'Técnico asignado')} 
                <span class="mantine-Text--dimmed">(${formatDate(ticket.fecha_asignacion)})</span>
            </div>
        `;
    } else if (ticket.estado === 'resuelto') {
        footerInfo = `
            <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--mantine-color-green-6); background: var(--mantine-color-green-0); padding: 12px; border-radius: var(--mantine-radius-md);">
                <div style="font-weight: 700; color: #2b8a3e; margin-bottom: 4px;">✅ Solución Técnica Aplicada (${formatDate(ticket.fecha_resolucion)}):</div>
                <div style="font-size: 13px; color: var(--mantine-color-text); white-space: pre-wrap;">${escapeHtml(ticket.informe_solucion || 'Sin informe registrado')}</div>
                <div style="font-size: 11px; color: var(--mantine-color-dimmed); margin-top: 4px;">Técnico a cargo: ${escapeHtml(ticket.tecnico_nombre || 'Soporte TI')}</div>
            </div>
        `;
    }

    return `
        <div class="mantine-Card mantine-Card--hoverable">
            <div class="mantine-Card-header">
                <div>
                    <span class="mantine-Text mantine-Text--bold" style="font-size: 16px; color: var(--mantine-color-blue-6);">${ticket.id}</span>
                    <span class="mantine-Text mantine-Text--dimmed" style="font-size: 12px; margin-left: 8px;">📅 Generado: ${formatDate(ticket.fecha_creacion)}</span>
                </div>
                ${badgeHtml}
            </div>

            <div style="margin-bottom: 10px;">
                <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 6px;">
                    <span style="font-size: 18px;">${tipoObj.icon}</span>
                    <strong style="font-size: 15px;">${escapeHtml(tipoObj.label)}</strong>
                </div>
                <div style="font-size: 13px; color: var(--mantine-color-dimmed); margin-bottom: 8px;">
                    <strong>🏛️ Dependencia:</strong> ${escapeHtml(ticket.dependencia)}
                </div>
                <div class="mantine-Text" style="white-space: pre-wrap; background: var(--mantine-color-body); padding: 10px; border-radius: var(--mantine-radius-sm); border: 1px solid var(--mantine-color-border);">
                    ${escapeHtml(ticket.detalles)}
                </div>
            </div>

            ${footerInfo}
        </div>
    `;
}

function openNewTicketModal() {
    const session = StorageManager.getCurrentSession();
    if (!session) return;

    document.getElementById('ticketSolicitante').value = `${session.nombre} (CUIT: ${session.cuit})`;
    document.getElementById('ticketFechaGeneracion').value = new Date().toLocaleString('es-AR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    }) + ' hs. (Automática)';

    document.getElementById('formNewTicket').reset();
    document.getElementById('ticketSolicitante').value = `${session.nombre} (CUIT: ${session.cuit})`;
    document.getElementById('ticketFechaGeneracion').value = new Date().toLocaleString('es-AR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    }) + ' hs. (Automática)';

    openModal('modalNewTicket');
}

function handleCreateTicketSubmit(e) {
    e.preventDefault();
    const session = StorageManager.getCurrentSession();
    if (!session) return;

    const dep = document.getElementById('ticketDependencia').value;
    const tipoId = document.getElementById('ticketTipo').value;
    const detalles = document.getElementById('ticketDetalles').value;

    const tipoObj = TIPOS_INCIDENTE.find(t => t.id === tipoId);

    const newTicket = StorageManager.createTicket({
        cliente_id: session.id,
        cliente_nombre: session.nombre,
        cliente_email: session.email,
        dependencia: dep,
        tipo_incidente: tipoId,
        tipo_label: tipoObj ? tipoObj.label : tipoId,
        detalles: detalles
    });

    closeModal('modalNewTicket');
    showNotification('Ticket Generado', `Su ticket #${newTicket.id} ha sido registrado correctamente con fecha inalterable.`, 'success');
    renderClientDashboard();
}

// ----------------------------------------------------
// VISTA TÉCNICOS Y ADMINISTRACIÓN
// ----------------------------------------------------
function renderTechDashboard() {
    const session = StorageManager.getCurrentSession();
    if (!session) return;

    const allTickets = StorageManager.getTickets();
    const colaTickets = allTickets.filter(t => t.estado === 'pendiente');
    const misTickets = allTickets.filter(t => t.estado === 'en_resolucion' && t.tecnico_id === session.id);
    const historialTickets = allTickets.filter(t => t.estado === 'resuelto');

    // Actualizar Estadísticas
    document.getElementById('statTechCola').textContent = colaTickets.length;
    document.getElementById('statTechMisTickets').textContent = misTickets.length;
    document.getElementById('statTechResueltos').textContent = historialTickets.length;

    // Mostrar pestaña de Admin si corresponde
    const isAdmin = session.role === 'admin';
    document.getElementById('adminActionsHeader').style.display = isAdmin ? 'block' : 'none';
    document.getElementById('tabAdminTechs').style.display = isAdmin ? 'block' : 'none';

    // Renderizar según sub-pestaña activa
    renderTechColaContainer(colaTickets);
    renderTechMisTicketsContainer(misTickets);
    renderTechHistorialContainer(historialTickets);

    if (isAdmin) {
        renderTechniciansTable();
    }
}

function switchTechTab(tab, btnElement) {
    currentTechTab = tab;
    document.querySelectorAll('#viewTechDashboard .mantine-Tabs-tab').forEach(b => b.classList.remove('active'));
    if (btnElement) btnElement.classList.add('active');

    document.querySelectorAll('.tech-tab-content').forEach(c => c.style.display = 'none');

    if (tab === 'cola') document.getElementById('techTabCola').style.display = 'block';
    if (tab === 'mis_tickets') document.getElementById('techTabMisTickets').style.display = 'block';
    if (tab === 'historial') document.getElementById('techTabHistorial').style.display = 'block';
    if (tab === 'gestion_techs') document.getElementById('techTabGestionTechs').style.display = 'block';
}

// Render Cola General (Pendientes de Asignación)
function renderTechColaContainer(tickets) {
    const container = document.getElementById('techColaContainer');

    if (tickets.length === 0) {
        container.innerHTML = `
            <div class="mantine-Card" style="text-align: center; padding: 40px;">
                <div style="font-size: 32px; margin-bottom: 8px;">✨</div>
                <h3 class="mantine-Title">Cola General Vacía</h3>
                <p class="mantine-Text mantine-Text--dimmed">No hay tickets pendientes de atención en este momento.</p>
            </div>
        `;
        updateBatchButton();
        return;
    }

    container.innerHTML = tickets.map(t => {
        const isChecked = selectedBatchTickets.has(t.id) ? 'checked' : '';
        const tipoObj = TIPOS_INCIDENTE.find(tp => tp.id === t.tipo_incidente) || { icon: '💻', label: t.tipo_incidente };

        return `
            <div class="mantine-Card mantine-Card--hoverable">
                <div class="mantine-Card-header">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <input type="checkbox" style="width: 18px; height: 18px; cursor: pointer;" ${isChecked} onchange="toggleSelectBatchTicket('${t.id}', this.checked)">
                        <span class="mantine-Text mantine-Text--bold" style="font-size: 16px; color: var(--mantine-color-blue-6);">${t.id}</span>
                        <span class="mantine-Text mantine-Text--dimmed" style="font-size: 12px;">📅 Creado: ${formatDate(t.fecha_creacion)}</span>
                    </div>
                    ${getStatusBadgeHtml(t.estado)}
                </div>

                <div style="margin-bottom: 14px;">
                    <div style="font-size: 13px; margin-bottom: 4px;">
                        <strong>👤 Solicitante:</strong> ${escapeHtml(t.cliente_nombre)} (${escapeHtml(t.cliente_email)})
                    </div>
                    <div style="font-size: 13px; margin-bottom: 6px;">
                        <strong>🏛️ Dependencia:</strong> ${escapeHtml(t.dependencia)}
                    </div>
                    <div style="display: flex; gap: 6px; align-items: center; margin-bottom: 8px; font-weight: 600;">
                        <span>${tipoObj.icon}</span> ${escapeHtml(tipoObj.label)}
                    </div>
                    <div class="mantine-Text" style="white-space: pre-wrap; background: var(--mantine-color-body); padding: 10px; border-radius: var(--mantine-radius-sm); border: 1px solid var(--mantine-color-border);">
                        ${escapeHtml(t.detalles)}
                    </div>
                </div>

                <div style="display: flex; justify-content: flex-end;">
                    <button class="mantine-Button mantine-Button--filled mantine-Button--sm" onclick="handleSingleTakeTicket('${t.id}')">
                        ✋ Tomar Ticket Inmediatamente
                    </button>
                </div>
            </div>
        `;
    }).join('');

    updateBatchButton();
}

function toggleSelectBatchTicket(id, checked) {
    if (checked) {
        selectedBatchTickets.add(id);
    } else {
        selectedBatchTickets.delete(id);
    }
    updateBatchButton();
}

function updateBatchButton() {
    const btn = document.getElementById('btnBatchTake');
    if (btn) {
        btn.disabled = selectedBatchTickets.size === 0;
        btn.innerHTML = `⚡ Tomar Tickets Seleccionados (${selectedBatchTickets.size})`;
    }
}

function handleSingleTakeTicket(ticketId) {
    const session = StorageManager.getCurrentSession();
    if (!session) return;

    const count = StorageManager.assignTicketsToTechnician([ticketId], session);
    if (count > 0) {
        selectedBatchTickets.delete(ticketId);
        showNotification('Ticket Tomado', `El ticket #${ticketId} ha sido autoasignado a tu cola de atención.`, 'success');
        renderTechDashboard();
    }
}

function handleBatchTakeTickets() {
    const session = StorageManager.getCurrentSession();
    if (!session || selectedBatchTickets.size === 0) return;

    const idsArray = Array.from(selectedBatchTickets);
    const count = StorageManager.assignTicketsToTechnician(idsArray, session);
    
    selectedBatchTickets.clear();
    showNotification('Autoasignación Masiva', `Se han tomado ${count} tickets a tu nombre correctamente.`, 'success');
    renderTechDashboard();
}

// Render Mis Tickets en Tratamiento
function renderTechMisTicketsContainer(tickets) {
    const container = document.getElementById('techMisTicketsContainer');

    if (tickets.length === 0) {
        container.innerHTML = `
            <div class="mantine-Card" style="text-align: center; padding: 40px;">
                <div style="font-size: 32px; margin-bottom: 8px;">☕</div>
                <h3 class="mantine-Title">Sin Tickets en Tratamiento</h3>
                <p class="mantine-Text mantine-Text--dimmed">Actualmente no tienes tickets asignados en resolución.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = tickets.map(t => {
        const tipoObj = TIPOS_INCIDENTE.find(tp => tp.id === t.tipo_incidente) || { icon: '💻', label: t.tipo_incidente };

        return `
            <div class="mantine-Card mantine-Card--hoverable">
                <div class="mantine-Card-header">
                    <div>
                        <span class="mantine-Text mantine-Text--bold" style="font-size: 16px; color: var(--mantine-color-blue-6);">${t.id}</span>
                        <span class="mantine-Text mantine-Text--dimmed" style="font-size: 12px; margin-left: 8px;">⚙️ Asignado: ${formatDate(t.fecha_asignacion)}</span>
                    </div>
                    ${getStatusBadgeHtml(t.estado)}
                </div>

                <div style="margin-bottom: 14px;">
                    <div style="font-size: 13px; margin-bottom: 4px;">
                        <strong>👤 Cliente:</strong> ${escapeHtml(t.cliente_nombre)} (${escapeHtml(t.cliente_email)})
                    </div>
                    <div style="font-size: 13px; margin-bottom: 6px;">
                        <strong>🏛️ Dependencia:</strong> ${escapeHtml(t.dependencia)}
                    </div>
                    <div style="display: flex; gap: 6px; align-items: center; margin-bottom: 8px; font-weight: 600;">
                        <span>${tipoObj.icon}</span> ${escapeHtml(tipoObj.label)}
                    </div>
                    <div class="mantine-Text" style="white-space: pre-wrap; background: var(--mantine-color-body); padding: 10px; border-radius: var(--mantine-radius-sm); border: 1px solid var(--mantine-color-border);">
                        ${escapeHtml(t.detalles)}
                    </div>
                </div>

                <div style="display: flex; justify-content: flex-end;">
                    <button class="mantine-Button mantine-Button--teal" onclick="openSolveTicketModal('${t.id}')">
                        📝 Elaborar Informe y Dar Solución
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// Render Historial Resueltos
function renderTechHistorialContainer(tickets) {
    const container = document.getElementById('techHistorialContainer');

    if (tickets.length === 0) {
        container.innerHTML = `
            <div class="mantine-Card" style="text-align: center; padding: 40px;">
                <div style="font-size: 32px; margin-bottom: 8px;">📂</div>
                <h3 class="mantine-Title">Sin Historial de Resueltos</h3>
                <p class="mantine-Text mantine-Text--dimmed">Aún no hay tickets cerrados en el sistema.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = tickets.map(t => {
        const tipoObj = TIPOS_INCIDENTE.find(tp => tp.id === t.tipo_incidente) || { icon: '💻', label: t.tipo_incidente };

        return `
            <div class="mantine-Card">
                <div class="mantine-Card-header">
                    <div>
                        <span class="mantine-Text mantine-Text--bold" style="font-size: 16px; color: #2b8a3e;">${t.id}</span>
                        <span class="mantine-Text mantine-Text--dimmed" style="font-size: 12px; margin-left: 8px;">✅ Resuelto: ${formatDate(t.fecha_resolucion)}</span>
                    </div>
                    ${getStatusBadgeHtml(t.estado)}
                </div>

                <div style="margin-bottom: 12px;">
                    <div style="font-size: 13px;">
                        <strong>👤 Solicitante:</strong> ${escapeHtml(t.cliente_nombre)} | <strong>🏛️ Dependencia:</strong> ${escapeHtml(t.dependencia)}
                    </div>
                    <div style="font-size: 13px; color: var(--mantine-color-dimmed); margin-top: 2px;">
                        <strong>Técnico Responsable:</strong> ${escapeHtml(t.tecnico_nombre || 'Soporte TI')}
                    </div>
                </div>

                <div style="background: var(--mantine-color-green-0); padding: 12px; border-radius: var(--mantine-radius-md); border: 1px solid #8ce99a;">
                    <div style="font-weight: 700; color: #2b8a3e; margin-bottom: 4px;">Informe de Solución:</div>
                    <div style="font-size: 13px; color: var(--mantine-color-text); white-space: pre-wrap;">${escapeHtml(t.informe_solucion)}</div>
                </div>
            </div>
        `;
    }).join('');
}

// Modal Cierre / Resolución
function openSolveTicketModal(ticketId) {
    const ticket = StorageManager.getTicketById(ticketId);
    if (!ticket) return;

    document.getElementById('solveTicketId').value = ticket.id;
    document.getElementById('solveTicketHeader').textContent = `Ticket ${ticket.id} - Solicitado por ${ticket.cliente_nombre}`;
    document.getElementById('solveTicketDetails').textContent = `${ticket.dependencia} (${ticket.tipo_label}): ${ticket.detalles}`;
    document.getElementById('solveInforme').value = '';

    openModal('modalSolveTicket');
}

function handleSolveTicketSubmit(e) {
    e.preventDefault();
    const session = StorageManager.getCurrentSession();
    if (!session) return;

    const ticketId = document.getElementById('solveTicketId').value;
    const informe = document.getElementById('solveInforme').value;

    const resolved = StorageManager.resolveTicket(ticketId, informe, session);
    if (resolved) {
        closeModal('modalSolveTicket');
        showNotification('Ticket Resuelto', `El ticket #${ticketId} ha sido cerrado exitosamente. El cliente ahora verá el estado como "Resuelto".`, 'success');
        renderTechDashboard();
    }
}

// ----------------------------------------------------
// GESTIÓN DE TÉCNICOS (ADMINISTRADOR)
// ----------------------------------------------------
function renderTechniciansTable() {
    const tbody = document.getElementById('tableTechniciansBody');
    if (!tbody) return;

    const users = StorageManager.getUsers();
    const techs = users.filter(u => u.role === 'tecnico' || u.role === 'admin');

    tbody.innerHTML = techs.map(t => `
        <tr>
            <td><strong>${escapeHtml(t.nombre)}</strong></td>
            <td>${escapeHtml(t.cuit)}</td>
            <td>${escapeHtml(t.email)}</td>
            <td><span class="mantine-Badge mantine-Badge--tech">${escapeHtml(t.especialidad || 'Soporte General')}</span></td>
            <td>${formatDate(t.fecha_alta)}</td>
        </tr>
    `).join('');
}

function openCreateTechModal() {
    document.getElementById('formCreateTech').reset();
    openModal('modalCreateTech');
}

function handleCreateTechSubmit(e) {
    e.preventDefault();
    const techData = {
        nombre: document.getElementById('techNombre').value,
        cuit: document.getElementById('techCuit').value,
        email: document.getElementById('techEmail').value,
        especialidad: document.getElementById('techEspecialidad').value,
        password: document.getElementById('techPassword').value
    };

    const res = AuthManager.createTechnicianAccount(techData);
    if (res.success) {
        closeModal('modalCreateTech');
        showNotification('Técnico Registrado', `Se ha creado la cuenta de técnico para ${res.user.nombre}.`, 'success');
        renderTechDashboard();
    } else {
        showNotification('Error al crear técnico', res.error, 'error');
    }
}

// ----------------------------------------------------
// UTILIDADES & NOTIFICACIONES (TOASTS MANTINE UI)
// ----------------------------------------------------
function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('open');
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove('open');
}

function getStatusBadgeHtml(status) {
    switch (status) {
        case 'pendiente':
            return `<span class="mantine-Badge mantine-Badge--pendiente">⏳ Pendiente</span>`;
        case 'en_resolucion':
            return `<span class="mantine-Badge mantine-Badge--en_resolucion">⚙️ En Resolución</span>`;
        case 'resuelto':
            return `<span class="mantine-Badge mantine-Badge--resuelto">✅ Resuelto</span>`;
        default:
            return `<span class="mantine-Badge">${status}</span>`;
    }
}

function formatDate(isoString) {
    if (!isoString) return '-';
    const date = new Date(isoString);
    return date.toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }) + ' hs.';
}

function showNotification(title, message, type = 'info') {
    const container = document.getElementById('notificationContainer');
    if (!container) return;

    const notif = document.createElement('div');
    notif.className = `mantine-Notification mantine-Notification--${type}`;

    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'warning') icon = '⚠️';
    if (type === 'error') icon = '❌';

    notif.innerHTML = `
        <div style="font-size: 20px;">${icon}</div>
        <div style="flex: 1;">
            <div style="font-weight: 700; font-size: 14px; margin-bottom: 2px;">${escapeHtml(title)}</div>
            <div style="font-size: 13px; color: var(--mantine-color-dimmed);">${escapeHtml(message)}</div>
        </div>
    `;

    container.appendChild(notif);

    setTimeout(() => {
        notif.style.opacity = '0';
        notif.style.transform = 'translateX(100%)';
        notif.style.transition = 'all 0.3s ease';
        setTimeout(() => notif.remove(), 300);
    }, 4500);
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
