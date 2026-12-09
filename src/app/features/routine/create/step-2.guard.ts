import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { CreateRoutineStateService } from '../../../core/services/create-routine-state.service';

/**
 * El paso 2 del asistente necesita el programa elegido en el paso 1.
 * Si se entra directamente por URL (o tras recargar, que borra el estado en memoria),
 * no hay programId: se vuelve al paso 1 sin llegar a crear el componente.
 */
export const step2Guard: CanMatchFn = () => {
  const createRoutineState = inject(CreateRoutineStateService);
  const router = inject(Router);

  return createRoutineState.programId() !== null
    ? true
    : router.createUrlTree(['/routines/create/step-1']);
};
