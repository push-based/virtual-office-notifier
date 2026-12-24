import { Cron, DateTime, Effect, Schedule, Stream } from "effect";

import { OFFICE_TIME_ZONE, observedAt, OfficeEvent, type OfficeLocation } from "../office/index.ts";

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
      Effect.map(DateTime.now, (at) => OfficeEvent.Greeting({ ...office, at })),
    ),
    Stream.filter(({ at }) => observedAt(at).length > 0),
  );
