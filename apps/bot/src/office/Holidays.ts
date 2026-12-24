import { Array, DateTime, Option } from "effect";

import { orthodoxEaster, westernEaster } from "./Easter.ts";
import { inOfficeTime } from "./OfficeTime.ts";

type FallsOn = (day: Temporal.PlainDate) => boolean;

export interface Holiday {
  readonly name: string;
  readonly isDayOff: boolean;
  readonly greeting: Option.Option<string>;
  readonly fallsOn: FallsOn;
}

const everyYearOn =
  (month: number, dayOfMonth: number): FallsOn =>
  (day) =>
    day.month === month && day.day === dayOfMonth;

const daysAfterEaster =
  (days: number): FallsOn =>
  (day) =>
    westernEaster(day.year).add({ days }).equals(day);

const onOrthodoxEaster: FallsOn = (day) => orthodoxEaster(day.year).equals(day);

const inCalendar =
  (calendar: string, monthCode: string, dayOfMonth: number): FallsOn =>
  (day) => {
    const converted = day.withCalendar(calendar);

    return converted.monthCode === monthCode && converted.day === dayOfMonth;
  };

const onFourthThursdayOfNovember: FallsOn = ({ month, dayOfWeek, day }) =>
  month === 11 && dayOfWeek === 4 && Math.ceil(day / 7) === 4;

const onDates =
  (...dates: ReadonlyArray<string>): FallsOn =>
  (day) =>
    Array.contains(dates, day.toString());

const dayOff = (name: string, fallsOn: FallsOn, greeting?: string): Holiday => ({
  name,
  isDayOff: true,
  greeting: Option.fromUndefinedOr(greeting),
  fallsOn,
});

const celebration = (name: string, fallsOn: FallsOn, greeting: string): Holiday => ({
  name,
  isDayOff: false,
  greeting: Option.some(greeting),
  fallsOn,
});

export const HOLIDAYS: ReadonlyArray<Holiday> = [
  dayOff("New Year's Day", everyYearOn(1, 1), "🎆 Happy New Year, everyone! May it be a kind one."),
  dayOff("Epiphany", everyYearOn(1, 6)),
  dayOff("Easter Monday", daysAfterEaster(1)),
  dayOff("Labour Day", everyYearOn(5, 1), "🌹 Happy Labour Day, everyone! Enjoy the rest."),
  dayOff("Ascension Day", daysAfterEaster(39)),
  dayOff("Whit Monday", daysAfterEaster(50)),
  dayOff("Corpus Christi", daysAfterEaster(60)),
  dayOff("Assumption Day", everyYearOn(8, 15)),
  dayOff("Austria's National Day", everyYearOn(10, 26), "🇦🇹 Happy National Day, Austria!"),
  dayOff("All Saints' Day", everyYearOn(11, 1)),
  dayOff("the Feast of the Immaculate Conception", everyYearOn(12, 8)),
  dayOff(
    "Christmas Eve",
    everyYearOn(12, 24),
    "🎄 Merry Christmas Eve, everyone! Have a cosy evening.",
  ),
  dayOff(
    "Christmas Day",
    everyYearOn(12, 25),
    "🎁 Merry Christmas, everyone! Wishing you good food and good company.",
  ),
  dayOff("St Stephen's Day", everyYearOn(12, 26)),
  dayOff(
    "New Year's Eve",
    everyYearOn(12, 31),
    "🥂 Happy New Year's Eve, everyone! Here's to a good start into the new year.",
  ),
  celebration(
    "Orthodox Christmas",
    everyYearOn(1, 7),
    "🕯️ Merry Christmas to everyone celebrating Orthodox Christmas today!",
  ),
  celebration(
    "Lunar New Year",
    inCalendar("chinese", "M01", 1),
    "🧧 Happy Lunar New Year to everyone celebrating!",
  ),
  celebration(
    "Holi",
    onDates("2027-03-22", "2028-03-11", "2029-03-01", "2030-03-20"),
    "🎨 Happy Holi to everyone celebrating!",
  ),
  celebration(
    "Nowruz",
    inCalendar("persian", "M01", 1),
    "🌱 Happy Nowruz to everyone celebrating the new year and the start of spring!",
  ),
  celebration(
    "Eid al-Fitr",
    inCalendar("islamic-umalqura", "M10", 1),
    "🌙 Eid Mubarak to everyone celebrating Eid al-Fitr!",
  ),
  celebration("Easter Sunday", daysAfterEaster(0), "🐣 Happy Easter, everyone!"),
  celebration(
    "Orthodox Easter",
    onOrthodoxEaster,
    "🕊️ Happy Easter to everyone celebrating Orthodox Easter today!",
  ),
  celebration(
    "Eid al-Adha",
    inCalendar("islamic-umalqura", "M12", 10),
    "🕌 Eid Mubarak to everyone celebrating Eid al-Adha!",
  ),
  celebration(
    "Rosh Hashanah",
    inCalendar("hebrew", "M01", 1),
    "🍎 Shanah Tovah to everyone celebrating Rosh Hashanah!",
  ),
  celebration(
    "the Mid-Autumn Festival",
    inCalendar("chinese", "M08", 15),
    "🥮 Happy Mid-Autumn Festival to everyone celebrating!",
  ),
  celebration(
    "Diwali",
    onDates("2027-10-29", "2028-10-17", "2029-11-05", "2030-10-26"),
    "🪔 Happy Diwali to everyone celebrating!",
  ),
  celebration(
    "Thanksgiving",
    onFourthThursdayOfNovember,
    "🦃 Happy Thanksgiving to everyone celebrating!",
  ),
  celebration(
    "Hanukkah",
    inCalendar("hebrew", "M03", 25),
    "🕎 Happy Hanukkah to everyone celebrating!",
  ),
];

const officeDate = (at: DateTime.Utc): Temporal.PlainDate => {
  const { year, month, day } = DateTime.toParts(inOfficeTime(at));

  return new Temporal.PlainDate(year, month, day);
};

export const holidaysAt = (at: DateTime.Utc): ReadonlyArray<Holiday> => {
  const day = officeDate(at);

  return Array.filter(HOLIDAYS, ({ fallsOn }) => fallsOn(day));
};

export const isDayOff = (at: DateTime.Utc): boolean =>
  Array.some(holidaysAt(at), (holiday) => holiday.isDayOff);

export const holidayNames = (at: DateTime.Utc): Option.Option<string> =>
  Array.match(holidaysAt(at), {
    onEmpty: Option.none<string>,
    onNonEmpty: (holidays) =>
      Option.some(
        Array.join(
          Array.map(holidays, ({ name }) => name),
          " and ",
        ),
      ),
  });

export const holidayGreeting = (at: DateTime.Utc): Option.Option<string> =>
  Array.match(Array.getSomes(Array.map(holidaysAt(at), ({ greeting }) => greeting)), {
    onEmpty: Option.none<string>,
    onNonEmpty: (greetings) => Option.some(Array.join(greetings, " ")),
  });
