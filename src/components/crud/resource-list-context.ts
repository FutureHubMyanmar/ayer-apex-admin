import { createContext } from "react";

// null keeps filter panels outside these list pages unchanged.
export const ResourceListFilterContext = createContext<boolean | null>(null);
