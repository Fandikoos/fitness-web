import { Routes } from '@angular/router';

// Cada prefijo de URL apunta a una feature; las páginas concretas
// se declaran en el <feature>.routes.ts de cada una.
export const routes: Routes = [
    {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
    },
    {
        path: 'programs',
        loadChildren: () => import('./features/program/program.routes'),
    },
    {
        path: 'routines',
        loadChildren: () => import('./features/routine/routine.routes'),
    },
    {
        path: 'workout-sessions',
        loadChildren: () => import('./features/workout-session/workout-session.routes'),
    },
    {
        // /login y /register, sin prefijo. Este '' no lleva pathMatch: 'full', así que
        // el router entra en las rutas hijas y prueba 'login' con el resto de la URL
        path: '',
        loadChildren: () => import('./features/auth/auth.routes'),
    },
    {
        // Cualquier URL desconocida vuelve al inicio
        path: '**',
        redirectTo: '',
    }
];
