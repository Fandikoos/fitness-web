import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

/**
 * Añade "Authorization: Bearer <token>" a las peticiones que van a NUESTRA API.
 * Si no hay sesión, o la petición va a otro dominio, la deja pasar tal cual:
 * así nunca se le "regala" el token a una API de terceros.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // inject() al principio: aquí todavía estamos en el contexto de inyección
  const authService = inject(AuthService);
  const token = authService.token();

  if (!token || !req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  // Las peticiones son inmutables: hay que clonarlas para añadir la cabecera
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
