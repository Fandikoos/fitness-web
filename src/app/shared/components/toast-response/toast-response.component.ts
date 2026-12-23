import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, inject, viewChild } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { ToastType } from '../../interfaces/toast-response.interface';

@Component({
  selector: 'app-toast-response',
  imports: [],
  templateUrl: './toast-response.component.html',
  styleUrl: './toast-response.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastResponse {

  protected toastService = inject(ToastService);

  private container = viewChild.required<ElementRef<HTMLElement>>('container');

  constructor() {
    // Un <dialog> abierto con showModal() va a la "top layer" del navegador, por encima de
    // cualquier z-index: los avisos quedaban tapados. Un popover también va a esa capa, y el
    // último en entrar se pinta encima; por eso con cada aviso se oculta y se vuelve a mostrar.
    // afterRenderEffect: como un effect, pero se ejecuta con el DOM ya pintado
    afterRenderEffect(() => {
      const hasToasts = this.toastService.toasts().length > 0;
      const element = this.container().nativeElement;
      // Navegador sin popover: se queda como un elemento normal con z-50
      if (!('showPopover' in element)) {
        return;
      }
      if (element.matches(':popover-open')) {
        element.hidePopover();
      }
      if (hasToasts) {
        element.showPopover();
      }
    });
  }

  protected readonly alertClass: Record<ToastType, string> = {
    success: 'alert-success',
    error: 'alert-error',
    warning: 'alert-warning',
    info: 'alert-info',
  };
}
