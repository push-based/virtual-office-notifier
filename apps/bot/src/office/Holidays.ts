import { Array, DateTime, Option, pipe } from "effect";

import { orthodoxEaster, westernEaster } from "./Easter.ts";
import { inOfficeTime } from "./OfficeTime.ts";

type FallsOn = (day: Temporal.PlainDate) => boolean;

export type HolidayTone = "Playful" | "Warm" | "Solemn";

export interface Holiday {
  readonly name: string;
  readonly about: string;
  readonly tone: HolidayTone;
  readonly isDayOff: boolean;
  readonly fallsOn: FallsOn;
}

const everyYearOn =
  (month: number, dayOfMonth: number): FallsOn =>
  (day) =>
    day.month === month && day.day === dayOfMonth;

const daysFromEaster =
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

const onLastFridayOfJuly: FallsOn = ({ month, dayOfWeek, day }) =>
  month === 7 && dayOfWeek === 5 && day > 24;

const onSwedishMidsummer: FallsOn = ({ month, dayOfWeek, day }) =>
  month === 6 && dayOfWeek === 5 && day >= 19 && day <= 25;

const onFridayThe13th: FallsOn = ({ dayOfWeek, day }) => dayOfWeek === 5 && day === 13;

const onDayOfYear =
  (dayOfYear: number): FallsOn =>
  (day) =>
    day.dayOfYear === dayOfYear;

const onDates =
  (...dates: ReadonlyArray<string>): FallsOn =>
  (day) =>
    Array.contains(dates, day.toString());

const dayOff = (name: string, fallsOn: FallsOn, tone: HolidayTone, about: string): Holiday => ({
  name,
  about,
  tone,
  isDayOff: true,
  fallsOn,
});

const celebration = (
  name: string,
  fallsOn: FallsOn,
  tone: HolidayTone,
  about: string,
): Holiday => ({ name, about, tone, isDayOff: false, fallsOn });

