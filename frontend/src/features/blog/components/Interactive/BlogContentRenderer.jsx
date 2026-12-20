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
import { lazy, Suspense, memo, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { CodeBlock as PremiumCodeBlock } from "../../../../shared/components/ui/CodeBlock/CodeBlock.jsx";
import { resolveBlockDef } from "./blocks/blockRegistry.js";
import "./blocks/editorial-blocks.css";

const SANITIZE_SCHEMA = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames || []),
    "mark",
    "kbd",
    "figure",
    "figcaption",
    "details",
    "summary",
    "abbr",
    "sub",
    "sup",
    "iframe",
  ],
  attributes: {
    ...defaultSchema.attributes,
    "*": [...(defaultSchema.attributes?.["*"] || []), "className", "id", "title", "ariaLabel"],
    code: [["className", /^language-[\w:+-]+$/]],
    a: [...(defaultSchema.attributes?.a || []), "target", "rel"],
    img: [...(defaultSchema.attributes?.img || []), "loading", "decoding", "width", "height"],
    iframe: ["src", "title", "width", "height", "allow", "allowFullScreen", "loading"],
  },
  protocols: {
    ...defaultSchema.protocols,
    href: ["http", "https", "mailto"],
    src: ["http", "https", "data"],
  },
};

const BlogChart = lazy(() => import("./BlogChart.jsx"));
const BlogMermaid = lazy(() => import("./BlogMermaid.jsx"));
const BlogQuiz = lazy(() => import("../../../../shared/components/ui/Quiz/Quiz.jsx"));
const BlogCodePlayground = lazy(() => import("./BlogCodePlayground.jsx"));
const BlogTabs = lazy(() => import("./BlogTabs.jsx"));
const BeforeAfterSlider = lazy(() => import("./BeforeAfterSlider.jsx"));

const EditorialBlocks = lazy(() => import("./blocks/EditorialBlocks.jsx"));
const StructuredBlocks = lazy(() => import("./blocks/StructuredBlocks.jsx"));
const TechnicalBlocks = lazy(() => import("./blocks/TechnicalBlocks.jsx"));
const VisualInteractiveBlocks = lazy(() => import("./blocks/VisualInteractiveBlocks.jsx"));

const Fallback = () => (
  <div className="eb-box" style={{ padding: "14px 18px", opacity: 0.5, fontSize: "0.85rem" }}>
    Bileşen hazırlanıyor…
  </div>
);

const extractText = (child) => {
  if (typeof child === "string") return child;
  if (typeof child === "number") return String(child);
  if (Array.isArray(child)) return child.map(extractText).join("");
  if (child && child.props && child.props.children) return extractText(child.props.children);
  return "";
};

const createCodeBlock = (onOpenLightbox) => {
  const CodeBlock = memo(({ node, inline, className, children, ...props }) => {
    const full = extractText(children);
    const raw = full.replace(/\n$/, "");
    const lang = (className || "").replace("language-", "").toLowerCase().trim();
    const metaString = node?.data?.meta || "";

    const isBlock = full.includes("\n") || /language-/.test(className || "");
    const wordCount = raw.trim() ? raw.trim().split(/\s+/).length : 0;
    const isShortSnippet = !raw.includes("\n") && wordCount <= 3 && !lang;

    if (inline || !isBlock || isShortSnippet) {
      return <code className="blog-inline-code" {...props}>{children}</code>;
    }

    // Open/Closed dispatch through declarative 48-block registry
    const def = resolveBlockDef(lang);
    if (def) {
      if (def.id === "chart") {
        return <Suspense fallback={<Fallback />}><BlogChart chartData={raw} /></Suspense>;
      }
      if (def.id === "mermaid") {
        return <Suspense fallback={<Fallback />}><BlogMermaid chart={raw} /></Suspense>;
      }
      if (def.id === "quiz") {
        return <Suspense fallback={<Fallback />}><BlogQuiz quizData={raw} /></Suspense>;
      }
      if (def.id === "tabs") {
        return <Suspense fallback={<Fallback />}><BlogTabs tabsData={raw} /></Suspense>;
      }
      if (def.id === "js:live") {
        const actualLang = lang.replace(":live", "") || "javascript";
        return <Suspense fallback={<Fallback />}><BlogCodePlayground code={raw} language={actualLang} /></Suspense>;
      }
      if (def.family === "editorial") {
        return <Suspense fallback={<Fallback />}><EditorialBlocks type={def.id} raw={raw} rawLang={lang} /></Suspense>;
      }
      if (def.family === "structured") {
        return <Suspense fallback={<Fallback />}><StructuredBlocks type={def.id} raw={raw} /></Suspense>;
      }
      if (def.family === "technical") {
        return <Suspense fallback={<Fallback />}><TechnicalBlocks type={def.id} raw={raw} /></Suspense>;
      }
      if (def.family === "visual") {
        return (
          <Suspense fallback={<Fallback />}>
            <VisualInteractiveBlocks type={def.id} raw={raw} onOpenLightbox={onOpenLightbox} />
          </Suspense>
        );
      }
    }

    return <PremiumCodeBlock rawCode={raw} language={lang} metaString={metaString} />;
  });
  CodeBlock.displayName = "CodeBlock";
  return CodeBlock;
};

