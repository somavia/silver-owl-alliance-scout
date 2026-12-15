import { describe, expect, it } from "vitest";

import {
  isUnassigned,
  splitTeamRoster,
  validateSilverOwlTeam,
  type Assignment,
  type ScoutAccount,
} from "@/lib/scout-rules";
import { getDataErrorMessage } from "@/lib/tournament-rules";

function scout(id: string, assignments: Array<[string, Assignment["status"]]>): ScoutAccount {
  return {
    id,
    displayName: id,
    email: `${id}@example.com`,
    registeredAt: "2026-12-01T00:00:00Z",
    assignments: assignments.map(([teamId, status]) => ({
      membershipId: `${id}-${teamId}`,
      teamId,
      status,
    })),
  };
}

const scouts = [
  scout("one", [["A", "active"]]),
  scout("two", [["A", "active"]]),
  scout("both", [
    ["A", "active"],
    ["Z", "active"],
  ]),
  scout("zed", [["Z", "active"]]),
  scout("paused", [["A", "inactive"]]),
  scout("new", []),
];

describe("team rosters", () => {
  it("lists every scout assigned to a team, including one on two teams", () => {
    const roster = splitTeamRoster(scouts, "A");
    expect(roster.active.map((item) => item.id)).toEqual(["one", "two", "both"]);
    expect(roster.inactive.map((item) => item.id)).toEqual(["paused"]);
    expect(roster.available.map((item) => item.id)).toEqual(["zed", "new"]);
  });

  it("keeps 3150Z's roster separate from 3150A's", () => {
    expect(splitTeamRoster(scouts, "Z").active.map((item) => item.id)).toEqual(["both", "zed"]);
  });
});

describe("unassigned scouts", () => {
  const activeTeams = new Set(["A", "Z"]);

  it("counts a scout with no assignment or only an inactive one as unassigned", () => {
    expect(scouts.filter((item) => isUnassigned(item, activeTeams)).map((item) => item.id)).toEqual(
      ["paused", "new"],
    );
  });

  it("treats a scout whose only team is inactive as unassigned", () => {
    expect(isUnassigned(scout("zed", [["Z", "active"]]), new Set(["A"]))).toBe(true);
  });
});

describe("Silver Owl team form", () => {
  it("requires an official-style number and a name", () => {
    expect(validateSilverOwlTeam("3150", "Owls")).toMatch(/digits followed by letters/);
    expect(validateSilverOwlTeam("3150a", " ")).toBe("Enter the team name.");
    expect(validateSilverOwlTeam("3150a", "Owls")).toBeNull();
  });

  it("explains a duplicate team number", () => {
    expect(
      getDataErrorMessage({
        code: "23505",
        message:
          'duplicate key value violates unique constraint "silver_owl_teams_team_number_key"',
      }),
    ).toBe("Silver Owl already has a team with that number.");
  });
});
