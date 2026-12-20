import express from "express";
import asyncHandler from "express-async-handler";
import ResourceModel from "../../../modules/resources/infrastructure/persistence/mongoose/ResourceModel.js";
import SubscriberModel from "../../../modules/newsletter/infrastructure/persistence/mongoose/SubscriberModel.js";
import BlogModel from "../../../modules/blog/infrastructure/persistence/mongoose/BlogModel.js";
import { ProjectModel } from "../../../modules/project/infrastructure/persistence/mongoose/ProjectModel.js";

const ACTION_THRESHOLD_MS = 60 * 1000;

const toDate = (value) => {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// .lean() dokümanlarında `id` yoktur, `_id` vardır — string'e çevir
const docId = (doc) => String(doc?._id ?? doc?.id ?? "");;

const resolveAction = (createdAt, updatedAt) => {
  if (createdAt && updatedAt) {
    const diff = updatedAt.getTime() - createdAt.getTime();
    if (diff > ACTION_THRESHOLD_MS) {
      return {
        action: "updated",
        occurredAt: updatedAt,
      };
    }
  }

  const occurredAt = createdAt ?? updatedAt ?? new Date();

  return {
    action: "created",
    occurredAt,
  };
};

const mapProjectActivity = (project) => {
  const createdAt = toDate(project.createdAt);
  const updatedAt = toDate(project.updatedAt);
  const { action, occurredAt } = resolveAction(createdAt, updatedAt);

  return {
    id: `project-${docId(project)}`,
    type: "project",
    action,
    headline:
      action === "updated" ? "Proje güncellendi" : "Yeni proje yayımlandı",
    resourceTitle: project.title,
    resourceSlug: project.slug,
    status: project.status ?? null,
    occurredAt: occurredAt?.toISOString() ?? null,
    createdAt: createdAt?.toISOString() ?? null,
    updatedAt: updatedAt?.toISOString() ?? null,
  };
};

const mapBlogActivity = (blog) => {
  const createdAt = toDate(blog.createdAt);
  const updatedAt = toDate(blog.updatedAt);
  const { action, occurredAt } = resolveAction(createdAt, updatedAt);

  return {
    id: `blog-${docId(blog)}`,
    type: "blog",
    action,
    headline:
      action === "updated"
        ? "Blog yazısı güncellendi"
        : "Yeni blog yazısı yayınlandı",
    resourceTitle: blog.title,
    resourceSlug: blog.slug,
    status: blog.status ?? null,
    occurredAt: occurredAt?.toISOString() ?? null,
    createdAt: createdAt?.toISOString() ?? null,
    updatedAt: updatedAt?.toISOString() ?? null,
  };
};

export const createAdminDashboardRouter = ({ middleware }) => {
  const router = express.Router();

  router.get(
    "/",
    middleware.protect,
    middleware.authorizeAdmin,
    asyncHandler(async (_req, res) => {
      // Counts via countDocuments + a projected 12-item activity window per
      // content type. Previously this fetched every project and blog document
      // with all fields just to count them and slice 12 activity rows
      // (~520ms avg on /api/admin/dashboard per Prometheus metrics).
      const activityProjection = "title slug status createdAt updatedAt";

      const [
        projectsCount,
        blogsCount,
        resourcesCount,
        subscribersCount,
        recentProjects,
        recentBlogs,
      ] = await Promise.all([
        ProjectModel.countDocuments().catch(() => 0),
        BlogModel.countDocuments().catch(() => 0),
        ResourceModel.countDocuments().catch(() => 0),
        SubscriberModel.countDocuments().catch(() => 0),
        ProjectModel.find({}, activityProjection)
          .sort({ updatedAt: -1, createdAt: -1 })
          .limit(12)
          .lean()
          .catch(() => []),
        BlogModel.find({}, activityProjection)
          .sort({ updatedAt: -1, createdAt: -1 })
          .limit(12)
          .lean()
          .catch(() => []),
      ]);

      const stats = {
        projects: projectsCount,
        blogs: blogsCount,
        resources: resourcesCount,
        subscribers: subscribersCount,
        messages: 0,
      };

      const activity = [
        ...recentProjects.map(mapProjectActivity),
        ...recentBlogs.map(mapBlogActivity),
      ]
        .filter((item) => item.occurredAt)
        .sort(
          (a, b) =>
            new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
        )
        .slice(0, 12);

      res.json({
        stats,
        activity,
      });
    })
  );

  return router;
};

export default createAdminDashboardRouter;
