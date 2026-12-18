import { ChangeDetectionStrategy, Component, ElementRef, input, model, viewChild } from '@angular/core';

// Buscador reutilizable: input con lupa y botón para borrar.
// Es "tonto": no hace debounce ni peticiones. El texto vive en el padre y se enlaza con
// two-way binding: <app-search-bar [(value)]="miSignal" />
// Así solo hay una fuente de verdad: si el padre limpia su signal, el input se vacía solo.
@Component({
  selector: 'app-search-bar',
  templateUrl: './search-bar.component.html',
  styleUrls: ['./search-bar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchBarComponent {

  // model() = input + output en uno: el padre lo pasa y el hijo lo puede cambiar con set().
  // Cada set() emite el evento "valueChange", que es lo que usa la sintaxis [(value)]
  value = model<string>('');

  placeholder = input<string>('Buscar…');
  // Texto para lectores de pantalla (el placeholder no sirve como etiqueta)
  label = input<string>('Buscar');

  private searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  onInput(event: Event): void {
    this.value.set((event.target as HTMLInputElement).value);
  }

  clear(): void {
    this.value.set('');
    // El botón desaparece al vaciar el texto: se devuelve el foco al input para seguir escribiendo
    this.searchInput().nativeElement.focus();
  }
}
