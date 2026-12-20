import { Gauge } from "lucide-react";

const QuickSummary = ({ summaryLines }) => {
  const maxVal = Math.max(1, ...summaryLines.map((l) => Number(l.value) || 0));

  return (
    <section className="db-section">
      <div className="db-section__header">
        <div className="db-section__title">
          <Gauge size={16} />
          <div>
            <h2>Hızlı Envanter</h2>
            <p>Anlık sistem sayımları</p>
          </div>
        </div>
      </div>

      <ul className="db-summary">
        {summaryLines.map(({ id, label, value }) => {
          const pct = Math.min(100, Math.round(((Number(value) || 0) / maxVal) * 100));
          return (
            <li key={id}>
              <div className="db-summary__row">
                <span className="db-summary__label">{label}</span>
                <span className="db-summary__value">{value}</span>
              </div>
              <div className="db-summary__bar">
                <span style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default QuickSummary;
