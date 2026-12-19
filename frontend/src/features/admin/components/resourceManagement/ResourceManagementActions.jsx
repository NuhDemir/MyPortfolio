import { Download, Plus, Upload } from "lucide-react";

const ResourceManagementActions = ({ onNew, onOpenJson, onExportJson }) => {
  return (
    <div className="admin-actions-bar">
      <button type="button" className="admin-btn admin-btn--primary" onClick={onNew}>
        <Plus size={16} />
        Yeni Kaynak
      </button>
      <button type="button" className="admin-btn admin-btn--secondary" onClick={onOpenJson}>
        <Upload size={16} />
        JSON ile ekle / güncelle
      </button>
      <button type="button" className="admin-btn admin-btn--secondary" onClick={onExportJson}>
        <Download size={16} />
        JSON dışa aktar
      </button>
    </div>
  );
};

export default ResourceManagementActions;
