"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { emptyEmailDraft, parseEmailDraft, emailDraftKey, type EmailDraft } from "@/lib/email-drafts";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import "./inbox.css";

type MailSummary = { uid: number; subject: string; sender: string; to: string; date: string; unread: boolean };
type Inbox = { address: string; total: number; unread: number; uid_validity: number; messages: MailSummary[]; next_before: number | null };
type Message = MailSummary & { to: string; reply_to: string; body: string; html_body?: string | null; truncated: boolean; attachments: string[] };

async function read<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { cache: "no-store", signal });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Your inbox could not be loaded.");
  return data;
}

type View = "inbox" | "unread" | "sent";
type Mailbox = { id: string; address: string; label: string };
type ScreenProps = { mailboxId: string; initialSearch: string; initialView: View; initialBefore: number | null; messageUid?: number; validity?: number };

export default function MailScreen(props: ScreenProps) {
  const { staff } = useAuth();
  return staff ? <AssignedInboxes key={staff.id} {...props} staffId={staff.id} /> : null;
}

function AssignedInboxes(props: ScreenProps & { staffId: number }) {
  const [mailboxes, setMailboxes] = useState<Mailbox[] | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    read<{ mailboxes: Mailbox[] }>("/api/backend/mail/mailboxes", controller.signal)
      .then(result => { if (!controller.signal.aborted) setMailboxes(result.mailboxes); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [retry]);
  if (error) return <main className="mail-workspace"><p role="alert">{error}</p><button type="button" className="dashboard-button" onClick={() => { setError(""); setRetry(value => value + 1); }}>Try again</button></main>;
  if (!mailboxes) return <main className="mail-workspace"><p role="status">Loading your email accounts…</p></main>;
  const selected = mailboxes.find(box => box.id === props.mailboxId);
  if (!selected) return <main className="mail-workspace"><p role="alert">This mailbox is not available to your account.</p><Link href="/dashboard/inbox">Return to your inbox</Link></main>;
  return <InboxContent key={`${props.staffId}-${props.mailboxId}-${props.messageUid ?? "list"}-${props.initialView}-${props.initialBefore}-${props.initialSearch}`} {...props} address={selected.address} mailboxes={mailboxes} />;
}

function InboxContent({ initialView: view, initialBefore: before, initialSearch: search, messageUid, validity, address, staffId, mailboxId, mailboxes }: ScreenProps & { address: string; staffId: number; mailboxes: Mailbox[] }) {
  const router = useRouter();
  const mailboxQuery = `&mailbox=${encodeURIComponent(mailboxId)}`;
  const searchQuery = search ? `&q=${encodeURIComponent(search)}` : "";
  const [searchInput, setSearchInput] = useState(search);
  const [thread, setThread] = useState<(MailSummary & { view: View; uid_validity: number })[]>([]);
  const [threadError, setThreadError] = useState("");
  const [draftSaved, setDraftSaved] = useState("");
  const listUrl = `/dashboard/inbox?view=${view}${mailboxQuery}${before ? `&before=${before}` : ""}${searchQuery}`;
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [messageLoading, setMessageLoading] = useState(Boolean(messageUid));
  const [error, setError] = useState("");
  const [readStatusError, setReadStatusError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [composing, setComposing] = useState(false);
  const [showDrafts, setShowDrafts] = useState(false);
  const [draft, setDraft] = useState<EmailDraft>(() => {
    if (typeof window === "undefined") return emptyEmailDraft();
    try { return parseEmailDraft(window.localStorage.getItem(emailDraftKey(staffId, mailboxId))); }
    catch { return emptyEmailDraft(); }
  });
  const [attachments, setAttachments] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sentNotice, setSentNotice] = useState("");

  useEffect(() => {
    if (messageUid) return;
    const controller = new AbortController();
    read<Inbox>(`/api/backend/mail/inbox?view=${view}${mailboxQuery}${before ? `&before=${before}` : ""}${searchQuery}`, controller.signal)
      .then(setInbox).catch(err => { if (!controller.signal.aborted) { setInbox(null); setError(err.message); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [before, revision, view, messageUid, searchQuery, mailboxQuery]);

  useEffect(() => {
    if (!messageUid || !validity) return;
    const controller = new AbortController();
    read<Message>(`/api/backend/mail/inbox/${messageUid}?uid_validity=${validity}${mailboxQuery}&view=${view}`, controller.signal)
      .then(async data => {
        if (controller.signal.aborted) return;
        setMessage(data);
        try {
          const response = await fetch(`/api/backend/mail/inbox/${messageUid}/read?uid_validity=${validity}${mailboxQuery}&view=${view}`, { method: "POST", signal: controller.signal });
          if (!response.ok) throw new Error("Email opened, but its read status could not be updated. Reopen it to try again.");
        } catch (err) { if (!controller.signal.aborted) setReadStatusError(err instanceof Error ? err.message : "Read status could not be updated."); }
      }).catch(err => { if (!controller.signal.aborted) setMessageError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setMessageLoading(false); });
    return () => controller.abort();
  }, [messageUid, validity, view, mailboxQuery]);

  useEffect(() => {
    if (!messageUid || !validity) return;
    const controller = new AbortController();
    read<{ messages: (MailSummary & { view: View; uid_validity: number })[] }>(`/api/backend/mail/inbox/${messageUid}/conversation?uid_validity=${validity}${mailboxQuery}&view=${view}`, controller.signal)
      .then(result => { if (!controller.signal.aborted) setThread(result.messages); })
      .catch(() => { if (!controller.signal.aborted) setThreadError("Conversation history could not be loaded. The selected email is still available."); });
    return () => controller.abort();
  }, [messageUid, validity, view, mailboxQuery]);

  function updateDraft(next: EmailDraft) {
    setDraft(next);
    try {
      window.localStorage.setItem(emailDraftKey(staffId, mailboxId), JSON.stringify(next));
      setDraftSaved("Draft saved on this device.");
    } catch { setDraftSaved("Draft could not be saved on this device. Keep this page open until you send it."); }
  }

  function clearDraft() {
    setDraft(emptyEmailDraft());
    setAttachments([]); setAttachmentError("");
    try { window.localStorage.removeItem(emailDraftKey(staffId, mailboxId)); setDraftSaved(""); }
    catch { setDraftSaved("Unable to remove the saved draft on this device."); }
  }

  function loadPage(nextBefore: number | null) {
    if (nextBefore !== before) {
      router.push(`/dashboard/inbox?view=${view}${mailboxQuery}${nextBefore ? `&before=${nextBefore}` : ""}${searchQuery}`);
      return;
    }
    setLoading(true); setError(""); setRevision(r => r + 1);
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setSending(true); setSendError(""); setSentNotice("");
    try {
      const form = new FormData();
      form.append("payload", JSON.stringify(draft));
      attachments.forEach(file => form.append("attachments", file));
      const response = await fetch(attachments.length ? `/api/backend/mail/send-with-attachments?mailbox=${encodeURIComponent(mailboxId)}` : `/api/backend/mail/send?mailbox=${encodeURIComponent(mailboxId)}`, attachments.length
        ? { method: "POST", body: form }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : "Email could not be sent.");
      setSentNotice(result.sent_copy_saved ? "Email sent. A copy is saved in your Sent folder." : "Email sent. A copy could not be saved in your Sent folder.");
      clearDraft(); setComposing(false);
    } catch (err) { setSendError(err instanceof Error ? err.message : "Delivery could not be confirmed. Check Purelymail before sending again."); }
    finally { setSending(false); }
  }

  function compose(reply?: Message) {
    if (reply) {
      if ((attachments.length || draft.recipient || draft.subject || draft.body) && !window.confirm("Replace the saved draft with a new reply?")) return;
      setAttachments([]); setAttachmentError("");
      updateDraft({ recipient: reply.reply_to, subject: reply.subject.toLowerCase().startsWith("re:") ? reply.subject : `Re: ${reply.subject}`, body: "", reply: { uid: messageUid!, uid_validity: validity!, view } });
    }

    setSendError(""); setSentNotice(""); setShowDrafts(false); setComposing(true);
  }

  function addAttachments(files: FileList | null) {
    const next = [...attachments, ...Array.from(files || [])];
    if (next.length > 10) { setAttachmentError("Attach up to 10 files per email."); return; }
    if (next.reduce((sum, file) => sum + file.size, 0) > 3 * 1024 * 1024) { setAttachmentError("Attachments must total 3 MB or less."); return; }
    setAttachments(next); setAttachmentError("");
  }

  const mailboxSelector = <div className="mail-account-switcher">
    <label htmlFor="mail-account">Email account</label>
    <select id="mail-account" value={mailboxId} disabled={sending} onChange={event => {
      if (attachments.length && !window.confirm("Switch email accounts? Your text draft is saved; reattach files when you return.")) return;
      router.push(`/dashboard/inbox?mailbox=${encodeURIComponent(event.target.value)}`);
    }}>
      {mailboxes.map(box => <option key={box.id} value={box.id}>{box.label === box.address ? box.address : `${box.label} · ${box.address}`}</option>)}
    </select>
  </div>;

  const hasDraft = Boolean(draft.recipient || draft.subject || draft.body);
  const mailActions = <nav className="mail-actions" aria-label="Email actions">
    <button type="button" className="dashboard-button dashboard-button-primary" disabled={sending} onClick={() => compose()}>Compose</button>
    <button type="button" className="dashboard-button" disabled={sending} aria-expanded={showDrafts} aria-controls="mail-saved-drafts" onClick={() => { setShowDrafts(open => !open); setComposing(false); }}>Drafts ({hasDraft ? 1 : 0})</button>
  </nav>;
  const savedDrafts = showDrafts && <section id="mail-saved-drafts" className="dashboard-panel mail-saved-drafts" aria-label="Saved drafts">
    <h2>Drafts</h2>
    <p className="dashboard-subtitle">Drafts for {address} are saved on this device.</p>
    {hasDraft ? <>
      <h3>{draft.subject || "(No subject)"}</h3>
      <p>To: {draft.recipient || "No recipient yet"}</p>
      <p className="mail-draft-preview">{draft.body.slice(0, 160)}</p>
      <button type="button" className="dashboard-button" onClick={() => compose()}>Open draft</button>{" "}
      <button type="button" className="dashboard-button" onClick={() => { if (window.confirm("Discard this saved draft?")) clearDraft(); }}>Discard draft</button>
    </> : <p>No saved draft for this email account.</p>}
  </section>;

  const composeForm = composing && <form className="dashboard-panel mail-compose" onSubmit={send}>
      <h2>New email</h2><p className="dashboard-subtitle">Emails use the branding of the selected email account.</p><p className="dashboard-subtitle">From: {inbox?.address || address}</p>
      <label>To<input type="email" required autoComplete="email" value={draft.recipient} disabled={sending} onChange={e => updateDraft({ ...draft, recipient: e.target.value })}/></label>
      <label>Subject<input required maxLength={200} value={draft.subject} disabled={sending} onChange={e => updateDraft({ ...draft, subject: e.target.value })}/></label>
      <label>Message<textarea required maxLength={100000} rows={8} value={draft.body} disabled={sending} onChange={e => updateDraft({ ...draft, body: e.target.value })}/></label>
      <fieldset className="mail-attachments" disabled={sending}>
        <legend>Attachments</legend>
        <label htmlFor="mail-attachment-input">Add files<input id="mail-attachment-input" type="file" multiple onChange={event => { addAttachments(event.target.files); event.target.value = ""; }} /></label>
        <p className="dashboard-subtitle">Up to 10 files, 3 MB total. Files aren’t saved with drafts; reattach them after leaving or reloading this page.</p>
        {attachmentError && <p role="alert">{attachmentError}</p>}
        {!!attachments.length && <ul>{attachments.map((file, index) => <li key={`${file.name}-${file.lastModified}-${index}`}><span>{file.name} · {file.size < 1024 * 1024 ? `${Math.ceil(file.size / 1024)} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`}</span><button type="button" className="dashboard-button" aria-label={`Remove attachment ${file.name}`} onClick={() => { setAttachments(current => current.filter((_, position) => position !== index)); setAttachmentError(""); }}>Remove</button></li>)}</ul>}
      </fieldset>
      <p role="status" className="dashboard-subtitle">{draftSaved || "Drafts are saved automatically on this device as you type."}</p>
      {sendError && <p role="alert">{sendError}</p>}
      <button type="submit" className="dashboard-button dashboard-button-primary" disabled={sending}>{sending ? "Sending…" : "Send email"}</button>{" "}
      <button type="button" className="dashboard-button" disabled={sending} onClick={() => setComposing(false)}>Close draft</button>{" "}<button type="button" className="dashboard-button" disabled={sending} onClick={() => { if (window.confirm("Discard this saved draft?")) { clearDraft(); setComposing(false); } }}>Discard draft</button>
    </form>;

  if (messageUid) return <main className="mail-workspace mail-message-page">
    {mailboxSelector}
    {mailActions}
    {savedDrafts}
    <Link className="dashboard-link" href={listUrl}>← Back to {view === "sent" ? "Sent" : view === "unread" ? "Unread" : "Inbox"}</Link>
    {sentNotice && <p role="status">{sentNotice}</p>}
    {composeForm}
    {!validity ? <p role="alert">Open this email from your message list.</p> : messageLoading ? <p role="status">Opening email…</p> : messageError ? <p role="alert">{messageError}</p> : message && <article className="dashboard-panel mail-detail" aria-label="Email message">
      <h1>{message.subject}</h1><p className="dashboard-subtitle">From: {message.sender}<br/>To: {message.to}<br/>{message.date}</p>
      {view !== "sent" && <button type="button" className="dashboard-button" disabled={sending} onClick={() => compose(message)}>Reply</button>}
      {readStatusError && <p role="alert">{readStatusError}</p>}
      {threadError && <p className="dashboard-subtitle">{threadError}</p>}
      {thread.length > 1 && <details className="mail-conversation"><summary>Conversation · {thread.length} emails</summary><ol>{thread.map(item => <li key={`${item.view}-${item.uid}`}><Link href={`/dashboard/inbox/${item.uid}?view=${item.view}${mailboxQuery}&uid_validity=${item.uid_validity}`} aria-current={item.uid === messageUid && (item.view === view || (item.view === "inbox" && view === "unread")) ? "page" : undefined}>{item.subject}</Link><span>{item.sender} · {item.date}</span></li>)}</ol></details>}
      <EmailBody message={message} />
      {message.truncated && <p className="dashboard-subtitle">This large message is partially displayed.</p>}
      {!!message.attachments.length && <p className="dashboard-subtitle">Attachments: {message.attachments.join(", ")} (view in Purelymail)</p>}
    </article>}
  </main>;

  return <main className="mail-workspace">
    <Link className="dashboard-link" href="/dashboard">← Back to Dashboard</Link>
    <header className="dashboard-header"><div><p className="dashboard-eyebrow">OATLE TECHNOLOGIES</p><h1>Inbox</h1><p className="dashboard-subtitle">{inbox?.address || address}</p></div>
      <button className="dashboard-button" type="button" disabled={loading} onClick={() => loadPage(null)}>Refresh</button></header>
    {mailboxSelector}
    {mailActions}
    {savedDrafts}
    {error && <p className="dashboard-form-error" role="alert">{error}</p>}
    <nav className="mail-views" aria-label="Email views">{(["inbox", "unread", "sent"] as const).map(option => <Link key={option} href={`/dashboard/inbox?view=${option}${mailboxQuery}${searchQuery}`} aria-current={view === option ? "page" : undefined}>{option === "inbox" ? "Inbox" : option === "unread" ? "Unread" : "Sent"}</Link>)}</nav>
    <form className="mail-search" role="search" onSubmit={event => { event.preventDefault(); router.push(`/dashboard/inbox?view=${view}${mailboxQuery}${searchInput.trim() ? `&q=${encodeURIComponent(searchInput.trim())}` : ""}`); }}>
      <label htmlFor="mail-search-input">Search emails</label><div><input id="mail-search-input" type="search" maxLength={200} value={searchInput} placeholder="Sender, subject, or message text" onChange={event => setSearchInput(event.target.value)} /><button type="submit" className="dashboard-button">Search</button>{search && <Link className="dashboard-link" href={`/dashboard/inbox?view=${view}${mailboxQuery}`}>Clear search</Link>}</div>
    </form>
    {sentNotice && <p role="status">{sentNotice}</p>}
    {inbox && !loading && <>
      <p className="dashboard-subtitle">{view === "sent" ? `${inbox.total} sent messages` : `${inbox.total} inbox messages · ${inbox.unread} unread`}</p>
    </>}
    {composeForm}
    {loading ? <p role="status">Loading your inbox…</p> : inbox && <div className="mail-list-page">
      <section className="dashboard-panel mail-list" aria-label="Inbox messages">
        {!inbox.messages.length && <p className="dashboard-empty">{view === "sent" ? "No sent messages." : view === "unread" ? "No unread messages." : "No messages in your inbox."}</p>}
        {inbox.messages.map(item => <Link className="mail-row" key={item.uid} href={`/dashboard/inbox/${item.uid}?view=${view}${mailboxQuery}&uid_validity=${inbox.uid_validity}${before ? `&before=${before}` : ""}${searchQuery}`} prefetch={false}>
          <span className="mail-sender">{view === "sent" ? `To: ${item.to}` : item.sender}</span><span className="mail-subject">{item.unread && <span aria-label="Unread">● </span>}{item.subject}</span><span className="mail-date">{item.date}</span>
        </Link>)}
        <div className="mail-pagination">{before && <button type="button" className="dashboard-button" onClick={() => loadPage(null)}>Newest messages</button>}{inbox.next_before && <button type="button" className="dashboard-button" onClick={() => loadPage(inbox.next_before)}>Older messages</button>}</div>
      </section>
    </div>}
  </main>;
}


function EmailBody({ message }: { message: Message }) {
  const [height, setHeight] = useState(600);
  if (!message.html_body) return <div className="mail-body">{message.body || "This message has no readable text."}</div>;
  const policy = `default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src https: http: data:; base-uri 'none'; form-action 'none'`;
  const document = `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><style>body{margin:0;padding:16px;font-family:Arial,sans-serif;color:#282822;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}pre{white-space:pre-wrap}</style></head><body>${message.html_body}</body></html>`;
  return <div className="mail-body">
    <iframe title="Formatted email" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={document} style={{ width: "100%", height, border: 0, marginTop: 12 }} onLoad={event => {
      const frame = event.currentTarget;
      const resize = () => setHeight(Math.max(200, frame.contentDocument?.documentElement.scrollHeight ?? 600));
      resize();
      frame.contentDocument?.querySelectorAll("img").forEach(img => { img.addEventListener("load", resize, { once: true }); img.addEventListener("error", resize, { once: true }); });
    }} />
  </div>;
}
