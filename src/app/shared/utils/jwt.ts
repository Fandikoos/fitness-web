import { CurrentUser, JwtPayload } from '../interfaces/auth.interface';

// Funciones puras para LEER un JWT. El front no puede comprobar la firma (no tiene el secreto):
// solo lee el payload para saber quién es el usuario y cuándo caduca el token.

/**
 * Decodifica el payload (la parte central) de un JWT.
 * Devuelve null si el token no tiene el formato esperado.
 */
export function decodeJwtPayload(token: string): JwtPayload | null {
    // Un JWT son tres trozos separados por puntos: header.payload.firma
    const parts = token.split('.');
    if (parts.length !== 3) {
        return null;
    }

    try {
        // 1. Base64URL → Base64 normal: '-' pasa a '+' y '_' pasa a '/'.
        //    (atob() tolera que falte el relleno '=', así que no hace falta añadirlo)
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');

        // 2. atob() devuelve un string "binario": un carácter por BYTE, no texto UTF-8.
        //    Una 'é' ocupa 2 bytes en UTF-8 y saldría como 'Ã©' si se usara tal cual.
        const binary = atob(base64);

        // 3. Se pasa a un array de bytes y TextDecoder lo interpreta como UTF-8 → 'é'
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
        const json = new TextDecoder().decode(bytes);

        const payload: unknown = JSON.parse(json);
        return isJwtPayload(payload) ? payload : null;
    } catch {
        // Base64 o JSON inválidos: el token está corrupto o lo han modificado a mano
        return null;
    }
}

/**
 * Comprueba en tiempo de ejecución que el JSON tiene la forma de JwtPayload.
 * Un "as JwtPayload" no comprueba nada (las interfaces desaparecen al compilar): sin esto, un token
 * sin "exp" no caducaría nunca (NaN <= ahora es false) y uno sin "displayName" rompería el navbar.
 * "payload is JwtPayload" es un type guard: si devuelve true, TypeScript trata el valor como JwtPayload.
 */
function isJwtPayload(payload: unknown): payload is JwtPayload {
    if (typeof payload !== 'object' || payload === null) {
        return false;
    }
    const p = payload as Record<string, unknown>;
    return (
        typeof p['sub'] === 'string' &&
        typeof p['email'] === 'string' &&
        typeof p['displayName'] === 'string' &&
        Array.isArray(p['roles']) &&
        typeof p['exp'] === 'number'
    );
}

/** Convierte el payload "crudo" del token en el usuario que usa la app. */
export function toCurrentUser(payload: JwtPayload): CurrentUser {
    return {
        // "sub" llega como string ("5"); en la app los ids son números
        id: Number(payload.sub),
        email: payload.email,
        displayName: payload.displayName,
        roles: payload.roles,
    };
}

/**
 * true si el token ya ha caducado (o no se puede leer).
 * Se calcula con la hora del momento en que se llama: NO es reactivo.
 */
export function isJwtExpired(payload: JwtPayload | null): boolean {
    // exp viene en SEGUNDOS y Date.now() en MILISEGUNDOS → se multiplica por 1000
    return payload === null || payload.exp * 1000 <= Date.now();
}
