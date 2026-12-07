import { Routes } from '@angular/router';

// Rutas de autenticación. Cuelgan directamente de la raíz (/login, /register):
// en app.routes.ts se cargan con path '' en vez de con un prefijo propio
export default [
    {
        // /login (acepta ?returnUrl=/ruta para volver a donde se estaba)
        path: 'login',
        // Pantalla completa: AppComponent oculta el navbar
        data: { hideNavbar: true },
        loadComponent: () => import('./login/login.component').then((m) => m.LoginComponent),
    },
    {
        // /register → al terminar hace login automático y lleva al inicio
        path: 'register',
        data: { hideNavbar: true },
        loadComponent: () => import('./register/register.component').then((m) => m.RegisterComponent),
    },
] satisfies Routes;
