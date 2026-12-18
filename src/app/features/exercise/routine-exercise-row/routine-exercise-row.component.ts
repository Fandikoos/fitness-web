import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MuscleGroupTileComponent } from '../../../shared/components/muscle-group-tile/muscle-group-tile.component';
import { MuscleGroupLabelPipe } from '../../../shared/pipes/muscle-group-label.pipe';
import {
  ExerciseDraft,
  hasInvalidReps,
  hasInvalidRpe,
  hasInvalidWeight,
  isSetValid,
  SetDraft,
  setsSummary,
} from '../select-exercises/exercise-draft';

// Contador para que cada fila tenga un id de panel único (aria-controls),
// aunque el mismo ejercicio esté en varios días del programa
let nextPanelId = 0;

// Fila de un ejercicio del día. Plegada muestra un resumen; desplegada permite editar
// las series y las notas. No guarda nada: cada cambio sale por exerciseChange con una
// copia nueva del ejercicio, y es el padre quien la mete en su lista.
@Component({
  selector: 'app-routine-exercise-row',
  templateUrl: './routine-exercise-row.component.html',
  imports: [FormsModule, MuscleGroupTileComponent, MuscleGroupLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoutineExerciseRowComponent {
  exercise = input.required<ExerciseDraft>();
  position = input.required<number>();
  isFirst = input(false);
  isLast = input(false);

  exerciseChange = output<ExerciseDraft>();
  moveUp = output<void>();
  moveDown = output<void>();
  remove = output<void>();

  protected readonly panelId = `routine-exercise-panel-${nextPanelId++}`;
  protected expanded = signal(false);

  protected readonly hasSets = computed(() => this.exercise().sets.length > 0);
  protected readonly hasInvalidSets = computed(() => !this.exercise().sets.every(isSetValid));
  protected readonly summary = computed(() => setsSummary(this.exercise().sets));

  // Funciones puras de exercise-draft.ts, expuestas a la plantilla
  protected readonly hasInvalidWeight = hasInvalidWeight;
  protected readonly hasInvalidReps = hasInvalidReps;
  protected readonly hasInvalidRpe = hasInvalidRpe;

  toggle(): void {
    this.expanded.update(value => !value);
  }

  updateNotes(notes: string): void {
    this.emitChange({ notes });
  }

  // La serie nueva copia la anterior, porque las series suelen parecerse
  addSet(): void {
    const sets = this.exercise().sets;
    const lastSet = sets.at(-1);
    const newSet: SetDraft = lastSet ? { ...lastSet } : { weightKg: null, reps: null, rpe: null };
    this.emitChange({ sets: [...sets, newSet] });
  }

  updateSet(setIndex: number, changes: Partial<SetDraft>): void {
    this.emitChange({
      sets: this.exercise().sets.map((set, i) => (i === setIndex ? { ...set, ...changes } : set)),
    });
  }

  removeSet(setIndex: number): void {
    this.emitChange({ sets: this.exercise().sets.filter((_, i) => i !== setIndex) });
  }

  // Siempre un objeto nuevo: así el signal del padre detecta el cambio
  private emitChange(changes: Partial<ExerciseDraft>): void {
    this.exerciseChange.emit({ ...this.exercise(), ...changes });
  }
}
