import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vite-plus/test";

import { PbAvatar } from "./avatar.ts";

@Component({
  imports: [PbAvatar],
  template: `<pb-avatar [name]="name()" [src]="src()" [speaking]="speaking()" />`,
})
class Host {
  readonly name = signal("ada king lovelace");

  readonly src = signal<string | null>(null);

  readonly speaking = signal(false);
}

const render = async () => {
  const fixture = TestBed.createComponent(Host);

  await fixture.whenStable();

  const avatar: HTMLElement = fixture.nativeElement.querySelector("pb-avatar");

  return { fixture, host: fixture.componentInstance, avatar };
};

describe("PbAvatar", () => {
  it("shows the first letter of the first two names when there's no picture", async () => {
    const { fixture, host, avatar } = await render();
    const initials = avatar.querySelector('[role="img"]');

    expect(initials?.textContent).toBe("AK");
    expect(initials?.getAttribute("aria-label")).toBe("ada king lovelace");
    expect(avatar.title).toBe("ada king lovelace");

    host.name.set("Linus");
    await fixture.whenStable();

    expect(initials?.textContent).toBe("L");
  });

  it("shows the picture when there is one", async () => {
    const { fixture, host, avatar } = await render();

    host.src.set("https://cdn.example/ada.png");
    await fixture.whenStable();

    expect(avatar.querySelector("img")?.src).toBe("https://cdn.example/ada.png");
    expect(avatar.querySelector("img")?.alt).toBe("ada king lovelace");
    expect(avatar.querySelector('[role="img"]')).toBeNull();
  });

  it("wears a ring only while speaking", async () => {
    const { fixture, host, avatar } = await render();

    expect(avatar.classList).not.toContain("speaking");

    host.speaking.set(true);
    await fixture.whenStable();

    expect(avatar.classList).toContain("speaking");
  });
});
