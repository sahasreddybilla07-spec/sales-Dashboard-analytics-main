export interface CleaningIssue {
  type: "missing_values" | "duplicate_rows" | "inconsistent_dates";
  severity: "warning" | "error";
  column?: string;
  count: number;
  details: string;
  suggestion: string;
  affectedRows?: number[];
}

export interface CleaningReport {
  issues: CleaningIssue[];
  totalRows: number;
  cleanRows: number;
  score: number; // 0-100
}

const DATE_PATTERNS = [
  /^\d{4}-\d{2}-\d{2}$/,           // YYYY-MM-DD
  /^\d{2}\/\d{2}\/\d{4}$/,         // MM/DD/YYYY or DD/MM/YYYY
  /^\d{2}-\d{2}-\d{4}$/,           // MM-DD-YYYY or DD-MM-YYYY
  /^\d{1,2}\s\w+\s\d{4}$/,         // D Mon YYYY
  /^\w+\s\d{1,2},?\s\d{4}$/,       // Mon D, YYYY
  /^\d{4}\/\d{2}\/\d{2}$/,         // YYYY/MM/DD
  /^\d{2}\.\d{2}\.\d{4}$/,         // DD.MM.YYYY
];

function isDateLike(value: string): boolean {
  const trimmed = value.trim();
  return DATE_PATTERNS.some((p) => p.test(trimmed));
}

function detectDateFormat(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return "YYYY-MM-DD";
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return "MM/DD/YYYY";
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return "MM-DD-YYYY";
  if (/^\d{4}\/\d{2}\/\d{2}$/.test(trimmed)) return "YYYY/MM/DD";
  if (/^\d{2}\.\d{2}\.\d{4}$/.test(trimmed)) return "DD.MM.YYYY";
  if (/^\d{1,2}\s\w+\s\d{4}$/.test(trimmed)) return "D Mon YYYY";
  if (/^\w+\s\d{1,2},?\s\d{4}$/.test(trimmed)) return "Mon D, YYYY";
  return "unknown";
}

export function analyzeData(data: Record<string, any>[], columns: string[]): CleaningReport {
  const issues: CleaningIssue[] = [];

  // 1. Detect missing values per column
  columns.forEach((col) => {
    const missingRows: number[] = [];
    data.forEach((row, i) => {
      const v = row[col];
      if (v === null || v === undefined || v === "" || v === "null" || v === "undefined" || v === "N/A" || v === "NA" || v === "n/a") {
        missingRows.push(i);
      }
    });
    if (missingRows.length > 0) {
      const pct = ((missingRows.length / data.length) * 100).toFixed(1);
      issues.push({
        type: "missing_values",
        severity: missingRows.length > data.length * 0.3 ? "error" : "warning",
        column: col,
        count: missingRows.length,
        details: `${missingRows.length} missing values (${pct}%) in column "${col}"`,
        suggestion: `Fill with column median/mode or remove ${missingRows.length} rows`,
        affectedRows: missingRows.slice(0, 10),
      });
    }
  });

  // 2. Detect duplicate rows
  const seen = new Map<string, number[]>();
  data.forEach((row, i) => {
    const key = JSON.stringify(columns.map((c) => row[c]));
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key)!.push(i);
  });
  const duplicateGroups = [...seen.values()].filter((g) => g.length > 1);
  const totalDuplicates = duplicateGroups.reduce((sum, g) => sum + g.length - 1, 0);
  if (totalDuplicates > 0) {
    issues.push({
      type: "duplicate_rows",
      severity: totalDuplicates > data.length * 0.1 ? "error" : "warning",
      count: totalDuplicates,
      details: `${totalDuplicates} duplicate rows found across ${duplicateGroups.length} groups`,
      suggestion: `Remove ${totalDuplicates} duplicate rows to deduplicate the dataset`,
      affectedRows: duplicateGroups.flatMap((g) => g.slice(1)).slice(0, 10),
    });
  }

  // 3. Detect inconsistent date formats
  columns.forEach((col) => {
    const values = data.map((r) => String(r[col] ?? "")).filter((v) => v.trim() !== "");
    const dateValues = values.filter(isDateLike);
    if (dateValues.length < values.length * 0.3) return; // Not a date column

    const formats = new Map<string, number>();
    dateValues.forEach((v) => {
      const fmt = detectDateFormat(v);
      formats.set(fmt, (formats.get(fmt) || 0) + 1);
    });

    if (formats.size > 1) {
      const formatList = [...formats.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([f, c]) => `${f} (${c})`)
        .join(", ");
      const dominant = [...formats.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const inconsistentCount = dateValues.length - (formats.get(dominant) || 0);

      issues.push({
        type: "inconsistent_dates",
        severity: "warning",
        column: col,
        count: inconsistentCount,
        details: `Mixed date formats in "${col}": ${formatList}`,
        suggestion: `Standardize all dates to ${dominant} format`,
      });
    }
  });

  const totalIssueCount = issues.reduce((s, i) => s + i.count, 0);
  const maxPossibleIssues = data.length * columns.length;
  const score = Math.max(0, Math.round(100 - (totalIssueCount / Math.max(maxPossibleIssues, 1)) * 100));

  return {
    issues,
    totalRows: data.length,
    cleanRows: data.length - totalDuplicates - issues.filter(i => i.type === "missing_values").reduce((s, i) => s + i.count, 0),
    score,
  };
}

export function applyFix(data: Record<string, any>[], columns: string[], issue: CleaningIssue): Record<string, any>[] {
  if (issue.type === "duplicate_rows") {
    const seen = new Set<string>();
    return data.filter((row) => {
      const key = JSON.stringify(columns.map((c) => row[c]));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  if (issue.type === "missing_values" && issue.column) {
    const col = issue.column;
    const values = data.map((r) => r[col]).filter((v) => v != null && v !== "" && v !== "N/A" && v !== "NA");
    const numericVals = values.map(Number).filter((n) => !isNaN(n));

    if (numericVals.length > values.length * 0.5) {
      // Fill with median
      numericVals.sort((a, b) => a - b);
      const median = numericVals[Math.floor(numericVals.length / 2)];
      return data.map((row) => {
        const v = row[col];
        if (v === null || v === undefined || v === "" || v === "N/A" || v === "NA" || v === "null") {
          return { ...row, [col]: median };
        }
        return row;
      });
    } else {
      // Fill with mode
      const freq = new Map<string, number>();
      values.forEach((v) => freq.set(String(v), (freq.get(String(v)) || 0) + 1));
      const mode = [...freq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
      return data.map((row) => {
        const v = row[col];
        if (v === null || v === undefined || v === "" || v === "N/A" || v === "NA" || v === "null") {
          return { ...row, [col]: mode };
        }
        return row;
      });
    }
  }

  return data;
}
