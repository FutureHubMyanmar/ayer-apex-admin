"use client";

import { useState } from "react";
import { Anchor, Badge, Button, Code, Group, Modal, Paper, SegmentedControl, Select, Stack, Table, Tabs, Text, TextInput, Title } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";

type Contract = {
  types: string[]; query: string[]; headers: string[]; fields: string[]; schemas: string[];
  samples?: string[]; // Catalogs built before JSON examples were added omit this field.
  responses: { status: string; format: string; schema: string; sample?: string }[];
};
export type ApiRoute = { path: string; platform: "Web" | "Mobile"; methods: string[]; details: Record<string, Contract> };
const colors: Record<string, string> = { GET: "blue", POST: "teal", PUT: "orange", PATCH: "violet", DELETE: "red" };

function Shape({ text }: { text: string }) {
  let depth = 0;
  const line = () => "\n" + "  ".repeat(depth);
  const formatted = text.replace(/\{ |, | \}/g, token => {
    if (token === "{ ") { depth++; return "{" + line(); }
    if (token === " }") { depth = Math.max(0, depth - 1); return line() + "}"; }
    return "," + line();
  });
  return <Code block style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{formatted}</Code>;
}

function JsonExample({ json, mm }: { json: string; mm: boolean }) {
  const [status, setStatus] = useState<"ready" | "copied" | "failed">("ready");
  async function copy(button: HTMLButtonElement) {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(json);
      else {
        const input = document.createElement("textarea");
        input.value = json;
        input.style.cssText = "position:fixed;opacity:0;pointer-events:none";
        button.parentElement!.appendChild(input);
        try {
          input.select();
          if (!document.execCommand("copy")) throw new Error("Clipboard unavailable");
        } finally { input.remove(); button.focus(); }
      }
      setStatus("copied");
    } catch { setStatus("failed"); }
  }
  return <Stack gap={4}>
    <Group justify="space-between"><Text size="sm" fw={600}>{mm ? "နမူနာ JSON" : "Sample JSON"}</Text>
      <Button variant="light" size="compact-xs" onClick={event => void copy(event.currentTarget)}>
        {status === "copied" ? (mm ? "ကူးပြီးပါပြီ" : "Copied") : (mm ? "ကူးရန်" : "Copy JSON")}
      </Button></Group>
    {status === "failed" && <Text role="status" size="xs" c="red">{mm ? "JSON ကို ရွေးပြီး ကူးယူပါ။" : "Select the JSON below to copy it manually."}</Text>}
    <Code block style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{json}</Code>
  </Stack>;
}

