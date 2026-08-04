// Módulo de Almacenamiento Local (LocalStorage)

const STORAGE_KEYS = {
    USERS: 'tickets_app_users_v1',
    TICKETS: 'tickets_app_tickets_v1',
    SESSION: 'tickets_app_session_v1'
};

// Datos semilla por defecto
const DEFAULT_USERS = [
    {
        id: 'user_admin',
        cuit: '20-00000000-0',
        email: 'admin@tickets.gob.ar',
        password: 'admin123',
        nombre: 'Administrador del Sistema',
        role: 'admin',
        verified: true,
        fecha_alta: new Date('2026-01-01T08:00:00').toISOString()
    },
    {
        id: 'user_tech1',
        cuit: '20-33112233-9',
        email: 'tecnico@tickets.gob.ar',
        password: 'tecnico123',
        nombre: 'Ing. Juan Pérez (Soporte TI)',
        role: 'tecnico',
        especialidad: 'Redes y Hardware',
        verified: true,
        fecha_alta: new Date('2026-01-05T09:30:00').toISOString()
    },
    {
        id: 'user_client1',
        cuit: '27-44556677-2',
        email: 'maria@tickets.gob.ar',
        password: 'usuario123',
        nombre: 'María González',
        role: 'cliente',
        verified: true,
        fecha_alta: new Date('2026-02-01T10:15:00').toISOString()
    }
];

const DEFAULT_TICKETS = [
    {
        id: 'TCK-1001',
        cliente_id: 'user_client1',
        cliente_nombre: 'María González',
        cliente_email: 'maria@tickets.gob.ar',
        dependencia: 'SUB DIRECCION DE MODERNIZACION E INFORMATICA',
        tipo_incidente: 'computadoras',
        tipo_label: 'Computadoras',
        detalles: 'La computadora principal del área de atención no enciende luego del corte de energía.',
        estado: 'pendiente', // 'pendiente', 'en_resolucion', 'resuelto'
        fecha_creacion: new Date(Date.now() - 3600000 * 5).toISOString(), // hace 5hs
        fecha_asignacion: null,
        fecha_resolucion: null,
        tecnico_id: null,
        tecnico_nombre: null,
        informe_solucion: null
    },
    {
        id: 'TCK-1002',
        cliente_id: 'user_client1',
        cliente_nombre: 'María González',
        cliente_email: 'maria@tickets.gob.ar',
        dependencia: 'DIRECCION DE RENTAS',
        tipo_incidente: 'impresoras',
        tipo_label: 'Impresoras',
        detalles: 'Impresora LaserJet emite código de error 50.4 y no toma las hojas de la bandeja 2.',
        estado: 'en_resolucion',
        fecha_creacion: new Date(Date.now() - 3600000 * 24).toISOString(), // hace 24hs
        fecha_asignacion: new Date(Date.now() - 3600000 * 3).toISOString(), // hace 3hs
        fecha_resolucion: null,
        tecnico_id: 'user_tech1',
        tecnico_nombre: 'Ing. Juan Pérez (Soporte TI)',
        informe_solucion: null
    },
    {
        id: 'TCK-1003',
        cliente_id: 'user_client1',
        cliente_nombre: 'María González',
        cliente_email: 'maria@tickets.gob.ar',
        dependencia: 'TESORERIA',
        tipo_incidente: 'acceso_internet',
        tipo_label: 'Acceso a Internet',
        detalles: 'Imposibilidad de ingresar a la banca empresa y servicios web externos desde la oficina 4.',
        estado: 'resuelto',
        fecha_creacion: new Date(Date.now() - 3600000 * 48).toISOString(),
        fecha_asignacion: new Date(Date.now() - 3600000 * 36).toISOString(),
        fecha_resolucion: new Date(Date.now() - 3600000 * 12).toISOString(),
        tecnico_id: 'user_tech1',
        tecnico_nombre: 'Ing. Juan Pérez (Soporte TI)',
        informe_solucion: 'Se reemplazó el latiguillo UTP dañado en la roseta de red y se reconfiguró la puerta de enlace en el servidor DNS.'
    }
];

