import { DatePipe, DecimalPipe, formatDate, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, LOCALE_ID, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MeasureService } from '../../core/services/measure.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';
import { MeasureResponse } from '../../shared/interfaces/measure.interface';
import { addDays, toIsoDate } from '../../shared/utils/dates';
import { MeasureComparisonComponent } from './measure-comparison/measure-comparison.component';
import { MEASURE_FIELDS } from './measure-fields';
import { MeasureFormDialogComponent } from './measure-form-dialog/measure-form-dialog.component';
import { getLatestValues } from './measure-summary';

// Primera fecha que admite el backend: con ella pedimos todo el historial
const MIN_DATE = '2000-01-01';

@Component({
  selector: 'app-body-measurements',
  imports: [
    DatePipe,
    DecimalPipe,
    NgTemplateOutlet,
    ConfirmDialog,
    MeasureComparisonComponent,
    MeasureFormDialogComponent,
  ],
  templateUrl: './body-measurements.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BodyMeasurementsComponent {

  private measureService = inject(MeasureService);
  private toastService = inject(ToastService);
  private locale = inject(LOCALE_ID);

  private formDialog = viewChild.required<MeasureFormDialogComponent>('formDialog');
  private deleteDialog = viewChild.required<ConfirmDialog>('deleteDialog');

  readonly fields = MEASURE_FIELDS;

  // Se pide todo el historial una vez: cambiar de periodo solo filtra en memoria.
  // Hasta mañana, porque la fecha la pone el servidor con hora de España y puede ir
  // un día por delante de la del dispositivo si estás en otra zona horaria.
  measuresResource = rxResource({
    stream: () => this.measureService.getByDateRange(MIN_DATE, toIsoDate(addDays(new Date(), 1))),
  });

  // De la más antigua a la más reciente (orden del backend).
  // value() lanza una excepción si la petición ha fallado: solo se lee cuando hasValue() es true
  measures = computed(() => this.measuresResource.hasValue() ? this.measuresResource.value() : []);

  // Historial: primero lo más reciente. Copiamos antes, porque reverse() modifica el array
  history = computed(() => [...this.measures()].reverse());

  latestValues = computed(() => getLatestValues(this.measures()));

  // ---- Alta y edición ----

  openCreate(): void {
    this.formDialog().open(null);
  }

  openEdit(measure: MeasureResponse): void {
    this.formDialog().open(measure);
  }

  // ---- Borrado ----

  // Registro que se muestra en el diálogo de confirmación
  pendingDelete = signal<MeasureResponse | null>(null);

  deleteMessage = computed(() => {
    const measure = this.pendingDelete();
    return measure
      ? `Vas a borrar las medidas del ${this.longDate(measure)}. No se puede deshacer.`
      : '';
  });

  // "23 de diciembre de 2026, 10:30"
  longDate(measure: MeasureResponse): string {
    return formatDate(measure.measuredAt, "d 'de' MMMM 'de' y, HH:mm", this.locale);
  }

  askDelete(measure: MeasureResponse): void {
    this.pendingDelete.set(measure);
    this.deleteDialog().open();
  }

  confirmDelete(): void {
    const measure = this.pendingDelete();
    if (!measure) {
      return;
    }
    // Si falla, el errorInterceptor ya muestra el toast de error
    this.measureService.delete(measure.id).subscribe(() => {
      this.toastService.success('Medidas eliminadas');
      // pendingDelete no se vacía: mientras se borraba este, el usuario puede haber abierto el
      // diálogo para otro registro
      this.measuresResource.reload();
    });
  }
}
