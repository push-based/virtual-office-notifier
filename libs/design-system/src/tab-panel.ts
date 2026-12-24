import { Directive, computed, input } from "@angular/core";

import { tabId, tabPanelId } from "./tabs.ts";

@Directive({
  selector: "[pbTabPanel]",
  host: {
    role: "tabpanel",
    tabindex: "-1",
    "[id]": "panelId()",
    "[attr.aria-labelledby]": "labelledBy()",
    "[hidden]": "tab() !== selected()",
  },
})
export class PbTabPanel {
  readonly tab = input.required<string>({ alias: "pbTabPanel" });

  readonly name = input.required<string>();

  readonly selected = input.required<string>();

  protected readonly panelId = computed(() => tabPanelId(this.name(), this.tab()));

  protected readonly labelledBy = computed(() => tabId(this.name(), this.tab()));
}
