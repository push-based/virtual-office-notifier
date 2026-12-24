import { NgTemplateOutlet } from "@angular/common";
import { Component, input } from "@angular/core";

import { PbDescription } from "./description.ts";
import { PbHeading } from "./heading.ts";

export type HeadingLevel = 1 | 2 | 3;

@Component({
  selector: "pb-status-heading",
  imports: [NgTemplateOutlet, PbDescription, PbHeading],
  template: `
    <ng-template #content>
      @if (live()) {
        <span class="live-dot" aria-hidden="true"></span>
      }<ng-container>{{ heading() }}</ng-container>
    </ng-template>
    @switch (level()) {
      @case (1) {
        <h1 pbHeading class="text-tabular"><ng-container [ngTemplateOutlet]="content" /></h1>
      }
      @case (2) {
        <h2 pbHeading class="text-tabular"><ng-container [ngTemplateOutlet]="content" /></h2>
      }
      @case (3) {
        <h3 pbHeading class="text-tabular"><ng-container [ngTemplateOutlet]="content" /></h3>
      }
    }
    @if (subheading(); as subheading) {
      <p class="text-body subheading">{{ subheading }}</p>
    }
    <p pbDescription>{{ description() }}</p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    .subheading {
      margin: 0;
      font-weight: 600;
      color: var(--color-text-heading);
      overflow-wrap: anywhere;
    }

    .live-dot {
      --live-dot-color: var(--color-error-500);
      display: inline-block;
      vertical-align: middle;
      width: var(--space-3);
      height: var(--space-3);
      margin-right: var(--space-2-5);
      border-radius: var(--radius-full);
      background: var(--live-dot-color);
      animation: pulse 1.6s ease-out infinite;
    }

    @media (prefers-reduced-motion: reduce) {
      .live-dot {
        animation: none;
      }
    }

    @keyframes pulse {
      0% {
        box-shadow: 0 0 0 0 color-mix(in srgb, var(--live-dot-color) 50%, transparent);
      }
      100% {
        box-shadow: 0 0 0 var(--space-2) transparent;
      }
    }
  `,
})
export class PbStatusHeading {
  readonly heading = input.required<string>();

  readonly subheading = input<string | null>(null);

  readonly description = input.required<string>();

  readonly live = input(false);

  readonly level = input<HeadingLevel>(1);
}
