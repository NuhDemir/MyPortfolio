import { useMutation, useQueryClient } from "@tanstack/react-query";
import { showAdminToast } from "../utils/adminToast.js";

/**
 * Sunucu işlemi + bildirim + yenileme. `optimistic(current, variables)` verilirse
 * ekran hemen güncellenir, hata olursa eski haline döner.
 */
export const useOpsAction = (action, { success, invalidate = [], optimistic, optimisticKey } = {}) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: action,
    onMutate: async (variables) => {
      if (!optimistic) return undefined;
      const queryKey = ["ops", ...optimisticKey];
      await client.cancelQueries({ queryKey });
      const previous = client.getQueriesData({ queryKey });
      client.setQueriesData({ queryKey }, (current) => (current ? optimistic(current, variables) : current));
      return { previous };
    },
    onError: (error, _variables, context) => {
      context?.previous?.forEach(([key, data]) => client.setQueryData(key, data));
      showAdminToast(error.message, { type: "error", durationMs: 5000 });
    },
    onSuccess: (data, variables) => {
      const text = typeof success === "function" ? success(data, variables) : success;
      if (text) showAdminToast(text, { type: "success" });
    },
    onSettled: () => Promise.all(invalidate.map((path) => client.invalidateQueries({ queryKey: ["ops", path] }))),
  });
};
