export interface ForecastPoint {
  label: string;
  actual?: number;
  forecast?: number;
  lower?: number;
  upper?: number;
  isForecast: boolean;
}

/**
 * Simple moving average forecast.
 * Takes numeric time-series data and generates future predictions.
 */
export function movingAverageForecast(
  values: number[],
  labels: string[],
  forecastPeriods: number = 3,
  windowSize: number = 3
): ForecastPoint[] {
  const points: ForecastPoint[] = labels.map((label, i) => ({
    label,
    actual: values[i],
    isForecast: false,
  }));

  if (values.length < 2) return points;

  // Calculate moving average for forecast
  const effectiveWindow = Math.min(windowSize, values.length);
  const recentValues = values.slice(-effectiveWindow);
  const avg = recentValues.reduce((a, b) => a + b, 0) / recentValues.length;

  // Calculate trend (simple linear)
  const trend = values.length >= 2
    ? (values[values.length - 1] - values[values.length - Math.min(effectiveWindow, values.length)]) / Math.min(effectiveWindow, values.length)
    : 0;

  // Standard deviation for confidence interval
  const stdDev = Math.sqrt(
    recentValues.reduce((sum, v) => sum + Math.pow(v - avg, 2), 0) / recentValues.length
  );

  // Last actual point also gets the forecast line start
  if (points.length > 0) {
    points[points.length - 1].forecast = values[values.length - 1];
  }

  for (let i = 1; i <= forecastPeriods; i++) {
    const forecastValue = Math.max(0, avg + trend * i);
    const confidence = stdDev * Math.sqrt(i) * 1.5;

    points.push({
      label: `+${i}mo`,
      forecast: Math.round(forecastValue * 100) / 100,
      lower: Math.max(0, Math.round((forecastValue - confidence) * 100) / 100),
      upper: Math.round((forecastValue + confidence) * 100) / 100,
      isForecast: true,
    });
  }

  return points;
}

/**
 * Extract numeric time-series from dataset summary.
 * Groups by a text column and averages a numeric column.
 */
export function extractTimeSeries(
  sampleData: Record<string, any>[],
  columns: string[],
  summary: Record<string, any>
): { numericCol: string; categoryCol: string; values: number[]; labels: string[] } | null {
  // Find best numeric column
  const numericCols = columns.filter((c) => summary[c]?.type === "numeric");
  const textCols = columns.filter((c) => summary[c]?.type === "text");

  if (numericCols.length === 0) return null;

  const numericCol = numericCols[0];
  const categoryCol = textCols[0] || columns[0];

  // Group by category
  const groups = new Map<string, number[]>();
  sampleData.forEach((row) => {
    const key = String(row[categoryCol] ?? "Other");
    const val = Number(row[numericCol]);
    if (isNaN(val)) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(val);
  });

  const labels: string[] = [];
  const values: number[] = [];
  groups.forEach((vals, key) => {
    labels.push(key);
    values.push(Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100);
  });

  return { numericCol, categoryCol, values, labels };
}
