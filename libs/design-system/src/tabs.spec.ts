import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vite-plus/test";

import { PbTabPanel } from "./tab-panel.ts";
import { PbTabs, type Tab } from "./tabs.ts";

type View = "now" | "stats" | "history";

@Component({
  imports: [PbTabPanel, PbTabs],
  template: `
    <pb-tabs name="view" label="Views" [tabs]="tabs" [(selected)]="selected" />
    @for (tab of tabs; track tab.id) {
      <div [pbTabPanel]="tab.id" name="view" [selected]="selected()">{{ tab.label }}</div>
    }
  `,
})
class Host {
  readonly tabs: ReadonlyArray<Tab<View>> = [
    { id: "now", label: "Now" },
    { id: "stats", label: "Stats" },
    { id: "history", label: "History" },
  ];

  readonly selected = signal<View>("now");
}

const render = async () => {
  const fixture = TestBed.createComponent(Host);

  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;

  const press = async (key: string) => {
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    await fixture.whenStable();
  };

  return {
    element,
    fixture,
    press,
    host: fixture.componentInstance,
    buttons: [...element.querySelectorAll("button")],
    panels: [...element.querySelectorAll<HTMLElement>('[role="tabpanel"]')],
  };
};

describe("PbTabs", () => {
  it("is a labelled tab list where only the selected tab is selected and focusable", async () => {
    const { element, buttons } = await render();

    expect(element.querySelector('[role="tablist"]')?.getAttribute("aria-label")).toBe("Views");
    expect(buttons.map((button) => button.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
    expect(buttons.map((button) => button.tabIndex)).toEqual([0, -1, -1]);
  });

  it("points every tab at a panel in the page, and hides the ones not selected", async () => {
    const { buttons, panels } = await render();

    expect(buttons.map((button) => button.getAttribute("aria-controls"))).toEqual(
      panels.map((panel) => panel.id),
    );
    expect(panels.map((panel) => panel.getAttribute("aria-labelledby"))).toEqual(
      buttons.map((button) => button.id),
    );
    expect(panels.map((panel) => panel.hidden)).toEqual([false, true, true]);
    expect(panels.map((panel) => panel.tabIndex)).toEqual([-1, -1, -1]);
  });

  it("selects a tab when it's clicked", async () => {
    const { fixture, host, buttons, panels } = await render();

    buttons[1]?.click();
    await fixture.whenStable();

    expect(host.selected()).toBe("stats");
    expect(panels.map((panel) => panel.hidden)).toEqual([true, false, true]);
  });

  it("moves with the arrow keys, wrapping around, and to the ends with Home and End", async () => {
    const { host, buttons, press } = await render();
    const visited: Array<string> = [];

    buttons[0]?.focus();

    for (const key of ["ArrowLeft", "ArrowRight", "End", "Home", "Enter"]) {
      await press(key);
      visited.push(host.selected());
      expect(document.activeElement?.textContent?.trim().toLowerCase()).toBe(host.selected());
    }

    expect(visited).toEqual(["history", "now", "history", "now", "now"]);
  });
});
