import { redirect } from "next/navigation";

// There is no Communication overview; send "Back" links to the notices list.
export default function CommunicationPage() {
  redirect("/dashboard/communication/notices");
}
