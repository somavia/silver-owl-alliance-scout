import { useMutation, useQueryClient } from "@tanstack/react-query";

/** Runs a tournament write, then refreshes the event and the dashboard counts. */
export function useEventMutation<TInput>(
  eventId: string,
  mutationFn: (input: TInput) => Promise<unknown>,
  onDone?: () => void,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["event", eventId] }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
      ]);
      onDone?.();
    },
  });
}
