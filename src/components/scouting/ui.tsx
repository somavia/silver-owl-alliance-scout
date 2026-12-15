import { Check, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";

import type { Workspace } from "@/lib/scouting";
import { ALL_WORKSPACES, type Option } from "@/lib/scouting-rules";
import { cn } from "@/lib/utils";

export function ToggleButton({
  on,
  onClick,
  children,
  label,
  disabled,
  className,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  label?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-12 min-w-12 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-50",
        on
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-card text-foreground hover:bg-secondary",
        className,
      )}
    >
      {children}
    </button>
  );
}

const COLUMN_CLASSES: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2",
};

/** One tap picks an answer; tapping it again clears it. No typing. */
export function ChoiceGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly Option[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-bold">{label}</legend>
      <div className={cn("grid gap-2", COLUMN_CLASSES[options.length] ?? "grid-cols-2")}>
        {options.map(([option, text]) => (
          <ToggleButton
            key={option}
            on={value === option}
            onClick={() => onChange(value === option ? null : option)}
            className="min-h-14 px-2 leading-tight"
          >
            {value === option ? <Check className="size-4 shrink-0" aria-hidden="true" /> : null}
            {text}
          </ToggleButton>
        ))}
      </div>
    </fieldset>
  );
}

const stepClass =
  "grid min-h-14 place-items-center rounded-xl border border-input bg-card text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-40";

export function Stepper({
  label,
  value,
  onStep,
}: {
  label: string;
  value: number | null;
  onStep: (delta: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="min-w-0">
      <p className="mb-1.5 text-sm font-bold">{label}</p>
      <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={!value}
          onClick={() => onStep(-1)}
          className={stepClass}
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>
        <output aria-live="polite" className="text-center font-mono text-2xl font-bold">
          {value ?? "–"}
        </output>
        <button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          onClick={() => onStep(1)}
          className={stepClass}
        >
          <Plus className="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function Pill({
  children,
  tone = "plain",
}: {
  children: ReactNode;
  tone?: "plain" | "warn" | "mark";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold",
        tone === "warn" && "border-destructive/30 bg-destructive/5 text-destructive",
        tone === "mark" && "border-transparent bg-accent text-accent-foreground",
        tone === "plain" && "border-transparent bg-secondary text-secondary-foreground",
      )}
    >
      {children}
    </span>
  );
}

/** Each Silver Owl team has its own scouting workspace; this switches between the ones you can reach. */
export function WorkspacePicker({
  workspaces,
  value,
  onChange,
  allowAll,
}: {
  workspaces: Workspace[];
  value: string | null;
  onChange: (workspace: string) => void;
  allowAll: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-sm font-bold">Scouting workspace</p>
      <div role="group" aria-label="Scouting workspace" className="flex flex-wrap gap-2">
        {workspaces.map((workspace) => (
          <ToggleButton
            key={workspace.id}
            on={value === workspace.id}
            onClick={() => onChange(workspace.id)}
            className="font-mono"
          >
            {workspace.team_number}
            {workspace.active ? null : (
              <span className="font-sans text-[11px] font-medium opacity-80">inactive</span>
            )}
          </ToggleButton>
        ))}
        {allowAll ? (
          <ToggleButton on={value === ALL_WORKSPACES} onClick={() => onChange(ALL_WORKSPACES)}>
            All teams
          </ToggleButton>
        ) : null}
      </div>
    </div>
  );
}
