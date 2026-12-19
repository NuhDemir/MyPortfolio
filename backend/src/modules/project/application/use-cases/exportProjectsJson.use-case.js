/** Legacy GET /projects/export/json — now the same envelope as the admin export. */
export const exportProjectsJsonUseCase = ({ projectTransferService }) => projectTransferService.exportAll();

export default exportProjectsJsonUseCase;
