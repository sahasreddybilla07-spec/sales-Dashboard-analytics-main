import { utils, writeFile } from "xlsx";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { logAudit } from "@/lib/auditLog";

/**
 * Export tabular data as an Excel .xlsx file
 */
export async function exportToExcel(
  data: Record<string, unknown>[],
  fileName: string,
  sheetName = "Sheet1",
  userId?: string
) {
  const ws = utils.json_to_sheet(data);
  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, sheetName);
  writeFile(wb, `${fileName}.xlsx`);
  if (userId) {
    await logAudit(userId, "export", "report", undefined, { format: "xlsx", fileName });
  }
}

/**
 * Export a DOM element as a PNG image
 */
export async function exportToPng(
  element: HTMLElement,
  fileName: string,
  userId?: string
) {
  const canvas = await html2canvas(element, {
    backgroundColor: null,
    scale: 2,
    useCORS: true,
  });
  const link = document.createElement("a");
  link.download = `${fileName}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
  if (userId) {
    await logAudit(userId, "export", "report", undefined, { format: "png", fileName });
  }
}

/**
 * Export a DOM element as a PDF document
 */
export async function exportToPdf(
  element: HTMLElement,
  fileName: string,
  userId?: string
) {
  const canvas = await html2canvas(element, {
    backgroundColor: "#0f1219",
    scale: 2,
    useCORS: true,
  });
  const imgData = canvas.toDataURL("image/png");
  const imgWidth = canvas.width;
  const imgHeight = canvas.height;

  const isLandscape = imgWidth > imgHeight;
  const pdf = new jsPDF({
    orientation: isLandscape ? "landscape" : "portrait",
    unit: "px",
    format: [imgWidth, imgHeight],
  });

  pdf.addImage(imgData, "PNG", 0, 0, imgWidth, imgHeight);
  pdf.save(`${fileName}.pdf`);
  if (userId) {
    await logAudit(userId, "export", "report", undefined, { format: "pdf", fileName });
  }
}
