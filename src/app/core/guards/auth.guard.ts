import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Deja entrar solo si hay sesión válida. Si no, manda a /login?returnUrl=<url que se pedía>.
 * Se usa como canMatch: si no pasa, Angular ni siquiera descarga el código de la página.
 */
export const authGuard: CanMatchFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isTokenValid()) {
    return true;
  }

  // router.url todavía es la página ANTERIOR (la navegación no ha terminado).
  // La URL a la que se intentaba ir está en la navegación en curso (query params incluidos)
  const returnUrl = router.currentNavigation()?.extractedUrl.toString();

  // Devolver un UrlTree = "no entres aquí, ve a esta otra ruta"
  return router.createUrlTree(['/login'], { queryParams: { returnUrl } });
};
