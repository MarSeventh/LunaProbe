import { useTranslation } from "react-i18next";
import ChannelSelector from "@/components/ChannelSelector";
import ReminderScheduleFields from "@/components/ReminderScheduleFields";
import { Switch } from "@/components/ui";
import type { RenewalRules } from "@/lib/renewal";
import type { NotificationChannel } from "@/types/notification";

interface RenewalSettingsProps {
  value: RenewalRules;
  channels: NotificationChannel[];
  onChange: (rules: RenewalRules) => void;
}

export default function RenewalSettings({ value, channels, onChange }: RenewalSettingsProps) {
  const { t } = useTranslation();
  return (
    <div className="grid min-w-0 gap-3 text-sm">
      <label className="flex items-center gap-2">
        <Switch checked={value.enabled} onCheckedChange={enabled => onChange({ ...value, enabled })} />
        {t("renewal.remind")}
      </label>
      {value.enabled && (
        <div className="grid min-w-0 max-w-2xl gap-4 border-l pl-3 sm:pl-5">
          <ReminderScheduleFields value={value} onChange={schedule => onChange({ ...value, ...schedule })} />
          <label className="flex items-center justify-between gap-3">
            {t("renewal.inheritChannels")}
            <Switch checked={!!value.inheritChannels}
              onCheckedChange={inheritChannels => onChange({ ...value, inheritChannels })} />
          </label>
          {!value.inheritChannels && (
            <ChannelSelector channels={channels} selectedChannelIds={value.channels.filter(id => channels.some(c => c.id === id))}
              onChange={ids => onChange({ ...value, channels: ids })} />
          )}
          {!channels.length && <p className="text-xs text-muted-foreground">{t("renewal.addChannel")}</p>}
        </div>
      )}
    </div>
  );
}
