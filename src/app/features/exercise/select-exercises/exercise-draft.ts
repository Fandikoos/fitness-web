import { ExerciseTemplateResponse } from '../../../shared/interfaces/exercise-template.interface';
import { RoutineExerciseRequest, RoutineExerciseResponse } from '../../../shared/interfaces/routine.interface';

// Mientras se edita, un campo vacío es null (el input aún no tiene número).
// Al guardar, el peso y las repeticiones ya tienen que estar rellenos.
export interface SetDraft {
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
}

// Un ejercicio del día tal y como se edita en pantalla
export interface ExerciseDraft {
  id?: number;
  exerciseTemplate: ExerciseTemplateResponse;
  notes: string;
  sets: SetDraft[];
}

// Igual que la columna del backend: precision = 5, scale = 2
const MAX_WEIGHT_KG = 999.99;

export function newDraft(template: ExerciseTemplateResponse): ExerciseDraft {
  return { exerciseTemplate: template, notes: '', sets: [] };
}

export function toDraft(exercise: RoutineExerciseResponse): ExerciseDraft {
  return {
    id: exercise.id,
    exerciseTemplate: exercise.exerciseTemplate,
    notes: exercise.notes ?? '',
    sets: [...exercise.sets]
      .sort((a, b) => a.numberSet - b.numberSet)
      .map(({ weightKg, reps, rpe }) => ({ weightKg, reps, rpe })),
  };
}

// El número de serie y el orden se calculan aquí a partir de la posición en la lista
export function toRequest(draft: ExerciseDraft, index: number): RoutineExerciseRequest {
  return {
    exerciseTemplateId: draft.exerciseTemplate.id,
    orderInRoutine: index + 1,
    notes: draft.notes.trim(),
    // El "!" es seguro: no se puede guardar mientras haya series sin peso o sin repeticiones
    sets: draft.sets.map((set, setIndex) => ({
      numberSet: setIndex + 1,
      weightKg: set.weightKg!,
      reps: set.reps!,
      rpe: set.rpe,
    })),
  };
}

export function hasInvalidWeight(set: SetDraft): boolean {
  return set.weightKg !== null && (set.weightKg < 0 || set.weightKg > MAX_WEIGHT_KG);
}

export function hasInvalidReps(set: SetDraft): boolean {
  return set.reps !== null && (set.reps < 1 || !Number.isInteger(set.reps));
}

export function hasInvalidRpe(set: SetDraft): boolean {
  return set.rpe !== null && (set.rpe < 1 || set.rpe > 10 || !Number.isInteger(set.rpe));
}

export function isSetValid(set: SetDraft): boolean {
  return set.weightKg !== null && set.reps !== null
    && !hasInvalidWeight(set) && !hasInvalidReps(set) && !hasInvalidRpe(set);
}

// Resumen para la fila plegada: "4 × 8-10 · 60 kg", "3 × 12 · 40-50 kg", "3 × 15" (sin peso)
export function setsSummary(sets: SetDraft[]): string {
  const reps = sets.map(set => set.reps).filter(value => value !== null);
  // Sin peso o con 0 kg (peso corporal) no se muestra la parte de kg
  const weights = sets.map(set => set.weightKg).filter((value): value is number => value !== null && value > 0);

  let summary = reps.length > 0 ? `${sets.length} × ${range(reps)}` : `${sets.length} serie${sets.length !== 1 ? 's' : ''}`;
  if (weights.length > 0) {
    summary += ` · ${range(weights)} kg`;
  }
  return summary;
}

// "8" si todos son iguales, "8-10" si no (con coma decimal: 62,5)
function range(values: number[]): string {
  const format = (value: number) => value.toLocaleString('es-ES');
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? format(min) : `${format(min)}-${format(max)}`;
}
