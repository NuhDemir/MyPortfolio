/** JSON export / import, revisions, restore and migration (admin only). */
export const exportProjectsUseCase = ({ ids }, { projectTransferService }) => projectTransferService.exportAll({ ids });

export const exportProjectUseCase = ({ idOrSlug }, { projectTransferService }) => projectTransferService.exportOne(idOrSlug);

export const getProjectTemplateUseCase = (_payload, { projectTransferService }) => projectTransferService.exportTemplate();

export const importProjectsUseCase = (payload, { projectTransferService, actorId }) =>
  projectTransferService.importProjects(payload, { editorId: actorId });

export const listProjectRevisionsUseCase = (filter, { projectTransferService }) => projectTransferService.listRevisions(filter);

export const getProjectRevisionUseCase = ({ id }, { projectTransferService }) => projectTransferService.getRevision(id);

export const restoreProjectRevisionUseCase = ({ id, note }, { projectTransferService, actorId }) =>
  projectTransferService.restoreRevision(id, { editorId: actorId, note });

export const migrateProjectsUseCase = ({ dryRun }, { projectTransferService, actorId }) =>
  projectTransferService.migrateAll({ dryRun, editorId: actorId });
