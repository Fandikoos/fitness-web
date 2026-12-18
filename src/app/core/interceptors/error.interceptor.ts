import { HttpErrorResponse, HttpInterceptorFn, HttpStatusCode } from "@angular/common/http";
import { inject } from "@angular/core";
import { Router } from "@angular/router";
import { catchError, throwError } from "rxjs";
import { environment } from "../../../environments/environment";
import { ErrorResponse } from "../../shared/interfaces/error-response.interface";
import { AuthService } from "../services/auth.service";
import { ToastService } from "../services/toast.service";


export const errorInterceptor: HttpInterceptorFn = (req, next) => {
    // inject() al principio: dentro del catchError ya no hay contexto de inyección
    const toastService = inject(ToastService);
    const authService = inject(AuthService);
    const router = inject(Router);

    return next(req).pipe(
        catchError((error: HttpErrorResponse) => {
            if (isSessionExpired(error, req.url)) {
                // Solo la PRIMERA petición que falla cierra la sesión: si fallan varias a la vez
                // (p. ej. el dashboard carga 3 cosas), las siguientes ya no tienen token y no hacen nada.
                // Si no, la segunda guardaría returnUrl=/login?... en vez de la página real
                if (authService.token()) {
                    authService.logout(router.url);
                }
                // Sin toast: volver al login ya explica lo que ha pasado
            } else {
                // Resto de errores (403 incluido): toast con el mensaje del backend.
                // El 401 de /auth/login con contraseña mala también acaba aquí
                toastService.error(extractMessage(error));
            }
            // Relanzar SIEMPRE, para que el componente sepa que la petición ha fallado
            return throwError(() => error);
        })
    );

}

/**
 * Un 401 significa "tu sesión ya no vale"... salvo en /auth (login, registro) que es por tema de credenciales incorrectas,
 * donde significa "credenciales incorrectas" y hay que mostrar el mensaje sin redirigir.
 */
function isSessionExpired(error: HttpErrorResponse, url: string): boolean {
    return error.status === HttpStatusCode.Unauthorized && !url.startsWith(environment.authUrl);
}

function extractMessage(error: HttpErrorResponse): string {
    if (error.status === 0) {
        return 'No se puede conectar con el servidor. Inténtalo de nuevo más tarde.';
    }

    const body = error.error as ErrorResponse | null;

    if (body?.errors?.length) {
        return `${body.message}: ${body.errors.join(', ')}`;
    }
    if (body?.message) {
        // El 429 de /auth (demasiados intentos) también llega aquí: el backend ya dice cuántos segundos esperar
        return body.message;
    }
    // 429 sin cuerpo (p. ej. si algún día lo corta el proxy): la cabecera Retry-After trae los segundos
    if (error.status === HttpStatusCode.TooManyRequests) {
        const retryAfter = error.headers.get('Retry-After');
        return retryAfter
            ? `Demasiados intentos. Vuelve a intentarlo en ${retryAfter} segundos`
            : 'Demasiados intentos. Espera un momento y vuelve a intentarlo';
    }
    return 'Error inesperado. Inténtalo de nuevo.';
}
