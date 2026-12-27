/** Sunucudaki blog şemasının panel karşılığı; contentRules.test.js ikisinin ayrışmasını engeller. */
export const BLOG_RULES = {
  status: ["draft", "published", "archived", "scheduled"],
  language: ["tr", "en", "de", "fr", "es"],
  contentType: ["markdown", "html", "rich-text"],
  metaRobots: ["index,follow", "noindex,follow", "index,nofollow", "noindex,nofollow"],
};
