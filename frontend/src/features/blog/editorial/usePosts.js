import { useEffect, useMemo, useState } from "react";
import { fetchBlogs } from "../services/blogService.js";
import { toPublishedPosts } from "./post.js";

/**
 * usePosts — published posts for the editorial pages. Retries while the
 * backend is waking up (free-tier cold start), refreshes every 5 minutes.
 */
export const usePosts = () => {
  const [raw, setRaw] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | empty

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    let retry;
    let attempts = 0;
    const load = async () => {
      const data = await fetchBlogs({ signal: controller.signal });
      if (!alive) return;
      if (Array.isArray(data) && data.length) {
        setRaw(data);
        setStatus("ready");
        return;
      }
      attempts += 1;
      if (attempts < 6) retry = setTimeout(load, 3000);
      else setStatus((s) => (s === "ready" ? s : "empty"));
    };
    load();
    const id = setInterval(load, 5 * 60 * 1000);
    return () => { alive = false; controller.abort(); clearTimeout(retry); clearInterval(id); };
  }, []);

  const posts = useMemo(() => toPublishedPosts(raw), [raw]);
  return { posts, status: status === "ready" && !posts.length ? "empty" : status };
};

export default usePosts;
