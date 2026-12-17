import { ReportDetail } from "../../report-detail";

export default function DetailPage({ params }: { params: { id: string } }) {
  return <ReportDetail type="occupancy" id={params.id} />;
}