export function ApiEndpointDirectory({ routes }: { routes: ApiRoute[] }) {
  const mm = useTranslation().lang === "mm";
  const [platform, setPlatform] = useState("Web");
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ path: string; verb: string } | null>(null);
  const group = routes.filter(route => route.platform === platform);
  const methods = [...new Set(group.flatMap(route => route.methods))];
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matching = (route: ApiRoute) => route.methods.filter(verb => (!method || method === verb) &&
    terms.every(term => route.path.toLowerCase().includes(term) || verb.toLowerCase().includes(term)));
  const filtered = group.filter(route => matching(route).length);
  const title = mm ? "API လမ်းကြောင်းများ" : "API Endpoints";
  const selectedRoute = selection && routes.find(route => route.path === selection.path);
  const detail = selection && selectedRoute?.details[selection.verb];
  return <Stack p="md" gap="md">
    <VisitorBreadcrumb title={title} />
    <Title order={2} c="apex">{title}</Title>
    <Paper withBorder radius="md" p="md">
      <Tabs value={platform} color="apex" onChange={tab => {
        if (tab) { setPlatform(tab); setMethod(null); setSearch(""); }
      }}>
        <Tabs.List aria-label={mm ? "API အမျိုးအစား" : "API platform"}>
          {["Web", "Mobile"].map(tab => <Tabs.Tab value={tab} key={tab}>{tab}</Tabs.Tab>)}
        </Tabs.List>
        <Tabs.Panel value={platform} pt="md">
          <Group align="end" mb="md">
            <TextInput style={{ flex: "1 1 17rem" }} label={mm ? "လမ်းကြောင်း ရှာရန်" : "Search endpoints"}
              placeholder={platform === "Mobile" ? "/api/mobile" : "/api/resources"} leftSection={<IconSearch size={16} />} value={search}
              onChange={event => setSearch(event.currentTarget.value)} />
            <Select label="HTTP method" placeholder={mm ? "အားလုံး" : "All methods"}
              value={method} onChange={setMethod} data={methods} clearable />
          </Group>
          <Text size="sm" c="dimmed" mb="xs" role="status">{mm ? `လမ်းကြောင်း ${group.length} ခုအနက် ${filtered.length} ခု` :
            `${filtered.length} of ${group.length} paths`}</Text>
          <Table verticalSpacing="xs" highlightOnHover>
            <Table.Thead><Table.Tr><Table.Th>{mm ? "လမ်းကြောင်း" : "Endpoint path"}</Table.Th><Table.Th>HTTP methods</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>{filtered.map(route => <Table.Tr key={route.path}>
              <Table.Td><Anchor component="button" type="button" ta="left" style={{ overflowWrap: "anywhere" }}
                onClick={() => setSelection({ path: route.path, verb: matching(route)[0] })}>{route.path}</Anchor></Table.Td>
              <Table.Td><Group gap={4}>{matching(route).map(verb => <Badge component="button" type="button"
                style={{ cursor: "pointer" }} aria-label={verb + " " + route.path}
                onClick={() => setSelection({ path: route.path, verb })} variant="light" color={colors[verb] ?? "gray"} key={verb}>{verb}</Badge>)}</Group></Table.Td>
            </Table.Tr>)}</Table.Tbody>
          </Table>
          {!filtered.length && <Text ta="center" py="lg">{mm ? "ကိုက်ညီသော လမ်းကြောင်း မရှိပါ။" : "No matching endpoints."}</Text>}
        </Tabs.Panel>
      </Tabs>
    </Paper>
    <Modal opened={!!selectedRoute} onClose={() => setSelection(null)} title={selectedRoute?.path} size="lg">
      {selection && selectedRoute && detail && <Stack key={selectedRoute.path + selection.verb}>
        {selectedRoute.methods.length > 1 && <SegmentedControl aria-label="HTTP method" value={selection.verb}
          data={selectedRoute.methods} onChange={verb => setSelection({ path: selectedRoute.path, verb })} />}
        <Stack component="section" data-endpoint-section="" aria-label="Request">
          <Title order={4}>Request</Title>
          <Code block>{selection.verb} {selectedRoute.path}</Code>
          {detail.headers.length > 0 && <Text size="sm">Headers · {detail.headers.join(", ")}</Text>}
          {detail.query.length > 0 && <Text size="sm">Query · {detail.query.join(", ")}</Text>}
          {detail.types.length > 0 && <Text size="sm">Body · {detail.types.join(" / ")}</Text>}
          {detail.schemas.map(schema => <Shape key={schema} text={schema} />)}
          {detail.fields.length > 0 && <Text size="sm">Fields · {detail.fields.join(", ")}</Text>}
          {detail.samples?.map(json => <JsonExample key={json} json={json} mm={mm} />)}
          {!detail.types.length && !detail.schemas.length && <Text c="dimmed" size="sm">{mm ? "Handler တွင် request body သတ်မှတ်မထားပါ။" : "No request body declared in the handler."}</Text>}
        </Stack>
        <Stack component="section" data-endpoint-section="" aria-label="Response">
          <Title order={4}>Response</Title>
          {detail.responses.map(response => <Stack gap={4} key={JSON.stringify(response)}>
            <Group gap="xs"><Badge variant="light" color={Number(response.status) >= 400 ? "red" : "gray"}>{response.status}</Badge>
              <Text size="sm">{response.format}</Text></Group>
            {response.schema && <Shape text={response.schema} />}
            {response.sample !== undefined && <JsonExample json={response.sample} mm={mm} />}
          </Stack>)}
          {!detail.responses.length && <Text size="sm" c="dimmed">{mm ? "Response ပုံစံကို runtime တွင် သတ်မှတ်သည်။" : "The response is determined at runtime."}</Text>}
        </Stack>
      </Stack>}
    </Modal>
  </Stack>;
}
