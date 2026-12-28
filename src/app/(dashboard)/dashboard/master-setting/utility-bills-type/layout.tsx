import { NativeModulePage } from "@/components/settings/native-module-page";

export default function Layout({children}:{children:React.ReactNode}) {
  return <NativeModulePage resource="utility-bill-types">{children}</NativeModulePage>;
}
