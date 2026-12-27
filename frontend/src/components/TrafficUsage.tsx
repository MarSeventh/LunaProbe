import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { formatTraffic, type TrafficSummary } from "../../../shared/traffic";
import { cn } from "@/lib/utils";

interface TrafficUsageProps {
  meter: TrafficSummary;
  detail?: boolean;
}

export default function TrafficUsage({ meter, detail }: TrafficUsageProps) {
  const { t } = useTranslation();
  const { current, history } = meter;
  const { quota, used, upload, download, end, start } = current;
  const percent = quota ? used / quota * 100 : 0;
  const color = percent >= 100 ? "text-destructive" : percent >= 80 ? "text-amber-500" : "text-primary";

  return (
    <div className="grid min-w-0 gap-2 text-xs tabular-nums">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-muted-foreground">{t("traffic.title")}</span>
        <span className="font-medium">
          {formatTraffic(used)}
          {quota !== null && <>
            <span className="font-normal text-muted-foreground"> / {formatTraffic(quota)}</span>
            <span className={cn("ml-2", color)}>{Math.floor(percent * 10) / 10}%</span>
          </>}
        </span>
      </div>
      {quota !== null && <progress aria-label={t("traffic.title")} max={quota} value={Math.min(used, quota)}
        className={cn("h-1 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-current [&::-moz-progress-bar]:bg-current", color)} />}
      {(detail || quota !== null) && <div className="flex flex-wrap justify-between gap-x-2 gap-y-1 text-muted-foreground">
        <span>{t("traffic.reset", { date: end })}</span>
        {quota !== null
          ? <span className={used > quota ? "text-destructive" : ""}>
              {t(used > quota ? "traffic.over" : "traffic.left", { amount: formatTraffic(Math.abs(quota - used)) })}
            </span>
          : <span>{t("traffic.unlimited")}</span>}
      </div>}
      {detail && <>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="inline-flex items-center gap-1">
            <ArrowUp className="size-3.5 text-sky-500" />{t("agent.metrics.network.sent")} {formatTraffic(upload)}
          </span>
          <span className="inline-flex items-center gap-1">
            <ArrowDown className="size-3.5 text-emerald-500" />{t("agent.metrics.network.received")} {formatTraffic(download)}
          </span>
          <span className="ml-auto max-w-full break-all text-muted-foreground">
            {start} · {t("traffic." + current.mode)} · {meter.plan.interfaces.join(", ") || t("traffic.all")}
          </span>
        </div>
        {!!history?.length && <details className="group/history mt-2">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            {t("traffic.history")}<ChevronDown className="size-3.5 group-open/history:rotate-180" />
          </summary>
          <div className="mt-2 divide-y">
            {history.map(period => (
              <div key={period.start} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                <span>{period.start} → {period.end}</span>
                <span className="text-muted-foreground">↑ {formatTraffic(period.upload)}　↓ {formatTraffic(period.download)}</span>
                <span>{t("traffic." + period.mode)} · {formatTraffic(period.used)}
                  {period.quota && " / " + formatTraffic(period.quota)}</span>
              </div>
            ))}
          </div>
        </details>}
      </>}
    </div>
  );
}
