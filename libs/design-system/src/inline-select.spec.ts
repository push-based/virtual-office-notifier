import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vite-plus/test";

import { PbInlineSelect } from "./inline-select.ts";

@Component({
  imports: [PbInlineSelect],
  template: `
    <pb-inline-select
      label="Owner"
      [options]="options"
      [value]="owner()"
      (chosen)="chosen.set($event)"
    />
  `,
})
class Host {
  readonly options = [
    { value: "", label: "Unassigned" },
    { value: "u1", label: "Ada" },
  ];

  readonly owner = signal("");

  readonly chosen = signal<string | null>(null);
}

describe("PbInlineSelect", () => {
  it("is a select named for screen readers that reports the chosen option", async () => {
    const fixture = TestBed.createComponent(Host);

    await fixture.whenStable();

    const select: HTMLSelectElement = fixture.nativeElement.querySelector("select");

    expect(select.getAttribute("aria-label")).toBe("Owner");
    expect(select.selectedOptions[0]?.textContent?.trim()).toBe("Unassigned");

    select.value = "u1";
    select.dispatchEvent(new Event("change"));

    expect(fixture.componentInstance.chosen()).toBe("u1");
  });
});
