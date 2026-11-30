# Purelymail inbox setup

The dashboard uses encrypted IMAP access to `imap.purelymail.com:993`.
Existing Brevo notifications and client follow-ups remain unchanged.
The inbox screen includes full inbox/unread counts, reading, composing, and replies.
Personal mail is sent through smtp.purelymail.com:465 with the same mailbox credentials.
A copy is appended to the Sent folder when available; an archive failure does not
report a delivered message as failed or retry sending it.

Configure these variables in the backend environment (locally in `backend/.env`
and in production's server environment). Never use `NEXT_PUBLIC_` for mail credentials.

```text
PURELYMAIL_MAILBOXES_JSON={"STAFF_ID":{"address":"user@your-domain.example","password_env":"PURELYMAIL_USER_PASSWORD"}}
PURELYMAIL_USER_PASSWORD=<Purelymail app password>
```

Replace `STAFF_ID` with the actual numeric ID from the staff table. Add an
entry and a distinct password variable for each user's mailbox. Use the full
mailbox address as the login. App passwords are required when Purelymail 2FA is enabled.
Do not commit passwords or place them in chat.

Every request resolves the mailbox from the authenticated staff ID. Administrator
status does not grant access to other inboxes. No browser request accepts a mailbox
address or staff ID. An unconfigured user receives a setup message.

Inbox reading is read-only: it does not mark messages as read, delete mail,
or change server folders. Messages are displayed as text, without loading remote
images or running email HTML. Attachments are listed but not downloaded.
The list returns 20 messages at a time; message bodies are limited to 2 MiB.

Open `/dashboard/inbox` after signing in. Verify with two real test users that
each sees only their own mailbox before deploying. Check outbound IMAP connectivity
from the deployment runtime. SMTP sending already exists separately.

## Verified Oatle mappings

| Staff ID | User | Mailbox | Server password variable |
| --- | --- | --- | --- |
| 6 | Vinolia | info@oatle-technologies.co.za | PURELYMAIL_INFO_PASSWORD |
| 7 | Kat | communications@oatle-technologies.co.za | PURELYMAIL_COMMUNICATIONS_PASSWORD |
| 9 | Colin | dev@oatle-technologies.co.za | PURELYMAIL_DEV_PASSWORD |

The mailbox map is configured locally; the three password variables still need
actual Purelymail app passwords. Production also needs the mailbox map and
password variables. No passwords are included in this document.

## Multiple mailboxes for one staff member

Existing single-object mappings continue to work as the `primary` mailbox.
To enable account switching, assign an array to that staff member. Keep the
`primary` ID for the existing mailbox, so old links and saved drafts still work:

```json
{"6":[{"id":"primary","label":"Info","address":"info@oatle-technologies.co.za","password_env":"PURELYMAIL_INFO_PASSWORD"},{"id":"kids-support","label":"Kids Support","address":"support@oatlekids.co.za","password_env":"PURELYMAIL_KIDS_SUPPORT_PASSWORD"}]}
```

Preserve every other staff member in the existing map. Configure
`PURELYMAIL_KIDS_SUPPORT_PASSWORD` privately in the backend runtime using the
support mailbox's Purelymail password/app password. Do not put its value in chat,
source control, or browser-visible environment variables.

`GET /mail/mailboxes` returns only the signed-in staff member's assigned account
IDs, labels, and addresses. Every read, conversation, read-status update, send,
and attachment send resolves the optional `mailbox` query against that same
staff member. Unknown IDs are rejected; users cannot submit an arbitrary sender.
The default is `primary`. Each account has its own saved draft, including reply
context. Switching accounts drops message pagination and clears the open email.
The selector is disabled during sending. No test email was sent by this change.

### Add an account without replacing the existing mapping

Production can keep its current `PURELYMAIL_MAILBOXES_JSON` unchanged. Set
`PURELYMAIL_ADDITIONAL_MAILBOXES_JSON` to:

```json
{"6":[{"id":"kids-support","label":"Kids Support","address":"support@oatlekids.co.za","password_env":"PURELYMAIL_KIDS_SUPPORT_PASSWORD"}]}
```

Additional entries are merged only for the authenticated staff member. Duplicate
IDs fail closed. The existing staff mapping remains authoritative for the primary
mailbox. This additive setting contains addresses and credential variable names,
not passwords.

## Sender and template identity

Each account uses a server-selected brand for both `From` and `Reply-To`, the
HTML logo, website link, signature, colours, tagline and footer. The support
mailbox at `oatlekids.co.za` defaults to Oatle Kids; existing staff mailboxes
retain Oatle Technologies. An assignment can explicitly set `brand` to
`oatle-kids` or `oatle-technologies`. Other values fail closed. Compose requests
cannot override the sender or brand. New messages, replies and attachments all
use the selected mailbox's identity and credentials. Changing display branding
does not bypass a Purelymail authentication failure.
