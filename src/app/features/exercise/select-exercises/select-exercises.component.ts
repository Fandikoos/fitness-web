import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { ListExercisesComponent } from '../list-exercises/list-exercises.component';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ExerciseTemplateResponse } from '../../../shared/interfaces/exercise-template.interface';
import { RoutineRequest, RoutineResponse } from '../../../shared/interfaces/routine.interface';
import { RoutineService } from '../../../core/services/routine.service';
import { ToastService } from '../../../core/services/toast.service';
import { RoutineExerciseRowComponent } from '../routine-exercise-row/routine-exercise-row.component';
import { ExerciseDraft, isSetValid, newDraft, toDraft, toRequest } from './exercise-draft';

@Component({
  selector: 'app-select-exercises',
  templateUrl: './select-exercises.component.html',
  styleUrls: ['./select-exercises.component.css'],
  imports: [
    ListExercisesComponent,
    ReactiveFormsModule,
    RoutineExerciseRowComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectExercisesComponent implements OnInit {

  private fb = inject(FormBuilder);
  private routineService = inject(RoutineService);
  private toastService = inject(ToastService);

  // dayOfWeek is the backend enum (e.g. MONDAY); dayLabel is what the user sees (e.g. Lunes)
  dayOfWeek = input.required<string>();
  dayLabel = input.required<string>();
  programId = input.required<number>();
  routines = input.required<RoutineResponse[]>();

  routineForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    day: ['', [Validators.required]],
    description: [''],
  });

  // Los ejercicios del día con sus series y notas, en el orden de la rutina
  selectedExercises = signal<ExerciseDraft[]>([]);
  // Bloquea el guardado mientras alguna serie no tenga peso/repeticiones o tenga un valor fuera de rango
  readonly hasInvalidSets = computed(() =>
    this.selectedExercises().some(exercise => !exercise.sets.every(isSetValid)),
  );
  private existingRoutineId = signal<number | null>(null);
  private prefilled = false;

  private listExercises = viewChild.required(ListExercisesComponent);

  constructor() {
    effect(() => {
      const routines = this.routines();
      if (routines.length > 0 && !this.prefilled) {
        this.prefillFromExistingRoutine();
      }
    });
  }

  ngOnInit(): void {
    this.routineForm.controls.day.setValue(this.dayLabel());
  }

  openExerciseModal(): void {
    this.listExercises().open(this.selectedExercises().map(exercise => exercise.exerciseTemplate));
  }

  // El modal devuelve la lista completa de ejercicios elegidos (solo las plantillas).
  // Los que ya estaban conservan sus series y notas; los nuevos entran sin series.
  onExercisesSelected(templates: ExerciseTemplateResponse[]): void {
    this.selectedExercises.update(current => {
      const byTemplateId = new Map(current.map(exercise => [exercise.exerciseTemplate.id, exercise]));
      return templates.map(template => byTemplateId.get(template.id) ?? newDraft(template));
    });
  }

  updateExercise(index: number, exercise: ExerciseDraft): void {
    this.selectedExercises.update(current => current.map((item, i) => (i === index ? exercise : item)));
  }

  removeExercise(index: number): void {
    this.selectedExercises.update(current => current.filter((_, i) => i !== index));
  }

  moveExercise(index: number, direction: 'up' | 'down'): void {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    this.selectedExercises.update(current => {
      const updated = [...current];
      [updated[index], updated[targetIndex]] = [updated[targetIndex], updated[index]];
      return updated;
    });
  }

  isEditing(): boolean {
    return this.existingRoutineId() !== null;
  }

  onSubmit(): void {
    if (this.routineForm.invalid) {
      this.routineForm.markAllAsTouched();
      return;
    }
    // Enter en un input envía el formulario aunque el botón esté desactivado
    if (this.hasInvalidSets()) {
      return;
    }

    // El orden de la rutina y el número de serie salen de la posición en la lista
    const exercises = this.selectedExercises().map(toRequest);

    const routine: RoutineRequest = {
      name: this.routineForm.controls.name.value,
      dayOfWeek: this.dayOfWeek(),
      description: this.routineForm.controls.description.value,
      programId: this.programId(),
      exercises,
    };

    const routineId = this.existingRoutineId();

    const request$ = routineId !== null
      ? this.routineService.update(routineId, routine)
      : this.routineService.create(routine);

    request$.subscribe({
      next: (response) => {
        const action = routineId !== null ? 'actualizada' : 'creada';
        console.log(`Routine ${action} successfully:`, response);
        this.toastService.success(`¡Rutina ${action} correctamente!`);
        this.existingRoutineId.set(response.id);
      },
      error: (error) => {
        console.error('Error saving routine:', error);
      },
    });
  }

  private prefillFromExistingRoutine(): void {
    const existing = this.routines().find(
      r => r.dayOfWeek.toUpperCase() === this.dayOfWeek().toUpperCase()
    );

    if (!existing) return;

    this.prefilled = true;
    this.existingRoutineId.set(existing.id);
    this.routineForm.patchValue({
      name: existing.name,
      description: existing.description,
    });

    this.selectedExercises.set(
      [...existing.exercises].sort((a, b) => a.orderInRoutine - b.orderInRoutine).map(toDraft)
    );
  }
}
