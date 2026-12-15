import { describe, expect, it } from "vitest";

import {
  getDataErrorMessage,
  groupEvents,
  isValidTeamNumber,
  normalizeTeamNumber,
  validateAlliances,
  validateEventForm,
  type EventFormValues,
  type EventStatus,
} from "@/lib/tournament-rules";

function event(name: string, status: EventStatus, start_date: string, archived = false) {
  return { name, status, start_date, archived_at: archived ? "2026-01-01T00:00:00Z" : null };
}

const validForm: EventFormValues = {
  eventName: "State Championship",
  vexEventId: "",
  location: "",
  startDate: "2027-02-12",
  endDate: "2027-02-13",
  season: "",
  status: "upcoming",
};

describe("event dashboard grouping", () => {
  it("keeps upcoming and completed events visible when no event is active", () => {
    const groups = groupEvents([
      event("Later", "upcoming", "2027-03-01"),
      event("Sooner", "upcoming", "2027-02-01"),
      event("Done", "completed", "2026-11-01"),
    ]);

    expect(groups.active).toEqual([]);
    expect(groups.upcoming.map((item) => item.name)).toEqual(["Sooner", "Later"]);
    expect(groups.completed.map((item) => item.name)).toEqual(["Done"]);
  });

  it("moves archived events out of the main sections without dropping them", () => {
    const groups = groupEvents([
      event("Live", "active", "2027-01-10"),
      event("Old", "active", "2025-01-10", true),
    ]);

    expect(groups.active.map((item) => item.name)).toEqual(["Live"]);
    expect(groups.archived.map((item) => item.name)).toEqual(["Old"]);
  });
});

describe("event form", () => {
  it("accepts a named event whose end date is on or after its start date", () => {
    expect(validateEventForm(validForm)).toBeNull();
    expect(validateEventForm({ ...validForm, endDate: validForm.startDate })).toBeNull();
  });

  it("rejects an end date before the start date and a missing name", () => {
    expect(validateEventForm({ ...validForm, endDate: "2027-02-11" })).toMatch(/end date/i);
    expect(validateEventForm({ ...validForm, eventName: "  " })).toMatch(/event name/i);
  });
});

describe("team numbers", () => {
  it("preserves the official number, normalised to upper case without spaces", () => {
    expect(normalizeTeamNumber(" 1234a ")).toBe("1234A");
    expect(isValidTeamNumber("98765x")).toBe(true);
  });

  it("rejects numbers that are not digits followed by letters", () => {
    expect(isValidTeamNumber("ABC")).toBe(false);
    expect(isValidTeamNumber("1234")).toBe(false);
    expect(isValidTeamNumber("12-A")).toBe(false);
  });

  it("explains a duplicate team within an event", () => {
    const message = getDataErrorMessage({
      code: "23505",
      message:
        'duplicate key value violates unique constraint "event_teams_event_id_vex_team_number_key"',
    });
    expect(message).toBe("This team number is already in this event.");
  });
});

describe("match alliances", () => {
  it("needs at least one team on each alliance", () => {
    expect(validateAlliances(["a"], [])).toMatch(/each alliance/i);
    expect(validateAlliances(["a", "b"], ["c", "d"])).toBeNull();
  });

  it("rejects a team on both alliances and more than three teams", () => {
    expect(validateAlliances(["a", "b"], ["b", "c"])).toMatch(/only appear once/i);
    expect(validateAlliances(["a", "b", "c", "d"], ["e"])).toMatch(/at most 3/i);
  });
});

describe("permissions", () => {
  it("tells a scout that only coaches can change tournament information", () => {
    expect(getDataErrorMessage({ code: "42501", message: "new row violates policy" })).toBe(
      "Only coaches can change tournament information.",
    );
  });
});

describe("official event status", () => {
  it("marks an imported event active on its dates, completed after and upcoming before", async () => {
    const { deriveStatus } = await import("@/lib/vex-events.server");
    expect(deriveStatus("2027-02-12", "2027-02-13", false, "2027-02-13")).toBe("active");
    expect(deriveStatus("2027-02-12", "2027-02-13", false, "2027-02-14")).toBe("completed");
    expect(deriveStatus("2027-02-12", "2027-02-13", false, "2027-01-01")).toBe("upcoming");
  });
});
