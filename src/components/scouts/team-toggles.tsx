import { Check } from "lucide-react";

import type { RosterTeam } from "@/lib/invitation-rules";
import { cn } from "@/lib/utils";

/** Large tap targets for putting one student on one or several Silver Owl teams. */
export function TeamToggles({
  teams,
  selected,
  onToggle,
  label,
}: {
  teams: RosterTeam[];
  selected: string[];
  onToggle: (teamId: string) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {teams.map((team) => {
        const on = selected.includes(team.id);
        return (
          <button
            key={team.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(team.id)}
            className={cn(
              "inline-flex min-h-12 items-center gap-1.5 rounded-xl border px-3.5 font-mono text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card text-foreground hover:bg-secondary",
            )}
          >
            {on ? <Check className="size-4 shrink-0" aria-hidden="true" /> : null}
            {team.team_number}
            {team.active ? null : (
              <span className="font-sans text-[11px] font-medium opacity-80">inactive</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
