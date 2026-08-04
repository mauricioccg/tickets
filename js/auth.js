// Módulo de Autenticación y Registro de Usuarios

class AuthManager {
    // Variable temporal para flujo de validación por correo
    static pendingRegistration = null;

    static login(email, password) {
        const user = StorageManager.findUserByEmail(email);
        
        if (!user) {
            return { success: false, error: 'No existe una cuenta registrada con este correo electrónico.' };
        }

        if (user.password !== password) {
            return { success: false, error: 'Contraseña incorrecta. Por favor verifique sus datos.' };
        }

        if (!user.verified) {
            return { success: false, error: 'Su cuenta aún no ha validado el correo electrónico.' };
        }

        const session = StorageManager.setCurrentSession(user);
        return { success: true, user: session };
    }

    static logout() {
        StorageManager.clearCurrentSession();
    }

    // Iniciar flujo de registro de Cliente con simulación de token por correo
    static initiateClientRegistration(data) {
        // Validar si el email ya existe
        if (StorageManager.findUserByEmail(data.email)) {
            return { success: false, error: 'El correo electrónico ya se encuentra registrado en el sistema.' };
        }

        // Validar si el CUIT ya existe
        if (StorageManager.findUserByCuit(data.cuit)) {
            return { success: false, error: 'El CUIT/CUIL ingresado ya posee una cuenta registrada.' };
        }

        // Generar código de verificación simulado de 6 dígitos
        const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

        this.pendingRegistration = {
            id: 'user_' + Date.now(),
            nombre: data.nombre,
            cuit: data.cuit,
            email: data.email.toLowerCase(),
            password: data.password,
            role: 'cliente',
            verified: false,
            code: verificationCode,
            fecha_alta: new Date().toISOString()
        };

        return {
            success: true,
            code: verificationCode,
            email: data.email,
            message: `Se ha enviado un código de validación al correo ${data.email}. (Código simulado: ${verificationCode})`
        };
    }

    // Confirmar código de verificación de correo
    static verifyEmailCode(inputCode) {
        if (!this.pendingRegistration) {
            return { success: false, error: 'No hay ningún proceso de registro pendiente.' };
        }

        if (inputCode.trim() !== this.pendingRegistration.code) {
            return { success: false, error: 'El código ingresado es incorrecto. Verifique el código enviado a su correo.' };
        }

        // Activar y guardar usuario
        const newUser = { ...this.pendingRegistration, verified: true };
        delete newUser.code;

        StorageManager.addUser(newUser);
        this.pendingRegistration = null;

        // Autologin del cliente registrado
        StorageManager.setCurrentSession(newUser);

        return {
            success: true,
            user: newUser,
            message: '¡Correo verificado con éxito! Su cuenta de usuario ha sido activada.'
        };
    }

    // Alta de cuentas de Técnico (Solo realizable por el usuario Administrador)
    static createTechnicianAccount(techData) {
        const currentSession = StorageManager.getCurrentSession();
        
        if (!currentSession || currentSession.role !== 'admin') {
            return { success: false, error: 'Operación denegada. Solo un usuario Administrador puede dar de alta a los técnicos.' };
        }

        if (StorageManager.findUserByEmail(techData.email)) {
            return { success: false, error: 'El correo electrónico ya está registrado en el sistema.' };
        }

        const newTech = {
            id: 'tech_' + Date.now(),
            nombre: techData.nombre,
            cuit: techData.cuit || '20-00000000-0',
            email: techData.email.toLowerCase(),
            password: techData.password,
            especialidad: techData.especialidad || 'Soporte Técnico Informático',
            role: 'tecnico',
            verified: true,
            fecha_alta: new Date().toISOString()
        };

        StorageManager.addUser(newTech);
        return { success: true, user: newTech };
    }
}
