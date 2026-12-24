import { Component, computed, input } from "@angular/core";

import { initials } from "./initials.ts";

export type AvatarSize = "sm" | "md";

@Component({
  selector: "pb-avatar",
  template: `
    @if (src(); as src) {
      <img [src]="src" [alt]="name()" />
    } @else {
      <span class="text-caption initials" role="img" [attr.aria-label]="name()">{{
        initials()
      }}</span>
    }
  `,
  styles: `
    :host {
      flex: none;
      width: var(--space-10);
      height: var(--space-10);
      border-radius: var(--radius-full);
      overflow: hidden;
      background: var(--color-primary-100);
      color: var(--color-primary-700);
      display: flex;
      align-items: center;
      justify-content: center;
      outline: var(--space-0-5) solid transparent;
      outline-offset: var(--space-0-5);
      transition: outline-color 150ms ease-out;
    }

    :host(.small) {
      width: var(--space-6);
      height: var(--space-6);
    }

    :host(.speaking) {
      outline-color: var(--color-success-500);
    }

    @media (prefers-reduced-motion: reduce) {
      :host {
        transition: none;
      }
    }

    .initials {
      font-weight: 600;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
  host: {
    "[attr.title]": "name()",
    "[class.small]": "size() === 'sm'",
    "[class.speaking]": "speaking()",
  },
})
export class PbAvatar {
  readonly name = input.required<string>();

  readonly src = input<string | null>(null);

  readonly speaking = input(false);

  readonly size = input<AvatarSize>("md");

  protected readonly initials = computed(() => initials(this.name()));
}
