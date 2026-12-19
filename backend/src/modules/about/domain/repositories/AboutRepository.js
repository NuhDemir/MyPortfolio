/** Port for About persistence (content + revision history). */
export class AboutRepository {
  async getMain() { throw new Error("AboutRepository#getMain must be implemented"); }
  async createMain(_aboutData) { throw new Error("AboutRepository#createMain must be implemented"); }
  async updateMain(_aboutData) { throw new Error("AboutRepository#updateMain must be implemented"); }
  async saveRevision(_revision) { throw new Error("AboutRepository#saveRevision must be implemented"); }
  async listRevisions(_options) { throw new Error("AboutRepository#listRevisions must be implemented"); }
  async getRevision(_id) { throw new Error("AboutRepository#getRevision must be implemented"); }
  async pruneRevisions(_keep) { throw new Error("AboutRepository#pruneRevisions must be implemented"); }
}

export default AboutRepository;
