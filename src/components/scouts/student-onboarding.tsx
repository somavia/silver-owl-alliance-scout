import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, FileUp, Info, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent } from "react";

import { ActivationCode, CopyButton } from "@/components/scouts/activation-code";
import { TeamToggles } from "@/components/scouts/team-toggles";
import { controlClass, ErrorNote, primaryButtonClass } from "@/components/tournaments/ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  checkRoster,
  getInvitationErrorMessage,
  isOpenInvitation,
  toggleId,
  normalizeEmail,
  ONBOARD_OUTCOME_LABELS,
  parseRoster,
  type OnboardOutcome,
  type RosterRow,
} from "@/lib/invitation-rules";
import { onboardStudents, type ScoutInvitation, type StudentResult } from "@/lib/scout-invitations";
import type { SilverOwlTeam } from "@/lib/scout-management";
import type { ScoutAccount } from "@/lib/scout-rules";
import { cn } from "@/lib/utils";

const MAX_FILE_BYTES = 1_000_000;
const badgeClass =
  "inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase";
const OUTCOME_ORDER: OnboardOutcome[] = ["assigned", "invited", "awaiting_confirmation"];

type Finished = { row: RosterRow; result: StudentResult };

function isBlank(row: RosterRow) {
  return (
    !row.name.trim() &&
    !row.email.trim() &&
    row.teamIds.length === 0 &&
    row.unknownTeams.length === 0
  );
}

