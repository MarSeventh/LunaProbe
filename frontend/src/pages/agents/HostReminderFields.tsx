import { useTranslation } from "react-i18next";
import ReminderScheduleFields from "@/components/ReminderScheduleFields";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui";
import { defaultSchedule, type Renewal } from "@/lib/renewal";

interface HostReminderFieldsProps {
  value: Renewal;
  onChange: (next: Renewal) => void;
}

export default function HostReminderFields({ value, onChange }: HostReminderFieldsProps) {
  const { t } = useTranslation();
  const mode = !value.remind ? "off" : value.schedule ? "custom" : "inherit";
  return (
    <div className="grid min-w-0 gap-4 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {t("renewal.remind")}
        <Select value={mode} onValueChange={next => onChange({
          ...value,
          remind: next !== "off",
          schedule: next === "custom" ? value.schedule ?? defaultSchedule : null,
        })}>
          <SelectTrigger aria-label={t("renewal.remind")}><SelectValue /></SelectTrigger>
          <SelectContent>
            {["inherit", "custom", "off"].map(option => (
              <SelectItem key={option} value={option}>{t("renewal." + option)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {value.remind && value.schedule && (
        <ReminderScheduleFields value={value.schedule} onChange={schedule => onChange({ ...value, schedule })} />
      )}
    </div>
  );
}
