import { and, eq, inArray, lt, sql } from "drizzle-orm";
import type { RenewalRules } from "../../../shared/renewal";

import { db } from "../config";
import { agents, notificationChannels, notificationSettings, renewalRules, renewalDeliveries } from "../db/schema";

export async function getRenewalRules(userId: number): Promise<RenewalRules | null> {
  const [row] = await db.select().from(renewalRules).where(eq(renewalRules.user_id, userId));
  if (!row) return null;
  const channels = await db.select({ id: notificationChannels.id }).from(notificationChannels)
    .where(eq(notificationChannels.created_by, userId));
  const owned = new Set(channels.map((channel: { id: number }) => channel.id));
  const config: RenewalRules = row.config;
  return { ...config, channels: config.channels.filter(id => owned.has(id)) };
}

export async function saveRenewalRules(userId: number, config: RenewalRules) {
  if (config.channels.length) {
    const owned = await db.select({ id: notificationChannels.id }).from(notificationChannels)
      .where(and(eq(notificationChannels.created_by, userId), inArray(notificationChannels.id, config.channels)));
    if (owned.length !== config.channels.length) return false;
  }
  const now = new Date().toISOString();
  await db.insert(renewalRules).values({ user_id: userId, config, created_at: now, updated_at: now })
    .onConflictDoUpdate({ target: renewalRules.user_id, set: { config, updated_at: now } });
  return true;
}

export interface ReminderCandidate {
  id: number;
  owner: number;
  channel: number;
  name: string;
  renewal: string;
  location: string | null;
  config: string;
}

// 实时读取主机通知的总开关和默认渠道，避免更换通知渠道后仍向原渠道发送。
export async function pendingRenewals(day: string, time: string, retryBefore: string): Promise<ReminderCandidate[]> {
  return db.all(sql`
    WITH candidates AS (
      SELECT a.id, a.name, a.created_by AS owner, a.renewal, COALESCE(a.geo_override, a.geo_auto) AS location,
        r.config, json_extract(a.renewal, '$.due') AS due,
        CASE WHEN json_extract(r.config, '$.inheritChannels') THEN s.channels
          ELSE json_extract(r.config, '$.channels') END AS destinations,
        COALESCE(json_extract(a.renewal, '$.schedule'), r.config) AS schedule
      FROM ${renewalRules} r JOIN ${agents} a ON a.created_by = r.user_id
      JOIN ${notificationSettings} s ON s.id = (
        SELECT id FROM ${notificationSettings}
        WHERE user_id = r.user_id AND target_type = 'global-agent' ORDER BY id LIMIT 1
      )
      WHERE s.enabled = 1 AND json_extract(r.config, '$.enabled') = 1 AND a.renewal IS NOT NULL
        AND json_extract(a.renewal, '$.remind') = 1
    )
    SELECT c.*, n.id AS channel FROM candidates c
    JOIN ${notificationChannels} n ON n.created_by = c.owner AND n.enabled = 1
      AND n.id IN (SELECT value FROM json_each(CASE WHEN json_valid(c.destinations) THEN c.destinations ELSE '[]' END))
    LEFT JOIN ${renewalDeliveries} d ON d.day = ${day} AND d.agent_id = c.id
      AND d.due = c.due AND d.channel_id = n.id
    WHERE c.due IS NOT NULL AND json_extract(c.schedule, '$.time') <= ${time}
      AND (NOT json_extract(c.renewal, '$.auto') OR json_extract(c.schedule, '$.includeAuto'))
      AND ((c.due < ${day} AND json_extract(c.schedule, '$.overdue'))
        OR julianday(c.due) - julianday(${day}) IN (SELECT value FROM json_each(c.schedule, '$.days')))
      AND (d.agent_id IS NULL OR (d.state != 'sent' AND d.attempts < 3 AND d.updated_at <= ${retryBefore}))
    ORDER BY n.id, c.due, c.id LIMIT 100
  `);
}

export interface ReminderItem {
  id: number;
  due: string;
  line: string;
}

// 同一主机、同一到期日、同一天、同一渠道只允许一个 Worker 领取。中断后可重试。
export async function claimRenewals(
  items: ReminderItem[], channel: number, owner: number, day: string, now: string, retryBefore: string
) {
  const ids: { agent_id: number }[] = await db.all(sql`
    INSERT INTO ${renewalDeliveries} (day, agent_id, channel_id, due, state, attempts, created_at, updated_at)
    SELECT ${day}, a.id, ${channel}, json_extract(a.renewal, '$.due'), 'pending', 1, ${now}, ${now}
    FROM json_each(${JSON.stringify(items.map(({ id, due }) => ({ id, due })))}) i
    JOIN ${agents} a ON a.id = json_extract(i.value, '$.id')
    WHERE a.created_by = ${owner} AND json_extract(a.renewal, '$.due') = json_extract(i.value, '$.due')
      AND json_extract(a.renewal, '$.remind') = 1
    ON CONFLICT(day, agent_id, channel_id, due) DO UPDATE SET
      attempts = attempts + 1, state = 'pending', updated_at = excluded.updated_at
    WHERE state != 'sent' AND attempts < 3 AND updated_at <= ${retryBefore}
    RETURNING agent_id
  `);
  return items.filter(item => ids.some(row => row.agent_id === item.id));
}

export async function finishRenewals(items: ReminderItem[], channel: number, day: string, now: string, sent: boolean) {
  await db.update(renewalDeliveries).set({ state: sent ? "sent" : "failed" })
    .where(and(eq(renewalDeliveries.day, day), eq(renewalDeliveries.channel_id, channel),
      eq(renewalDeliveries.updated_at, now),
      sql`${renewalDeliveries.agent_id} IN (SELECT value FROM json_each(${JSON.stringify(items.map(item => item.id))}))`));
}

export async function cleanRenewals(day: string) {
  await db.delete(renewalDeliveries).where(lt(renewalDeliveries.day, day));
}
