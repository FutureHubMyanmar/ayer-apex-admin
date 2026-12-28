export function sidebarVisibilityKeys(keys: string[]) {
  return keys.map(key => key === "/dashboard/master-setting/api-endpoints"
    ? "/dashboard/developer-setting/api-endpoints" : key);
}
