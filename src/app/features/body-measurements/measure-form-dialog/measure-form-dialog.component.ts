import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MeasureService } from '../../../core/services/measure.service';
import { ToastService } from '../../../core/services/toast.service';
import { MeasureResponse } from '../../../shared/interfaces/measure.interface';
import { MEASURE_FIELDS, MeasureKey } from '../measure-fields';

// Un control por cada medida. null = campo vacío (todas son opcionales)
type MeasureForm = FormGroup<Record<MeasureKey, FormControl<number | null>>>;

// Modal para registrar medidas o editar un registro. No hay campo de fecha: la pone el servidor.
@Component({
  selector: 'app-measure-form-dialog',
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe],
  templateUrl: './measure-form-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MeasureFormDialogComponent {

  private measureService = inject(MeasureService);
  private toastService = inject(ToastService);
  private destroyRef = inject(DestroyRef);

  // Último valor de cada medida. Es solo una referencia: no se rellena el campo con él para
  // no guardar como de hoy una medida que no te has tomado
  latestValues = input.required<Partial<Record<MeasureKey, number>>>();

  // Avisa al padre de que hay cambios, para que recargue la lista
  saved = output<void>();

  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly fields = MEASURE_FIELDS;

  // Registro que se edita; null = registro nuevo
  editing = signal<MeasureResponse | null>(null);
  // true mientras se envía la petición: evita guardar dos veces y cerrar el modal a medias
  saving = signal(false);

  title = computed(() => this.editing() ? 'Editar medidas' : 'Registrar medidas');

  readonly form: MeasureForm = new FormGroup({
    weightKg: this.createControl('weightKg'),
    chestCm: this.createControl('chestCm'),
    waistCm: this.createControl('waistCm'),
    hipCm: this.createControl('hipCm'),
    bicepsCm: this.createControl('bicepsCm'),
    thighCm: this.createControl('thighCm'),
    neckCm: this.createControl('neckCm'),
  });

  open(measure: MeasureResponse | null): void {
    // Aún se está guardando el anterior: al terminar cerraría este modal y borraría lo escrito
    if (this.saving()) {
      return;
    }
    this.editing.set(measure);
    if (measure) {
      // patchValue copia solo las claves que existen en el formulario (ignora id y measuredAt)
      this.form.patchValue(measure);
    }
    this.dialog().nativeElement.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  // Esc lanza el evento cancel antes de cerrar: mientras se guarda, lo anulamos
  onCancel(event: Event): void {
    if (this.saving()) {
      event.preventDefault();
    }
  }

  // El evento close salta siempre (botón, Esc o clic fuera): deja el formulario limpio para la próxima
  onClosed(): void {
    this.form.reset();
  }

  save(formElement: HTMLFormElement): void {
    if (this.saving()) {
      return;
    }

    // Si lo escrito no es un número ("82,,4"), el navegador entrega el campo como vacío y Angular
    // lo ve como null: sin mirar :invalid se guardaría sin esa medida y sin avisar
    if (this.form.invalid || formElement.querySelector('input:invalid')) {
      this.form.markAllAsTouched();
      this.toastService.warning('Revisa los valores marcados en rojo antes de guardar');
      return;
    }

    const request = this.form.getRawValue();
    if (Object.values(request).every(value => value === null)) {
      this.toastService.warning('Indica al menos una medida');
      return;
    }

    const measure = this.editing();
    const request$ = measure
      ? this.measureService.update(measure.id, request)
      : this.measureService.create(request);

    this.saving.set(true);
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.toastService.success(measure ? 'Medidas actualizadas' : 'Medidas registradas');
        // Si se ha salido de la página mientras se guardaba, ya no hay modal que cerrar
        // ni padre al que avisar (emit() en un componente destruido lanza un error)
        if (this.destroyRef.destroyed) {
          return;
        }
        this.saved.emit();
        this.close();
      },
      // El errorInterceptor ya muestra el toast: solo reactivamos el botón para reintentar
      error: () => this.saving.set(false),
    });
  }

  private createControl(key: MeasureKey): FormControl<number | null> {
    const field = MEASURE_FIELDS.find(f => f.key === key)!;
    return new FormControl<number | null>(null, [
      Validators.min(field.min),
      Validators.max(field.max),
      // Como máximo 2 decimales, igual que el backend
      Validators.pattern(/^\d+(\.\d{1,2})?$/),
    ]);
  }
}
