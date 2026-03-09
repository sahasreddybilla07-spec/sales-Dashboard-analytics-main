import { useState, useRef } from "react";
import { Download, FileSpreadsheet, FileImage, FileText, ChevronDown } from "lucide-react";

interface ExportMenuProps {
  onExportPdf: () => void;
  onExportExcel: () => void;
  onExportPng: () => void;
  loading?: boolean;
}

export function ExportMenu({ onExportPdf, onExportExcel, onExportPng, loading }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        disabled={loading}
        className="flex items-center gap-1.5 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary/80 disabled:opacity-50"
      >
        <Download className="h-3.5 w-3.5" />
        Export
        <ChevronDown className="h-3 w-3" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-1 w-44 rounded-lg border border-border bg-popover p-1 shadow-lg">
            <button
              onClick={() => { onExportPdf(); setOpen(false); }}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-popover-foreground hover:bg-accent transition-colors"
            >
              <FileText className="h-4 w-4 text-red-400" />
              Export as PDF
            </button>
            <button
              onClick={() => { onExportExcel(); setOpen(false); }}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-popover-foreground hover:bg-accent transition-colors"
            >
              <FileSpreadsheet className="h-4 w-4 text-green-400" />
              Export as Excel
            </button>
            <button
              onClick={() => { onExportPng(); setOpen(false); }}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-popover-foreground hover:bg-accent transition-colors"
            >
              <FileImage className="h-4 w-4 text-blue-400" />
              Export as PNG
            </button>
          </div>
        </>
      )}
    </div>
  );
}
