const DAYS_FROM_JULIAN_TO_GREGORIAN = 13;

const dateFromMonthAndDay = (year: number, monthAndDay: number): Temporal.PlainDate =>
  new Temporal.PlainDate(year, Math.floor(monthAndDay / 31), (monthAndDay % 31) + 1);

export const westernEaster = (year: number): Temporal.PlainDate => {
  const goldenIndex = year % 19;
  const century = Math.floor(year / 100);
  const yearOfCentury = year % 100;
  const moonCorrection = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3);

  const fullMoon =
    (19 * goldenIndex + century - Math.floor(century / 4) - moonCorrection + 15) % 30;

  const daysToSunday =
    (32 + 2 * (century % 4) + 2 * Math.floor(yearOfCentury / 4) - fullMoon - (yearOfCentury % 4)) %
    7;

  const lateMoonCorrection = Math.floor((goldenIndex + 11 * fullMoon + 22 * daysToSunday) / 451);

  return dateFromMonthAndDay(year, fullMoon + daysToSunday - 7 * lateMoonCorrection + 114);
};

export const orthodoxEaster = (year: number): Temporal.PlainDate => {
  const fullMoon = (19 * (year % 19) + 15) % 30;
  const daysToSunday = (2 * (year % 4) + 4 * (year % 7) - fullMoon + 34) % 7;

  return dateFromMonthAndDay(year, fullMoon + daysToSunday + 114).add({
    days: DAYS_FROM_JULIAN_TO_GREGORIAN,
  });
};
