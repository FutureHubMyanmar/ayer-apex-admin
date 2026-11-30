"use client";

import { Box } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import type { ReactNode } from "react";
import { ResponsiveContainer } from "recharts";

export function DashboardChartContainer({ children }: { children: ReactNode }) {
  const { ref, width, height } = useElementSize();

  return (
    <Box ref={ref} w="100%" h="100%" miw={0}>
      {width > 0 && height > 0 && (
        <ResponsiveContainer width={width} height={height}>
          {children}
        </ResponsiveContainer>
      )}
    </Box>
  );
}
