import { inTransaction } from "../../../../../shared/infrastructure/database/transaction.js";
import asyncHandler from "express-async-handler";
import listBlogsUseCase from "../../../application/use-cases/listBlogs.use-case.js";
import getBlogUseCase from "../../../application/use-cases/getBlog.use-case.js";
import createBlogUseCase from "../../../application/use-cases/createBlog.use-case.js";
import updateBlogUseCase from "../../../application/use-cases/updateBlog.use-case.js";
import deleteBlogUseCase from "../../../application/use-cases/deleteBlog.use-case.js";
import exportBlogsJsonUseCase from "../../../application/use-cases/exportBlogsJson.use-case.js";

import likeBlogUseCase from "../../../application/use-cases/likeBlog.use-case.js";

export const createBlogController = (dependencies) => {
  /** Değişiklik öncesi sürüm kaydı; asıl yazmayla aynı transaction içindedir. */
  const snapshot = async (req, reason) => {
    const previous = await dependencies.blogRepository?.findById(req.params.id);
    if (previous) await dependencies.blogTransferService?.recordRevision(previous, { reason, actorId: req.user?.id ?? null });
  };

  const list = asyncHandler(async (req, res) => {
    const isAdmin = req.user?.role === "admin";
    const blogs = await listBlogsUseCase({ isAdmin }, dependencies);
    res.json(blogs);
  });

  const get = asyncHandler(async (req, res) => {
    const blog = await getBlogUseCase(
      {
        slug: req.params.slug,
        isAdmin: req.user?.role === "admin",
      },
      dependencies,
    );

    res.json(blog);
  });

  const create = asyncHandler(async (req, res) => {
    const payload = {
      ...req.body,
      author: req.user.id,
    };


    if (req.file?.path) {
      payload.thumbnail = req.file.path;
    } else if (req.body.thumbnailUrl) {
      payload.thumbnail = req.body.thumbnailUrl;
    }

    const blog = await createBlogUseCase(payload, dependencies);
    res.status(201).json(blog);
  });

  const update = asyncHandler(async (req, res) => {
    const payload = {
      ...req.body,
    };

    if (req.file?.path) {
      payload.thumbnail = req.file.path;
    } else if (req.body.thumbnailUrl !== undefined) {
      payload.thumbnail = req.body.thumbnailUrl;
    }

    const blog = await inTransaction(async () => {
      await snapshot(req, "update");
      return updateBlogUseCase(req.params.id, payload, dependencies);
    });
    res.json(blog);
  });

  const remove = asyncHandler(async (req, res) => {
    const result = await inTransaction(async () => {
      await snapshot(req, "delete");
      return deleteBlogUseCase(req.params.id, dependencies);
    });
    res.json(result);
  });

  const exportJson = asyncHandler(async (_req, res) => {
    const payload = await exportBlogsJsonUseCase(dependencies);

    const safeTimestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `blogs-export-${safeTimestamp}.json`;

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.status(200).send(JSON.stringify(payload, null, 2));
  });

  const like = asyncHandler(async (req, res) => {
    const blog = await likeBlogUseCase(req.params.id, dependencies);
    res.json({ message: "Blog beğenildi.", likes: blog.likes });
  });

  return {
    list,
    get,
    create,
    update,
    remove,
    exportJson,
    like,
  };
};

export default createBlogController;
