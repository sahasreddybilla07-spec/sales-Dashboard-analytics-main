import { AppLayout } from "@/components/AppLayout";
import { Upload, FileJson, FileSpreadsheet, Plus, CheckCircle2, Trash2, Eye, Loader2 } from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import Papa from "papaparse";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { DataCleaningReport } from "@/components/datacenter/DataCleaningReport";
import { analyzeData, applyFix, CleaningReport, CleaningIssue } from "@/lib/dataCleaningUtils";
import { logAudit } from "@/lib/auditLog";

interface DatasetRow {
  id: string;
  name: string;
  file_type: string;
  file_size: number;
  row_count: number;
  column_count: number;
  columns: any;
  sample_data: any;
  file_path: string;
  created_at: string;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

const DataCenter = () => {
  const { user } = useAuth();
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [datasets, setDatasets] = useState<DatasetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewDataset, setPreviewDataset] = useState<DatasetRow | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cleaning state
  const [cleaningReport, setCleaningReport] = useState<CleaningReport | null>(null);
  const [pendingParsedData, setPendingParsedData] = useState<any[] | null>(null);
  const [pendingColumns, setPendingColumns] = useState<string[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const fetchDatasets = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("datasets")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      toast.error("Failed to load datasets");
    } else {
      setDatasets(data || []);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchDatasets();
  }, [fetchDatasets]);

  const uploadDataset = async (file: File, parsedData: any[], columns: string[]) => {
    if (!user) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const filePath = `${user.id}/${Date.now()}_${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from("datasets")
        .upload(filePath, file);
      if (uploadError) throw uploadError;

      const summary: Record<string, any> = {};
      columns.forEach((col) => {
        const values = parsedData.map((r) => r[col]).filter((v) => v != null && v !== "");
        const numericValues = values.map(Number).filter((n) => !isNaN(n));
        if (numericValues.length > values.length * 0.5) {
          summary[col] = {
            type: "numeric",
            min: Math.min(...numericValues),
            max: Math.max(...numericValues),
            avg: +(numericValues.reduce((a, b) => a + b, 0) / numericValues.length).toFixed(2),
            count: numericValues.length,
          };
        } else {
          const unique = new Set(values);
          summary[col] = {
            type: "text",
            uniqueValues: unique.size,
            sampleValues: [...unique].slice(0, 5),
            count: values.length,
          };
        }
      });

      const sampleData = parsedData.slice(0, 20);
      const { error: insertError } = await supabase.from("datasets").insert({
        user_id: user.id,
        name: file.name,
        file_type: ext,
        file_path: filePath,
        file_size: file.size,
        row_count: parsedData.length,
        column_count: columns.length,
        columns,
        sample_data: sampleData,
        summary,
      });
      if (insertError) throw insertError;

      await logAudit(user.id, "upload", "dataset", undefined, { name: file.name, rows: parsedData.length });
      toast.success(`"${file.name}" uploaded successfully!`);
      fetchDatasets();
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
      setCleaningReport(null);
      setPendingParsedData(null);
      setPendingFile(null);
    }
  };

  const processFile = async (file: File) => {
    if (!user) return;
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "csv" && ext !== "json") {
      toast.error("Only CSV and JSON files are supported");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("File must be under 20MB");
      return;
    }

    setUploading(true);
    try {
      const text = await file.text();
      let parsedData: any[] = [];
      let columns: string[] = [];

      if (ext === "csv") {
        const result = Papa.parse(text, { header: true, skipEmptyLines: true });
        parsedData = result.data as any[];
        columns = result.meta.fields || [];
      } else {
        const jsonData = JSON.parse(text);
        parsedData = Array.isArray(jsonData) ? jsonData : [jsonData];
        columns = parsedData.length > 0 ? Object.keys(parsedData[0]) : [];
      }

      // Run smart data cleaning analysis
      const report = analyzeData(parsedData, columns);
      setUploading(false);

      if (report.issues.length > 0) {
        setCleaningReport(report);
        setPendingParsedData(parsedData);
        setPendingColumns(columns);
        setPendingFile(file);
      } else {
        setCleaningReport(report);
        setPendingParsedData(null);
        setPendingFile(null);
        await uploadDataset(file, parsedData, columns);
      }
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
      setUploading(false);
    }
  };

  const handleApplyFix = (issue: CleaningIssue) => {
    if (!pendingParsedData || !pendingColumns.length) return;
    const fixed = applyFix(pendingParsedData, pendingColumns, issue);
    setPendingParsedData(fixed);
    const newReport = analyzeData(fixed, pendingColumns);
    setCleaningReport(newReport);
    toast.success(`Fixed: ${issue.type.replace(/_/g, " ")}`);
  };

  const handleDismissCleaning = () => {
    if (pendingParsedData && pendingFile) {
      uploadDataset(pendingFile, pendingParsedData, pendingColumns);
    }
    setCleaningReport(null);
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    else if (e.type === "dragleave") setDragActive(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files);
    files.forEach(processFile);
  }, [user]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach(processFile);
    e.target.value = "";
  };

  const handleDelete = async (dataset: DatasetRow) => {
    if (!user) return;
    const { error: storageErr } = await supabase.storage
      .from("datasets")
      .remove([dataset.file_path]);
    const { error: dbErr } = await supabase.from("datasets").delete().eq("id", dataset.id);
    if (storageErr || dbErr) {
      toast.error("Failed to delete dataset");
    } else {
      await logAudit(user.id, "delete", "dataset", dataset.id, { name: dataset.name });
      toast.success("Dataset deleted");
      fetchDatasets();
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-foreground">Data Center</h1>
          <p className="text-sm text-muted-foreground">Upload and manage your datasets</p>
        </div>

        {/* Cleaning Report */}
        {cleaningReport && (
          <DataCleaningReport
            report={cleaningReport}
            onApplyFix={handleApplyFix}
            onDismiss={handleDismissCleaning}
          />
        )}

        {/* Upload zone */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 transition-all ${
            dragActive
              ? "border-primary bg-primary/5"
              : "border-border bg-card/50 hover:border-primary/40 hover:bg-card/80"
          }`}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Processing file...</p>
            </div>
          ) : (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 mb-4">
                <Upload className="h-5 w-5 text-primary" />
              </div>
              <p className="text-sm font-medium text-foreground">Drag & drop your files here</p>
              <p className="mt-1 text-xs text-muted-foreground">Supports CSV and JSON files up to 20MB</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json"
                multiple
                className="hidden"
                onChange={handleFileSelect}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Plus className="h-4 w-4" />
                Browse Files
              </button>
            </>
          )}
        </motion.div>

        {/* Dataset list */}
        <div>
          <h2 className="mb-3 text-sm font-semibold text-foreground">Your Datasets</h2>
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </div>
          ) : datasets.length === 0 ? (
            <div className="rounded-xl border border-border bg-card/50 p-8 text-center">
              <p className="text-sm text-muted-foreground">No datasets yet. Upload your first file above!</p>
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence>
                {datasets.map((ds, i) => (
                  <motion.div
                    key={ds.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: i * 0.05 }}
                    className="glass-panel flex items-center justify-between rounded-xl p-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                        {ds.file_type === "csv" ? (
                          <FileSpreadsheet className="h-4 w-4 text-primary" />
                        ) : (
                          <FileJson className="h-4 w-4 text-chart-2" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{ds.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {ds.row_count.toLocaleString()} rows · {ds.column_count} columns · {formatSize(ds.file_size)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground mr-2">{timeAgo(ds.created_at)}</span>
                      <button
                        onClick={() => setPreviewDataset(ds)}
                        className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                        title="Preview"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(ds)}
                        className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <div className="flex items-center gap-1 text-primary ml-2">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span className="text-xs font-medium">Ready</span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* Preview Dialog */}
      <Dialog open={!!previewDataset} onOpenChange={() => setPreviewDataset(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>{previewDataset?.name} — Preview</DialogTitle>
          </DialogHeader>
          {previewDataset?.sample_data && (previewDataset.sample_data as any[]).length > 0 && (
            <ScrollArea className="h-[60vh]">
              <Table>
                <TableHeader>
                  <TableRow>
                    {(previewDataset.columns as string[]).map((col) => (
                      <TableHead key={col} className="whitespace-nowrap">{col}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(previewDataset.sample_data as any[]).map((row, i) => (
                    <TableRow key={i}>
                      {(previewDataset.columns as string[]).map((col) => (
                        <TableCell key={col} className="whitespace-nowrap text-xs">
                          {String(row[col] ?? "")}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
};

export default DataCenter;
