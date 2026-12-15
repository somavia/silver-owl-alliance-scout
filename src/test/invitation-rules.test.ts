import { describe, expect, it } from "vitest";

import {
  checkRoster,
  countReady,
  effectiveInvitationStatus,
  getInvitationErrorMessage,
  matchTeams,
  parseRoster,
  type RosterContext,
  type RosterRow,
  type RosterTeam,
} from "@/lib/invitation-rules";

const teams: RosterTeam[] = [
  { id: "A", team_number: "3150A", team_name: "Silver Owls A", active: true },
  { id: "B", team_number: "3150B", team_name: "Silver Owls B", active: true },
  { id: "Z", team_number: "3150Z", team_name: "Night Owls", active: false },
];

const context: RosterContext = {
  teams,
  accountEmails: new Set(["registered@school.test"]),
  invitedEmails: new Set(["invited@school.test"]),
};

function row(key: string, values: Partial<RosterRow>): RosterRow {
  return {
    key,
    name: "Sam Student",
    email: `${key}@school.test`,
    teamIds: ["A"],
    unknownTeams: [],
    ...values,
  };
}

describe("CSV roster import", () => {
  it("reads name, email and team from a heading row in any column order", () => {
    const roster = parseRoster(
      "Email,Team,Student Name\nAna@School.test,3150a,Ana Ruiz\n",
      teams,
      "k",
    );
    expect(roster.problem).toBeNull();
    expect(roster.rows).toEqual([
      { key: "k-0", name: "Ana Ruiz", email: "ana@school.test", teamIds: ["A"], unknownTeams: [] },
    ]);
  });

  it("assigns several teams from one semicolon-separated team field", () => {
    const roster = parseRoster("Name,Email,Team\nAna,ana@school.test,3150A; 3150B\n", teams, "k");
    expect(roster.rows[0]?.teamIds).toEqual(["A", "B"]);
  });

  it("assigns several teams from extra team columns", () => {
    const roster = parseRoster(
      "Name,Email,Team,Team 2,Team 3\nAna,ana@school.test,3150A,,Night Owls\n",
      teams,
      "k",
    );
    expect(roster.rows[0]?.teamIds).toEqual(["A", "Z"]);
  });

  it("merges a student listed once per team into one row", () => {
    const roster = parseRoster(
      "Name,Email,Team\nAna,ana@school.test,3150A\nBo,bo@school.test,3150B\nAna,ANA@school.test,3150B\n",
      teams,
      "k",
    );
    expect(roster.rows).toHaveLength(2);
    expect(roster.merged).toBe(1);
    expect(roster.rows[0]?.teamIds).toEqual(["A", "B"]);
  });

  it("reads a file without headings as name, email, then teams", () => {
    const roster = parseRoster('"Ruiz, Ana",ana@school.test,3150A,3150B', teams, "k");
    expect(roster.rows[0]).toMatchObject({
      name: "Ruiz, Ana",
      email: "ana@school.test",
      teamIds: ["A", "B"],
    });
  });

  it("joins first and last name columns", () => {
    const roster = parseRoster(
      "First name,Last name,Email,Team\nAna,Ruiz,ana@school.test,3150A",
      teams,
      "k",
    );
    expect(roster.rows[0]?.name).toBe("Ana Ruiz");
  });

  it("keeps team text it cannot match so the coach can correct it", () => {
    expect(matchTeams("3150A; 9999X", teams)).toEqual({ teamIds: ["A"], unknownTeams: ["9999X"] });
  });

  it("refuses a file with no email column", () => {
    expect(parseRoster("Ana,3150A", teams, "k").problem).toMatch(/No email column/);
  });
});

describe("roster review", () => {
  it("counts only students with a name, a valid email and a team as ready", () => {
    const rows = [
      row("ok", {}),
      row("noname", { name: " " }),
      row("bademail", { email: "not-an-email" }),
      row("noteam", { teamIds: [] }),
    ];
    const checks = checkRoster(rows, context);
    expect(countReady(rows, checks)).toBe(1);
    expect(checks.get("noname")?.errors).toEqual(["Enter the student's name."]);
    expect(checks.get("bademail")?.errors).toEqual(["Enter a valid email address."]);
    expect(checks.get("noteam")?.errors).toEqual(["Choose at least one team."]);
  });

  it("flags the second use of an email, whatever its capitals, and keeps the first ready", () => {
    const rows = [
      row("one", { email: "twin@school.test" }),
      row("two", { email: " Twin@School.test " }),
    ];
    const checks = checkRoster(rows, context);
    expect(checks.get("one")?.errors).toEqual([]);
    expect(checks.get("two")?.errors).toEqual(["This email is already in the roster above."]);
  });

  it("recognises an existing account by email and never treats it as new", () => {
    const check = checkRoster([row("r", { email: "Registered@school.test" })], context).get("r");
    expect(check?.kind).toBe("existing");
    expect(check?.errors).toEqual([]);
    expect(check?.notes.join(" ")).toMatch(/No new account/);
  });

  it("recognises an email that already has an open invitation", () => {
    const check = checkRoster([row("r", { email: "invited@school.test" })], context).get("r");
    expect(check?.kind).toBe("invited");
    expect(check?.errors).toEqual([]);
  });

  it("warns about unmatched team text and inactive teams without blocking", () => {
    const check = checkRoster([row("r", { teamIds: ["Z"], unknownTeams: ["9999X"] })], context).get(
      "r",
    );
    expect(check?.errors).toEqual([]);
    expect(check?.notes).toHaveLength(2);
  });
});

describe("invitation states", () => {
  const now = new Date("2026-12-20T12:00:00Z");

  it("treats an open invitation past its expiry as expired", () => {
    expect(effectiveInvitationStatus("pending", "2026-12-20T11:59:00Z", now)).toBe("expired");
    expect(effectiveInvitationStatus("failed", "2026-12-19T00:00:00Z", now)).toBe("expired");
    expect(effectiveInvitationStatus("pending", "2026-12-21T00:00:00Z", now)).toBe("pending");
  });

  it("never turns an accepted or cancelled invitation into expired", () => {
    expect(effectiveInvitationStatus("accepted", "2026-12-01T00:00:00Z", now)).toBe("accepted");
    expect(effectiveInvitationStatus("cancelled", "2026-12-01T00:00:00Z", now)).toBe("cancelled");
  });

  it("explains refusals in plain words", () => {
    expect(getInvitationErrorMessage({ code: "23505", message: "duplicate key" })).toBe(
      "This student already has an open invitation.",
    );
    expect(getInvitationErrorMessage({ code: "42501", message: "x" })).toBe(
      "Only coaches can manage student invitations.",
    );
    expect(
      getInvitationErrorMessage({ code: "23514", message: "Enter a valid email address." }),
    ).toBe("Enter a valid email address.");
  });
});
