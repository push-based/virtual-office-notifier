export const textOf = (element: Element | null | undefined): string | undefined =>
  element?.textContent?.replaceAll(/\s+/g, " ").trim();

export const textsOf = (element: Element, selector: string): ReadonlyArray<string | undefined> =>
  Array.from(element.querySelectorAll(selector), textOf);

export const buttonNamed = (element: Element, name: string): HTMLButtonElement | undefined =>
  [...element.querySelectorAll("button")].find((button) => textOf(button) === name);

export const labelled = (element: Element, label: string): HTMLElement | null => {
  const found = [...element.querySelectorAll("label")].find((each) => textOf(each) === label);

  return found === undefined ? null : element.querySelector(`#${found.htmlFor}`);
};

const fill = (control: HTMLElement | null, value: string, event: string): void => {
  if (!(
    control instanceof HTMLInputElement ||
    control instanceof HTMLTextAreaElement ||
    control instanceof HTMLSelectElement
  ))
    throw new Error("There's no such field on the page");

  control.value = value;
  control.dispatchEvent(new Event(event));
};

export const type = (control: HTMLElement | null, value: string): void =>
  fill(control, value, "input");

export const choose = (control: HTMLElement | null, value: string): void =>
  fill(control, value, "change");
