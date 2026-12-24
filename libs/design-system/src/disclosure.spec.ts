import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vite-plus/test";

import { PbDisclosure } from "./disclosure.ts";

@Component({
  imports: [PbDisclosure],
  template: `<pb-disclosure label="Add a title" [(open)]="open"><p>Fields</p></pb-disclosure>`,
})
class Host {
  readonly open = signal(false);
}

describe("PbDisclosure", () => {
  it("keeps its content in the page but hidden until it's opened", async () => {
    const fixture = TestBed.createComponent(Host);

    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    const button = element.querySelector("button");
    const panel = element.querySelector<HTMLElement>(`#${button?.getAttribute("aria-controls")}`);

    expect(button?.getAttribute("aria-expanded")).toBe("false");
    expect(panel?.textContent).toBe("Fields");
    expect(panel?.hidden).toBe(true);

    button?.click();
    await fixture.whenStable();

    expect(fixture.componentInstance.open()).toBe(true);
    expect(button?.getAttribute("aria-expanded")).toBe("true");
    expect(panel?.hidden).toBe(false);
  });
});
