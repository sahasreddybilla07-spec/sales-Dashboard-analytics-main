import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { motion } from "framer-motion";

interface DatasetSummary {
  id: string;
  name: string;
  row_count: number;
  column_count: number;
  summary: any;
  columns: any;
  sample_data: any;
  created_at: string;
}

interface DashboardChartsProps {
  datasets: DatasetSummary[];
}

const COLORS = [
  "hsl(190, 80%, 50%)", "hsl(270, 60%, 60%)", "hsl(340, 65%, 60%)",
  "hsl(45, 90%, 55%)", "hsl(150, 60%, 50%)",
];

const chartTooltipStyle = {
  backgroundColor: "hsl(222, 25%, 11%)",
  border: "1px solid hsl(222, 20%, 18%)",
  borderRadius: "8px",
  color: "hsl(210, 20%, 92%)",
  fontSize: "12px",
};

export function DashboardCharts({ datasets }: DashboardChartsProps) {
  // Dataset sizes chart
  const datasetSizes = datasets.map((d) => ({
    name: d.name.length > 20 ? d.name.slice(0, 20) + "…" : d.name,
    rows: d.row_count,
    columns: d.column_count,
  }));

  // Aggregate numeric column stats from the first dataset with numeric data
  const firstDataset = datasets.find((d) => {
    const summary = d.summary || {};
    return Object.values(summary).some((s: any) => s.type === "numeric");
  });

  const numericStats = firstDataset
    ? Object.entries(firstDataset.summary || {})
        .filter(([, v]: [string, any]) => v.type === "numeric")
        .slice(0, 6)
        .map(([name, v]: [string, any]) => ({
          name: name.length > 15 ? name.slice(0, 15) + "…" : name,
          avg: Math.round(v.avg || 0),
        }))
    : [];

  // Category distribution from first dataset's text columns
  const textColumns = firstDataset
    ? Object.entries(firstDataset.summary || {})
        .filter(([, v]: [string, any]) => v.type === "text")
        .slice(0, 5)
        .map(([name, v]: [string, any]) => ({
          name: name.length > 15 ? name.slice(0, 15) + "…" : name,
          value: v.uniqueValues || v.count || 0,
        }))
    : [];

  // Recent activity from datasets
  const recentActivity = datasets.slice(0, 5).map((d) => {
    const diff = Date.now() - new Date(d.created_at).getTime();
    const mins = Math.floor(diff / 60000);
    let time = "Just now";
    if (mins >= 1440) time = `${Math.floor(mins / 1440)}d ago`;
    else if (mins >= 60) time = `${Math.floor(mins / 60)}h ago`;
    else if (mins >= 1) time = `${mins} min ago`;
    return { label: `Dataset "${d.name}" uploaded`, time };
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Dataset Sizes */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="chart-container">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-foreground">Dataset Overview</h3>
          <p className="text-xs text-muted-foreground">Rows per dataset</p>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={datasetSizes}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 20%, 18%)" />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(215, 15%, 55%)" }} />
            <YAxis tick={{ fontSize: 11, fill: "hsl(215, 15%, 55%)" }} />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Bar dataKey="rows" fill="hsl(190, 80%, 50%)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </motion.div>

      {/* Numeric Averages */}
      {numericStats.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="chart-container">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-foreground">Numeric Averages</h3>
            <p className="text-xs text-muted-foreground">From "{firstDataset?.name}"</p>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={numericStats}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 20%, 18%)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(215, 15%, 55%)" }} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(215, 15%, 55%)" }} />
              <Tooltip contentStyle={chartTooltipStyle} />
              <Bar dataKey="avg" fill="hsl(270, 60%, 60%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      )}

      {/* Text Column Distribution */}
      {textColumns.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="chart-container">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-foreground">Column Diversity</h3>
            <p className="text-xs text-muted-foreground">Unique values per text column</p>
          </div>
          <div className="flex items-center gap-6">
            <ResponsiveContainer width="50%" height={200}>
              <PieChart>
                <Pie data={textColumns} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                  {textColumns.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={chartTooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2">
              {textColumns.map((item, index) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS[index] }} />
                  <span className="text-xs text-muted-foreground">{item.name}</span>
                  <span className="text-xs font-semibold text-foreground">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Recent Activity */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="chart-container">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-foreground">Recent Activity</h3>
          <p className="text-xs text-muted-foreground">Latest uploads</p>
        </div>
        <div className="space-y-3">
          {recentActivity.map((item, i) => (
            <div key={i} className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2.5">
              <span className="text-sm text-foreground">{item.label}</span>
              <span className="text-xs text-muted-foreground">{item.time}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
