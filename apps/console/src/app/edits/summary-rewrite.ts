import { Component, computed, inject, input, output } from "@angular/core";
import { PbButton, PbNoticeRegion } from "design-system";

import { EditSaver } from "./edit-saver.ts";

@Component({
  selector: "app-summary-rewrite",
  imports: [PbButton, PbNoticeRegion],
  providers: [EditSaver],
  template: `
    <button
      pbButton
      type="button"
      variant="ghost"
      class="align-start"
      [disabled]="busy()"
      [busy]="busy()"
      (click)="rewrite()"
    >
      {{ busy() ? "Rewriting…" : "Rewrite summary" }}
    </button>
    <pb-notice-region [notice]="saver.notice()" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }
  `,
})
export class SummaryRewrite {
  protected readonly saver = inject(EditSaver);

  readonly recordingId = input.required<string>();

  readonly rewriting = input.required<boolean>();

  readonly saved = output();

  protected readonly busy = computed(() => this.saver.saving() || this.rewriting());

  protected rewrite(): void {
    this.saver.save(this.recordingId(), [{ kind: "rewrite_summary" }], () => this.saved.emit());
  }
}
