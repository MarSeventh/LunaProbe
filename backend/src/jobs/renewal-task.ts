import { billingClock, daysUntil, reminderTemplate, type Renewal } from "../../../shared/renewal";
import {
  claimRenewals, cleanRenewals, finishRenewals, pendingRenewals,
  type ReminderCandidate, type ReminderItem,
} from "../repositories/renewal";
import { getNotificationChannelById, sendNotificationByChannel } from "../services/NotificationService";

function formatReminder(row: ReminderCandidate, day: string): ReminderItem {
  const renewal: Renewal = JSON.parse(row.renewal);
  const location = row.location ? JSON.parse(row.location) : null;
  const due = renewal.due!;
  const days = daysUntil(due, day);
  const en = row.language === "en";
  const relative = en
    ? (days < 0 ? `${-days}d overdue` : days ? `${days}d left` : "Due today")
    : (days < 0 ? `已过期 ${-days} 天` : days ? `剩余 ${days} 天` : "今天到期");
  const values: Record<string, string> = {
    name: row.name,
    region: [location?.country, location?.city].filter(Boolean).join(" · "),
    provider: renewal.provider,
    due,
    remaining: relative,
    price: renewal.amount === null ? "" : renewal.amount + " " + renewal.currency,
    cycle: renewal.months ? renewal.months + (en ? " mo" : " 个月") : "",
    auto: renewal.auto ? (en ? "Auto-renew" : "自动续费") : (en ? "Manual" : "手动续费"),
  };
  const line = row.template && row.template !== reminderTemplate.content
    ? row.template.replace(/\$\{(\w+)\}/g, (_, key) => Object.hasOwn(values, key) ? values[key] || "—" : "—")
    : [
        [values.name, due, relative].join(" · "),
        [values.region, values.provider, [values.price, values.cycle].filter(Boolean).join(" / "), values.auto]
          .filter(Boolean).join(" · "),
      ].join("\n");
  return { id: row.id, due, line: line.slice(0, 900) };
}

export async function checkRenewals(now = Date.now()) {
  const { today, time } = billingClock(now);
  const timestamp = new Date(now).toISOString();
  const retryBefore = new Date(now - 300000).toISOString();
  if (time === "00:00") await cleanRenewals(today);
  const rows = await pendingRenewals(today, time, retryBefore);
  const groups = new Map<string, ReminderCandidate[]>();
  for (const row of rows) {
    const key = row.channel + ":" + row.language;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }

  // 限制每轮子请求；尚未领取的消息在下一轮继续发送。
  let budget = 8;
  for (const group of groups.values()) {
    const id = group[0].channel;
    if (!budget) break;
    const owner = group[0].owner;
    const channel = await getNotificationChannelById(id, owner);
    if (!channel?.enabled) continue;
    const items = group.map(row => formatReminder(row, today));
    while (items.length && budget > 0) {
      const batch: ReminderItem[] = [];
      let bytes = 0;
      while (items.length) {
        const length = new TextEncoder().encode(items[0].line).length + 2;
        if (bytes + length > 3400 && batch.length) break;
        bytes += length;
        batch.push(items.shift()!);
      }
      budget--;
      const claimed = await claimRenewals(batch, id, owner, today, timestamp, retryBefore);
      if (!claimed.length) continue;
      const subject = group[0].subject || reminderTemplate.subject;
      const title = subject === reminderTemplate.subject && group[0].language === "en" ? "Host renewal reminder" : subject;
      const content = claimed.map(item => item.line).join("\n\n");
      const body = channel.type === "resend"
        ? content.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
        : content;
      const result = await sendNotificationByChannel(channel, title, body);
      await finishRenewals(claimed, id, today, timestamp, result.success);
    }
  }
}
