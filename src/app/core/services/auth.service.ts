import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, switchMap, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthResponse,
  CurrentUser,
  LoginRequest,
  RegisterRequest,
  UserResponse,
} from '../../shared/interfaces/auth.interface';
import { decodeJwtPayload, isJwtExpired, toCurrentUser } from '../../shared/utils/jwt';

// Clave con la que se guarda el token en localStorage (se ve en DevTools → Application → Local Storage)
const TOKEN_KEY = 'fitness.accessToken';

@Service()
export class AuthService {

  private http = inject(HttpClient);
  private router = inject(Router);
  private url = environment.authUrl;

  // ---- Estado de la sesión ----

  // Fuente de verdad: el token, o null si no hay sesión.
  // Se inicializa con lo que hubiera en localStorage, así la sesión sobrevive a recargar la página
  private readonly _token = signal<string | null>(readStoredToken());

  // Versión de solo lectura para el resto de la app (la tarjeta siguiente la usará en el interceptor)
  readonly token = this._token.asReadonly();

  // Usuario derivado del token. Se recalcula solo cuando cambia _token (login/logout),
  // y cualquier plantilla que lo lea se repinta sola
  readonly currentUser = computed<CurrentUser | null>(() => {
    const token = this._token();
    if (!token) {
      return null;
    }
    const payload = decodeJwtPayload(token);
    return payload ? toCurrentUser(payload) : null;
  });

  /**
   * true si hay token y no ha caducado, comprobado AHORA.
   * Es un método y no un computed() a propósito: Date.now() no es una signal,
   * así que un computed no se enteraría de que el token ha caducado.
   */
  isTokenValid(): boolean {
    const token = this._token();
    return token !== null && !isJwtExpired(decodeJwtPayload(token));
  }

  // ---- Acciones ----
  // Devuelven Observables "fríos": no se hace ninguna petición hasta que el componente llame a subscribe().
  // Los errores (401, 409...) ya los muestra el errorInterceptor como toast: aquí solo se trata el éxito

  /** POST /auth/login. Si va bien, guarda el token y la sesión queda iniciada. */
  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.url}/login`, request).pipe(
      // tap() ejecuta un efecto secundario sin modificar el valor que sigue bajando por el pipe
      tap((response) => this.saveToken(response.accessToken)),
    );
  }

  /** POST /auth/register y, si va bien, login automático con las mismas credenciales. */
  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<UserResponse>(`${this.url}/register`, request).pipe(
      // switchMap() cambia una petición por otra: cuando termina el registro, lanza el login.
      // Quien se suscribe recibe el resultado del LOGIN, no el del registro.
      // Si el registro falla (p. ej. 409 email repetido), el login no llega a ejecutarse
      switchMap(() => this.login({ email: request.email, password: request.password })),
    );
  }

  /**
   * Cierra la sesión: borra el token y lleva al login. No llama al backend (un JWT no se puede "invalidar").
   * @param returnUrl página a la que volver tras el siguiente login (la usa el errorInterceptor
   *                  cuando la sesión caduca). Sin ella, el login llevará a la página de inicio.
   */
  logout(returnUrl?: string): void {
    this.clearToken();
    // queryParams con undefined no añade nada a la URL: queda "/login" a secas
    this.router.navigate(['/login'], { queryParams: { returnUrl } });
  }

  // ---- Persistencia (signal + localStorage siempre a la vez) ----
  // Primero la signal: si localStorage está bloqueado y lanza una excepción, la sesión
  // funciona igual en memoria (solo se pierde al recargar) en vez de romper el login o el logout

  private saveToken(token: string): void {
    this._token.set(token);
    tryStorage(() => localStorage.setItem(TOKEN_KEY, token));
  }

  private clearToken(): void {
    this._token.set(null);
    tryStorage(() => localStorage.removeItem(TOKEN_KEY));
  }
}

/** Ejecuta una operación sobre localStorage ignorando los errores (navegador que lo bloquea, cuota llena...). */
function tryStorage(operation: () => void): void {
  try {
    operation();
  } catch {
    console.warn('localStorage is not available: the session will not survive a page reload');
  }
}

/**
 * Lee el token guardado al arrancar la app.
 * Si está caducado o corrupto lo borra: no tiene sentido "restaurar" una sesión muerta.
 */
function readStoredToken(): string | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token && isJwtExpired(decodeJwtPayload(token))) {
      localStorage.removeItem(TOKEN_KEY);
      return null;
    }
    return token;
  } catch {
    // Algunos navegadores bloquean localStorage (p. ej. con las cookies desactivadas): se empieza sin sesión
    return null;
  }
}
