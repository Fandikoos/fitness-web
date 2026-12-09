import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Lo contrario de authGuard: solo deja entrar SIN sesión (para /login y /register).
 * Si ya has iniciado sesión, no tiene sentido ver el login: te lleva al inicio.
 */
export const guestGuard: CanMatchFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.isTokenValid() ? router.createUrlTree(['/']) : true;
};
