import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vite-plus/test";

import { PbCheckbox } from "./checkbox.ts";

@Component({
  imports: [PbCheckbox],
  template: `
    <pb-checkbox
      label="Write the notes"
      [checked]="checked()"
      [disabled]="disabled()"
      (toggled)="toggles.update((count) => count + 1)"
      >Ada</pb-checkbox
    >
  `,
})
class Host {
  readonly checked = signal(false);

  readonly disabled = signal(false);

  readonly toggles = signal(0);
}

const render = async () => {
  const fixture = TestBed.createComponent(Host);

  await fixture.whenStable();

  const input: HTMLInputElement = fixture.nativeElement.querySelector("input");

  return { fixture, host: fixture.componentInstance, input };
};

describe("PbCheckbox", () => {
  it("is a native checkbox named by its visible label alone", async () => {
    const { input } = await render();

    expect(input.labels?.[0]?.textContent).toBe("Write the notes");
  });

  it("reports a click on its label", async () => {
    const { host, input } = await render();

    input.labels?.[0]?.click();

    expect(host.toggles()).toBe(1);
  });

  it("can't be toggled while it's disabled", async () => {
    const { fixture, host, input } = await render();

    host.disabled.set(true);
    await fixture.whenStable();
    input.click();

    expect(host.toggles()).toBe(0);
    expect(input.checked).toBe(false);
  });
});
