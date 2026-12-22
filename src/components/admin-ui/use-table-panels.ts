"use client";

import { useState } from "react";

export function useTablePanels(defaultSearchOpen = true, defaultFilterOpen = true) {
  const [searchOpen, setSearchOpen] = useState(defaultSearchOpen);
  const [filterOpen, setFilterOpen] = useState(defaultFilterOpen);
  return { searchOpen, setSearchOpen, filterOpen, setFilterOpen };
}
