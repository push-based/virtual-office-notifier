import { Component, computed, effect, inject, untracked } from "@angular/core";
import {
  PbButton,
  PbCard,
  PbDescription,
  PbEyebrow,
  PbNotice,
  PbNoticeRegion,
  PbStatusHeading,
} from "design-system";
import {
  DATA_PROTECTION_AUTHORITIES_URL,
  ERASURE_REVIEW_DAYS,
  RECORDED_IN_THE_OFFICE,
} from "office-domain/wire";

import { Session } from "../session/session.ts";
import { ConfirmedAction } from "./confirmed-action.ts";
import { ConsentStore } from "./consent-store.ts";
import { describeConsent } from "./describe-consent.ts";
import { groundLabel, officeTime } from "./describe-erasure.ts";
import { ErasureAdmin } from "./erasure-admin.ts";

@Component({
  selector: "app-consent-panel",
  imports: [
    ConfirmedAction,
    ErasureAdmin,
    PbButton,
    PbCard,
    PbDescription,
    PbEyebrow,
    PbNotice,
    PbNoticeRegion,
    PbStatusHeading,
  ],
  template: `
    <pb-card>
      <p pbEyebrow>Privacy</p>
      @if (view(); as view) {
        <pb-status-heading [heading]="view.heading" [description]="view.description" [level]="2" />
        <section class="stack-2" aria-labelledby="recorded-heading">
          <h3 id="recorded-heading" class="text-body-sm small-heading">
            While you're in the office, it records
          </h3>
          <ul class="text-body-sm bullets">
            @for (item of recorded; track item) {
              <li>{{ item }}</li>
            }
          </ul>
          <p pbDescription>
            It's shared in the office Slack channel, and AI models read it to write the office
            banter and summarise recordings. That's how the office works, so it can't be switched
            off for one person.
          </p>
        </section>
        @if (view.canCancel && pendingErasure(); as pending) {
          <app-confirmed-action
            action="cancel"
            label="Cancel the deletion"
            question="Cancelling keeps everything as it is. Your consent stays withdrawn until you agree again, which the bot asks you next time you join the office."
            confirmLabel="Cancel the deletion"
            busyLabel="Cancelling…"
            keepLabel="Keep the request"
            (confirmed)="store.cancelErasure(pending.id)"
          />
        }
        @if (view.refusal; as refusal) {
          <section class="stack-2 separate" aria-labelledby="refusal-heading">
            <h3 id="refusal-heading" class="text-body-sm small-heading">
              Why your data wasn't deleted
            </h3>
            <p pbDescription>
              On {{ timeOf(refusal.refusedAt) }} the office admins refused your request because of
              {{ labelOf(refusal.ground) }}. In their words:
            </p>
            <blockquote class="text-body-sm">{{ refusal.reason }}</blockquote>
            <p pbDescription>
              Your consent stays withdrawn, so nothing new is recorded about you. If you think
              that's wrong, you can complain to a data protection authority.
            </p>
            <button
              pbButton
              type="button"
              variant="ghost"
              class="align-start"
              (click)="openAuthorities()"
            >
              Data protection authorities
            </button>
          </section>
        }
        @if (view.canWithdraw) {
          <app-confirmed-action
            action="withdraw"
            label="Withdraw consent"
            question="Withdrawing shows you out of the office straight away, and nothing new is recorded about you. What's already recorded stays until you ask for it to be deleted. If you come back, the bot will ask you again."
            confirmLabel="Withdraw my consent"
            busyLabel="Withdrawing…"
            (confirmed)="store.withdraw()"
          />
        }
        @if (view.canErase) {
          <section class="stack-2 separate" aria-labelledby="erase-heading">
            <h3 id="erase-heading" class="text-body-sm small-heading">Delete your data</h3>
            <p pbDescription>
              Asks for everything the office holds about you to be deleted: your activity, your
              sounds and emoji, the Slack messages the bot kept, and your lines and audio in every
              recording. Each recording you spoke in gets a new summary without you, and your name
              is taken out of everything else, like other people's lines and the bot's posts in
              Slack. Your consent is withdrawn straight away. The deletion runs
              {{ reviewDays }} days later, or sooner if the office admins decide so, which gives
              them time to check that nothing has to be kept by law. You can cancel until then.
            </p>
            <app-confirmed-action
              action="erase"
              label="Delete my data"
              question="Once it runs, this can't be undone. If you're in the office, the bot shows you out now, and if you come back before it runs, agreeing to being recorded cancels it."
              confirmLabel="Delete everything"
              busyLabel="Asking…"
              danger
              (confirmed)="store.erase()"
            />
          </section>
        }
      } @else if (store.failure() !== null) {
        <pb-notice kind="error">Couldn't check your consent: {{ store.failure() }}</pb-notice>
        <button
          pbButton
          type="button"
          variant="ghost"
          class="align-start"
          (click)="store.refresh()"
        >
          Try again
        </button>
      } @else {
        <p pbDescription>Checking…</p>
      }
      <pb-notice-region [notice]="store.notice()" />
    </pb-card>
    @if (store.isAdmin()) {
      <app-erasure-admin />
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
    }

    .separate {
      padding-top: var(--space-4);
      border-top: 1px solid var(--color-border);
    }

    blockquote {
      margin: 0;
      padding-left: var(--space-3);
      border-left: 3px solid var(--color-border);
      color: var(--color-text);
    }
  `,
})
export class ConsentPanel {
  protected readonly store = inject(ConsentStore);

  private readonly session = inject(Session);

  protected readonly view = computed(() => {
    const status = this.store.status();

    return status === null ? null : describeConsent(status);
  });

  protected readonly pendingErasure = computed(() => this.store.status()?.pendingErasure ?? null);

  protected readonly recorded = RECORDED_IN_THE_OFFICE;

  protected readonly reviewDays = ERASURE_REVIEW_DAYS;

  protected readonly timeOf = officeTime;

  protected readonly labelOf = groundLabel;

  constructor() {
    effect(() => {
      if (this.session.signedIn()) untracked(() => this.store.refresh());
    });
  }

  protected async openAuthorities(): Promise<void> {
    await this.session.openExternalLink(DATA_PROTECTION_AUTHORITIES_URL);
  }
}
