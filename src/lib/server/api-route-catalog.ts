import type { ApiRoute } from "@/components/dashboard/api-endpoint-directory";

// Webpack injects this value. Turbopack replaces this module with the generated catalog.
declare const PROJECT_API_ROUTES: ApiRoute[];
export default PROJECT_API_ROUTES;
