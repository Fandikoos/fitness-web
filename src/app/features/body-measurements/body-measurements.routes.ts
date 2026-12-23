import { Routes } from '@angular/router';

// Rutas hijas de /progress (el prefijo se define en app.routes.ts)
export default [
    {
        // /progress → comparación por periodo + historial de medidas
        path: '',
        loadComponent: () =>
            import('./body-measurements.component').then((m) => m.BodyMeasurementsComponent),
    },
] satisfies Routes;
