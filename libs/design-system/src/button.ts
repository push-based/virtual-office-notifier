import {
  Component,
  DestroyRef,
  ElementRef,
  Renderer2,
  booleanAttribute,
  inject,
  input,
} from "@angular/core";

export type ButtonVariant = "primary" | "ghost" | "tertiary";

export type ButtonSize = "md" | "lg";

@Component({
  selector: "button[pbButton]",
  template: `<ng-content />`,
  styles: `
    :host {
      appearance: none;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      font-family: var(--font-sans);
      background-color: var(--btn-bg);
      color: var(--btn-color);
      border: var(--btn-border, none);
      border-radius: var(--radius-lg);
      box-shadow: var(--btn-shadow, var(--shadow-sm));
      font-size: 0.875rem;
      font-weight: 600;
      line-height: 1.25rem;
      padding: var(--space-2-5) var(--space-4);
      transition:
        background-color 0.2s ease-out,
        color 0.2s ease-out,
        box-shadow 0.2s ease-out,
        border-color 0.2s ease-out,
        column-gap 0.2s ease-out;
    }

    :host(:hover) {
      background-color: var(--btn-bg-hover, var(--btn-bg));
      color: var(--btn-color-hover, var(--btn-color));
    }

    :host(:focus-visible) {
      outline: none;
      box-shadow: var(--btn-shadow-focus, var(--shadow-focus));
    }

    :host(.lg) {
      font-size: 1rem;
      font-weight: 500;
      line-height: 1.5rem;
    }

    :host(.primary) {
      --btn-bg: var(--color-primary-600);
      --btn-bg-hover: var(--color-primary-700);
      --btn-color: #ffffff;
    }

    :host(.ghost) {
      --btn-bg: var(--color-primary-50);
      --btn-bg-hover: var(--color-primary-25);
      --btn-color: var(--color-neutral-600);
      --btn-color-hover: var(--color-neutral-900);
      --btn-border: 1px solid var(--color-neutral-300);
      --btn-shadow-focus: var(--shadow-focus-neutral);
    }

    :host(.tertiary) {
      --btn-bg: transparent;
      --btn-shadow: none;
      --btn-color: var(--color-neutral-600);
      --btn-color-hover: var(--color-neutral-800);
      padding: 0;
      font-weight: 500;
    }

    :host(.tertiary:hover) {
      column-gap: var(--space-2);
    }

    :host(.full) {
      width: 100%;
      justify-content: center;
    }

    :host([aria-disabled="true"]) {
      --btn-bg-hover: var(--btn-bg);
      cursor: not-allowed;
      opacity: 0.5;
    }
  `,
  host: {
    "[class]": "variant()",
    "[class.lg]": "size() === 'lg'",
    "[class.full]": "fullWidth()",
    "[attr.aria-disabled]": "disabled() || null",
    "[attr.aria-busy]": "busy()",
  },
})
export class PbButton {
  readonly variant = input<ButtonVariant>("primary");

  readonly size = input<ButtonSize>("md");

  readonly fullWidth = input(false, { transform: booleanAttribute });

  readonly disabled = input(false, { transform: booleanAttribute });

  readonly busy = input<boolean | null>(null);

  constructor() {
    const stopListening = inject(Renderer2).listen(
      inject(ElementRef).nativeElement,
      "click",
      (event: Event) => this.swallowWhileDisabled(event),
      { capture: true },
    );

    inject(DestroyRef).onDestroy(stopListening);
  }

  private swallowWhileDisabled(event: Event): void {
    if (!this.disabled()) return;

    event.preventDefault();
    event.stopImmediatePropagation();
  }
}
