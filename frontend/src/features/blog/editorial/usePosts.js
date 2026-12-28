import { useEffect, useMemo, useState } from "react";
import { fetchBlogs } from "../services/blogService.js";
import { toPublishedPosts } from "./post.js";

/**
 * usePosts — published posts for the editorial pages. getPublic retries
 * while the backend is waking up; refreshes every 5 minutes.
 */
export const usePosts = () => {
  const [raw, setRaw] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | empty | error

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    const load = async () => {
      try {
        const data = await fetchBlogs({ signal: controller.signal });
        if (!alive) return;
        setRaw(data);
        setStatus("ready");
      } catch {
        if (alive) setStatus((s) => (s === "ready" ? s : "error"));
      }
    };
    load();
    const id = setInterval(load, 5 * 60 * 1000);
    return () => { alive = false; controller.abort(); clearInterval(id); };
  }, []);

  const posts = useMemo(() => toPublishedPosts(raw), [raw]);
  return { posts, status: status === "ready" && !posts.length ? "empty" : status };
};

export default usePosts;
