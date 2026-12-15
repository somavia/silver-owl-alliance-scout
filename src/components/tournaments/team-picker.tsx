import { Plus, X } from "lucide-react";
import { useState } from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MAX_ALLIANCE_TEAMS } from "@/lib/tournament-rules";
import type { EventTeam } from "@/lib/tournaments";
import { cn } from "@/lib/utils";

const allianceStyles = {
  red: {
    label: "Red alliance",
    box: "border-alliance-red/35 bg-alliance-red-soft",
    chip: "bg-alliance-red text-alliance-foreground",
  },
  blue: {
    label: "Blue alliance",
    box: "border-alliance-blue/35 bg-alliance-blue-soft",
    chip: "bg-alliance-blue text-alliance-foreground",
  },
};

export function TeamPicker({
  alliance,
  teams,
  selected,
  unavailable,
  onChange,
}: {
  alliance: "red" | "blue";
  teams: EventTeam[];
  selected: string[];
  unavailable: string[];
  onChange: (teamIds: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const style = allianceStyles[alliance];
  const options = teams.filter(
    (team) => !selected.includes(team.id) && !unavailable.includes(team.id),
  );

  return (
    <fieldset className={cn("min-w-0 rounded-2xl border p-3", style.box)}>
      <legend className="px-1 text-sm font-bold">{style.label}</legend>
      <div className="flex flex-wrap gap-2">
        {selected.map((teamId) => {
          const team = teams.find((candidate) => candidate.id === teamId);
          const number = team?.vex_team_number ?? "Unknown";
          return (
            <button
              key={teamId}
              type="button"
              onClick={() => onChange(selected.filter((id) => id !== teamId))}
              aria-label={`Remove ${number} from ${style.label.toLowerCase()}`}
              className={cn(
                "inline-flex min-h-12 items-center gap-2 rounded-xl px-3.5 font-mono text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                style.chip,
              )}
            >
              {number}
              <X className="size-4" aria-hidden="true" />
            </button>
          );
        })}
        {selected.length < MAX_ALLIANCE_TEAMS ? (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-dashed border-foreground/30 bg-card px-3.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add {alliance} team
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 max-w-[calc(100vw-3rem)] p-0">
              <Command>
                <CommandInput placeholder="Search team number or name" className="text-base" />
                <CommandList className="max-h-64">
                  <CommandEmpty>No team found.</CommandEmpty>
                  <CommandGroup>
                    {options.map((team) => (
                      <CommandItem
                        key={team.id}
                        value={`${team.vex_team_number} ${team.team_name}`}
                        onSelect={() => {
                          onChange([...selected, team.id]);
                          setOpen(false);
                        }}
                        className="min-h-12 gap-3"
                      >
                        <span className="font-mono font-semibold">{team.vex_team_number}</span>
                        <span className="truncate text-muted-foreground">{team.team_name}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        ) : null}
      </div>
    </fieldset>
  );
}
