import type { HolidayTone } from "../office/index.ts";

export const TONE_GUIDANCE: Readonly<Record<HolidayTone, string>> = {
  Playful:
    "Be properly funny and a little weird: deadpan, absurd or surreal, like a colleague with a strange sense of humour. Never mock a people, a country or a faith.",
  Warm: "Be joyful and warm, with a light touch. A smile is welcome, but never joke about the faith, the people or their customs.",
  Solemn:
    "This is a day of mourning, fasting or remembrance. Be quiet, brief and respectful: no jokes, no exclamation marks, no festive emoji, and never call it happy.",
};
