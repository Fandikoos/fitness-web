import { Routes } from '@angular/router';
import { step2Guard } from './create/step-2.guard';

// Rutas hijas de /routines (el prefijo se define en app.routes.ts)
export default [
    {
        // /routines/create/step-1
        path: 'create/step-1',
        loadComponent: () => import('./create/step-1-routine/step-1-routine.component').then((m) => m.Step1RoutineComponent),
    },
    {
        // /routines/create/step-2
        path: 'create/step-2',
        // Sin programa elegido en el paso 1 → vuelve a step-1
        canMatch: [step2Guard],
        loadComponent: () => import('./create/step-2-routine/step-2-routine.component').then((m) => m.Step2RoutineComponent),
    },
] satisfies Routes;
