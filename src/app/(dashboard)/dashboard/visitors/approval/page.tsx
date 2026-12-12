"use client";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { cancelButtonProps } from "@/components/crud/form-action-props";
import { useCrud } from "@/components/crud/use-crud";
import { PilotPageHeader } from "@/components/admin-ui/pilot-breadcrumb";
import { VisitorApprovalStatusBadge, approvalStatusLabel } from "@/components/admin-ui/visitor-approval-status-badge";
import {
  APPROVAL_STATUSES,
  buildApprovalListHref,
  loadApprovalReturnContext,
  parseApprovalListParams,
  saveApprovalReturnContext,
  type ApprovalListContext,
  type ApprovalSortKey,
  type ApprovalStatusFilter,
} from "@/lib/admin-ui/visitor-approval-nav";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Alert, Button, Center, Group, Pagination, Paper, Select, SimpleGrid, Skeleton, Stack, Table,
  Tabs, Text, TextInput, ThemeIcon, UnstyledButton, ActionIcon,
} from "@mantine/core";
import {
  IconChevronDown, IconChevronUp, IconEdit, IconEye, IconPlus, IconRotate, IconSearch,
  IconSelector, IconShieldCheck, IconTrash,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useRouter, useSearchParams } from "next/navigation";
import { modals } from "@mantine/modals";
import { useResourceMutations } from "@/lib/client/use-resource";
import Link from "next/link";

const ITEMS_PER_PAGE = 5;

const TEXT = {
  en: {
    breadcrumb: "Breadcrumb", dashboard: "Dashboard", visitors: "Visitors",
    title: "Visitor Approvals", subtitle: "Review and approve visitor access requests.",
    newRequest: "New request", all: "All requests",
    search: "Search visitors", searchPlaceholder: "Search by visitor name or request code",
    hostUnit: "Host unit", selectUnit: "All host units",
    clearFilters: "Clear filters",
    thVisitor: "Visitor", thHostUnit: "Host unit", thGate: "Gate", thRequestedAt: "Requested at", thStatus: "Status", thAction: "Action",
    review: "Review", edit: "Edit", delete: "Delete",
    loading: "Loading requests…",
    empty: "No requests yet", emptyHint: "New visitor requests will appear here.",
    noMatch: "No requests match these filters", noMatchHint: "Try clearing the filters.",
    errorTitle: "Could not load requests", errorHint: "The list counts are unavailable right now.", retry: "Retry",
    results: (from: number, to: number, total: number) => `Showing ${from}–${to} of ${total} results`,
    zeroResults: "0 results",
    deleteTitle: "Delete request",
    deleteBody: (code: string, visitor: string) => `Delete request ${code} for ${visitor}? This cannot be undone.`,
    host: "Host",
  },
  mm: {
    breadcrumb: "လမ်းကြောင်း", dashboard: "ဒက်ရှ်ဘုတ်", visitors: "ဧည့်သည်များ",
    title: "ဧည့်သည်အတည်ပြုချက်များ", subtitle: "ဧည့်သည်ဝင်ရောက်ခွင့် တောင်းဆိုမှုများကို ပြန်လည်သုံးသပ်ပြီး အတည်ပြုပါ။",
    newRequest: "တောင်းဆိုချက်အသစ်", all: "တောင်းဆိုမှုအားလုံး",
    search: "ဧည့်သည်များကို ရှာဖွေရန်", searchPlaceholder: "ဧည့်သည်အမည် သို့မဟုတ် တောင်းဆိုချက်နံပါတ်ဖြင့် ရှာပါ",
    hostUnit: "အိမ်ရှင် ယူနစ်", selectUnit: "ယူနစ်အားလုံး",
    clearFilters: "စစ်ထုတ်မှုများ ရှင်းလင်းရန်",
    thVisitor: "ဧည့်သည်", thHostUnit: "အိမ်ရှင် ယူနစ်", thGate: "ဝင်ပေါက်", thRequestedAt: "တောင်းဆိုချိန်", thStatus: "အခြေအနေ", thAction: "လုပ်ဆောင်ချက်",
    review: "သုံးသပ်ရန်", edit: "ပြင်ဆင်ရန်", delete: "ဖျက်ရန်",
    loading: "တောင်းဆိုချက်များကို တင်နေပါသည်…",
    empty: "တောင်းဆိုချက်များ မရှိသေးပါ", emptyHint: "ဧည့်သည်တောင်းဆိုချက်အသစ်များ ဤနေရာတွင် ပေါ်လာပါမည်။",
    noMatch: "ဤစစ်ထုတ်မှုများနှင့် ကိုက်ညီသော တောင်းဆိုချက် မရှိပါ", noMatchHint: "စစ်ထုတ်မှုများကို ရှင်းလင်းကြည့်ပါ။",
    errorTitle: "တောင်းဆိုချက်များကို တင်၍မရပါ", errorHint: "စာရင်းအရေအတွက်ကို ယာယီမရနိုင်ပါ။", retry: "ထပ်မံကြိုးစားရန်",
    results: (from: number, to: number, total: number) => `ရလဒ် ${total} ခုမှ ${from}–${to} ကို ပြသနေသည်`,
    zeroResults: "ရလဒ် ၀ ခု",
    deleteTitle: "တောင်းဆိုချက်ကို ဖျက်ရန်",
    deleteBody: (code: string, visitor: string) => `${visitor} အတွက် တောင်းဆိုချက် ${code} ကို ဖျက်ပါမည်လား။ ပြန်ဖျက်၍ မရပါ။`,
    host: "အိမ်ရှင်",
  },
} as const;

