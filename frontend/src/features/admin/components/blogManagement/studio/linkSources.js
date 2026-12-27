import { axiosClient } from "@core";

/** Bağlantı seçici için projelerin adı ve adresi. */
export const listProjectsForLinks = async () => {
  const { data } = await axiosClient.get("/projects");
  const items = Array.isArray(data) ? data : (data.items ?? data.projects ?? []);
  return items.filter((project) => project.slug).map((project) => ({ href: `/projects/${project.slug}`, title: project.metadata?.title ?? project.title, kind: "Proje" }));
};
