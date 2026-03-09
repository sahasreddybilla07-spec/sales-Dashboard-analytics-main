import { CleaningReport, CleaningIssue } from "@/lib/dataCleaningUtils";
import { AlertTriangle, CheckCircle2, XCircle, Sparkles, Wrench } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Progress } from "@/components/ui/progress";

interface Props {
  report: CleaningReport;
  onApplyFix: (issue: CleaningIssue) => void;
  onDismiss: () => void;
}

function getSeverityColor(severity: string) {
  return severity === "error" ? "text-destructive" : "text-amber-500";
}

function getTypeIcon(type: string) {
  switch (type) {
    case "missing_values":
      return <XCircle className="h-4 w-4" />;
    case "duplicate_rows":
      return <AlertTriangle className="h-4 w-4" />;
    case "inconsistent_dates":
      return <AlertTriangle className="h-4 w-4" />;
    default:
      return <AlertTriangle className="h-4 w-4" />;
  }
}

function getTypeLabel(type: string) {
  switch (type) {
    case "missing_values":
      return "Missing Values";
    case "duplicate_rows":
      return "Duplicate Rows";
    case "inconsistent_dates":
      return "Inconsistent Dates";
    default:
      return type;
  }
}

export function DataCleaningReport({ report, onApplyFix, onDismiss }: Props) {
  if (report.issues.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center gap-3"
      >
        <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
        <div>
          <p className="text-sm font-medium text-foreground">Data Quality: Perfect</p>
          <p className="text-xs text-muted-foreground">No issues detected — your dataset is clean!</p>
        </div>
        <button onClick={onDismiss} className="ml-auto text-xs text-muted-foreground hover:text-foreground">
          Dismiss
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-border bg-card p-4 space-y-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Smart Data Cleaning</h3>
        </div>
        <button onClick={onDismiss} className="text-xs text-muted-foreground hover:text-foreground">
          Dismiss
        </button>
      </div>

      {/* Quality Score */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Data Quality Score</span>
          <span className={`font-semibold ${report.score >= 80 ? "text-primary" : report.score >= 50 ? "text-amber-500" : "text-destructive"}`}>
            {report.score}%
          </span>
        </div>
        <Progress value={report.score} className="h-2" />
        <p className="text-xs text-muted-foreground">
          {report.cleanRows.toLocaleString()} of {report.totalRows.toLocaleString()} rows are clean
        </p>
      </div>

      {/* Issues */}
      <div className="space-y-2">
        <AnimatePresence>
          {report.issues.map((issue, i) => (
            <motion.div
              key={`${issue.type}-${issue.column || i}`}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ delay: i * 0.05 }}
              className="rounded-lg border border-border bg-secondary/50 p-3 space-y-2"
            >
              <div className="flex items-start gap-2">
                <div className={getSeverityColor(issue.severity)}>
                  {getTypeIcon(issue.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-foreground">{getTypeLabel(issue.type)}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                      issue.severity === "error" ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-500"
                    }`}>
                      {issue.count} found
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{issue.details}</p>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground italic">💡 {issue.suggestion}</p>
                {issue.type !== "inconsistent_dates" && (
                  <button
                    onClick={() => onApplyFix(issue)}
                    className="flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shrink-0"
                  >
                    <Wrench className="h-3 w-3" />
                    Auto-fix
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