export const HOLIDAYS: ReadonlyArray<Holiday> = [
  dayOff(
    "New Year's Day",
    everyYearOn(1, 1),
    "Playful",
    "The first day of the year: tired heads, cold leftovers and resolutions with a short life expectancy.",
  ),
  dayOff(
    "Epiphany",
    everyYearOn(1, 6),
    "Warm",
    "Three Kings' Day. In Austria, carol singers dressed as the three kings go from door to door collecting for charity and chalk a blessing over the door.",
  ),
  dayOff(
    "Easter Monday",
    daysFromEaster(1),
    "Playful",
    "A public holiday in much of Europe, for finding the Easter eggs everyone missed yesterday.",
  ),
  dayOff(
    "Labour Day",
    everyYearOn(5, 1),
    "Playful",
    "International Workers' Day, celebrating workers by not working. In Austria there are parades, brass bands and maypoles.",
  ),
  dayOff(
    "Ascension Day",
    daysFromEaster(39),
    "Warm",
    "A Christian holiday 39 days after Easter, marking Jesus rising to heaven. It's always on a Thursday.",
  ),
  dayOff(
    "Whit Monday",
    daysFromEaster(50),
    "Warm",
    "The Monday after Pentecost, a Christian holiday and a public holiday in Austria.",
  ),
  dayOff(
    "Corpus Christi",
    daysFromEaster(60),
    "Warm",
    "A Catholic holiday with processions through towns, flowers and, in the Austrian lake district, processions on boats.",
  ),
  dayOff(
    "Assumption Day",
    everyYearOn(8, 15),
    "Warm",
    "A Catholic holiday honouring Mary in the middle of summer, with bunches of herbs blessed in Austrian churches.",
  ),
  dayOff(
    "Austria's National Day",
    everyYearOn(10, 26),
    "Playful",
    "Marks Austria's law of permanent neutrality of 1955. Austrians traditionally celebrate by going on a hike and visiting museums.",
  ),
  dayOff(
    "All Saints' Day",
    everyYearOn(11, 1),
    "Solemn",
    "The day people in Austria visit the graves of their relatives and light candles for them.",
  ),
  dayOff(
    "the Feast of the Immaculate Conception",
    everyYearOn(12, 8),
    "Warm",
    "A Catholic holiday honouring Mary, in the middle of Advent and Christmas market season.",
  ),
  dayOff(
    "Christmas Eve",
    everyYearOn(12, 24),
    "Playful",
    "The main evening of Christmas in Austria, when the Christkind, not Santa, brings the presents and rings a little bell.",
  ),
  dayOff(
    "Christmas Day",
    everyYearOn(12, 25),
    "Playful",
    "Christmas: presents, far too much food, questionable jumpers and board games that end friendships.",
  ),
  dayOff(
    "St Stephen's Day",
    everyYearOn(12, 26),
    "Playful",
    "The day after Christmas, also Boxing Day, for leftovers, visiting relatives and lying on the sofa.",
  ),
  dayOff(
    "New Year's Eve",
    everyYearOn(12, 31),
    "Playful",
    "The last day of the year. Austrians give each other lucky pigs and chimney sweeps, waltz at midnight and watch Dinner for One.",
  ),
  celebration(
    "Orthodox Christmas",
    everyYearOn(1, 7),
    "Warm",
    "Christmas for the many Orthodox Christians whose churches follow the Julian calendar, such as in Serbia, Georgia and Ethiopia.",
  ),
  celebration(
    "Penguin Awareness Day",
    everyYearOn(1, 20),
    "Playful",
    "A day for being aware of penguins.",
  ),
  celebration(
    "Lunar New Year",
    inCalendar("chinese", "M01", 1),
    "Warm",
    "The new year in China, Vietnam, Korea and beyond, with family dinners, red envelopes, fireworks and lion dances.",
  ),
  celebration(
    "Groundhog Day",
    everyYearOn(2, 2),
    "Playful",
    "In Pennsylvania a groundhog named Punxsutawney Phil forecasts the weather by looking for his shadow. He's usually wrong.",
  ),
  celebration(
    "Valentine's Day",
    everyYearOn(2, 14),
    "Playful",
    "The day of love, heart-shaped chocolate and overpriced roses. Include everyone, whether they're in a relationship or not.",
  ),
  celebration(
    "Shrove Tuesday",
    daysFromEaster(-47),
    "Playful",
    "The last day of Carnival, also Mardi Gras and Pancake Day: costumes, parades, and doughnuts in Austria.",
  ),
  celebration(
    "Leap Day",
    everyYearOn(2, 29),
    "Playful",
    "The extra day that comes round every four years because the Earth's orbit refuses to be a round number.",
  ),
  celebration(
    "the start of Ramadan",
    inCalendar("islamic-umalqura", "M09", 1),
    "Warm",
    "The first day of the month in which Muslims fast from dawn to sunset. Ramadan Mubarak is the customary greeting.",
  ),
  celebration(
    "International Women's Day",
    everyYearOn(3, 8),
    "Warm",
    "Celebrates women's achievements and the fight for equal rights. Don't be patronising, and leave out flowers and clichés.",
  ),
  celebration(
    "Pi Day",
    everyYearOn(3, 14),
    "Playful",
    "14 March is written 3/14 in the US, like the first digits of pi. People celebrate by eating pie.",
  ),
  celebration(
    "St Patrick's Day",
    everyYearOn(3, 17),
    "Playful",
    "Ireland's national day, celebrated around the world with parades, music and an unreasonable amount of green.",
  ),
  celebration(
    "Nowruz",
    inCalendar("persian", "M01", 1),
    "Warm",
    "The Persian new year on the first day of spring, celebrated from Iran to Central Asia with a table of seven symbolic things.",
  ),
  celebration(
    "Holi",
    onDates("2027-03-22", "2028-03-11", "2029-03-01", "2030-03-20"),
    "Warm",
    "The Hindu festival of colours and spring, when people throw coloured powder and water at each other.",
  ),
  celebration(
    "Purim",
    inCalendar("hebrew", "M06", 14),
    "Warm",
    "A joyful Jewish holiday with costumes, noisemakers, gifts of food and triangular hamantaschen cookies.",
  ),
  celebration(
    "Eid al-Fitr",
    inCalendar("islamic-umalqura", "M10", 1),
    "Warm",
    "The celebration at the end of Ramadan, with prayers, family visits and sweets. Eid Mubarak is the customary greeting.",
  ),
  celebration(
    "Good Friday",
    daysFromEaster(-2),
    "Solemn",
    "The day Christians mourn the crucifixion of Jesus.",
  ),
  celebration(
    "Easter Sunday",
    daysFromEaster(0),
    "Playful",
    "Easter: hidden eggs, chocolate for breakfast and a rabbit whose business model nobody can explain. Joke about the rabbit, not the religion.",
  ),
  celebration(
    "April Fools' Day",
    everyYearOn(4, 1),
    "Playful",
    "The day nothing on the internet can be trusted, including bots.",
  ),
  celebration(
    "Orthodox Easter",
    onOrthodoxEaster,
    "Warm",
    "Easter for Orthodox Christians, with red eggs that people knock against each other.",
  ),
  celebration(
    "Songkran",
    everyYearOn(4, 13),
    "Warm",
    "The Thai new year, celebrated with a water fight that covers the whole country.",
  ),
  celebration(
    "Vaisakhi",
    everyYearOn(4, 14),
    "Warm",
    "One of the most important Sikh festivals, marking the founding of the Khalsa in 1699, and a spring harvest festival.",
  ),
  celebration(
    "Passover",
    inCalendar("hebrew", "M07", 15),
    "Warm",
    "The Jewish holiday remembering the exodus from Egypt, with a long Seder meal and no leavened bread. Chag Sameach is a customary greeting.",
  ),
  celebration(
    "the anniversary of the Carnation Revolution",
    everyYearOn(4, 25),
    "Warm",
    "In 1974 Portugal ended its dictatorship almost without a shot, and people put carnations in the soldiers' rifles.",
  ),
  celebration(
    "King's Day",
    everyYearOn(4, 27),
    "Playful",
    "The Dutch king's birthday, when the whole of the Netherlands wears orange and sells its old junk in the street.",
  ),
  celebration(
    "Star Wars Day",
    everyYearOn(5, 4),
    "Playful",
    "May the Fourth, because it sounds like a line from Star Wars.",
  ),
  celebration(
    "Vesak",
    inCalendar("chinese", "M04", 15),
    "Warm",
    "The most important Buddhist holiday, honouring the Buddha's birth, enlightenment and passing, with lanterns and acts of kindness.",
  ),
  celebration(
    "Towel Day",
    everyYearOn(5, 25),
    "Playful",
    "Fans of Douglas Adams carry a towel all day in his honour, since it's the most useful thing a hitchhiker can have.",
  ),
  celebration(
    "Eid al-Adha",
    inCalendar("islamic-umalqura", "M12", 10),
    "Warm",
    "The Muslim festival of sacrifice, at the time of the pilgrimage to Mecca, when food is shared with family and people in need. Eid Mubarak is the customary greeting.",
  ),
  celebration(
    "Juneteenth",
    everyYearOn(6, 19),
    "Warm",
    "Marks the end of slavery in the United States: on 19 June 1865 the last enslaved people in Texas were told they were free.",
  ),
  celebration(
    "Midsummer in Sweden",
    onSwedishMidsummer,
    "Playful",
    "Midsummer's Eve in Sweden, when adults wear flower crowns, eat herring and hop around a pole pretending to be small frogs.",
  ),
  celebration(
    "World UFO Day",
    everyYearOn(7, 2),
    "Playful",
    "A day for looking up at the sky and wondering whether they've seen us and decided not to stop.",
  ),
  celebration(
    "US Independence Day",
    everyYearOn(7, 4),
    "Playful",
    "In 1776 the American colonies told Britain they'd rather not. Celebrated with fireworks and barbecues.",
  ),
  celebration(
    "Bastille Day",
    everyYearOn(7, 14),
    "Playful",
    "France's national day. In 1789 Parisians stormed the Bastille, a fortress prison holding only seven prisoners, and it escalated.",
  ),
  celebration(
    "World Emoji Day",
    everyYearOn(7, 17),
    "Playful",
    "On 17 July because that's the date shown on the calendar emoji.",
  ),
  celebration(
    "System Administrator Appreciation Day",
    onLastFridayOfJuly,
    "Playful",
    "A day to thank the people who keep the servers running and ask whether you've tried turning it off and on again.",
  ),
  celebration(
    "Swiss National Day",
    everyYearOn(8, 1),
    "Playful",
    "Switzerland marks an alliance from 1291 with bonfires, lanterns and very punctual fireworks.",
  ),
  celebration(
    "International Cat Day",
    everyYearOn(8, 8),
    "Playful",
    "A day for cats, who believe it's every day.",
  ),
  celebration(
    "Programmers' Day",
    onDayOfYear(256),
    "Playful",
    "The 256th day of the year, because 256 is how many values fit in a byte.",
  ),
  celebration(
    "the Mid-Autumn Festival",
    inCalendar("chinese", "M08", 15),
    "Warm",
    "Families in China, Vietnam and beyond gather to look at the full moon and eat mooncakes. In Korea it's Chuseok.",
  ),
  celebration(
    "Mexico's Independence Day",
    everyYearOn(9, 16),
    "Playful",
    "In 1810 the priest Miguel Hidalgo rang his church bell and called people to revolt. The country still shouts his cry together every year.",
  ),
  celebration(
    "Talk Like a Pirate Day",
    everyYearOn(9, 19),
    "Playful",
    "A day for talking like a pirate, invented by two friends in the US during a game of racquetball.",
  ),
  celebration(
    "Rosh Hashanah",
    inCalendar("hebrew", "M01", 1),
    "Warm",
    "The Jewish new year, with apples dipped in honey for a sweet year. Shanah Tovah is the customary greeting.",
  ),
  celebration(
    "International Coffee Day",
    everyYearOn(10, 1),
    "Playful",
    "A day for the drink that software is made of.",
  ),
  celebration(
    "German Unity Day",
    everyYearOn(10, 3),
    "Warm",
    "Germany's national day, marking the reunification of East and West in 1990.",
  ),
  celebration(
    "World Octopus Day",
    everyYearOn(10, 8),
    "Playful",
    "A day for octopuses, which have three hearts, blue blood and eight arms full of neurons.",
  ),
  celebration(
    "Yom Kippur",
    inCalendar("hebrew", "M01", 10),
    "Solemn",
    "The Jewish Day of Atonement, the holiest day of the year, spent fasting and praying. People wish each other a meaningful fast.",
  ),
  celebration(
    "Diwali",
    onDates("2027-10-29", "2028-10-17", "2029-11-05", "2030-10-26"),
    "Warm",
    "The festival of lights celebrated by Hindus, Sikhs, Jains and others, with oil lamps, sweets and fireworks.",
  ),
  celebration(
    "Halloween",
    everyYearOn(10, 31),
    "Playful",
    "Costumes, pumpkins, ghosts and sweets handed to children who threaten you.",
  ),
  celebration(
    "Día de Muertos",
    everyYearOn(11, 2),
    "Warm",
    "In Mexico families welcome back the memory of their dead with altars, marigolds, sugar skulls and their favourite food. It's joyful, but it's about people they've lost.",
  ),
  celebration(
    "the anniversary of the Velvet Revolution",
    everyYearOn(11, 17),
    "Warm",
    "In 1989 students in Czechoslovakia started protests that ended the communist government peacefully. People jingled their keys to say it was time to go.",
  ),
  celebration(
    "World Toilet Day",
    everyYearOn(11, 19),
    "Playful",
    "A real United Nations day, for the billions of people without a safe toilet. Joke about toilets, never about the people without one.",
  ),
  celebration(
    "Thanksgiving",
    onFourthThursdayOfNovember,
    "Playful",
    "Thanksgiving in the United States: turkey, pie, and an uncle with opinions.",
  ),
  celebration(
    "Krampus Night",
    everyYearOn(12, 5),
    "Playful",
    "In Austria and the Alps, Krampus, a hairy horned demon with a bell, roams the streets the night before St Nicholas comes.",
  ),
  celebration(
    "Hanukkah",
    inCalendar("hebrew", "M03", 25),
    "Warm",
    "The first day of the Jewish festival of lights, eight days of candles, fried food and spinning dreidels. Chag Sameach is a customary greeting.",
  ),
  celebration(
    "the anniversary of the Boston Tea Party",
    everyYearOn(12, 16),
    "Playful",
    "In 1773 colonists protested a tax by throwing 342 chests of tea into Boston harbour, still the world's worst cup of tea.",
  ),
  celebration(
    "Kwanzaa",
    everyYearOn(12, 26),
    "Warm",
    "The first of seven days celebrating African American culture and community, with a candle for each principle.",
  ),
  celebration(
    "Friday the 13th",
    onFridayThe13th,
    "Playful",
    "The unluckiest date on the calendar in much of the world. In Spain and Greece it's Tuesday the 13th, and in Italy Friday the 17th.",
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

const isSolemn = ({ tone }: Holiday): boolean => tone === "Solemn";

export const observedAt = (at: DateTime.Utc): ReadonlyArray<Holiday> => {
  const holidays = holidaysAt(at);

  return Array.some(holidays, isSolemn) ? Array.filter(holidays, isSolemn) : holidays;
};

export const holidayTone = (at: DateTime.Utc): Option.Option<HolidayTone> =>
  pipe(
    observedAt(at),
    Array.findFirst(({ tone }) => tone !== "Playful"),
    Option.orElse(() => Array.head(observedAt(at))),
    Option.map(({ tone }) => tone),
  );

export const holidayNames = (at: DateTime.Utc): Option.Option<string> =>
  Array.match(observedAt(at), {
    onEmpty: Option.none<string>,
    onNonEmpty: (holidays) =>
      Option.some(
        Array.join(
          Array.map(holidays, ({ name }) => name),
          " and ",
        ),
      ),
  });