export default function VisitorApprovalPage() {
  const { lang } = useTranslation();
  const t = TEXT[lang === "mm" ? "mm" : "en"];
  const searchParams = useSearchParams();
  const router = useRouter();

  // URL is the source of truth for shareable values; invalid values fall back inside the parser.
  const initial = useMemo(
    () => parseApprovalListParams((k) => searchParams.get(k)),
    // Only the first render's params seed the state; later changes are driven by state below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [status, setStatus] = useState<ApprovalStatusFilter>(initial.status);
  const [sort, setSort] = useState<ApprovalSortKey | null>(initial.sort);
  const [dir, setDir] = useState<"asc" | "desc">(initial.dir);
  const [page, setPage] = useState(initial.page);
  const [unitFilter, setUnitFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const restoredPrivate = useRef(false);
  const newRequestRef = useRef<HTMLButtonElement>(null);

  const crud = useCrud("visitor-approvals");
  const { remove } = useResourceMutations("visitor-approvals");
  const rows = crud.rows;

  const context: ApprovalListContext = useMemo(
    () => ({ status, sort, dir, page, unit: unitFilter, search: searchQuery }),
    [status, sort, dir, page, unitFilter, searchQuery],
  );

  // Keep the URL canonical (shareable values only) and remember the full
  // context in session storage so detail -> back restores private filters too.
  useEffect(() => {
    saveApprovalReturnContext(context);
    const href = buildApprovalListHref(context);
    if ((href.split("?")[1] ?? "") !== searchParams.toString()) {
      router.replace(href, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context]);

  // Restore private (non-URL) filters when returning from a detail page whose
  // URL context matches the stored one.
  useEffect(() => {
    if (restoredPrivate.current) return;
    restoredPrivate.current = true;
    const stored = loadApprovalReturnContext();
    if (!stored) return;
    if (buildApprovalListHref(stored) === buildApprovalListHref(initial)) {
      setUnitFilter(stored.unit);
      setSearchQuery(stored.search);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hostUnits = useMemo(() => Array.from(new Set(rows.map((r) => r.hostUnit).filter(Boolean))), [rows]);

  const filteredByPrivate = useMemo(
    () =>
      rows.filter((item) => {
        const matchesUnit = !unitFilter || item.hostUnit === unitFilter;
        const matchesSearch =
          !searchQuery ||
          (item.visitor ?? "").toLowerCase().includes(searchQuery.toLowerCase()) ||
          (item.code ?? "").toLowerCase().includes(searchQuery.toLowerCase());
        return matchesUnit && matchesSearch;
      }),
    [rows, unitFilter, searchQuery],
  );

  const tabCounts = useMemo(() => {
    const counts: Record<ApprovalStatusFilter, number> = { All: filteredByPrivate.length, Pending: 0, Approved: 0, Rejected: 0 };
    for (const r of filteredByPrivate) {
      if (APPROVAL_STATUSES.includes(r.status)) counts[r.status as (typeof APPROVAL_STATUSES)[number]] += 1;
    }
    return counts;
  }, [filteredByPrivate]);

  const filtered = useMemo(
    () => (status === "All" ? filteredByPrivate : filteredByPrivate.filter((r) => r.status === status)),
    [filteredByPrivate, status],
  );

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const valueOf = (row: (typeof rows)[number]) =>
      sort === "requestedAt" ? row._raw?.requestedAt ?? row.requestedAt : row[sort];
    return [...filtered].sort((a, b) => {
      const av = valueOf(a);
      const bv = valueOf(b);
      if (av < bv) return dir === "asc" ? -1 : 1;
      if (av > bv) return dir === "asc" ? 1 : -1;
      return 0;
    });
  }, [filtered, sort, dir]);

  const totalPages = Math.ceil(sorted.length / ITEMS_PER_PAGE);

  // After a mutation/filter change the current page may no longer exist.
  useEffect(() => {
    if (totalPages > 0 && page > totalPages) setPage(totalPages);
    if (totalPages === 0 && page !== 1) setPage(1);
  }, [totalPages, page]);

  const pageRows = sorted.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const hasFilters = !!unitFilter || !!searchQuery || status !== "All";

  const clearFilters = () => {
    setSearchQuery("");
    setUnitFilter(null);
    setStatus("All");
    setSort(null);
    setDir("asc");
    setPage(1);
  };

  const toggleSort = (key: ApprovalSortKey) => {
    if (sort === key) {
      setDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSort(key);
      setDir("asc");
    }
    setPage(1);
  };

  const confirmDelete = async (row: (typeof rows)[number]) => {
    saveApprovalReturnContext(context);
    modals.openConfirmModal({
      cancelProps: cancelButtonProps,
      title: t.deleteTitle,
      centered: true,
      children: <Text size="sm">{t.deleteBody(row.code ?? "", row.visitor ?? "")}</Text>,
      labels: { confirm: t.delete === "Delete" ? "Delete" : "ဖျက်ရန်", cancel: lang === "mm" ? "မလုပ်တော့ပါ" : "Cancel" },
      confirmProps: { color: "red" },
      onConfirm: async () => {
        await remove.mutateAsync(row.id);
        // Row (and its trigger) may be gone; return focus to a usable control.
        newRequestRef.current?.focus();
      },
    });
  };

  const detailHref = (id: string) => {
    saveApprovalReturnContext(context);
    return `/dashboard/visitors/approval/${id}`;
  };

  const SortTh = ({ label, sortKey }: { label: string; sortKey: ApprovalSortKey }) => {
    const active = sort === sortKey;
    return (
      <Table.Th aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}>
        <UnstyledButton
          onClick={() => toggleSort(sortKey)}
          style={{ width: "100%", color: "inherit" }}
          aria-label={`${label}${active ? (dir === "asc" ? " ↑" : " ↓") : ""}`}
        >
          <Group justify="space-between" wrap="nowrap" gap="xs">
            <Text fw={700} fz="sm" c="white" component="span">{label}</Text>
            <Center>
              {active ? (
                dir === "asc" ? <IconChevronUp size={14} color="white" /> : <IconChevronDown size={14} color="white" />
              ) : (
                <IconSelector size={14} color="rgba(255,255,255,0.6)" />
              )}
            </Center>
          </Group>
        </UnstyledButton>
      </Table.Th>
    );
  };

  const EmptyState = ({ children }: { children: ReactNode }) => (
    <Stack align="center" gap="xs" py="xl">
      <ThemeIcon size="xl" variant="light" color="gray" radius="md"><IconShieldCheck size={22} /></ThemeIcon>
      {children}
    </Stack>
  );

  return (
    <Stack gap="lg" p={{ base: "sm", sm: "md" }}>
      {crud.modal}
      <PilotPageHeader
        breadcrumbAriaLabel={t.breadcrumb}
        breadcrumb={[
          { label: t.dashboard, href: "/dashboard" },
          { label: t.visitors, href: "/dashboard/visitors" },
          { label: t.title },
        ]}
        title={t.title}
        subtitle={t.subtitle}
        action={
          <Button ref={newRequestRef} onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="#014F86" radius="md">
            {t.newRequest}
          </Button>
        }
      />

      <Paper p={{ base: "sm", sm: "md" }} radius="md" withBorder shadow="sm">
        <Tabs
          value={status}
          onChange={(v) => {
            setStatus((v as ApprovalStatusFilter) ?? "All");
            setPage(1);
          }}
          aria-label={t.thStatus}
        >
          <Tabs.List>
            <Tabs.Tab value="All">{t.all} ({tabCounts.All})</Tabs.Tab>
            {APPROVAL_STATUSES.map((s) => (
              <Tabs.Tab key={s} value={s}>
                {approvalStatusLabel(s, lang)} ({tabCounts[s]})
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs>

        <ListFilterPanel
          mt="md"
          onReset={clearFilters}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <TextInput
              label={<Text fw={700} size="xs" mb={5} component="span">{t.search}</Text>}
              placeholder={t.searchPlaceholder}
              leftSection={<IconSearch size={16} />}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.currentTarget.value);
                setPage(1);
              }}
              aria-label={t.search}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5} component="span">{t.hostUnit}</Text>}
              placeholder={t.selectUnit}
              data={hostUnits}
              value={unitFilter}
              onChange={(v) => {
                setUnitFilter(v);
                setPage(1);
              }}
              clearable
              searchable
              aria-label={t.hostUnit}
            />
            {hasFilters ? (
              <Group align="flex-end">
                <Button variant="subtle" leftSection={<IconRotate size={14} />} onClick={clearFilters}>
                  {t.clearFilters}
                </Button>
              </Group>
            ) : null}
          </SimpleGrid>
        </ListFilterPanel>

        {crud.isLoading ? (
          <Stack gap="xs" mt="md" aria-label={t.loading}>
            <Text size="sm" c="dimmed">{t.loading}</Text>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={48} radius="md" />
            ))}
          </Stack>
        ) : crud.error ? (
          <Alert color="red" variant="light" mt="md" title={t.errorTitle}>
            <Stack gap="xs">
              <Text size="sm">{t.errorHint} {(crud.error as Error).message}</Text>
              <Group>
                <Button size="xs" variant="light" color="red" onClick={() => crud.refetch()}>{t.retry}</Button>
              </Group>
            </Stack>
          </Alert>
        ) : (
          <>
            <Table.ScrollContainer minWidth={760}>
              <Table verticalSpacing="md" horizontalSpacing="md" highlightOnHover>
                <Table.Thead bg="#014F86">
                  <Table.Tr>
                    <SortTh label={t.thVisitor} sortKey="visitor" />
                    <SortTh label={t.thHostUnit} sortKey="hostUnit" />
                    <SortTh label={t.thGate} sortKey="gate" />
                    <SortTh label={t.thRequestedAt} sortKey="requestedAt" />
                    <SortTh label={t.thStatus} sortKey="status" />
                    <Table.Th fw={700} fz="sm" c="white" ta="right">{t.thAction}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {pageRows.map((item) => (
                    <Table.Tr key={item.id}>
                      <Table.Td>
                        <Group gap="sm" wrap="nowrap">
                          <ThemeIcon size="md" variant="light" color="teal" radius="md">
                            <IconShieldCheck size={18} aria-hidden="true" />
                          </ThemeIcon>
                          <Stack gap={0}>
                            <Text size="sm" fw={600}>{item.visitor}</Text>
                            <Text size="xs" c="dimmed">{item.code}</Text>
                          </Stack>
                        </Group>
                      </Table.Td>
                      <Table.Td><Text size="sm">{item.hostUnit}</Text></Table.Td>
                      <Table.Td><Text size="sm">{item.gate}</Text></Table.Td>
                      <Table.Td style={{ whiteSpace: "nowrap" }}><Text size="sm">{item.requestedAt}</Text></Table.Td>
                      <Table.Td><VisitorApprovalStatusBadge status={item.status} lang={lang} /></Table.Td>
                      <Table.Td>
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          <ActionIcon
                            component={Link}
                            href={detailHref(item.id)}
                            variant="subtle"
                            color="gray"
                            aria-label={`${t.review}: ${item.code ?? item.visitor ?? ""}`}
                          >
                            <IconEye size={16} />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="blue"
                            onClick={() => crud.openEdit(item)}
                            aria-label={`${t.edit}: ${item.code ?? item.visitor ?? ""}`}
                          >
                            <IconEdit size={16} />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            onClick={() => confirmDelete(item)}
                            aria-label={`${t.delete}: ${item.code ?? item.visitor ?? ""}`}
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>

            {sorted.length === 0 ? (
              rows.length === 0 && !hasFilters ? (
                <EmptyState>
                  <Text fw={600}>{t.empty}</Text>
                  <Text size="sm" c="dimmed">{t.emptyHint}</Text>
                  <Button mt="xs" size="xs" color="#014F86" leftSection={<IconPlus size={14} />} onClick={() => crud.openCreate()}>
                    {t.newRequest}
                  </Button>
                </EmptyState>
              ) : (
                <EmptyState>
                  <Text fw={600}>{t.noMatch}</Text>
                  <Text size="sm" c="dimmed">{t.noMatchHint}</Text>
                  <Button mt="xs" size="xs" variant="light" leftSection={<IconRotate size={14} />} onClick={clearFilters}>
                    {t.clearFilters}
                  </Button>
                </EmptyState>
              )
            ) : null}

            <Group justify="space-between" mt="md" wrap="wrap">
              <Text size="sm" c="dimmed">
                {sorted.length === 0
                  ? t.zeroResults
                  : t.results((page - 1) * ITEMS_PER_PAGE + 1, Math.min(page * ITEMS_PER_PAGE, sorted.length), sorted.length)}
              </Text>
              {totalPages >= 1 ? (
                <Pagination total={totalPages} value={page} onChange={setPage} color="#014F86" aria-label="Pagination" />
              ) : null}
            </Group>
          </>
        )}
      </Paper>
    </Stack>
  );
}
