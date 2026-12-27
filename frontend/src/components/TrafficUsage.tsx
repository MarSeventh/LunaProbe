import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronDown } from "lucide-react";
import { formatTraffic, type TrafficSummary } from "../../../shared/traffic";
import { cn } from "@/lib/utils";

interface TrafficUsageProps {
  meter: TrafficSummary;
  detail?: boolean;
}

function usagePercent(percent: number) {
  if (percent > 0 && percent < 0.01) return "<0.01%";
  if (percent < 1) return Number(percent.toFixed(2)) + "%";
  return Math.floor(percent * 10) / 10 + "%";
}

export default function TrafficUsage({ meter, detail }: TrafficUsageProps) {
  const { t } = useTranslation();
  const { current, history } = meter;
  const { quota, used, upload, download, end, start } = current;
  const percent = quota ? used / quota * 100 : 0;
  const percentLabel = usagePercent(percent);
  const color = percent >= 100 ? "text-destructive" : percent >= 80 ? "text-amber-700 dark:text-amber-400" : "text-primary";
  const resetDate = detail ? end : end.slice(5).replace("-", "/");

  return (
    <div className="grid min-w-0 gap-2 text-xs tabular-nums">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ArrowLeftRight className="size-3.5 text-muted-foreground" />{t("traffic.title")}
          </span>
          {(detail || quota !== null) && (
            <time dateTime={end} title={t("traffic.reset", { date: end })}
              className="border-l pl-2 text-[11px] leading-3 whitespace-nowrap text-muted-foreground">
              {t("traffic.reset", { date: resetDate })}
            </time>
          )}
        </span>
        {quota !== null
          ? <span className={cn("shrink-0 font-semibold", color)}>{percentLabel}</span>
          : <span className="shrink-0 font-medium">{formatTraffic(used)}</span>}
      </div>
      {quota !== null && <>
        <progress aria-label={t("traffic.title")} aria-valuetext={percentLabel} max={quota} value={Math.min(used, quota)}
          className={cn(
            "h-1 w-full appearance-none overflow-hidden rounded-full bg-border/80 [&::-webkit-progress-bar]:bg-transparent",
            "[&::-webkit-progress-value]:bg-current [&::-moz-progress-bar]:bg-current",
            used > 0 && "[&::-webkit-progress-value]:min-w-0.5 [&::-moz-progress-bar]:min-w-0.5",
            color,
          )} />
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
          <span><strong className="text-xs font-medium text-foreground">{formatTraffic(used)}</strong> / {formatTraffic(quota)}</span>
          <span className={used > quota ? "text-destructive" : ""}>
            {t(used > quota ? "traffic.over" : "traffic.left", { amount: formatTraffic(Math.abs(quota - used)) })}
          </span>
        </div>
      </>}
      {detail && <>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="inline-flex items-center gap-1">
            <ArrowUp className="size-3.5 text-sky-500" />{t("agent.metrics.network.sent")} {formatTraffic(upload)}
          </span>
          <span className="inline-flex items-center gap-1">
            <ArrowDown className="size-3.5 text-emerald-500" />{t("agent.metrics.network.received")} {formatTraffic(download)}
          </span>
          <span className="ml-auto max-w-full break-all text-muted-foreground">
            {start} · {quota === null && t("traffic.unlimited") + " · "}{t("traffic." + current.mode)} · {meter.plan.interfaces.join(", ") || t("traffic.all")}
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
