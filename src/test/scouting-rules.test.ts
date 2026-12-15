import { describe, expect, it } from "vitest";

import {
  ALL_WORKSPACES,
  buildDirectory,
  canEditReport,
  EMPTY_REPORT,
  filterDirectory,
  inWorkspace,
  resolveWorkspace,
  stepCount,
  teamRelations,
} from "@/lib/scouting-rules";

const teams = [
  { id: "a", vex_team_number: "100A", team_name: "Alpha", divisionIds: ["d1"] },
  { id: "b", vex_team_number: "20B", team_name: "Bravo", divisionIds: ["d2"] },
  { id: "c", vex_team_number: "3C", team_name: "Charlie", divisionIds: ["d1"] },
];
const noFilter = { search: "", divisionId: null, relation: null, flaggedOnly: false };
const directory = (statuses: Array<{ event_team_id: string; flagged: boolean; dnp: boolean }>) =>
  buildDirectory(teams, [], [], statuses, new Map());

describe("team directory", () => {
  it("moves DNP teams to the bottom and restores their place", () => {
    const marked = directory([{ event_team_id: "c", flagged: false, dnp: true }]);
    expect(filterDirectory(marked, noFilter).map((team) => team.number)).toEqual([
      "20B",
      "100A",
      "3C",
    ]);
    const restored = directory([{ event_team_id: "c", flagged: false, dnp: false }]);
    expect(filterDirectory(restored, noFilter).map((team) => team.number)).toEqual([
      "3C",
      "20B",
      "100A",
    ]);
  });

  it("filters by flag, division and search", () => {
    const marked = directory([{ event_team_id: "b", flagged: true, dnp: false }]);
    expect(filterDirectory(marked, { ...noFilter, flaggedOnly: true }).map((t) => t.id)).toEqual([
      "b",
    ]);
    expect(filterDirectory(marked, { ...noFilter, divisionId: "d1" }).map((t) => t.id)).toEqual([
      "c",
      "a",
    ]);
    expect(filterDirectory(marked, { ...noFilter, search: "brav" }).map((t) => t.id)).toEqual([
      "b",
    ]);
  });

  it("counts reports and the last observation per team", () => {
    const [alpha] = buildDirectory(
      teams,
      [
        { event_team_id: "a", created_at: "2026-01-01T10:00:00Z" },
        { event_team_id: "a", created_at: "2026-01-02T10:00:00Z" },
      ],
      [{ event_team_id: "a", created_at: "2026-01-03T10:00:00Z" }],
      [],
      new Map(),
    );
    expect(alpha?.reportCount).toBe(2);
    expect(alpha?.lastObserved).toBe("2026-01-03T10:00:00Z");
  });

  it("works out Play with and Play against from the schedule only", () => {
    const relations = teamRelations(
      [
        { red: ["own", "a"], blue: ["b"] },
        { red: ["c"], blue: ["b"] },
      ],
      ["own"],
    );
    expect([...(relations.get("a") ?? [])]).toEqual(["with"]);
    expect([...(relations.get("b") ?? [])]).toEqual(["against"]);
    expect(relations.has("c")).toBe(false);
    expect(relations.has("own")).toBe(false);
  });
});

describe("workspaces", () => {
  const workspaces = [
    { id: "x", active: false },
    { id: "y", active: true },
  ];

  it("keeps each Silver Owl team's records apart", () => {
    const rows = [{ silver_owl_team_id: "x" }, { silver_owl_team_id: "y" }];
    expect(inWorkspace(rows, "x")).toEqual([{ silver_owl_team_id: "x" }]);
    expect(inWorkspace(rows, ALL_WORKSPACES)).toHaveLength(2);
    expect(inWorkspace(rows, null)).toEqual([]);
  });

  it("lets only coaches look across all teams", () => {
    expect(resolveWorkspace(workspaces, ALL_WORKSPACES, true)).toBe(ALL_WORKSPACES);
    expect(resolveWorkspace(workspaces, ALL_WORKSPACES, false)).toBe("y");
    expect(resolveWorkspace(workspaces, "not-mine", false)).toBe("y");
    expect(resolveWorkspace([], undefined, false)).toBeNull();
  });
});

describe("reports", () => {
  it("lets scouts edit only their own reports and coaches edit all", () => {
    expect(canEditReport({ created_by: "me" }, "me", false)).toBe(true);
    expect(canEditReport({ created_by: "other" }, "me", false)).toBe(false);
    expect(canEditReport({ created_by: "other" }, "me", true)).toBe(true);
  });

  it("starts pins at zero and never counts below zero", () => {
    expect(EMPTY_REPORT.pins).toBe(0);
    expect(stepCount(0, -1, 999)).toBe(0);
    expect(stepCount(null, 1, 99)).toBe(1);
    expect(stepCount(99, 1, 99)).toBe(99);
  });
});
