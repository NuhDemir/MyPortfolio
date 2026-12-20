import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Layers } from "lucide-react";

const COLORS = ["#ff7a45", "#2f6f5e", "#c98a2e", "#4c638c"];

const ContentChart = ({ distribution }) => {
  const data = distribution.map((d) => ({ name: d.label, value: d.value }));

  return (
    <section className="db-section">
      <div className="db-section__header">
        <div className="db-section__title">
          <Layers size={16} />
          <div>
            <h2>İçerik Dağılımı</h2>
            <p>Modüllere göre kayıt ağırlığı</p>
          </div>
        </div>
      </div>

      <div className="db-chart">
        <ResponsiveContainer width="100%" height={210}>
          <BarChart data={data} margin={{ top: 8, right: 6, bottom: 2, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--adm-line, rgba(18,17,16,0.12))" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11.5, fill: "var(--adm-ink-2)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "var(--adm-ink-2)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: "var(--adm-surface, #f7f5f1)",
                border: "1px solid var(--adm-line)",
                borderRadius: 12,
                fontSize: 12.5,
              }}
            />
            <Bar dataKey="value" name="Kayıt" radius={[8, 8, 0, 0]} maxBarSize={44}>
              {data.map((entry, idx) => (
                <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};

export default ContentChart;
