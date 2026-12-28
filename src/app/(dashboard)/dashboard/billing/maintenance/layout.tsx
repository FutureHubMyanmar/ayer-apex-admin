import { NativeModulePage } from "@/components/settings/native-module-page";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <NativeModulePage resource="maintenance-fees">{children}</NativeModulePage>;
}
