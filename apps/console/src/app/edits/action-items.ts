import { Component, computed, inject, input, linkedSignal, output } from "@angular/core";
import {
  type NoticeContent,
  PbAvatar,
  PbCheckbox,
  PbDescription,
  PbEyebrow,
  PbInlineSelect,
  PbNoticeRegion,
  type SelectOption,
} from "design-system";
import type { ActionItem, OfficeMember, RecordingChange } from "office-domain/wire";

import { EditSaver } from "./edit-saver.ts";

export const NO_ACTION_ITEMS = "No action items could be pulled out.";

export const NONE_TAKEN_ON = "Nobody took anything on.";

const UNASSIGNED: SelectOption = { value: "", label: "Unassigned" };

const ownerOptions = (
  members: ReadonlyArray<OfficeMember>,
  owner: OfficeMember | null,
): ReadonlyArray<SelectOption> => {
  const isMember = members.some(({ userId }) => userId === owner?.userId);
  const choices = owner === null || isMember ? members : [owner, ...members];

  return [UNASSIGNED, ...choices.map(({ name, userId }) => ({ value: userId, label: name }))];
};

interface Shown {
  readonly items: ReadonlyArray<ActionItem> | null;
  readonly notice: NoticeContent | null;
}

@Component({
  selector: "app-action-items",
  imports: [PbAvatar, PbCheckbox, PbDescription, PbEyebrow, PbInlineSelect, PbNoticeRegion],
  providers: [EditSaver],
  template: `
    <section class="stack-2" aria-labelledby="action-items-heading">
      <p pbEyebrow tone="muted" id="action-items-heading">Action items</p>
      @if (shown(); as items) {
        <ul>
          @for (item of items; track item.id) {
            <li>
              <pb-checkbox
                [label]="item.text"
                [checked]="item.done"
                [struck]="item.done"
                [disabled]="saver.saving()"
                (toggled)="tick(item)"
              >
                <div class="owner">
                  @if (item.owner; as owner) {
                    <pb-avatar size="sm" [name]="owner.name" [src]="owner.avatarUrl" />
                  }
                  <pb-inline-select
                    label="Owner of {{ item.text }}"
                    [options]="item.owners"
                    [value]="item.owner?.userId ?? ''"
                    [disabled]="saver.saving()"
                    (chosen)="reassign(item, $event)"
                  />
                </div>
              </pb-checkbox>
            </li>
          } @empty {
            <li pbDescription>{{ noneTakenOn }}</li>
          }
        </ul>
      } @else {
        <p pbDescription>{{ noActionItems }}</p>
      }
      <pb-notice-region [notice]="saver.notice()" />
    </section>
  `,
  styles: `
    :host {
      display: block;
    }

    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    .owner {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
  `,
})
export class ActionItems {
  protected readonly saver = inject(EditSaver);

  readonly recordingId = input.required<string>();

  readonly items = input.required<ReadonlyArray<ActionItem> | null>();

  readonly members = input.required<ReadonlyArray<OfficeMember>>();

  readonly saved = output();

  protected readonly noActionItems = NO_ACTION_ITEMS;

  protected readonly noneTakenOn = NONE_TAKEN_ON;

  private readonly unsaved = linkedSignal<Shown, ActionItem | null>({
    source: () => ({ items: this.items(), notice: this.saver.notice() }),
    computation: ({ items, notice }, previous) =>
      notice === null && items === previous?.source.items ? previous.value : null,
  });

  protected readonly shown = computed(() => {
    const unsaved = this.unsaved();

    return (
      this.items()
        ?.map((item) => (item.id === unsaved?.id ? unsaved : item))
        .map((item) => ({ ...item, owners: ownerOptions(this.members(), item.owner) })) ?? null
    );
  });

  protected tick(item: ActionItem): void {
    this.save({ ...item, done: !item.done }, [
      { kind: item.done ? "untick" : "tick", item: item.id },
    ]);
  }

  protected reassign(item: ActionItem, chosen: string): void {
    if (chosen === (item.owner?.userId ?? "")) return;

    const owner = this.members().find(({ userId }) => userId === chosen) ?? null;

    this.save({ ...item, owner }, [
      { kind: "reassign", item: item.id, owner: owner?.userId ?? null },
    ]);
  }

  private save(edited: ActionItem, changes: ReadonlyArray<RecordingChange>): void {
    this.unsaved.set(edited);
    this.saver.save(this.recordingId(), changes, () => this.saved.emit());
  }
}
