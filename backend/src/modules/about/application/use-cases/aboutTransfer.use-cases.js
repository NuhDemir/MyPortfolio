/** JSON export / import and revision history use-cases (admin only). */
export const exportAboutUseCase = (_payload, { aboutService }) => aboutService.exportContent();

export const getAboutTemplateUseCase = (_payload, { aboutService }) => aboutService.exportTemplate();

export const importAboutUseCase = (payload, { aboutService, actorId }) =>
  aboutService.importContent(payload, { editorId: actorId });

export const listAboutRevisionsUseCase = ({ limit }, { aboutService }) =>
  aboutService.listRevisions({ limit });

export const getAboutRevisionUseCase = ({ id }, { aboutService }) => aboutService.getRevision(id);

export const restoreAboutRevisionUseCase = ({ id, note }, { aboutService, actorId }) =>
  aboutService.restoreRevision(id, { editorId: actorId, note });
