import { MeasureResponse } from '../../shared/interfaces/measure.interface';
import { subtractMonths, toIsoDate } from '../../shared/utils/dates';
import { MEASURE_FIELDS, MeasureField, MeasureKey } from './measure-fields';

// Funciones puras: solo dependen de sus parámetros (por eso "today" se recibe y no se lee aquí).
// Todas esperan las medidas de la más antigua a la más reciente, como las devuelve el backend.

// Meses hacia atrás que se comparan; null = desde el primer registro
export type PeriodMonths = 1 | 3 | null;

export interface MeasurePoint {
  value: number;
  measuredAt: string;
}

export interface MeasureComparison {
  field: MeasureField;
  first: MeasurePoint;
  last: MeasurePoint;
  // null = solo hay un valor en el periodo, así que no hay con qué compararlo
  difference: number | null;
}

export function filterByPeriod(
  measures: MeasureResponse[],
  months: PeriodMonths,
  today: Date,
): MeasureResponse[] {
  if (months === null) {
    return measures;
  }
  const from = toIsoDate(subtractMonths(today, months));
  // measuredAt es "yyyy-MM-ddTHH:mm:ss": los 10 primeros caracteres son el día
  return measures.filter(measure => measure.measuredAt.slice(0, 10) >= from);
}

// Compara el primer y el último valor de cada medida. Cada una se calcula por separado porque
// en un registro puede haber solo peso y en otro solo cintura. Sin ningún valor, no aparece.
export function compareMeasures(measures: MeasureResponse[]): MeasureComparison[] {
  return MEASURE_FIELDS.flatMap(field => {
    const points = getPoints(measures, field.key);
    if (points.length === 0) {
      return [];
    }
    const first = points[0];
    const last = points[points.length - 1];
    return [{
      field,
      first,
      last,
      difference: points.length > 1 ? roundTo2(last.value - first.value) : null,
    }];
  });
}

// Último valor conocido de cada medida (la referencia "Última vez" del formulario)
export function getLatestValues(measures: MeasureResponse[]): Partial<Record<MeasureKey, number>> {
  const latest: Partial<Record<MeasureKey, number>> = {};
  for (const field of MEASURE_FIELDS) {
    latest[field.key] = getPoints(measures, field.key).at(-1)?.value;
  }
  return latest;
}

// Registros en los que esa medida no está vacía
function getPoints(measures: MeasureResponse[], key: MeasureKey): MeasurePoint[] {
  return measures.flatMap(measure => {
    const value = measure[key];
    return value === null ? [] : [{ value, measuredAt: measure.measuredAt }];
  });
}

// Los decimales binarios no son exactos (0.3 - 0.1 da 0.19999999999999998): redondeamos a 2
function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}
