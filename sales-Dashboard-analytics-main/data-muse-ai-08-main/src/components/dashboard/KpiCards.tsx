import { TrendingUp, Database, Columns, Rows3, FileSpreadsheet } from "lucide-react";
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

interface KpiCardsProps {
  datasets: DatasetSummary[];
}

export function KpiCards({ datasets }: KpiCardsProps) {
  const totalRows = datasets.reduce((sum, d) => sum + d.row_count, 0);
  const totalCols = datasets.reduce((sum, d) => sum + d.column_count, 0);

  // Find numeric columns across all datasets for aggregate stats
  let numericCount = 0;
  let totalAvg = 0;
  datasets.forEach((d) => {
    const summary = d.summary || {};
    Object.values(summary).forEach((s: any) => {
      if (s.type === "numeric") {
        numericCount++;
        totalAvg += s.avg || 0;
      }
    });
  });

  const kpis = [
    { title: "Total Datasets", value: datasets.length.toString(), icon: FileSpreadsheet },
    { title: "Total Rows", value: totalRows.toLocaleString(), icon: Rows3 },
    { title: "Total Columns", value: totalCols.toLocaleString(), icon: Columns },
    { title: "Numeric Fields", value: numericCount.toString(), icon: TrendingUp },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi, i) => (
        <motion.div
          key={kpi.title}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.08, duration: 0.4 }}
          className="kpi-card"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {kpi.title}
              </p>
              <p className="mt-2 text-2xl font-bold text-foreground">{kpi.value}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <kpi.icon className="h-4 w-4 text-primary" />
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
