import { useMutation, useQueryClient } from "@tanstack/react-query";

/** Runs a scouting write, then refreshes every scouting list that could show it. */
export function useScoutingMutation<TInput>(
  mutationFn: (input: TInput) => Promise<unknown>,
  onDone?: () => void,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["scouting"] });
      onDone?.();
    },
  });
}
