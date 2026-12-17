import { ListExportButtons } from "@/components/crud/list-export-buttons";
import type { ListSource } from "@/lib/client/list-export";
import { Box, Button, Group, Text, TextInput } from "@mantine/core";
import { IconDownload, IconRotate, IconSearch } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import type { useReportDates } from "./use-report-dates";

type ReportTableToolbarProps = {
  title: string;
  source: ListSource;
  search: string;
  onSearchChange: (value: string) => void;
  dates: ReturnType<typeof useReportDates>;
  onExport: () => void;
};

export function ReportTableToolbar({
  title, source, search,
  onSearchChange,
  dates,
  onExport,
}: ReportTableToolbarProps) {
  const { lang } = useTranslation();
  const searchLabel = lang === "mm" ? "အစီရင်ခံစာ ရှာဖွေရန်" : "Search reports";

  return (
    <Box className="dashboard-filter-panel">
      <Group justify="space-between" align="flex-end">
        <Group align="flex-end" gap="xs">
          <TextInput
            label={searchLabel}
            placeholder={lang === "mm" ? "အစီရင်ခံစာ ID သို့မဟုတ် ခေါင်းစဉ်ဖြင့် ရှာပါ" : "Search by report ID or title"}
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(event) => onSearchChange(event.currentTarget.value)}
            styles={{ input: { backgroundColor: "white" } }}
            w={{ base: 150, xs: 250 }}
          />
          <TextInput
            type="date"
            label={lang === "mm" ? "စတင်ရက်" : "From date"}
            value={dates.from}
            onChange={(event) => dates.setDates({ from: event.currentTarget.value, to: dates.to })}
            styles={{ input: { backgroundColor: "white" } }}
            w={160}
          />
          <Text aria-hidden="true" c="dimmed" lh="var(--dashboard-filter-height)">
            ~
          </Text>
          <TextInput
            type="date"
            label={lang === "mm" ? "ပြီးဆုံးရက်" : "To date"}
            value={dates.to}
            onChange={(event) => dates.setDates({ from: dates.from, to: event.currentTarget.value })}
            error={dates.invalid && (lang === "mm" ? "ပြီးဆုံးရက်သည် စတင်ရက်မတိုင်မီ မဖြစ်ရပါ" : "To date must be on or after From date")}
            styles={{ input: { backgroundColor: "white" } }}
            w={160}
          />
          <Button
            className="dashboard-filter-reset-button"
            variant="default"
            size="xs"
            radius="md"
            leftSection={<IconRotate size={14} />}
            onClick={() => {
              onSearchChange("");
              dates.setDates({ from: "", to: "" });
            }}
          >
            {lang === "mm" ? "ပြန်သတ်မှတ်ရန်" : "Reset"}
          </Button>
        </Group>
        <ListExportButtons title={title} source={source} disabled={dates.invalid} />
        <Button
          leftSection={<IconDownload size={16} />}
          color="#b0163f"
          size="xs"
          radius="md"
          h="var(--dashboard-filter-height)"
          fw={500}
          disabled={dates.invalid}
          onClick={onExport}
        >
          {lang === "mm" ? "CSV ထုတ်ယူရန်" : "Export CSV"}
        </Button>
      </Group>
    </Box>
  );
}
