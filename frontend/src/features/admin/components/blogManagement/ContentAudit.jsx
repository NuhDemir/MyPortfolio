import { useDeferredValue, useMemo } from "react";
import { Check, Minus } from "lucide-react";
import { auditContent } from "../../utils/contentAudit.js";

const ContentAudit = ({ formData }) => {
  const deferred = useDeferredValue(formData);
  const audit = useMemo(() => auditContent(deferred), [deferred]);
  return (
    <details className="ops-panel">
      <summary><strong>SEO ve okunabilirlik</strong> · {audit.checks.length} denetimden {audit.passed} tamam</summary>
      <ul className="ops-audit" style={{ marginTop: 12 }}>
        {audit.checks.map((check) => (
          <li key={check.label}>
            {check.ok ? <Check size={15} aria-label="Tamam" color="#2e8b57" /> : <Minus size={15} aria-label="Eksik" color="#c4472f" />}
            <span>{check.label}</span>
            <small>{check.hint}</small>
          </li>
        ))}
      </ul>
    </details>
  );
};

export default ContentAudit;
