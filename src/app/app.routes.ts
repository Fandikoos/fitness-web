import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';

// Cada prefijo de URL apunta a una feature; las páginas concretas
// se declaran en el <feature>.routes.ts de cada una.
// canMatch: el guard se ejecuta ANTES de descargar el código de la ruta (lazy loading).
// - authGuard: solo con sesión. Sin ella → /login?returnUrl=...
// - guestGuard: solo sin sesión. Con ella → /
export const routes: Routes = [
    {
        path: '',
        pathMatch: 'full',
        canMatch: [authGuard],
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
    },
    {
        path: 'programs',
        canMatch: [authGuard],
        loadChildren: () => import('./features/program/program.routes'),
    },
    {
        path: 'routines',
        canMatch: [authGuard],
        loadChildren: () => import('./features/routine/routine.routes'),
    },
    {
        path: 'workout-sessions',
        canMatch: [authGuard],
        loadChildren: () => import('./features/workout-session/workout-session.routes'),
    },
    {
        path: 'progress',
        canMatch: [authGuard],
        loadChildren: () => import('./features/body-measurements/body-measurements.routes'),
    },
    {
        // /login y /register, sin prefijo. Este '' no lleva pathMatch: 'full', así que
        // el router entra en las rutas hijas y prueba 'login' con el resto de la URL
        path: '',
        canMatch: [guestGuard],
        loadChildren: () => import('./features/auth/auth.routes'),
    },
    {
        // Cualquier URL desconocida vuelve al inicio
        path: '**',
        redirectTo: '',
    }
];
