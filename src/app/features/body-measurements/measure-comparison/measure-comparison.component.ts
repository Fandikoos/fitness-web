import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { MeasureResponse } from '../../../shared/interfaces/measure.interface';
import { compareMeasures, filterByPeriod, PeriodMonths } from '../measure-summary';

@Component({
  selector: 'app-measure-comparison',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './measure-comparison.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MeasureComparisonComponent {

  // De la más antigua a la más reciente
  measures = input.required<MeasureResponse[]>();

  readonly periods: { label: string; months: PeriodMonths }[] = [
    { label: '1 mes', months: 1 },
    { label: '3 meses', months: 3 },
    { label: 'Desde el inicio', months: null },
  ];

  selectedMonths = signal<PeriodMonths>(3);

  // Se recalcula solo al cambiar el periodo o al recargar las medidas
  comparisons = computed(() =>
    compareMeasures(filterByPeriod(this.measures(), this.selectedMonths(), new Date())),
  );
}
