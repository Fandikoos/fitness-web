export interface MuscleGroupOption {
  label: string;
  value: string;
}

// value = enum the backend expects; label = text shown in the UI
export const MUSCLE_GROUPS: MuscleGroupOption[] = [
  { label: 'Todos', value: '' },
  { label: 'Pecho', value: 'CHEST' },
  { label: 'Espalda', value: 'BACK' },
  { label: 'Hombros', value: 'SHOULDERS' },
  { label: 'Bíceps', value: 'BICEPS' },
  { label: 'Tríceps', value: 'TRICEPS' },
  { label: 'Cuádriceps', value: 'QUADRICEPS' },
  { label: 'Isquiotibiales', value: 'HAMSTRINGS' },
  { label: 'Glúteos', value: 'GLUTES' },
  { label: 'Gemelos', value: 'CALVES' },
  { label: 'Abdominales', value: 'ABS' },
  { label: 'Antebrazos', value: 'FOREARMS' },
  { label: 'Trapecio', value: 'TRAPS' },
];

// Color de cada grupo muscular, con los colores semánticos de DaisyUI.
// Los grupos relacionados comparten color (p. ej. bíceps y antebrazos).
// - tile: placeholder del ejercicio (fondo tintado y icono del color)
// - chip: chip del filtro cuando está seleccionado (botón relleno del mismo color)
// Las clases van escritas enteras para que Tailwind las encuentre al escanear el código.
interface MuscleGroupTone {
  tile: string;
  chip: string;
}

const MUSCLE_GROUP_TONES: Record<string, MuscleGroupTone> = {
  CHEST: { tile: 'bg-primary/15 text-primary', chip: 'btn-primary' },
  BACK: { tile: 'bg-secondary/15 text-secondary', chip: 'btn-secondary' },
  SHOULDERS: { tile: 'bg-accent/15 text-accent', chip: 'btn-accent' },
  TRAPS: { tile: 'bg-accent/15 text-accent', chip: 'btn-accent' },
  BICEPS: { tile: 'bg-info/15 text-info', chip: 'btn-info' },
  FOREARMS: { tile: 'bg-info/15 text-info', chip: 'btn-info' },
  TRICEPS: { tile: 'bg-success/15 text-success', chip: 'btn-success' },
  QUADRICEPS: { tile: 'bg-warning/15 text-warning', chip: 'btn-warning' },
  CALVES: { tile: 'bg-warning/15 text-warning', chip: 'btn-warning' },
  HAMSTRINGS: { tile: 'bg-error/15 text-error', chip: 'btn-error' },
  GLUTES: { tile: 'bg-error/15 text-error', chip: 'btn-error' },
  ABS: { tile: 'bg-neutral/15 text-base-content/70', chip: 'btn-neutral' },
};

// Sin grupo (p. ej. el chip «Todos»): gris neutro
const DEFAULT_TONE: MuscleGroupTone = { tile: 'bg-base-200 text-base-content/60', chip: 'btn-neutral' };

export function muscleGroupTone(muscleGroup: string): string {
  return (MUSCLE_GROUP_TONES[muscleGroup?.toUpperCase()] ?? DEFAULT_TONE).tile;
}

export function muscleGroupChipTone(muscleGroup: string): string {
  return (MUSCLE_GROUP_TONES[muscleGroup?.toUpperCase()] ?? DEFAULT_TONE).chip;
}
