import { ReportDetail } from "../../report-detail";

export default function DetailPage({ params }: { params: { id: string } }) {
  return <ReportDetail type="maintenance" id={params.id} />;
}
