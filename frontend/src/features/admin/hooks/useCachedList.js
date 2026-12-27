import { useCallback, useEffect, useState } from "react";
import { queryClient } from "../utils/queryClient.js";

/** useState gibi davranan, sayfalar arası React Query önbelleğinde yaşayan liste. */
export const useCachedList = (key) => {
  const [list, setLocal] = useState(() => queryClient.getQueryData(["list", key]) ?? []);
  const setList = useCallback(
    (updater) => {
      const previous = queryClient.getQueryData(["list", key]) ?? [];
      const next = typeof updater === "function" ? updater(previous) : updater;
      queryClient.setQueryData(["list", key], next);
    },
    [key],
  );
  useEffect(
    () =>
      queryClient.getQueryCache().subscribe(({ query }) => {
        if (query.queryKey[0] === "list" && query.queryKey[1] === key) setLocal(query.state.data ?? []);
      }),
    [key],
  );
  return [list, setList];
};