export function StudentOnboardingDialog({
  teams,
  scouts,
  invitations,
  onClose,
}: {
  teams: SilverOwlTeam[];
  scouts: ScoutAccount[];
  invitations: ScoutInvitation[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const nextKey = useRef(0);
  const blankRow = (): RosterRow => {
    nextKey.current += 1;
    return { key: `manual-${nextKey.current}`, name: "", email: "", teamIds: [], unknownTeams: [] };
  };

  const [rows, setRows] = useState<RosterRow[]>(() => [
    { key: "manual-0", name: "", email: "", teamIds: [], unknownTeams: [] },
  ]);
  const [importing, setImporting] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importError, setImportError] = useState("");
  const [importNote, setImportNote] = useState("");
  const [progress, setProgress] = useState(0);
  const [finished, setFinished] = useState<Finished[] | null>(null);
  const [submitError, setSubmitError] = useState("");

  const context = useMemo(
    () => ({
      teams,
      accountEmails: new Set(scouts.map((scout) => normalizeEmail(scout.email))),
      invitedEmails: new Set(
        invitations
          .filter((invitation) => isOpenInvitation(invitation.status))
          .map((invitation) => normalizeEmail(invitation.email)),
      ),
    }),
    [invitations, scouts, teams],
  );

  const filled = useMemo(() => rows.filter((row) => !isBlank(row)), [rows]);
  const checks = useMemo(() => checkRoster(filled, context), [context, filled]);
  const ready = filled.filter((row) => checks.get(row.key)?.errors.length === 0);
  const needFixing = filled.length - ready.length;

  const onboard = useMutation({
    mutationFn: onboardStudents,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["scout-roster"] }),
        queryClient.invalidateQueries({ queryKey: ["scout-access"] }),
      ]),
  });

  function updateRow(key: string, change: Partial<RosterRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));
  }

  function readRoster(text: string) {
    nextKey.current += 1;
    const parsed = parseRoster(text, teams, `import-${nextKey.current}`);
    if (parsed.problem) {
      setImportError(parsed.problem);
      return;
    }
    setRows((current) => [...current.filter((row) => !isBlank(row)), ...parsed.rows]);
    setImportNote(
      `${parsed.rows.length} ${parsed.rows.length === 1 ? "student" : "students"} read from the file.` +
        (parsed.merged > 0
          ? ` ${parsed.merged} repeated ${parsed.merged === 1 ? "line was" : "lines were"} merged.`
          : ""),
    );
    setImportError("");
    setCsvText("");
    setImporting(false);
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setImportError("This file is too large. Import a CSV smaller than 1 MB.");
      return;
    }
    readRoster(await file.text());
  }

  function handleOnboard() {
    const students = ready.map((row) => ({
      key: row.key,
      name: row.name.trim(),
      email: normalizeEmail(row.email),
      teamIds: row.teamIds,
    }));
    setSubmitError("");
    setProgress(0);
    onboard.mutate(
      { students, onProgress: setProgress },
      {
        onSuccess: (results) => {
          const byKey = new Map(results.map((result) => [result.key, result]));
          const done = ready.flatMap((row) => {
            const result = byKey.get(row.key);
            return result ? [{ row, result }] : [];
          });
          const succeeded = new Set(
            done.filter((item) => item.result.outcome).map((item) => item.row.key),
          );
          setRows((current) => current.filter((row) => !succeeded.has(row.key)));
          setImportNote("");
          setFinished(done);
        },
        onError: (error) => setSubmitError(getInvitationErrorMessage(error)),
      },
    );
  }

  const codeList = (finished ?? [])
    .flatMap(({ row, result }) =>
      result.code ? [`${row.name.trim()}\t${normalizeEmail(row.email)}\t${result.code}`] : [],
    )
    .join("\n");
  const remaining = rows.filter((row) => !isBlank(row)).length;

  return (
    <Dialog open onOpenChange={(open) => !open && !onboard.isPending && onClose()}>
      <DialogContent className="max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-3xl border-border bg-card p-5 sm:p-7">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="font-display text-xl font-bold tracking-[-0.025em]">
            {finished ? "Onboarding results" : "Add students"}
          </DialogTitle>
          <DialogDescription className="text-sm leading-6">
            {finished
              ? "Here is what happened to each student."
              : "Add students one at a time or import a CSV, check the roster, then onboard everyone who is ready."}
          </DialogDescription>
        </DialogHeader>

        {teams.length === 0 ? (
          <>
            <p className="rounded-2xl border border-dashed border-border p-4 text-sm leading-6 text-muted-foreground">
              Add a Silver Owl team first. Students are onboarded onto one or more teams.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className={primaryButtonClass}
            >
              Close
            </Button>
          </>
        ) : finished ? (
          <>
            <ul className="grid gap-4" aria-label="Onboarding results">
              {OUTCOME_ORDER.map((outcome) => {
                const group = finished.filter((item) => item.result.outcome === outcome);
                if (group.length === 0) return null;
                return (
                  <li key={outcome}>
                    <p className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-sm font-bold">
                      <CircleCheck className="size-5 text-primary" aria-hidden="true" />
                      <span>
                        {ONBOARD_OUTCOME_LABELS[outcome]}{" "}
                        <span className="font-mono font-medium text-muted-foreground">
                          {group.length}
                        </span>
                      </span>
                    </p>
                    <ul className="mt-2 grid gap-1.5">
                      {group.map(({ row, result }) => (
                        <li
                          key={row.key}
                          className="grid min-w-0 gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold">{row.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {normalizeEmail(row.email)}
                            </p>
                          </div>
                          {result.code ? (
                            <ActivationCode code={result.code} student={row.name} />
                          ) : outcome !== "assigned" ? (
                            <p className="text-xs leading-5 text-muted-foreground">
                              No code was made. Use Activation code in the invitation list.
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
              {finished.some((item) => item.result.error) ? (
                <li>
                  <p className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-sm font-bold text-destructive">
                    <CircleAlert className="size-5" aria-hidden="true" />
                    <span>
                      Could not be onboarded{" "}
                      <span className="font-mono font-medium">
                        {finished.filter((item) => item.result.error).length}
                      </span>
                    </span>
                  </p>
                  <ul className="mt-2 grid gap-1.5">
                    {finished
                      .filter((item) => item.result.error)
                      .map(({ row, result }) => (
                        <li
                          key={row.key}
                          className="min-w-0 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5"
                        >
                          <p className="truncate text-sm font-bold">{row.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {normalizeEmail(row.email)}
                          </p>
                          <p className="mt-1 text-xs leading-5 text-destructive">{result.error}</p>
                        </li>
                      ))}
                  </ul>
                </li>
              ) : null}
            </ul>

            {finished.some((item) => item.result.outcome && item.result.outcome !== "assigned") ? (
              <p className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-border bg-secondary/60 p-3.5 text-sm leading-6">
                <Info className="mt-0.5 size-5 text-primary" aria-hidden="true" />
                <span>
                  No email was sent. Give each student their code now — it is shown only once and
                  works for 14 days. On the sign-in page they choose “Activate with a coach code”
                  and enter their name and email exactly as shown here.
                </span>
              </p>
            ) : null}
            {codeList ? (
              <CopyButton text={codeList} label="Copy all names, emails and codes" />
            ) : null}

            <div className="grid gap-2 sm:grid-cols-2">
              {remaining > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFinished(null)}
                  className={primaryButtonClass}
                >
                  Back to {remaining} still in the roster
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setRows([blankRow()]);
                    setFinished(null);
                  }}
                  className={primaryButtonClass}
                >
                  Add more students
                </Button>
              )}
              <Button type="button" onClick={onClose} className={primaryButtonClass}>
                Done
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRows((current) => [...current, blankRow()])}
                className={primaryButtonClass}
              >
                <Plus aria-hidden="true" /> Add a student
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-expanded={importing}
                onClick={() => {
                  setImportError("");
                  setImporting((open) => !open);
                }}
                className={primaryButtonClass}
              >
                <FileUp aria-hidden="true" /> Import CSV
              </Button>
            </div>

            {importing ? (
              <section
                aria-label="Import a CSV"
                className="grid gap-3 rounded-2xl border border-border bg-secondary/50 p-4"
              >
                <div className="text-sm leading-6">
                  <p className="font-bold">How to set up the file</p>
                  <p className="text-muted-foreground">
                    One student per line with the columns <strong>Name</strong>,{" "}
                    <strong>Email</strong> and <strong>Team</strong>. For a student on several
                    teams, separate the teams with a semicolon, or add columns named Team 2, Team 3.
                  </p>
                  <pre className="mt-2 overflow-x-auto rounded-xl border border-border bg-card p-3 font-mono text-xs leading-5">
                    {
                      "Name,Email,Team\nAna Ruiz,ana@school.org,3150A; 3150B\nBo Chen,bo@school.org,3150Z"
                    }
                  </pre>
                </div>
                <label className="grid gap-1.5 text-sm font-bold">
                  Choose a CSV file
                  <input
                    type="file"
                    accept=".csv,.txt,text/csv,text/plain"
                    onChange={(event) => void handleFile(event)}
                    className="block w-full rounded-xl border border-input bg-card p-2 text-sm font-normal file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-primary file:px-3.5 file:text-sm file:font-bold file:text-primary-foreground"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-bold">
                  Or paste the rows here
                  <textarea
                    value={csvText}
                    onChange={(event) => setCsvText(event.target.value)}
                    rows={4}
                    spellCheck={false}
                    className={cn(controlClass, "py-2.5 font-mono text-sm")}
                  />
                </label>
                <ErrorNote message={importError} />
                <Button
                  type="button"
                  disabled={!csvText.trim()}
                  onClick={() => readRoster(csvText)}
                  className={primaryButtonClass}
                >
                  Read pasted rows
                </Button>
              </section>
            ) : null}

            {importNote ? (
              <p role="status" className="text-sm leading-6 text-muted-foreground">
                {importNote}
              </p>
            ) : null}

            <ul className="grid gap-3" aria-label="Roster">
              {rows.map((row, index) => {
                const check = isBlank(row) ? undefined : checks.get(row.key);
                const hasErrors = (check?.errors.length ?? 0) > 0;
                const label = `Student ${index + 1}`;
                return (
                  <li
                    key={row.key}
                    className={cn(
                      "grid gap-3 rounded-2xl border bg-card p-3.5",
                      hasErrors ? "border-destructive/40" : "border-border",
                    )}
                  >
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                      <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-bold">
                        {label}
                        {check ? (
                          <span
                            className={cn(
                              badgeClass,
                              hasErrors
                                ? "border-destructive/30 bg-destructive/5 text-destructive"
                                : "border-primary/20 bg-secondary text-secondary-foreground",
                            )}
                          >
                            {hasErrors
                              ? "Needs fixing"
                              : check.kind === "existing"
                                ? "Ready · has account"
                                : check.kind === "invited"
                                  ? "Ready · already invited"
                                  : "Ready"}
                          </span>
                        ) : null}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        aria-label={`Remove ${label.toLowerCase()} from the roster`}
                        onClick={() =>
                          setRows((current) => current.filter((item) => item.key !== row.key))
                        }
                        className="size-12 shrink-0 rounded-xl p-0"
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        aria-label={`${label} name`}
                        placeholder="Full name"
                        className={controlClass}
                        value={row.name}
                        maxLength={120}
                        autoComplete="off"
                        onChange={(event) => updateRow(row.key, { name: event.target.value })}
                      />
                      <input
                        type="email"
                        inputMode="email"
                        aria-label={`${label} email`}
                        placeholder="Email address"
                        className={controlClass}
                        value={row.email}
                        maxLength={254}
                        autoCapitalize="none"
                        autoComplete="off"
                        spellCheck={false}
                        onChange={(event) => updateRow(row.key, { email: event.target.value })}
                      />
                    </div>
                    <TeamToggles
                      teams={teams}
                      selected={row.teamIds}
                      label={`${label} teams`}
                      onToggle={(teamId) =>
                        updateRow(row.key, {
                          teamIds: toggleId(row.teamIds, teamId),
                          unknownTeams: [],
                        })
                      }
                    />
                    {check && (check.errors.length > 0 || check.notes.length > 0) ? (
                      <ul className="grid gap-1 text-xs leading-5">
                        {check.errors.map((message) => (
                          <li
                            key={message}
                            className="grid grid-cols-[auto_minmax(0,1fr)] gap-1.5 font-semibold text-destructive"
                          >
                            <CircleAlert className="mt-0.5 size-4" aria-hidden="true" />
                            {message}
                          </li>
                        ))}
                        {check.notes.map((message) => (
                          <li
                            key={message}
                            className="grid grid-cols-[auto_minmax(0,1fr)] gap-1.5 text-muted-foreground"
                          >
                            <Info className="mt-0.5 size-4" aria-hidden="true" />
                            {message}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            <div className="sticky bottom-0 -mx-5 -mb-5 grid gap-3 border-t border-border bg-card px-5 pt-4 pb-5 sm:-mx-7 sm:-mb-7 sm:px-7 sm:pb-7">
              <p role="status" className="text-sm leading-6">
                <strong className="font-display text-lg">
                  {ready.length} of {filled.length}
                </strong>{" "}
                {filled.length === 1 ? "student" : "students"} ready to onboard
                {needFixing > 0 ? (
                  <span className="text-destructive"> · {needFixing} need fixing</span>
                ) : null}
              </p>
              <ErrorNote message={submitError} />
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={onboard.isPending}
                  onClick={onClose}
                  className={primaryButtonClass}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={ready.length === 0 || onboard.isPending}
                  onClick={handleOnboard}
                  className={primaryButtonClass}
                >
                  {onboard.isPending ? (
                    <>
                      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                      Onboarding {Math.min(progress + 1, ready.length)} of {ready.length}…
                    </>
                  ) : (
                    `Onboard ${ready.length} ${ready.length === 1 ? "student" : "students"}`
                  )}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
