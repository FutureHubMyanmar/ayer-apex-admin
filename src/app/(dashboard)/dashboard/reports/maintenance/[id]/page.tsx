import { ReportDetail } from "../../report-detail";

export default async function DetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return <ReportDetail type="maintenance" id={params.id} />;
}
