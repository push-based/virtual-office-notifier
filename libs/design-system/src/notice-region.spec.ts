import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vite-plus/test";

import type { NoticeContent } from "./notice.ts";
import { PbNoticeRegion } from "./notice-region.ts";

@Component({
  imports: [PbNoticeRegion],
  template: `<pb-notice-region [notice]="notice()" />`,
})
class Host {
  readonly notice = signal<NoticeContent | null>(null);
}

describe("PbNoticeRegion", () => {
  it("stays on the page while there's nothing to say, so a new notice gets announced", async () => {
    const fixture = TestBed.createComponent(Host);

    await fixture.whenStable();

    const region: HTMLElement = fixture.nativeElement.querySelector('[role="status"]');

    expect(region.textContent?.trim()).toBe("");

    fixture.componentInstance.notice.set({ kind: "error", text: "It didn't work." });
    await fixture.whenStable();

    expect(region.textContent?.trim()).toBe("It didn't work.");
    expect(region.querySelector("pb-notice")?.classList).toContain("error");
  });
});
