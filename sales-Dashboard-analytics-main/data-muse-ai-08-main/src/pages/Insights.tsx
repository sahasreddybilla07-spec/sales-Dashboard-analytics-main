import { AppLayout } from "@/components/AppLayout";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, TrendingUp, BarChart3, Brain } from "lucide-react";
import { Link } from "react-router-dom";
import { movingAverageForecast } from "@/lib/forecastUtils";
import {
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  ComposedChart,
  Legend,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExportMenu } from "@/components/ExportMenu";
import { exportToExcel, exportToPdf, exportToPng } from "@/lib/exportUtils";

interface Dataset {
  id: string;
  name: string;
  summary: any;
  columns: any;
  sample_data: any;
  row_count: number;
}

const Insights = () => {
  const { user } = useAuth();
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDataset, setSelectedDataset] = useState<string>("");
  const [selectedNumCol, setSelectedNumCol] = useState<string>("");
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("datasets")
      .select("id, name, summary, columns, sample_data, row_count")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setDatasets(data || []);
        if (data && data.length > 0) setSelectedDataset(data[0].id);
        setLoading(false);
      });
  }, [user]);

  const activeDataset = datasets.find((d) => d.id === selectedDataset);

  const numericColumns = activeDataset
    ? (activeDataset.columns as string[] || []).filter(
        (c) => (activeDataset.summary as any)?.[c]?.type === "numeric"
      )
    : [];

  useEffect(() => {
    if (numericColumns.length > 0 && !numericColumns.includes(selectedNumCol)) {
      setSelectedNumCol(numericColumns[0]);
    }
  }, [numericColumns, selectedNumCol]);

  const forecastData = (() => {
    if (!activeDataset || !selectedNumCol) return null;
    const sample = activeDataset.sample_data as any[] || [];
    const summary = activeDataset.summary as Record<string, any> || {};
    const columns = activeDataset.columns as string[] || [];

    const textCols = columns.filter((c) => summary[c]?.type === "text");
    const categoryCol = textCols[0] || columns[0];

    const groups = new Map<string, number[]>();
    sample.forEach((row) => {
      const key = String(row[categoryCol] ?? "Row");
      const val = Number(row[selectedNumCol]);
      if (isNaN(val)) return;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(val);
    });

    const labels: string[] = [];
    const values: number[] = [];
    groups.forEach((vals, key) => {
      labels.push(key.length > 12 ? key.slice(0, 12) + "…" : key);
      values.push(Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100);
    });

    if (values.length < 2) return null;
    return { points: movingAverageForecast(values, labels, 3, 3), categoryCol };
  })();

  const summaryStats = (() => {
    if (!activeDataset || !selectedNumCol) return null;
    const s = (activeDataset.summary as any)?.[selectedNumCol];
    if (!s) return null;
    return {
      min: s.min,
      max: s.max,
      avg: s.avg,
      count: s.count,
      trend: forecastData?.points.filter((p) => p.isForecast).map((p) => p.forecast)?.[2] ?? null,
    };
  })();

  const handleExportExcel = () => {
    if (!forecastData) return;
    const data = forecastData.points.map((p) => ({
      Label: p.label,
      Actual: p.actual ?? "",
      Forecast: p.forecast ?? "",
      Upper: p.upper ?? "",
      Lower: p.lower ?? "",
      IsForecast: p.isForecast ? "Yes" : "No",
    }));
    exportToExcel(data, `${activeDataset?.name || "insights"}_forecast`, "Forecast", user?.id);
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-64" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </AppLayout>
    );
  }

  if (datasets.length === 0) {
    return (
      <AppLayout>
        <div className="flex h-full items-center justify-center">
          <div className="text-center space-y-4 max-w-md">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
              <Brain className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-xl font-bold text-foreground">AI Insights</h1>
            <p className="text-sm text-muted-foreground">
              Upload a dataset with numeric columns to see predictive analytics and forecasting.
            </p>
            <Link
              to="/data"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Go to Data Center
            </Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              AI Insights
            </h1>
            <p className="text-sm text-muted-foreground">Predictive analytics & 3-month forecast</p>
          </div>
          <div className="flex gap-2">
            <Select value={selectedDataset} onValueChange={setSelectedDataset}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select dataset" />
              </SelectTrigger>
              <SelectContent>
                {datasets.map((ds) => (
                  <SelectItem key={ds.id} value={ds.id}>
                    {ds.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {numericColumns.length > 0 && (
              <Select value={selectedNumCol} onValueChange={setSelectedNumCol}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Metric" />
                </SelectTrigger>
                <SelectContent>
                  {numericColumns.map((col) => (
                    <SelectItem key={col} value={col}>
                      {col}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {forecastData && (
              <ExportMenu
                onExportPdf={() => { if (chartRef.current) exportToPdf(chartRef.current, `${activeDataset?.name || "insights"}_forecast`, user?.id); }}
                onExportExcel={handleExportExcel}
                onExportPng={() => { if (chartRef.current) exportToPng(chartRef.current, `${activeDataset?.name || "insights"}_forecast`, user?.id); }}
              />
            )}
          </div>
        </div>

        {/* KPI cards */}
        {summaryStats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Min", value: summaryStats.min, icon: BarChart3 },
              { label: "Max", value: summaryStats.max, icon: BarChart3 },
              { label: "Average", value: summaryStats.avg, icon: TrendingUp },
              {
                label: "3mo Forecast",
                value: summaryStats.trend,
                icon: Brain,
                highlight: true,
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className={`rounded-xl border p-4 ${
                  kpi.highlight
                    ? "border-primary/30 bg-primary/5"
                    : "border-border bg-card"
                }`}
              >
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <kpi.icon className="h-3.5 w-3.5" />
                  {kpi.label}
                </div>
                <p className="text-lg font-bold text-foreground">
                  {kpi.value != null ? Number(kpi.value).toLocaleString() : "—"}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Forecast Chart */}
        {forecastData ? (
          <div ref={chartRef} className="rounded-xl border border-border bg-card p-6">
            <h2 className="text-sm font-semibold text-foreground mb-4">
              Forecast: {selectedNumCol} by {forecastData.categoryCol}
            </h2>
            <ResponsiveContainer width="100%" height={350}>
              <ComposedChart data={forecastData.points}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="label" className="text-xs fill-muted-foreground" tick={{ fontSize: 11 }} />
                <YAxis className="text-xs fill-muted-foreground" tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend />
                <Area type="monotone" dataKey="upper" stroke="none" fill="hsl(var(--primary) / 0.1)" name="Upper Bound" />
                <Area type="monotone" dataKey="lower" stroke="none" fill="hsl(var(--background))" name="Lower Bound" />
                <Line type="monotone" dataKey="actual" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} name="Actual" connectNulls={false} />
                <Line type="monotone" dataKey="forecast" stroke="hsl(var(--primary))" strokeWidth={2} strokeDasharray="8 4" dot={{ r: 4, strokeDasharray: "" }} name="Forecast" connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
            <p className="text-xs text-muted-foreground mt-3">
              * Forecast uses a moving average model with trend extrapolation. Shaded area represents the confidence interval.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card/50 p-8 text-center">
            <p className="text-sm text-muted-foreground">
              {numericColumns.length === 0
                ? "No numeric columns found in this dataset for forecasting."
                : "Not enough data points to generate a forecast. Upload more data."}
            </p>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Insights;
