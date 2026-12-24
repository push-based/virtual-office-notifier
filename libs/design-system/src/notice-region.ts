import { Component, input } from "@angular/core";

import { type NoticeContent, PbNotice } from "./notice.ts";

@Component({
  selector: "pb-notice-region",
  imports: [PbNotice],
  template: `
    @if (notice(); as notice) {
      <pb-notice [kind]="notice.kind">{{ notice.text }}</pb-notice>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
  host: { role: "status" },
})
export class PbNoticeRegion {
  readonly notice = input.required<NoticeContent | null>();
}
