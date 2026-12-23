import { MeasureRequest } from '../../shared/interfaces/measure.interface';

// Nombre de cada medida: 'weightKg' | 'bicepsCm' | 'waistCm'…
export type MeasureKey = keyof MeasureRequest;

export interface MeasureField {
  key: MeasureKey;
  label: string;
  unit: 'kg' | 'cm';
  // Rango permitido: el mismo que valida el backend en MeasureRequest
  min: number;
  max: number;
}

// Lista única de medidas: el formulario, la comparación y el historial la recorren con @for,
// así que el orden y los textos se cambian solo aquí
export const MEASURE_FIELDS: MeasureField[] = [
  { key: 'weightKg', label: 'Peso', unit: 'kg', min: 20, max: 400 },
  { key: 'chestCm', label: 'Pecho', unit: 'cm', min: 30, max: 300 },
  { key: 'waistCm', label: 'Cintura', unit: 'cm', min: 30, max: 300 },
  { key: 'hipCm', label: 'Cadera', unit: 'cm', min: 30, max: 300 },
  { key: 'bicepsCm', label: 'Bíceps', unit: 'cm', min: 10, max: 100 },
  { key: 'thighCm', label: 'Muslo', unit: 'cm', min: 15, max: 150 },
  { key: 'neckCm', label: 'Cuello', unit: 'cm', min: 15, max: 100 },
];
