import { HttpError } from "../../../../shared/errors/HttpError.js";
import { convertMarkdownToHtml } from "../../../../shared/utils/markdown.js";
import { generateSlug } from "../../../../shared/utils/slug.js";

export class BlogService {
  constructor({ blogRepository }) {
    this.blogRepository = blogRepository;
  }

  async ensureUniqueSlug(rawSlug, excludeId = null) {
    if (!rawSlug) {
      return generateSlug(
        `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      );
    }

    const baseSlug = generateSlug(rawSlug);
    let candidate = baseSlug;
    let attempt = 1;
    const filter = excludeId ? { _id: { $ne: excludeId } } : {};

    while (await this.blogRepository.findBySlug(candidate, filter)) {
      candidate = generateSlug(`${baseSlug}-${attempt}`);
      attempt += 1;
    }

    return candidate;
  }

  async listBlogs({ isAdmin = false } = {}) {
    const filter = isAdmin ? {} : { status: "published" };
    const blogs = await this.blogRepository.findAll(filter);

    if (isAdmin) return blogs;
    return blogs.map((blog) => ({
      ...blog,
      content: convertMarkdownToHtml(blog.content),
    }));
  }

  async exportBlogsForJson() {
    const blogs = await this.blogRepository.findAll({});

    return blogs.map((blog) => {
      const contentMarkdown = blog.content;
      const contentHtml = convertMarkdownToHtml(contentMarkdown);

      return {
        ...blog,
        content: contentMarkdown,
        contentHtml,
      };
    });
  }

  async getBlogBySlug(slug, { isAdmin = false } = {}) {
    const filter = isAdmin ? {} : { status: "published" };
    let blog = await this.blogRepository.findBySlug(slug, filter);

    if (
      !blog &&
      slug &&
      typeof slug === "string" &&
      /^[0-9a-fA-F]{24}$/.test(slug)
    ) {
      const fallback = await this.blogRepository.findById(slug);
      if (fallback && (isAdmin || fallback.status === "published")) {
        blog = fallback;
      }
    }

    if (!blog) {
      throw new HttpError(404, "Blog yazısı bulunamadı veya yayınlanmadı.");
    }

    if (isAdmin) return blog; // yönetici görüntülemesi sayaca yazılmaz
    await this.blogRepository.incrementViews(blog.id);
    return {
      ...blog,
      content: convertMarkdownToHtml(blog.content),
    };
  }

  async createBlog(data) {
    const payload = {
      ...data,
      tags: Array.isArray(data.tags)
        ? data.tags
        : (data.tags ?? "")
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
    };

    if (payload.isPublished !== undefined) {
      payload.isPublished = Boolean(payload.isPublished);
    }

    if (!payload.status) {
      payload.status = payload.isPublished ? "published" : "draft";
    }

    payload.slug = await this.ensureUniqueSlug(data.slug ?? data.title);

    const created = await this.blogRepository.create(payload);
    if (!created) return created;
    return {
      ...created,
      content: convertMarkdownToHtml(created.content),
    };
  }

  async updateBlog(id, data) {
    const payload = { ...data };

    if (payload.title && !payload.slug) {
      payload.slug = payload.title;
    }

    if (payload.slug) {
      payload.slug = await this.ensureUniqueSlug(payload.slug, id);
    }

    if (payload.tags && typeof payload.tags === "string") {
      payload.tags = payload.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
    }

    if (payload.isPublished !== undefined) {
      // Normalize to boolean (handles "false" strings from form data)
      payload.isPublished = Boolean(payload.isPublished);
      // "scheduled"/"archived" gibi açık durum, isPublished=false yüzünden taslağa düşmesin
      payload.status ??= payload.isPublished ? "published" : "draft";
    }

    const updated = await this.blogRepository.updateById(id, payload);

    if (!updated) {
      throw new HttpError(404, "Blog yazısı bulunamadı.");
    }

    return {
      ...updated,
      content: convertMarkdownToHtml(updated.content),
    };
  }

  async deleteBlog(id) {
    const result = await this.blogRepository.deleteById(id);
    if (!result) {
      throw new HttpError(404, "Blog yazısı bulunamadı.");
    }
    return result;
  }

  async likeBlog(id) {
    const result = await this.blogRepository.incrementLikes(id);
    if (!result) {
      throw new HttpError(404, "Blog yazısı bulunamadı.");
    }
    return result;
  }
}

export const createBlogService = ({ blogRepository }) =>
  new BlogService({ blogRepository });

export default BlogService;
