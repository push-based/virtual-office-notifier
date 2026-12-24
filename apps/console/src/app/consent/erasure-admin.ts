import { Component, computed, inject } from "@angular/core";
import {
  PbButton,
  PbCard,
  PbConfirmBox,
  PbDescription,
  PbEyebrow,
  PbNotice,
  PbNoticeRegion,
  PbSelectField,
  type SelectOption,
  PbTextField,
} from "design-system";
import { type ErasureCase, REFUSAL_GROUNDS, type RefusalGround } from "office-domain/wire";

import { describeInventory, describeStanding, officeTime } from "./describe-erasure.ts";
import { ErasureStore } from "./erasure-store.ts";

const REASON_ROWS = 4;

const REASON_MAX_LENGTH = 1000;

const GROUNDS: ReadonlyArray<SelectOption> = [
  { value: "legal_obligation", label: REFUSAL_GROUNDS.legal_obligation },
  { value: "legal_claim", label: REFUSAL_GROUNDS.legal_claim },
];

const groundOf = (value: string): RefusalGround =>
  value === "legal_claim" ? "legal_claim" : "legal_obligation";

@Component({
  selector: "app-erasure-admin",
  imports: [
    PbButton,
    PbCard,
    PbConfirmBox,
    PbDescription,
    PbEyebrow,
    PbNotice,
    PbNoticeRegion,
    PbSelectField,
    PbTextField,
  ],
  template: `
    @let busy = store.busy() !== null;
    <pb-card>
      <p pbEyebrow>Deletion requests</p>
      @if (store.failure() !== null) {
        <pb-notice kind="error">
          Couldn't load the deletion requests: {{ store.failure() }}
        </pb-notice>
      } @else if (store.cases(); as cases) {
        @for (erasure of cases; track erasure.id) {
          <article [attr.aria-labelledby]="'case-' + erasure.id">
            <h3 class="text-body small-heading" [id]="'case-' + erasure.id">
              {{ erasure.displayName ?? "A member" }}
              <span class="text-body-sm muted">
                Discord ID {{ erasure.userId }} · request #{{ erasure.id }}
              </span>
            </h3>
            <p pbDescription>
              Asked on {{ timeOf(erasure.requestedAt) }}. Unless someone acts, it's deleted on
              {{ timeOf(erasure.dueAt) }}. {{ standingOf(erasure) }}
            </p>
            <p pbDescription>
              Under Article 17 of the GDPR this is their right. Refusing needs one of two grounds: a
              legal obligation to keep the data, or an ongoing legal claim that needs it. The reason
              goes to them word for word, with their right to complain to a data protection
              authority.
            </p>
            <h4 class="text-body-sm small-heading">What will be deleted</h4>
            <ul class="text-body-sm bullets">
              @for (line of inventoryOf(erasure); track $index) {
                <li>{{ line }}</li>
              }
            </ul>
            @if (erasure.decision === null) {
              @switch (confirmingOf(erasure)) {
                @case ("now") {
                  <div pbConfirmBox danger role="group">
                    <p class="text-body-sm">
                      This runs the deletion within a minute, and it can't be undone.
                    </p>
                    <div class="controls">
                      <button
                        pbButton
                        type="button"
                        [disabled]="busy"
                        (click)="store.deleteNow(erasure.id)"
                      >
                        {{ store.busy() === erasure.id ? "Working…" : "Delete now" }}
                      </button>
                      <button
                        pbButton
                        type="button"
                        variant="ghost"
                        [disabled]="busy"
                        (click)="store.back()"
                      >
                        Back
                      </button>
                    </div>
                  </div>
                }
                @case ("refuse") {
                  <form pbConfirmBox danger (submit)="refuse($event, erasure)">
                    <pb-select-field
                      label="Ground"
                      [options]="grounds"
                      [value]="store.ground()"
                      (valueChange)="store.ground.set(groundOf($event))"
                    />
                    <pb-text-field
                      label="Why it has to be kept. This goes to them, word for word."
                      multiline
                      required
                      hideCount
                      strongLabel
                      [rows]="reasonRows"
                      [maxLength]="reasonMaxLength"
                      [(value)]="store.reason"
                    />
                    <div class="controls">
                      <button pbButton type="submit" [disabled]="busy || !hasReason()">
                        {{ store.busy() === erasure.id ? "Working…" : "Refuse the deletion" }}
                      </button>
                      <button
                        pbButton
                        type="button"
                        variant="ghost"
                        [disabled]="busy"
                        (click)="store.back()"
                      >
                        Keep it open
                      </button>
                    </div>
                  </form>
                }
                @default {
                  <div class="controls">
                    <button
                      pbButton
                      type="button"
                      [disabled]="busy"
                      (click)="store.confirm({ id: erasure.id, action: 'now' })"
                    >
                      Delete now
                    </button>
                    <button
                      pbButton
                      type="button"
                      variant="ghost"
                      [disabled]="busy"
                      (click)="store.letItRun(erasure.id)"
                    >
                      Let it run
                    </button>
                    <button
                      pbButton
                      type="button"
                      variant="ghost"
                      [disabled]="busy"
                      (click)="store.confirm({ id: erasure.id, action: 'refuse' })"
                    >
                      Refuse…
                    </button>
                  </div>
                }
              }
            }
          </article>
        } @empty {
          <p pbDescription>Nobody has asked for their data to be deleted.</p>
        }
      } @else {
        <p pbDescription>Loading…</p>
      }
      <pb-notice-region [notice]="store.notice()" />
    </pb-card>
  `,
  styles: `
    :host {
      display: block;
    }

    article {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      padding-top: var(--space-4);
      border-top: 1px solid var(--color-border);
    }

    p {
      margin: 0;
    }
  `,
})
export class ErasureAdmin {
  protected readonly store = inject(ErasureStore);

  protected readonly hasReason = computed(() => this.store.reason().trim() !== "");

  protected readonly grounds = GROUNDS;

  protected readonly groundOf = groundOf;

  protected readonly reasonRows = REASON_ROWS;

  protected readonly reasonMaxLength = REASON_MAX_LENGTH;

  protected readonly timeOf = officeTime;

  protected readonly standingOf = describeStanding;

  protected inventoryOf(erasure: ErasureCase): ReadonlyArray<string> {
    return describeInventory(erasure.inventory);
  }

  protected confirmingOf(erasure: ErasureCase): "now" | "refuse" | null {
    const confirming = this.store.confirming();

    return confirming?.id === erasure.id ? confirming.action : null;
  }

  protected refuse(event: Event, erasure: ErasureCase): void {
    event.preventDefault();
    this.store.refuse(erasure.id);
  }
}
