import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { muscleGroupTone } from '../../utils/muscle-groups';

// Placeholder de un ejercicio (el catálogo no tiene imágenes): una mancuerna con el color
// de su grupo muscular. El tamaño y el redondeo los pone quien lo usa con "class".
@Component({
  selector: 'app-muscle-group-tile',
  templateUrl: './muscle-group-tile.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex items-center justify-center',
    '[class]': 'toneClasses()',
    'aria-hidden': 'true',
  },
})
export class MuscleGroupTileComponent {
  muscleGroup = input.required<string>();

  protected toneClasses = computed(() => muscleGroupTone(this.muscleGroup()));
}
