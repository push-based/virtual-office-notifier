import type { RecordingStatus, RunningRecording } from "office-domain/wire";

export const idle: RecordingStatus = {
  botInOffice: true,
  occupants: [{ userId: "u2", displayName: "Ben", avatarUrl: null, speaking: false }],
  recording: null,
  updatedAt: "2026-10-27T12:00:00.000Z",
};

export const chris: RunningRecording = {
  id: "r1",
  startedAt: "2026-10-27T12:00:00.000Z",
  startedByName: "Chris",
  endsAt: "2026-10-27T16:00:00.000Z",
  pause: null,
  title: "Deploy retro",
  agenda: null,
  summaryStyle: "brief",
};

export const recording: RecordingStatus = { ...idle, recording: chris };

export const paused: RecordingStatus = {
  ...idle,
  recording: { ...chris, pause: { since: "2026-10-27T12:12:00.000Z", byName: "Ben" } },
};
