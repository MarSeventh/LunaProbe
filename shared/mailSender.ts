interface SenderConfig {
  from: string;
  fromName?: string;
}

export function parseSender(config: SenderConfig) {
  const raw = typeof config?.from === "string" ? config.from : "";
  const legacy = raw.match(/^\s*([^<>]*)<([^<>]+)>\s*$/);
  const from = (legacy?.[2] ?? raw).trim();
  const legacyName = legacy?.[1].trim().replace(/^"(.*)"$/, "$1") ?? "";
  const name = config?.fromName ?? "";
  const fromName = typeof name === "string" && name.trim() ? name.trim() : legacyName;
  const validName = typeof name === "string" && fromName.length <= 64 &&
    !/[\p{Cc}<>"\\]/u.test(name + fromName);
  const validAddress = !/\p{Cc}/u.test(raw) &&
    /^[^\s@<>,;:"\\]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(from);
  return { from, fromName, validName, validAddress };
}

export function formatSender(config: SenderConfig): string | null {
  const { from, fromName, validName, validAddress } = parseSender(config);
  if (!validName || !validAddress) return null;
  const name = fromName || "LunaProbe";
  const displayName = /[(),:;@.[\]]/.test(name) ? '"' + name + '"' : name;
  return displayName + " <" + from + ">";
}
