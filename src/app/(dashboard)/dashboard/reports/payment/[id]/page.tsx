import { ReportDetail } from "../../report-detail";

export default function DetailPage({ params }: { params: { id: string } }) {
  return <ReportDetail type="payment" id={params.id} />;
}
