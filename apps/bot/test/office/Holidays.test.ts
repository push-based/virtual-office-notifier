import { assert, describe, it } from "@effect/vitest";
import { Array, DateTime, Option, pipe, String } from "effect";

import { HOLIDAYS, holidayNames, holidaysAt, isDayOff } from "../../src/office/Holidays.ts";

const noonOn = (date: string) => DateTime.makeUnsafe(`${date}T12:00:00+02:00`);

const daysOf = (year: number) =>
  Array.makeBy(365, (index) => DateTime.add(noonOn(`${year}-01-01`), { days: index }));

const dateOf = (at: DateTime.Utc) => pipe(DateTime.formatIso(at), String.slice(0, 10));

describe("isDayOff", () => {
  // The 13 public holidays of the Austrian Arbeitsruhegesetz, as listed for
  // 2027 by the city of Vienna, plus 24 and 31 December, which aren't public
  // holidays but are kept quiet too.
  it("covers every Austrian public holiday, Christmas Eve and New Year's Eve", () => {
    assert.deepStrictEqual(Array.map(Array.filter(daysOf(2027), isDayOff), dateOf), [
      "2027-01-01",
      "2027-01-06",
      "2027-03-29",
      "2027-05-01",
      "2027-05-06",
      "2027-05-17",
      "2027-05-27",
      "2027-08-15",
      "2027-10-26",
      "2027-11-01",
      "2027-12-08",
      "2027-12-24",
      "2027-12-25",
      "2027-12-26",
      "2027-12-31",
    ]);
  });

  it("starts and ends at midnight office time", () => {
    assert.isFalse(isDayOff(DateTime.makeUnsafe("2026-10-25T21:59:00Z")));
    assert.isTrue(isDayOff(DateTime.makeUnsafe("2026-10-25T22:00:00Z")));
    assert.isTrue(isDayOff(DateTime.makeUnsafe("2026-10-26T21:59:00Z")));
    assert.isFalse(isDayOff(DateTime.makeUnsafe("2026-10-26T22:00:00Z")));
  });
});

describe("holidaysAt", () => {
  // Dates as published for each year. Lunar New Year 2027 and 2030 are the ones
  // that Intl.DateTimeFormat's Chinese calendar gets wrong by a day.
  it.each([
    { name: "Lunar New Year", dates: ["2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03"] },
    { name: "Eid al-Fitr", dates: ["2027-03-09"] },
    { name: "Nowruz", dates: ["2027-03-21"] },
    { name: "Holi", dates: ["2027-03-22", "2028-03-11", "2029-03-01", "2030-03-20"] },
    { name: "Easter Sunday", dates: ["2027-03-28", "2028-04-16", "2029-04-01", "2038-04-25"] },
    { name: "Orthodox Easter", dates: ["2027-05-02", "2028-04-16", "2029-04-08"] },
    { name: "Eid al-Adha", dates: ["2027-05-16"] },
    { name: "the Mid-Autumn Festival", dates: ["2027-09-15"] },
    { name: "Rosh Hashanah", dates: ["2027-10-02"] },
    { name: "Diwali", dates: ["2027-10-29", "2028-10-17", "2029-11-05", "2030-10-26"] },
    { name: "Thanksgiving", dates: ["2026-11-26", "2027-11-25", "2028-11-23"] },
    { name: "Hanukkah", dates: ["2027-12-25"] },
  ])("finds $name", ({ name, dates }) => {
    for (const date of dates) {
      assert.include(
        Array.map(holidaysAt(noonOn(date)), (holiday) => holiday.name),
        name,
      );
    }
  });

  it("finds each holiday on exactly one day of 2027", () => {
    const found = Array.map(Array.flatMap(daysOf(2027), holidaysAt), ({ name }) => name);

    assert.sameMembers(
      found,
      Array.map(HOLIDAYS, ({ name }) => name),
    );
  });
});

describe("holidayNames", () => {
  it("names every holiday of a shared day, and nothing on an ordinary one", () => {
    assert.deepStrictEqual(
      holidayNames(noonOn("2027-12-25")),
      Option.some("Christmas Day and Hanukkah"),
    );
    assert.deepStrictEqual(holidayNames(noonOn("2026-12-28")), Option.none());
  });
});
