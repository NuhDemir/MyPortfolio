/** Sunucudan gelen Zod sorunlarını ilgili alana yazar ve ilk hatalı alana odaklanır. */
const ALIASES = { tags: ["tags"], content: ["content"], thumbnailUrl: ["thumbnail"], "metadata.title": ["metadataTitle"], "metadata.tagline": ["metadataTagline"], "links.liveDemo": ["linksLiveDemo"], "links.github": ["linksGithub"], "links.figma": ["linksFigma"], techStack: ["techStackJson"], caseStudy: ["caseStudyJson"] };

const findField = (root, path) => {
  const names = [path, ...(ALIASES[path] ?? []), path.split(".")[0], path.split(".").at(-1)];
  for (const name of names) {
    const field = name && root.querySelector(`[name="${CSS.escape(name)}"], #${CSS.escape(name)}`);
    if (field) return field;
  }
  return null;
};

export const showFieldErrors = (issues = [], root = document) => {
  let first = null;
  for (const { path, message } of issues) {
    const field = findField(root, path);
    if (!field) continue;
    field.setAttribute("aria-invalid", "true");
    field.setCustomValidity?.(message);
    field.addEventListener("input", () => {
      field.removeAttribute("aria-invalid");
      field.setCustomValidity?.("");
    }, { once: true });
    first ??= field;
  }
  if (first) {
    first.scrollIntoView({ block: "center", behavior: "smooth" });
    first.focus({ preventScroll: true });
    first.reportValidity?.();
  }
  return Boolean(first);
};

export const describeError = (error, fallback) => {
  const details = (error?.issues ?? []).slice(0, 4).map((issue) => (issue.path ? `${issue.path}: ${issue.message}` : issue.message));
  return [error?.message || fallback, ...details].filter((line, index, list) => list.indexOf(line) === index).join(" · ");
};
