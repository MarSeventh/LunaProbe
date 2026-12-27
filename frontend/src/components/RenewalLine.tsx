import { CalendarClock, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { billingClock, daysUntil, type Renewal } from "@/lib/renewal";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui";

function urgency(days: number) {
  if (days <= 0) return "text-destructive";
  if (days <= 3) return "text-orange-600 dark:text-orange-400";
  if (days <= 7) return "text-amber-600 dark:text-amber-400";
  if (days <= 30) return "text-primary";
  return "text-muted-foreground";
}

interface RenewalLineProps {
  info: Renewal;
  compact?: boolean;
}

export default function RenewalLine({ info, compact }: RenewalLineProps) {
  const { t } = useTranslation();
  const { due, amount, currency, months, provider, auto } = info;
  const days = due ? daysUntil(due, billingClock().today) : null;
  const price = amount === null ? "" : amount + " " + currency;
  const cycle = months ? t("renewal.months", { count: months }) : "";
  const rate = [price, cycle].filter(Boolean).join(" / ");
  const details = [provider, rate, t(auto ? "renewal.auto" : "renewal.manual")].filter(Boolean).join(" · ");
  const label = compact ? provider || rate : rate || provider;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div tabIndex={0} className={cn("flex min-w-0 items-center gap-1.5 whitespace-nowrap text-muted-foreground tabular-nums",
          compact ? "text-[11px]" : "text-xs")}>
          <CalendarClock className="size-3.5 shrink-0" />
          {compact && label && <span className="truncate font-medium text-foreground">{label}</span>}
          {compact && label && due && <span aria-hidden="true" className="text-muted-foreground/60">·</span>}
          {due && <time dateTime={due}>{compact && days !== 0 ? t("renewal.dueOn", { date: due }) : due}</time>}
          {auto && <RefreshCw aria-label={t("renewal.auto")} className="size-3 shrink-0" />}
          {!compact && <span className="truncate">{label}</span>}
          {!due && !label && auto && <span>{t("renewal.auto")}</span>}
          {days !== null && <span className={"ml-auto shrink-0 font-medium " + urgency(days)}>
            {days === 0 ? t("renewal.today") : t(days < 0 ? "renewal.late" : "renewal.left", { count: Math.abs(days) })}
          </span>}
        </div>
      </TooltipTrigger>
      <TooltipContent>{details}</TooltipContent>
    </Tooltip>
  );
}
