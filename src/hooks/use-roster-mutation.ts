import { useMutation, useQueryClient } from "@tanstack/react-query";

/** Runs a scout-management write, then refreshes the roster and scouts' access checks. */
export function useRosterMutation<TInput>(
  mutationFn: (input: TInput) => Promise<unknown>,
  onDone?: () => void,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["scout-roster"] }),
        queryClient.invalidateQueries({ queryKey: ["scout-access"] }),
      ]);
      onDone?.();
    },
  });
}
