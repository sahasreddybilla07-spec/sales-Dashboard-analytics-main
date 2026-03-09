import { AppLayout } from "@/components/AppLayout";
import { FileBarChart, Calendar, Loader2, BarChart3 } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ExportMenu } from "@/components/ExportMenu";
import { exportToExcel, exportToPdf, exportToPng } from "@/lib/exportUtils";

interface DatasetReport {
  id: string;
  name: string;
  row_count: number;
  column_count: number;
  summary: any;
  created_at: string;
  columns: any;
  sample_data: any;
}

const Reports = () => {
  const { user } = useAuth();
  const [datasets, setDatasets] = useState<DatasetReport[]>([]);
  const [loading, setLoading] = useState(true);
  const reportRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!user) return;
    supabase
      .from("datasets")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setDatasets(data || []);
        setLoading(false);
      });
  }, [user]);

  const buildExcelData = (ds: DatasetReport) => {
    const summary = ds.summary || {};
    const rows: Record<string, unknown>[] = [];
    Object.entries(summary).forEach(([col, stats]: [string, any]) => {
      rows.push({
        Column: col,
        Type: stats.type || "unknown",
        Count: stats.count ?? "",
        Min: stats.min ?? "",
        Max: stats.max ?? "",
        Average: stats.avg ?? "",
        "Unique Values": stats.uniqueValues ?? "",
      });
    });
    if (rows.length === 0) {
      rows.push({ Dataset: ds.name, Rows: ds.row_count, Columns: ds.column_count });
    }
    return rows;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-foreground">Reports</h1>
          <p className="text-sm text-muted-foreground">Generated insights from your datasets</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : datasets.length === 0 ? (
          <div className="rounded-xl border border-border bg-card/50 p-12 text-center">
            <BarChart3 className="mx-auto h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">
              No reports yet. Upload datasets in the Data Center to generate reports.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {datasets.map((ds, i) => {
              const summary = ds.summary || {};
              const numericCols = Object.entries(summary).filter(([, v]: [string, any]) => v.type === "numeric");

              return (
                <motion.div
                  key={ds.id}
                  ref={(el) => { reportRefs.current[ds.id] = el; }}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="glass-panel rounded-xl p-4"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                        <FileBarChart className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{ds.name}</p>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {new Date(ds.created_at).toLocaleDateString()}
                          <span className="mx-1">·</span>
                          {ds.row_count.toLocaleString()} rows · {ds.column_count} columns
                        </div>
                      </div>
                    </div>
                    <ExportMenu
                      onExportPdf={() => {
                        const el = reportRefs.current[ds.id];
                        if (el) exportToPdf(el, ds.name.replace(/\.[^.]+$/, "") + "_report", user?.id);
                      }}
                      onExportExcel={() => exportToExcel(buildExcelData(ds), ds.name.replace(/\.[^.]+$/, "") + "_report", ds.name, user?.id)}
                      onExportPng={() => {
                        const el = reportRefs.current[ds.id];
                        if (el) exportToPng(el, ds.name.replace(/\.[^.]+$/, "") + "_report", user?.id);
                      }}
                    />
                  </div>

                  {numericCols.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
                      {numericCols.slice(0, 6).map(([colName, stats]: [string, any]) => (
                        <div key={colName} className="rounded-lg bg-secondary/50 px-3 py-2">
                          <p className="text-xs text-muted-foreground truncate">{colName}</p>
                          <p className="text-sm font-semibold text-foreground">
                            Avg: {stats.avg?.toLocaleString()}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {stats.min?.toLocaleString()} – {stats.max?.toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Reports;
