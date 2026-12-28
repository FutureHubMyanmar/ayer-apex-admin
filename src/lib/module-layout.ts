export const dashboardLayouts = [
  "stack",
  "two",
  "three",
  "four",
  "spotlight",
  "overview",
] as const;
export type DashboardLayout = (typeof dashboardLayouts)[number];
export const defaultLayout: DashboardLayout = "two";

export const layoutOptions: Record<
  DashboardLayout,
  { label: string; spans: number[] }
> = {
  stack: { label: "Single column", spans: [12] },
  two: { label: "Two columns", spans: [6, 6] },
  three: { label: "Three columns", spans: [4, 4, 4] },
  four: { label: "Four columns", spans: [3, 3, 3, 3] },
  spotlight: { label: "Wide first chart", spans: [8, 4, 4, 4, 4] },
  overview: { label: "Overview with detail", spans: [4, 4, 4, 12] },
};

export function chartSpan(layout: DashboardLayout, index: number) {
  const spans = layoutOptions[layout].spans;
  return spans[index % spans.length];
}
