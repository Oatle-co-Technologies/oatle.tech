export function mailRoute(query: Record<string, string | string[] | undefined>) {
  const positive = (value: string | string[] | undefined) => typeof value === "string" && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null;
  const view: "inbox" | "unread" | "sent" = query.view === "sent" ? "sent" : query.view === "unread" ? "unread" : "inbox";
  const mailbox = typeof query.mailbox === "string" && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(query.mailbox) ? query.mailbox : "primary";
  return { mailbox, search: typeof query.q === "string" ? query.q.slice(0, 200).replace(/[\r\n]/g, " ").trim() : "", view, before: positive(query.before), validity: positive(query.uid_validity) };
}
