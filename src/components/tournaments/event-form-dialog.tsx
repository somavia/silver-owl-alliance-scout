import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { controlClass, Field, FormDialog } from "@/components/tournaments/ui";
import {
  EVENT_STATUS_LABELS,
  getDataErrorMessage,
  validateEventForm,
  type EventFormValues,
  type EventStatus,
} from "@/lib/tournament-rules";
import { createEvent, updateEvent, type EventRow } from "@/lib/tournaments";

const STATUS_ORDER: EventStatus[] = ["upcoming", "active", "completed", "cancelled"];

export function EventFormDialog({
  event,
  seasons,
  onOpenChange,
  onSaved,
}: {
  event: EventRow | null;
  seasons: string[];
  onOpenChange: (open: boolean) => void;
  onSaved: (eventId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<EventFormValues>({
    eventName: event?.event_name ?? "",
    vexEventId: event?.vex_event_id ?? "",
    location: event?.location ?? "",
    startDate: event?.start_date ?? "",
    endDate: event?.end_date ?? "",
    season: event?.season ?? "",
    status: event?.status ?? "upcoming",
  });
  const [formError, setFormError] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      const input = {
        event_name: values.eventName.trim(),
        vex_event_id: values.vexEventId.trim() || null,
        location: values.location.trim() || null,
        start_date: values.startDate,
        end_date: values.endDate,
        season: values.season.trim() || null,
        status: values.status,
      };
      if (event) {
        await updateEvent(event.id, input);
        return event.id;
      }
      return createEvent(input);
    },
    onSuccess: async (eventId) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["events"] }),
        queryClient.invalidateQueries({ queryKey: ["event", eventId] }),
      ]);
      onSaved(eventId);
    },
    onError: (error) => setFormError(getDataErrorMessage(error)),
  });

  function set<K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit() {
    const problem = validateEventForm(values);
    setFormError(problem ?? "");
    if (!problem) mutation.mutate();
  }

  return (
    <FormDialog
      open
      onOpenChange={onOpenChange}
      title={event ? "Edit event" : "New event"}
      description={
        event
          ? "Update the details everyone sees for this tournament."
          : "Add a tournament by hand. You can add divisions, teams and matches next."
      }
      submitLabel={event ? "Save changes" : "Create event"}
      pending={mutation.isPending}
      error={formError}
      onSubmit={handleSubmit}
    >
      <Field label="Event name" htmlFor="event-name">
        <input
          id="event-name"
          className={controlClass}
          value={values.eventName}
          onChange={(e) => set("eventName", e.target.value)}
          maxLength={250}
          autoComplete="off"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" htmlFor="event-start">
          <input
            id="event-start"
            type="date"
            className={controlClass}
            value={values.startDate}
            onChange={(e) => {
              const startDate = e.target.value;
              setValues((current) => ({
                ...current,
                startDate,
                endDate:
                  !current.endDate || current.endDate < startDate ? startDate : current.endDate,
              }));
            }}
          />
        </Field>
        <Field label="End date" htmlFor="event-end">
          <input
            id="event-end"
            type="date"
            className={controlClass}
            value={values.endDate}
            min={values.startDate || undefined}
            onChange={(e) => set("endDate", e.target.value)}
          />
        </Field>
      </div>
      <Field label="Location" htmlFor="event-location" hint="Optional. Venue or city.">
        <input
          id="event-location"
          className={controlClass}
          value={values.location}
          onChange={(e) => set("location", e.target.value)}
          maxLength={250}
          autoComplete="off"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Season" htmlFor="event-season" hint="Optional.">
          <input
            id="event-season"
            className={controlClass}
            value={values.season}
            onChange={(e) => set("season", e.target.value)}
            list="event-season-options"
            maxLength={120}
            autoComplete="off"
          />
          <datalist id="event-season-options">
            {seasons.map((season) => (
              <option key={season} value={season} />
            ))}
          </datalist>
        </Field>
        <Field label="Status" htmlFor="event-status">
          <select
            id="event-status"
            className={controlClass}
            value={values.status}
            onChange={(e) => set("status", e.target.value as EventStatus)}
          >
            {STATUS_ORDER.map((status) => (
              <option key={status} value={status}>
                {EVENT_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field
        label="VEX event ID"
        htmlFor="event-vex-id"
        hint="Optional. The official event code from VEX Events."
      >
        <input
          id="event-vex-id"
          className={controlClass}
          value={values.vexEventId}
          onChange={(e) => set("vexEventId", e.target.value)}
          maxLength={80}
          autoCapitalize="characters"
          autoComplete="off"
        />
      </Field>
    </FormDialog>
  );
}
