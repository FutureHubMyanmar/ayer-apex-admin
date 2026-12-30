"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, Group, Select, Stack, Text } from "@mantine/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { SectionCard } from "@/components/ui/section-card";
import { useResourceOptions } from "@/lib/client/use-resource";
import { api } from "@/lib/client/api";

const list = "/dashboard/user-management/users";
const endpoint = "/api/user-directory/role";
type Profile = { name: string; roleId: string | null };
export default function ProfileRolePage() {
  const params = useSearchParams();
  const id = params.get("id") ?? "", source = params.get("source") ?? "";
  const result = useQuery({ queryKey: ["directory-role", source, id],
    queryFn: () => api<Profile>(endpoint + "?" + new URLSearchParams({ source, id })) });
  if (!result.data) return result.isLoading ? <p role="status">Loading…</p> : <RecordLoadPanel label="User" list={list} error={result.error} retry={() => void result.refetch()} />;
  return <RoleForm key={source + id} profile={result.data} id={id} source={source} />;
}

function RoleForm({ profile, source, id }: { profile: Profile; source: string; id: string }) {
  const [roleId, setRoleId] = useState(profile.roleId);
  const options = useResourceOptions("roles");
  const router = useRouter();
  const client = useQueryClient();
  const save = useMutation({ mutationFn: () => api(endpoint, { method: "PATCH", json: { source, id, roleId } }),
    onSuccess: async () => { await client.invalidateQueries(); router.push(list); } });
  return <Stack><VisitorBreadcrumb items={[{ label: "Users", href: list }, { label: "Edit role" }]} />
    <SectionCard title={"Edit role · " + profile.name}><Stack>
      <Select label="Role" data={options} value={roleId} onChange={setRoleId} searchable clearable />
      {save.error && <Text role="alert" c="red">{save.error.message}</Text>}
      <Group justify="flex-end"><Button component={Link} href={list} variant="default" disabled={save.isPending}>Cancel</Button>
        <Button data-page-action="edit" loading={save.isPending} onClick={() => save.mutate()}>Save role</Button></Group>
    </Stack></SectionCard>
  </Stack>;
}
