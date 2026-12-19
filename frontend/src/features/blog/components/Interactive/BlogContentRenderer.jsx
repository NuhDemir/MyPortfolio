/**
 * BlogContentRenderer
 *
 * Replaces dangerouslySetInnerHTML with ReactMarkdown so that
 * interactive components (Chart, Mermaid, Quiz, CodePlayground, Tabs, Before/After)
 * can be embedded inside blog content via fenced-code-block syntax.
 *
 * Usage patterns in Markdown:
 *
 * ```chart
 * {"type":"bar","title":"Başlık","data":[{"ay":"Oca","satış":120}]}
 * ```
 *
 * ```mermaid
 * graph TD; A-->B; B-->C
 * ```
 *
 * ```quiz
 * {"question":"Soru?","options":["A","B"],"answer":0,"explanation":"Açıklama"}
 * ```
 *
 * ```js:live
 * console.log("Hello World")
 * ```
 *
 * ```tabs
 * {"tabs":[{"label":"JS","language":"js","content":"const x = 1;"},{"label":"Python","language":"py","content":"x = 1"}]}
 * ```
 *
 * ![before-after](https://before.jpg|https://after.jpg)   ← Before/After slider
 */
import React, { lazy, Suspense, memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { CodeBlock as PremiumCodeBlock } from "../../../../shared/components/ui/CodeBlock/CodeBlock.jsx";

const BlogChart         = lazy(() => import("./BlogChart.jsx"));
const BlogMermaid       = lazy(() => import("./BlogMermaid.jsx"));
const BlogQuiz          = lazy(() => import("../../../../shared/components/ui/Quiz/Quiz.jsx"));
const BlogCodePlayground= lazy(() => import("./BlogCodePlayground.jsx"));
const BlogTabs          = lazy(() => import("./BlogTabs.jsx"));
const BeforeAfterSlider = lazy(() => import("./BeforeAfterSlider.jsx"));

const Fallback = () => (
  <div style={{ padding: "1rem", opacity: 0.4, fontSize: "0.85rem" }}>Yükleniyor...</div>
);

// ── Code block dispatcher ────────────────────────────────────────────────────
const CodeBlock = memo(({ node, inline, className, children, ...props }) => {
  // Safely extract string from children to avoid [object Object]
  const extractText = (child) => {
    if (typeof child === 'string') return child;
    if (typeof child === 'number') return String(child);
    if (Array.isArray(child)) return child.map(extractText).join('');
    if (child && child.props && child.props.children) return extractText(child.props.children);
    return '';
  };
  const full = extractText(children);
  const raw = full.replace(/\n$/, "");
  const lang = (className || "").replace("language-", "").toLowerCase().trim();
  const metaString = node?.data?.meta || "";

  // react-markdown v9 no longer passes `inline`: fenced blocks end with a
  // newline or carry a language class; anything else is inline code inside
  // a paragraph and must stay a <code> (a block here nests <div> in <p>).
  const isBlock = full.includes("\n") || /language-/.test(className || "");
  const wordCount = raw.trim() ? raw.trim().split(/\s+/).length : 0;
  const isShortSnippet = !raw.includes("\n") && wordCount <= 3 && !lang;

  if (inline || !isBlock || isShortSnippet) {
    return <code className="blog-inline-code" {...props}>{children}</code>;
  }

  // ── Chart ──────────────────────────────────────────────────────────────
  if (lang === "chart") {
    return (
      <Suspense fallback={<Fallback />}>
        <BlogChart chartData={raw} />
      </Suspense>
    );
  }

  // ── Mermaid ────────────────────────────────────────────────────────────
  if (lang === "mermaid") {
    return (
      <Suspense fallback={<Fallback />}>
        <BlogMermaid chart={raw} />
      </Suspense>
    );
  }

  // ── Quiz ───────────────────────────────────────────────────────────────
  if (lang === "quiz") {
    return (
      <Suspense fallback={<Fallback />}>
        <BlogQuiz quizData={raw} />
      </Suspense>
    );
  }

  // ── Tabs ───────────────────────────────────────────────────────────────
  if (lang === "tabs") {
    return (
      <Suspense fallback={<Fallback />}>
        <BlogTabs tabsData={raw} />
      </Suspense>
    );
  }

  // ── Live Playground: js:live | jsx:live | javascript:live ─────────────
  if (lang.endsWith(":live") || lang === "live") {
    const actualLang = lang.replace(":live", "") || "javascript";
    return (
      <Suspense fallback={<Fallback />}>
        <BlogCodePlayground code={raw} language={actualLang} />
      </Suspense>
    );
  }

  // ── Default Premium syntax-highlighted code block ────────────────────────
  return (
    <PremiumCodeBlock 
      rawCode={raw} 
      language={lang} 
      metaString={metaString} 
    />
  );
});

CodeBlock.displayName = "CodeBlock";

// ── Image dispatcher (Before/After) ─────────────────────────────────────────
const BlogImage = memo(({ src, alt, ...props }) => {
  // Before/After syntax: ![before-after](url1|url2)
  if (src && src.includes("|") && alt?.toLowerCase().includes("before-after")) {
    const [beforeSrc, afterSrc] = src.split("|");
    const [beforeLabel, afterLabel] = (alt.replace(/before-after/i, "").trim().split("|").map(s => s.trim()));
    return (
      <Suspense fallback={<Fallback />}>
        <BeforeAfterSlider
          beforeSrc={beforeSrc}
          afterSrc={afterSrc}
          beforeLabel={beforeLabel || "Önce"}
          afterLabel={afterLabel || "Sonra"}
        />
      </Suspense>
    );
  }
  // Normal image — a captioned figure when the alt text says something
  const img = <img src={src} alt={alt || ""} className="blog-md-img" loading="lazy" decoding="async" {...props} />;
  if (!alt || alt.length < 3) return img;
  return (
    <span className="blog-figure">
      {img}
      <span className="blog-figure__caption">{alt}</span>
    </span>
  );
});

BlogImage.displayName = "BlogImage";

// ── Custom component map ─────────────────────────────────────────────────────
/** True when a hast <code> child will render as a block (fence / pseudo-fence). */
const hastText = (n) => (n?.type === "text" ? n.value : (n?.children || []).map(hastText).join(""));
const isBlockCode = (n) => n?.type === "element" && n.tagName === "code" && (
  (n.properties?.className || []).some((c) => String(c).startsWith("language-")) || hastText(n).includes("\n")
);

const COMPONENTS = {
  pre: ({ children }) => <>{children}</>,
  // Editor HTML wraps pseudo-fences in <p>; a block widget inside <p> is invalid DOM.
  p: ({ node, children, ...props }) =>
    node?.children?.some(isBlockCode)
      ? <div className="blog-p-block" {...props}>{children}</div>
      : <p {...props}>{children}</p>,
  code: CodeBlock,
  img: BlogImage,
  // Wrap table in a scroll div for mobile
  table: ({ children, ...props }) => (
    <div className="blog-table-wrap">
      <table className="blog-md-table" {...props}>{children}</table>
    </div>
  ),
  // Open external links in new tab
  a: ({ href, children, ...props }) => (
    <a
      href={href}
      target={href?.startsWith("http") ? "_blank" : undefined}
      rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
      {...props}
    >
      {children}
    </a>
  ),
};

// ── Pseudo-fence normalizer ──────────────────────────────────────────────────
// Some content is authored with single backticks around multi-line blocks
// (e.g. `mermaid\n...\n`) instead of proper triple-backtick fences. ReactMarkdown
// treats those as inline code, so the block dispatcher above never sees them.
// This upgrades single-backtick "lang\n...\n" blocks to real ``` fences.
const PSEUDO_FENCE_RE = /(?<!`)`(?!`)([a-zA-Z][\w:+-]*)\n([\s\S]*?)(?<!`)`(?!`)/g;
const normalizePseudoFences = (text) =>
  // Content saved on Windows arrives with CRLF; fences must see plain LF.
  text.replace(/\r\n?/g, "\n").replace(PSEUDO_FENCE_RE, (match, lang, body) => `\`\`\`${lang}\n${body}\n\`\`\``);

// ── Main renderer ────────────────────────────────────────────────────────────
const BlogContentRenderer = memo(({ content }) => {
  if (!content) return null;
  return (
    <div className="blog-detail__content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={COMPONENTS}
      >
        {normalizePseudoFences(content)}
      </ReactMarkdown>
    </div>
  );
});

BlogContentRenderer.displayName = "BlogContentRenderer";
export default BlogContentRenderer;
