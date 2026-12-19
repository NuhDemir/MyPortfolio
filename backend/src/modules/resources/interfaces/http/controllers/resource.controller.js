import asyncHandler from "express-async-handler";
import listResourcesUseCase from "../../../application/use-cases/listResources.use-case.js";
import getResourceUseCase from "../../../application/use-cases/getResource.use-case.js";
import createResourceUseCase from "../../../application/use-cases/createResource.use-case.js";
import updateResourceUseCase from "../../../application/use-cases/updateResource.use-case.js";
import deleteResourceUseCase from "../../../application/use-cases/deleteResource.use-case.js";

export const createResourceController = (dependencies) => {
  const list = asyncHandler(async (req, res) => {
    const resources = await listResourcesUseCase(
      {
        isAdmin: req.user?.role === "admin",
        filters: req.query,
      },
      dependencies,
    );
    res.json(resources);
  });

  const get = asyncHandler(async (req, res) => {
    const resource = await getResourceUseCase(
      {
        slug: req.params.slug,
        isAdmin: req.user?.role === "admin",
      },
      dependencies,
    );
    res.json(resource);
  });

  const create = asyncHandler(async (req, res) => {
    const payload = { ...req.body };

    if (req.file?.path) {
      payload.coverImage = req.file.path;
    }

    const resource = await createResourceUseCase(payload, dependencies);
    res.status(201).json(resource);
  });

  const update = asyncHandler(async (req, res) => {
    const payload = { ...req.body };

    if (req.file?.path) {
      payload.coverImage = req.file.path;
    }

    if (dependencies.resourceTransferService && dependencies.resourceRepository) {
      const prev = await dependencies.resourceRepository.findById(req.params.id);
      if (prev) {
        await dependencies.resourceTransferService.recordRevision(prev, {
          reason: "update",
          actorId: req.user?.id ?? req.user?._id?.toString?.() ?? null,
        });
      }
    }

    const resource = await updateResourceUseCase(req.params.id, payload, dependencies);
    res.json(resource);
  });

  const remove = asyncHandler(async (req, res) => {
    if (dependencies.resourceTransferService && dependencies.resourceRepository) {
      const prev = await dependencies.resourceRepository.findById(req.params.id);
      if (prev) {
        await dependencies.resourceTransferService.recordRevision(prev, {
          reason: "delete",
          actorId: req.user?.id ?? req.user?._id?.toString?.() ?? null,
        });
      }
    }

    const result = await deleteResourceUseCase(req.params.id, dependencies);
    res.json(result);
  });

  const trackView = asyncHandler(async (req, res) => {
    const stats = await dependencies.resourceService.trackView(req.params.id);
    res.json(stats);
  });

  const toggleUpvote = asyncHandler(async (req, res) => {
    const delta = req.body?.delta ?? 1;
    const stats = await dependencies.resourceService.toggleUpvote(req.params.id, delta);
    res.json(stats);
  });

  const trackClick = asyncHandler(async (req, res) => {
    const stats = await dependencies.resourceService.trackClick(req.params.id);
    res.json(stats);
  });

  return {
    list,
    get,
    create,
    update,
    remove,
    trackView,
    toggleUpvote,
    trackClick,
  };
};

export default createResourceController;
