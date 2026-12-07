import { HttpInterceptorFn } from '@angular/common/http';

// ⚠️ TEMPORAL: solo para hacer una demo antes de terminar el login.
// Lee el token que se haya pegado a mano en localStorage y lo envía en cada petición.
// Se sustituirá por el interceptor de verdad (tarjeta "Añadir interceptor del token, guards y gestión del 401").
export const tempAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('fitness.accessToken');
  if (!token) {
    return next(req);
  }
  // Las peticiones son inmutables: hay que clonarlas para añadir la cabecera
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
