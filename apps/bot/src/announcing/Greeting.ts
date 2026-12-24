import { Cron, DateTime, Effect, Filter, identity, Option, Schedule, Stream } from "effect";

import {
  holidayGreeting,
  OFFICE_TIME_ZONE,
  OfficeEvent,
  type OfficeLocation,
} from "../office/index.ts";

const greetingCron = Cron.make({
  minutes: [0],
  hours: [10],
  days: [],
  months: [],
  weekdays: [],
  tz: OFFICE_TIME_ZONE,
});

export const greetings = (office: OfficeLocation): Stream.Stream<OfficeEvent> =>
  Stream.fromSchedule(Schedule.cron(greetingCron)).pipe(
    Stream.orDie,
    Stream.mapEffect(() =>
      Effect.map(DateTime.now, (at) =>
        Option.map(holidayGreeting(at), (text) => OfficeEvent.Greeting({ ...office, at, text })),
      ),
    ),
    Stream.filterMap(Filter.fromPredicateOption(identity)),
  );
