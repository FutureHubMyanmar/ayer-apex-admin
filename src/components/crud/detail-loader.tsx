"use client";

import { Center, Loader } from "@mantine/core";

export function DetailLoader() {
  return (
    <Center py={120}>
      <Loader color="#014F86" />
    </Center>
  );
}
