import type { ConsentStatus, ErasureCase, SubmittedErasure } from "office-domain/wire";

export const agreed: ConsentStatus = {
  standing: "agreed",
  since: "2026-11-06T08:42:00.000Z",
  pendingWithdrawal: null,
  pendingErasure: null,
  refusedErasure: null,
  admin: false,
};

export const withdrawn: ConsentStatus = {
  ...agreed,
  standing: "withdrawn",
  since: "2026-11-06T09:00:00.000Z",
};

export const submittedErasure: SubmittedErasure = {
  id: 12,
  outcome: null,
  dueAt: "2026-12-08T12:00:00.000Z",
};

export const erasure: ErasureCase = {
  id: 12,
  userId: "u-ada",
  displayName: "Ada",
  requestedAt: "2026-11-08T12:00:00.000Z",
  dueAt: "2026-12-08T12:00:00.000Z",
  decision: null,
  decidedBy: null,
  decidedByName: null,
  refusal: null,
  seenBy: [],
  seenByNames: [],
  inventory: {
    voiceActivity: 41,
    soundsAndEmoji: 3,
    slackMessages: 2,
    slackReactions: 5,
    clips: 17,
    audioFiles: 17,
    recordingsSpokenIn: 2,
    recordingsStartedStoppedOrPaused: 1,
    recordingRequests: 1,
    recordingEdits: 0,
    actionItemsOwned: 1,
    names: ["Ada", "Ada Lovelace"],
    linesMentioningThem: 4,
    recordingTextsMentioningThem: 1,
    slackPostsMentioningThem: 2,
    slackMessagesMentioningThem: 0,
  },
};
