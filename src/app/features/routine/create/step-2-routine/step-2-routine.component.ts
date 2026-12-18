import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CreateRoutineStateService } from '../../../../core/services/create-routine-state.service';
import { CreateHeaderComponent } from '../create-header.component';
import { SelectExercisesComponent } from '../../../exercise/select-exercises/select-exercises.component';
import { ProgramResponse } from '../../../../shared/interfaces/program.interface';
import { RoutineService } from '../../../../core/services/routine.service';
import { RoutineResponse } from '../../../../shared/interfaces/routine.interface';
import { ProgramService } from '../../../../core/services/program.service';
import { ToastService } from '../../../../core/services/toast.service';
import { DAYS_OF_WEEK } from '../../../../shared/utils/days-of-week';

@Component({
  selector: 'app-step-2-routine',
  imports: [CreateHeaderComponent, SelectExercisesComponent],
  templateUrl: './step-2-routine.component.html',
  styleUrl: './step-2-routine.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Step2RoutineComponent implements OnInit {
  private router = inject(Router);
  private createRoutineState = inject(CreateRoutineStateService);
  private routineService = inject(RoutineService);
  private programService = inject(ProgramService);
  private toastService = inject(ToastService);

  programId = this.createRoutineState.programId;
  routines = signal<RoutineResponse[]>([]);
  readonly dayOfWeeks = DAYS_OF_WEEK;

  ngOnInit(): void {
    // El step2Guard ya garantiza que hay programa elegido (si no, este componente ni se crea).
    // El "!" le dice a TypeScript "confía, aquí no es null", porque él no conoce el guard
    this.loadPossibleRoutinesById(this.programId()!);
  }

  onBack(): void {
    this.router.navigate(['/routines/create/step-1']);
  }

  onCancel(): void {
    this.createRoutineState.reset();
    this.router.navigate(['/']);
  }

  onFinalize(): void {
    this.toastService.success('¡Programa finalizado correctamente!');
    this.createRoutineState.reset();
    this.router.navigate(['/']);
  }

  private loadPossibleRoutinesById(programId: number): void {
    this.routineService.getByProgramId(programId).subscribe({
      next: (response) => {
        console.log('Fetched routines by program ID:', response);
        this.routines.set(response);
      },
      error: (error) => {
        console.error('Error fetching routines by program ID:', error);
      }
    });
  }
}

