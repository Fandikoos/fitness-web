import { ChangeDetectionStrategy, Component, computed, debounced, ElementRef, inject, linkedSignal, output, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ExerciseService } from '../../../core/services/exercise.service';
import { ExerciseTemplateResponse } from '../../../shared/interfaces/exercise-template.interface';
import { PageResponse } from '../../../shared/interfaces/page-response';
import { RoutineExerciseResponse } from '../../../shared/interfaces/routine.interface';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { MuscleGroupTileComponent } from '../../../shared/components/muscle-group-tile/muscle-group-tile.component';
import { MuscleGroupLabelPipe } from '../../../shared/pipes/muscle-group-label.pipe';
import { MUSCLE_GROUPS, muscleGroupChipTone } from '../../../shared/utils/muscle-groups';
import { SearchBarComponent } from '../../../shared/components/search-bar/search-bar.component';

// El modal solo elige ejercicios del catálogo. Las series y las notas se editan después,
// en el editor del día; aquí solo se conservan las de los ejercicios que ya estaban en la rutina.
@Component({
  selector: 'app-list-exercises',
  templateUrl: './list-exercises.component.html',
  imports: [PaginationComponent, MuscleGroupTileComponent, MuscleGroupLabelPipe, SearchBarComponent],
  styleUrls: ['./list-exercises.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListExercisesComponent {

  private exerciseService = inject(ExerciseService);

  exercisesSelected = output<RoutineExerciseResponse[]>();

  // Cada chip lleva ya calculada la clase de su color al estar seleccionado (no cambia nunca)
  readonly muscleGroups = MUSCLE_GROUPS.map(group => ({ ...group, activeClass: muscleGroupChipTone(group.value) }));

  // '' = «Todos»: el servicio manda el parámetro vacío y el backend no filtra por grupo
  activeMuscleGroup = signal<string>('');

  // Texto del buscador: cambia en cada tecla (es lo que pinta el input)
  searchByName = signal<string>('');

  // Copia "retrasada" del texto: solo cambia cuando el usuario lleva 400 ms sin escribir.
  // Es la que usa el rxResource, así que no se lanza una petición por tecla.
  // debounced() (experimental en Angular 22) devuelve un Resource: se lee con .value().
  // - Mientras espera, value() sigue dando el texto anterior.
  // - Si el texto final es igual al anterior ("press" → "pressa" → "press"), no cambia nada.
  // - value() aquí nunca lanza error: solo pasaría si la función de origen lanzara una excepción.
  protected readonly debouncedSearch = debounced(() => this.searchByName().trim(), 400);

  // La selección vive fuera del recurso paginado: no se pierde al cambiar de grupo, de búsqueda o de página.
  // Un Map mantiene el orden de inserción, que será el orden de los ejercicios en la rutina.
  private selectedExercises = signal<Map<number, RoutineExerciseResponse>>(new Map());

  // Cuántos ejercicios tenía ya el día al abrir el modal (para el texto del botón)
  private initialCount = signal(0);

  readonly selection = computed(() => Array.from(this.selectedExercises().values()));
  readonly selectionCount = computed(() => this.selectedExercises().size);
  readonly selectionNames = computed(() => this.selection().map(e => e.exerciseTemplate.name).join(', '));
  readonly plural = computed(() => (this.selectionCount() !== 1 ? 's' : ''));
  // Si el día ya tenía ejercicios, el modal guarda la lista entera; si no, solo añade
  readonly confirmVerb = computed(() => (this.initialCount() > 0 ? 'Guardar' : 'Añadir'));

  // Vuelve a la página 0 cada vez que cambia un filtro (búsqueda o grupo muscular);
  // goToPage() la sigue pudiendo cambiar a mano con set()
  currentPage = linkedSignal({
    source: () => ({ name: this.debouncedSearch.value(), muscleGroup: this.activeMuscleGroup() }),
    computation: () => 0,
  });

  private readonly pageSize = 12;
  private dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('exerciseDialog');
  private searchBar = viewChild.required(SearchBarComponent);

  // Recarga sola cuando cambia la búsqueda (ya con debounce), el grupo muscular o la página.
  // Si llega una búsqueda nueva con la anterior en vuelo, rxResource cancela la anterior.
  exercisesResource = rxResource({
    params: () => ({
      name: this.debouncedSearch.value(),
      muscleGroup: this.activeMuscleGroup(),
      page: this.currentPage(),
    }),
    stream: ({ params }) =>
      this.exerciseService.getByNameAndMuscleGroup(params.page, this.pageSize, params.name, params.muscleGroup),
  });

  // value() lanza una excepción si la petición ha fallado, así que solo se lee si hasValue() es true.
  // Mientras llega la página nueva se mantiene la anterior (linkedSignal recibe su valor previo):
  // así la rejilla no parpadea con un spinner en cada tecla. Es null solo en la primera carga.
  protected page = linkedSignal<PageResponse<ExerciseTemplateResponse> | undefined, PageResponse<ExerciseTemplateResponse> | null>({
    source: () => (this.exercisesResource.hasValue() ? this.exercisesResource.value() : undefined),
    computation: (value, previous) => value ?? previous?.value ?? null,
  });

  exercises = computed(() => this.page()?.content ?? []);
  totalPages = computed(() => this.page()?.totalPages ?? 0);
  totalElements = computed(() => this.page()?.totalElements ?? 0);

  readonly activeGroupLabel = computed(
    () => this.muscleGroups.find(group => group.value === this.activeMuscleGroup())?.label ?? '',
  );

  // "5 resultados" + "para «sentadilla» en todo el catálogo"
  readonly resultsCount = computed(() => `${this.totalElements()} resultado${this.totalElements() !== 1 ? 's' : ''}`);
  readonly resultsScope = computed(() => {
    const term = this.debouncedSearch.value();
    const where = this.activeMuscleGroup() ? `en ${this.activeGroupLabel()}` : 'en todo el catálogo';
    return term ? `para «${term}» ${where}` : where;
  });

  open(current: RoutineExerciseResponse[] = []): void {
    this.selectedExercises.set(new Map(current.map(exercise => [exercise.exerciseTemplate.id, exercise])));
    this.initialCount.set(current.length);
    // No hace falta pedir los ejercicios a mano: rxResource reacciona a los cambios de las signals
    this.dialogRef().nativeElement.showModal();
  }

  close(): void {
    this.dialogRef().nativeElement.close();
  }

  // Se ejecuta al cerrar de cualquier forma (botón, Escape o clic fuera).
  // Se limpian los filtros ahora y no al abrir: así la siguiente vez el catálogo ya está cargado.
  onDialogClosed(): void {
    this.searchByName.set('');
    this.activeMuscleGroup.set('');
  }

  selectMuscleGroup(group: string): void {
    // La página vuelve a 0 sola (linkedSignal de currentPage)
    this.activeMuscleGroup.set(group);
  }

  // Se delega en el buscador: vacía el texto (searchByName, por el [(value)]) y le devuelve el foco
  clearSearch(): void {
    this.searchBar().clear();
  }

  toggleExercise(exercise: ExerciseTemplateResponse): void {
    this.selectedExercises.update(current => {
      const next = new Map(current);
      if (next.has(exercise.id)) {
        next.delete(exercise.id);
      } else {
        next.set(exercise.id, { exerciseTemplate: exercise, orderInRoutine: 0, notes: '', sets: [] });
      }
      return next;
    });
  }

  isSelected(id: number): boolean {
    return this.selectedExercises().has(id);
  }

  goToPage(page: number): void {
    this.currentPage.set(page);
  }

  confirm(): void {
    // El orden de la rutina es el orden en que se seleccionaron
    this.exercisesSelected.emit(
      this.selection().map((exercise, index) => ({ ...exercise, orderInRoutine: index + 1 })),
    );
    this.close();
  }

  // --- BEFORE (manual signals + subscribe) ---
  // exercises = signal<ExerciseTemplateResponse[]>([]);
  // loading = signal(false);
  // error = signal<string | null>(null);
  // totalPages = signal(0);
  // totalElements = signal(0);
  //
  // private loadExercises(): void {
  //   this.loading.set(true);
  //   this.error.set(null);
  //   this.exerciseService.getByMuscleGroup(
  //     this.currentPage(),
  //     this.pageSize,
  //     this.activeMuscleGroup()
  //   ).subscribe({
  //     next: (data) => {
  //       this.exercises.set(data.content);
  //       this.totalPages.set(data.totalPages);
  //       this.totalElements.set(data.totalElements);
  //       this.loading.set(false);
  //     },
  //     error: () => {
  //       this.error.set('No se pudieron cargar los ejercicios');
  //       this.loading.set(false);
  //     },
  //   });
  // }
}