class StorageManager {
    static init() {
        if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.TICKETS)) {
            localStorage.setItem(STORAGE_KEYS.TICKETS, JSON.stringify(DEFAULT_TICKETS));
        }
    }

    // Usuarios
    static getUsers() {
        this.init();
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS)) || [];
    }

    static saveUsers(users) {
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    }

    static findUserByEmail(email) {
        const users = this.getUsers();
        return users.find(u => u.email.toLowerCase() === email.toLowerCase());
    }

    static findUserByCuit(cuit) {
        const users = this.getUsers();
        return users.find(u => u.cuit === cuit);
    }

    static addUser(user) {
        const users = this.getUsers();
        users.push(user);
        this.saveUsers(users);
        return user;
    }

    // Tickets
    static getTickets() {
        this.init();
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.TICKETS)) || [];
    }

    static saveTickets(tickets) {
        localStorage.setItem(STORAGE_KEYS.TICKETS, JSON.stringify(tickets));
    }

    static getTicketById(id) {
        const tickets = this.getTickets();
        return tickets.find(t => t.id === id);
    }

    static createTicket(data) {
        const tickets = this.getTickets();
        const nextIdNumber = 1000 + tickets.length + 1;
        const newTicket = {
            id: `TCK-${nextIdNumber}`,
            cliente_id: data.cliente_id,
            cliente_nombre: data.cliente_nombre,
            cliente_email: data.cliente_email,
            dependencia: data.dependencia,
            tipo_incidente: data.tipo_incidente,
            tipo_label: data.tipo_label,
            detalles: data.detalles,
            estado: 'pendiente',
            // Fecha y hora de generación inmutable
            fecha_creacion: new Date().toISOString(),
            fecha_asignacion: null,
            fecha_resolucion: null,
            tecnico_id: null,
            tecnico_nombre: null,
            informe_solucion: null
        };

        tickets.unshift(newTicket); // Al principio para ordenar por más reciente
        this.saveTickets(tickets);
        return newTicket;
    }

    static assignTicketsToTechnician(ticketIds, techUser) {
        const tickets = this.getTickets();
        const nowIso = new Date().toISOString();
        let assignedCount = 0;

        tickets.forEach(ticket => {
            if (ticketIds.includes(ticket.id) && ticket.estado === 'pendiente') {
                ticket.estado = 'en_resolucion';
                // Fecha de autoasignación inmutable
                ticket.fecha_asignacion = nowIso;
                ticket.tecnico_id = techUser.id;
                ticket.tecnico_nombre = techUser.nombre;
                assignedCount++;
            }
        });

        this.saveTickets(tickets);
        return assignedCount;
    }

    static resolveTicket(ticketId, informeSolucion, techUser) {
        const tickets = this.getTickets();
        const ticket = tickets.find(t => t.id === ticketId);
        
        if (ticket) {
            ticket.estado = 'resuelto';
            ticket.fecha_resolucion = new Date().toISOString();
            ticket.informe_solucion = informeSolucion;
            if (!ticket.tecnico_id) {
                ticket.tecnico_id = techUser.id;
                ticket.tecnico_nombre = techUser.nombre;
            }
            this.saveTickets(tickets);
            return ticket;
        }
        return null;
    }

    // Sesión
    static getCurrentSession() {
        const data = localStorage.getItem(STORAGE_KEYS.SESSION);
        return data ? JSON.parse(data) : null;
    }

    static setCurrentSession(user) {
        const sessionData = {
            id: user.id,
            email: user.email,
            nombre: user.nombre,
            cuit: user.cuit,
            role: user.role,
            loginTime: new Date().toISOString()
        };
        localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(sessionData));
        return sessionData;
    }

    static clearCurrentSession() {
        localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
}

// Inicializar almacenamiento
StorageManager.init();
