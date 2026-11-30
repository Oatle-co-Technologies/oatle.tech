"""Purelymail access; credentials and staff assignments stay on the server."""
from contextlib import contextmanager
from email import policy
from email.parser import BytesParser
from email.utils import parseaddr, formatdate, make_msgid, formataddr
from email.message import EmailMessage
from html.parser import HTMLParser
import imaplib
import json
import os
import ssl
import re
import smtplib
import time

from fastapi import HTTPException
from backend.services.email_service import render_branded_email, MAIL_BRANDS
from backend.services.email_html import sanitize_email_html, embed_email_images


def assigned_mailboxes(staff):
    """Only server-assigned mailboxes for the authenticated staff member."""
    try:
        settings = json.loads(os.getenv("PURELYMAIL_MAILBOXES_JSON", "{}"))
        assigned = settings.get(str(staff.id))
        if assigned is None:
            raise HTTPException(409, "Your inbox has not been connected yet.")
        # Preserve existing one-mailbox assignments and their URLs.
        boxes = [{**assigned, "id": "primary"}] if isinstance(assigned, dict) else assigned
        if not isinstance(boxes, list) or not boxes:
            raise ValueError("Invalid mailbox assignment")
        additional = json.loads(os.getenv("PURELYMAIL_ADDITIONAL_MAILBOXES_JSON", "{}"))
        extra = additional.get(str(staff.id), [])
        if not isinstance(extra, list):
            raise ValueError("Invalid additional mailbox assignment")
        boxes = boxes + extra
        seen = set()
        for box in boxes:
            identifier, address = box["id"], box["address"]
            if not isinstance(identifier, str) or not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,63}", identifier) or identifier in seen:
                raise ValueError("Invalid mailbox identifier")
            seen.add(identifier)
            if not isinstance(address, str) or "@" not in address or parseaddr(address)[1] != address or "\n" in address or "\r" in address:
                raise ValueError("Invalid mailbox address")
            if not isinstance(box["password_env"], str) or not box["password_env"]:
                raise ValueError("Invalid mailbox credential reference")
            if not isinstance(box.get("label", address), str):
                raise ValueError("Invalid mailbox label")
            if "brand" in box and box["brand"] not in MAIL_BRANDS:
                raise ValueError("Invalid mailbox brand")
        if "primary" not in seen:
            raise ValueError("Default mailbox is missing")
        return boxes
    except (ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(503, "Your inbox connection needs administrator setup.") from None


def mailbox_brand(box):
    # Branding comes from trusted server assignments, never the compose form.
    return box.get("brand", "oatle-kids" if box["address"].rsplit("@", 1)[-1].lower() == "oatlekids.co.za" else "oatle-technologies")


def mailbox_choices(staff):
    return [{"id": box["id"], "address": box["address"], "label": box.get("label", MAIL_BRANDS[mailbox_brand(box)]["name"])}
            for box in assigned_mailboxes(staff)]


def mailbox_for(staff, mailbox_id="primary"):
    box = next((box for box in assigned_mailboxes(staff) if box["id"] == mailbox_id), None)
    if box is None:
        raise HTTPException(404, "This mailbox is not available to your account.")
    password = os.getenv(box["password_env"], "")
    if not password:
        raise HTTPException(503, "Your inbox connection needs administrator setup.")
    result = {"address": box["address"], "password": password}
    if mailbox_brand(box) != "oatle-technologies":
        result["brand"] = mailbox_brand(box)
    return result


@contextmanager
def connect(box, folder="INBOX", readonly=True):
    client = None
    try:
        client = imaplib.IMAP4_SSL("imap.purelymail.com", 993, ssl_context=ssl.create_default_context(), timeout=10)
        try:
            client.login(box["address"], box["password"])
        except imaplib.IMAP4.error:
            raise HTTPException(502, "Purelymail did not accept this mailbox login. Check its saved app password and IMAP permission.") from None
        result, _ = client.select(folder, readonly=readonly)
        if result != "OK":
            raise imaplib.IMAP4.error("Cannot open inbox")
        yield client
    except (imaplib.IMAP4.error, OSError, EOFError):
        raise HTTPException(502, "Purelymail could not be reached. Please try again.") from None
    finally:
        if client is not None:
            try:
                client.logout()
            except (imaplib.IMAP4.error, OSError, EOFError):
                pass


def validity(client):
    _, values = client.response("UIDVALIDITY")
    if not values or not values[0]:
        raise HTTPException(502, "Purelymail did not return an inbox identifier.")
    return int(values[0])


def raw_message(client, uid, fields):
    status, data = client.uid("fetch", str(uid), fields)
    if status != "OK":
        raise HTTPException(502, "The message could not be loaded.")
    for item in data or []:
        if isinstance(item, tuple) and isinstance(item[1], bytes):
            return item[0], item[1]
    raise HTTPException(404, "This message is no longer in your inbox.")


def headers(message):
    return {"subject": str(message.get("Subject", "(No subject)")),
            "sender": str(message.get("From", "")), "to": str(message.get("To", "")),
            "reply_to": parseaddr(str(message.get("Reply-To", message.get("From", ""))))[1],
            "date": str(message.get("Date", ""))}


def inbox(box, before=None, view="inbox", search=""):
    folder = "Sent" if view == "sent" else "INBOX"
    with connect(box, folder) as client:
        uid_validity = validity(client)
        count_status, count_data = client.status(folder, "(MESSAGES UNSEEN)")
        if count_status != "OK" or not count_data or not count_data[0]:
            raise HTTPException(502, "Your inbox counts could not be loaded.")
        total_match = re.search(rb"MESSAGES (\d+)", count_data[0])
        unread_match = re.search(rb"UNSEEN (\d+)", count_data[0])
        if not total_match or not unread_match:
            raise HTTPException(502, "Your inbox counts could not be loaded.")
        counts = {"total": int(total_match[1]), "unread": int(unread_match[1])}
        if before == 1:
            return {"address": box["address"], "uid_validity": uid_validity, "messages": [], "next_before": None, **counts}
        criteria = "UNSEEN" if view == "unread" else "ALL"
        if before is not None:
            criteria = f"{criteria} UID 1:{before - 1}"
        if search:
            client.literal = search.encode("utf-8")
            status, values = client.uid("search", "CHARSET", "UTF-8", criteria + " TEXT")
        else:
            status, values = client.uid("search", None, criteria)
        if status != "OK":
            raise HTTPException(502, "Your inbox could not be loaded.")
        uids = sorted((int(value) for value in (values[0] or b"").split()), reverse=True)
        messages = []
        for uid in uids[:20]:
            try:
                meta, raw = raw_message(client, uid, "(FLAGS BODY.PEEK[HEADER.FIELDS (SUBJECT FROM TO REPLY-TO DATE)])")
            except HTTPException as error:
                if error.status_code == 404:
                    continue
                raise
            message = BytesParser(policy=policy.default).parsebytes(raw)
            messages.append({"uid": uid, "unread": b"\\Seen" not in meta, **headers(message)})
        return {"address": box["address"], "uid_validity": uid_validity, "messages": messages,
                "next_before": uids[19] if len(uids) > 20 else None, "matched": len(uids), **counts}


class PlainHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.text = []
        self.blocked = 0

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style"}:
            self.blocked += 1
        elif tag in {"br", "p", "div", "li"} and not self.blocked:
            self.text.append("\n")

    def handle_endtag(self, tag):
        if tag in {"script", "style"} and self.blocked:
            self.blocked -= 1

    def handle_data(self, data):
        if not self.blocked:
            self.text.append(data)


def read_message(box, uid, uid_validity, view="inbox"):
    with connect(box, "Sent" if view == "sent" else "INBOX") as client:
        if validity(client) != uid_validity:
            raise HTTPException(409, "Your inbox changed. Refresh it before opening this message.")
        _, raw = raw_message(client, uid, "(BODY.PEEK[]<0.2097152>)")
        message = BytesParser(policy=policy.default).parsebytes(raw)
        part = message.get_body(preferencelist=("plain", "html"))
        try:
            body = part.get_content() if part else ""
        except (LookupError, UnicodeError):
            body = (part.get_payload(decode=True) or b"").decode("utf-8", errors="replace") if part else ""
        if part and part.get_content_type() == "text/html":
            parser = PlainHTML()
            parser.feed(body)
            body = "".join(parser.text)
        html_part = message.get_body(preferencelist=("html",))
        formatted = None
        if html_part:
            try:
                formatted = sanitize_email_html(embed_email_images(html_part.get_content(), message))
            except (LookupError, UnicodeError):
                formatted = sanitize_email_html(embed_email_images((html_part.get_payload(decode=True) or b"").decode("utf-8", errors="replace"), message))
        return {"uid": uid, **headers(message), "body": body, "html_body": formatted,
                "truncated": len(raw) >= 2097152,
                "attachments": [str(p.get_filename() or "Attachment") for p in message.iter_attachments()]}


def send_message(box, recipient, subject, body, reply=None, attachments=None):
    brand = mailbox_brand(box)
    sender_name = MAIL_BRANDS[brand]["name"]
    message = EmailMessage()
    message["From"] = formataddr((sender_name, box["address"]))
    message["Reply-To"] = formataddr((sender_name, box["address"]))
    message["To"] = recipient
    message["Subject"] = subject
    message["Date"] = formatdate(localtime=False)
    message["Message-ID"] = make_msgid(domain=box["address"].split("@")[-1])
    if reply:
        with connect(box, "Sent" if reply["view"] == "sent" else "INBOX") as client:
            if validity(client) != reply["uid_validity"]:
                raise HTTPException(409, "The original email changed. Reopen it before replying.")
            _, raw = raw_message(client, reply["uid"], "(BODY.PEEK[HEADER.FIELDS (MESSAGE-ID REFERENCES IN-REPLY-TO)])")
            original = BytesParser(policy=policy.default).parsebytes(raw)
            ids = re.findall(r"<[^<>\s]+>", str(original.get("Message-ID", "")))
            if ids:
                message["In-Reply-To"] = ids[0]
                references = re.findall(r"<[^<>\s]+>", str(original.get("References", original.get("In-Reply-To", ""))))
                message["References"] = " ".join(dict.fromkeys((references + ids)[:30]))
    message.set_content(body)
    message.add_alternative(render_branded_email("there", subject, body, reply_email=box["address"], brand=brand), subtype="html")
    for attachment in attachments or []:
        maintype, subtype = attachment["content_type"].split("/", 1)
        message.add_attachment(attachment["data"], maintype=maintype, subtype=subtype, filename=attachment["filename"])
    try:
        with smtplib.SMTP_SSL("smtp.purelymail.com", 465,
                              context=ssl.create_default_context(), timeout=15) as client:
            client.login(box["address"], box["password"])
            client.send_message(message, from_addr=box["address"], to_addrs=[recipient])
    except smtplib.SMTPAuthenticationError:
        raise HTTPException(502, "Purelymail did not accept your mailbox login.") from None
    except smtplib.SMTPRecipientsRefused:
        raise HTTPException(422, "Purelymail did not accept the recipient address.") from None
    except (smtplib.SMTPException, OSError):
        raise HTTPException(502, "Delivery could not be confirmed. Check Purelymail before sending again.") from None
    # Delivery already succeeded. Never report an archive failure as a send failure.
    saved = False
    try:
        with connect(box) as client:
            status, _ = client.append("Sent", "\\Seen", imaplib.Time2Internaldate(time.time()), message.as_bytes(policy=policy.SMTP))
            saved = status == "OK"
    except HTTPException:
        pass
    return {"sent": True, "sent_copy_saved": saved}


def mark_message_read(box, uid, uid_validity, view="inbox"):
    with connect(box, "Sent" if view == "sent" else "INBOX", readonly=False) as client:
        if validity(client) != uid_validity:
            raise HTTPException(409, "Your inbox changed. Refresh it before opening this message.")
        # Verify existence before changing flags; some servers accept missing UIDs silently.
        raw_message(client, uid, "(BODY.PEEK[HEADER.FIELDS (MESSAGE-ID)])")
        status, _ = client.uid("store", str(uid), "+FLAGS.SILENT", "(\\Seen)")
        if status != "OK":
            raise HTTPException(502, "This email could not be marked as read. Please try again.")
        return {"uid": uid, "unread": False}


def conversation(box, uid, uid_validity, view="inbox"):
    fields = "(FLAGS BODY.PEEK[HEADER.FIELDS (SUBJECT FROM TO DATE MESSAGE-ID REFERENCES IN-REPLY-TO)])"
    with connect(box, "Sent" if view == "sent" else "INBOX") as client:
        if validity(client) != uid_validity:
            raise HTTPException(409, "Your mailbox changed. Reopen the email.")
        _, raw = raw_message(client, uid, fields)
        original = BytesParser(policy=policy.default).parsebytes(raw)
        ancestors = re.findall(r"<[^<>\s]+>", str(original.get("References", original.get("In-Reply-To", ""))))
        ids = re.findall(r"<[^<>\s]+>", str(original.get("Message-ID", "")))
        root = (ancestors or ids or [None])[0]
        if not root:
            return {"messages": []}
        if len(root) > 500 or not root.isascii():
            return {"messages": []}
        quoted = '"' + root.replace('\\', '\\\\').replace('"', '\\"') + '"'
        items = []
        for folder, folder_view in (("INBOX", "inbox"), ("Sent", "sent")):
            status, _ = client.select(folder, readonly=True)
            if status != "OK":
                continue
            folder_validity = validity(client)
            status, values = client.uid("search", None, f"OR HEADER Message-ID {quoted} OR HEADER References {quoted} HEADER In-Reply-To {quoted}")
            if status != "OK":
                continue
            for identifier in (values[0] or b"").split()[-20:]:
                try:
                    _, raw = raw_message(client, int(identifier), fields)
                except HTTPException as error:
                    if error.status_code == 404:
                        continue
                    raise
                email = BytesParser(policy=policy.default).parsebytes(raw)
                related = re.findall(r"<[^<>\s]+>", " ".join(str(email.get(h, "")) for h in ("Message-ID", "References", "In-Reply-To")))
                if root in related:
                    items.append({"uid": int(identifier), "uid_validity": folder_validity, "view": folder_view, **headers(email)})
        from email.utils import parsedate_to_datetime
        def timestamp(item):
            try:
                return parsedate_to_datetime(item["date"]).timestamp()
            except (ValueError, TypeError, OverflowError):
                return 0
        return {"messages": sorted(items, key=timestamp)}
