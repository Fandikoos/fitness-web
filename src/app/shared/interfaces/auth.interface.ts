// Roles del backend (enum Role). Se guardan tal cual, sin el prefijo ROLE_ de Spring
export type Role = 'ADMIN' | 'USER';

// ---- Peticiones ----

// POST /auth/login. El backend solo exige que no estén vacíos
export interface LoginRequest {
    email: string;
    password: string;
}

// POST /auth/register. Mismas reglas que el backend:
// email con formato válido (máx. 255), contraseña de 8 a 72 caracteres, nombre obligatorio (máx. 255)
export interface RegisterRequest {
    email: string;
    password: string;
    displayName: string;
    // Código que solo conocen los invitados (máx. 255). Si no coincide, el backend responde 403
    inviteCode: string;
}

// ---- Respuestas ----

// Respuesta del login (LoginResponse en el backend)
export interface AuthResponse {
    // El JWT, que se enviará como "Authorization: Bearer <accessToken>"
    accessToken: string;
    // Instant en el backend → llega como string ISO 8601 en UTC. Coincide con el claim "exp"
    expiresAt: string;
}

// Respuesta del registro (UserResponse en el backend). Nunca incluye la contraseña
export interface UserResponse {
    id: number;
    email: string;
    displayName: string;
    role: Role;
    // LocalDateTime → string "yyyy-MM-ddTHH:mm:ss" sin zona horaria
    createdAt: string;
}

// ---- Token ----

// Payload (claims) del JWT tal y como lo firma el backend (JwtTokenProvider).
// Va firmado pero NO cifrado: el front puede leerlo, pero no comprobar la firma
export interface JwtPayload {
    // Id del usuario, como string (claim estándar "subject")
    sub: string;
    email: string;
    // Puede llevar tildes y ñ: por eso hay que decodificar el payload como UTF-8
    displayName: string;
    roles: Role[];
    // Fechas en SEGUNDOS desde 1970 (no milisegundos como Date.now())
    iat: number;
    exp: number;
}

// Usuario de la sesión actual, ya "limpio" para usarlo en la app
export interface CurrentUser {
    id: number;
    email: string;
    displayName: string;
    roles: Role[];
}
