import { useState, useEffect, useMemo } from "react";
import { fetchProjects } from "../services/projectService.js";
import { POLL_INTERVAL_MS, TAG_CLOUD_MAX } from "../constants";
import { sortProjects, filterProjects, collectFilterOptions, collectAllTags } from "../utils/projectFormatters.js";

export const useProjectData = ({ filters: input = {} } = {}) => {
  const [projects, setProjects] = useState([]);

  // Çağıran her çizimde yeni nesne verse de yalnız içerik değişince yenilenir
  const filterKey = JSON.stringify(input);
  const filters = useMemo(() => JSON.parse(filterKey), [filterKey]);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const load = async () => {
      try {
        const response = await fetchProjects({
          signal: controller.signal,
          filters,
          includeSource: true,
        });
        if (!isMounted) return;
        const data = Array.isArray(response?.items) ? response.items : [];
        setProjects(data);
      } catch {
        if (!isMounted) return;
        setProjects([]);
      }
    };

    load();
    const intervalId = window.setInterval(load, POLL_INTERVAL_MS);

    return () => {
      isMounted = false;
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, [filters]);

  const processed = useMemo(
    () => sortProjects(filterProjects(projects, filters), filters.sortKey || "featured"),
    [projects, filters],
  );

  const filterOptions = useMemo(() => collectFilterOptions(projects), [projects]);
  const allTags = useMemo(() => collectAllTags(projects).slice(0, TAG_CLOUD_MAX), [projects]);

  return { projects, processed, filterOptions, allTags };
};

export default useProjectData;