const createBlogImage = (onOpenLightbox) => {
  const BlogImage = memo(({ src, alt, ...props }) => {
    if (src && src.includes("|") && alt?.toLowerCase().includes("before-after")) {
      const [beforeSrc, afterSrc] = src.split("|");
      const [beforeLabel, afterLabel] = alt.replace(/before-after/i, "").trim().split("|").map((s) => s.trim());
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
    const img = (
      <img
        src={src}
        alt={alt || ""}
        className={`blog-md-img ${onOpenLightbox ? "is-zoomable" : ""}`}
        loading="lazy"
        decoding="async"
        onClick={onOpenLightbox ? () => onOpenLightbox({ src, alt: alt || "" }) : undefined}
        {...props}
      />
    );
    if (!alt || alt.length < 3) return img;
    return (
      <span className="blog-figure">
        {img}
        <span className="blog-figure__caption">{alt}</span>
      </span>
    );
  });
  BlogImage.displayName = "BlogImage";
  return BlogImage;
};

const hastText = (n) => (n?.type === "text" ? n.value : (n?.children || []).map(hastText).join(""));
const isBlockCode = (n) => n?.type === "element" && n.tagName === "code" && (
  (n.properties?.className || []).some((c) => String(c).startsWith("language-")) || hastText(n).includes("\n")
);

const PSEUDO_FENCE_RE = /(?<!`)`(?!`)([a-zA-Z][\w:+-]*)\n([\s\S]*?)(?<!`)`(?!`)/g;
const normalizePseudoFences = (text) =>
  text.replace(/\r\n?/g, "\n").replace(PSEUDO_FENCE_RE, (_match, lang, body) => `\`\`\`${lang}\n${body}\n\`\`\``);

const BlogContentRenderer = memo(({ content, onOpenLightbox }) => {
  const normalized = useMemo(() => (content ? normalizePseudoFences(content) : ""), [content]);

  const components = useMemo(() => ({
    pre: ({ children }) => <>{children}</>,
    p: ({ node, children, ...props }) =>
      node?.children?.some(isBlockCode)
        ? <div className="blog-p-block" {...props}>{children}</div>
        : <p {...props}>{children}</p>,
    code: createCodeBlock(onOpenLightbox),
    img: createBlogImage(onOpenLightbox),
    table: ({ children, ...props }) => (
      <div className="blog-table-wrap">
        <table className="blog-md-table" {...props}>{children}</table>
      </div>
    ),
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
  }), [onOpenLightbox]);

  if (!normalized) return null;
  return (
    <div className="blog-detail__content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, SANITIZE_SCHEMA]]}
        components={components}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
});

BlogContentRenderer.displayName = "BlogContentRenderer";
export default BlogContentRenderer;
