from email.utils import parseaddr
from unittest.mock import MagicMock, patch
from types import SimpleNamespace
import json

import pytest
from backend.services import mailbox_service as mail
from backend.services.email_service import render_branded_email


@pytest.mark.parametrize("address,name,logo,website", [
    ("support@oatlekids.co.za", "Oatle Kids", "oatle-kids-wordmark.png", "https://www.oatlekids.co.za"),
    ("info@oatle-technologies.co.za", "Oatle Technologies", "oatle-technologies-transparent-logo.png", "https://www.oatle-technologies.co.za"),
])
@pytest.mark.parametrize("is_reply", [False, True])
def test_all_mail_uses_selected_account_identity(address, name, logo, website, is_reply):
    smtp = MagicMock()
    smtp.__enter__.return_value = smtp
    imap = MagicMock()
    imap.response.return_value = ("UIDVALIDITY", [b"7"])
    imap.uid.return_value = ("OK", [(b"1", b"Message-ID: <original@example.com>\r\n\r\n")])
    imap.append.return_value = ("OK", [])
    connection = MagicMock()
    connection.__enter__.return_value = imap
    reply = {"uid": 1, "uid_validity": 7, "view": "inbox"} if is_reply else None
    with patch.object(mail.smtplib, "SMTP_SSL", return_value=smtp), patch.object(mail, "connect", return_value=connection):
        result = mail.send_message({"address": address, "password": "test-only"}, "parent@example.com", "Help <script>", "Hello <unsafe>", reply=reply,
                                   attachments=[{"filename": "guide.txt", "data": b"guide", "content_type": "text/plain"}])
    outgoing = smtp.send_message.call_args.args[0]
    assert parseaddr(outgoing["From"]) == (name, address)
    assert parseaddr(outgoing["Reply-To"]) == (name, address)
    assert smtp.login.call_args.args == (address, "test-only")
    assert smtp.send_message.call_args.kwargs["from_addr"] == address
    html = outgoing.get_body(preferencelist=("html",)).get_content()
    assert name in html and logo in html and website in html
    assert "mailto:" + address in html
    assert "&lt;unsafe&gt;" in html and "<unsafe>" not in html
    assert next(outgoing.iter_attachments()).get_filename() == "guide.txt"
    if is_reply:
        assert outgoing["In-Reply-To"] == "<original@example.com>"
    if name == "Oatle Kids":
        assert "oatle-technologies-transparent-logo" not in html
        assert "Grow. Multiply. Succeed." not in html
        assert "Oatle kids Learning App" in html
    assert result == {"sent": True, "sent_copy_saved": True}


def test_legacy_company_template_retains_brand():
    html = render_branded_email("Parent", "Subject", "Body")
    assert "Oatle Technologies" in html and "#d4af37" in html
    assert "info@oatle-technologies.co.za" in html


def test_support_assignment_resolves_name_and_credentials_server_side():
    mapping = {"6": {"address": "info@oatle-technologies.co.za", "password_env": "TEST_INFO"}}
    extra = {"6": [{"id": "kids-support", "address": "support@oatlekids.co.za", "password_env": "TEST_KIDS", "brand": "oatle-kids"}]}
    with patch.dict("os.environ", {"PURELYMAIL_MAILBOXES_JSON": json.dumps(mapping), "PURELYMAIL_ADDITIONAL_MAILBOXES_JSON": json.dumps(extra), "TEST_INFO": "test-info", "TEST_KIDS": "test-kids"}):
        assert mail.mailbox_for(SimpleNamespace(id=6), "kids-support") == {"address": "support@oatlekids.co.za", "password": "test-kids", "brand": "oatle-kids"}
        choices = mail.mailbox_choices(SimpleNamespace(id=6))
        assert [box["label"] for box in choices] == ["Oatle Technologies", "Oatle Kids"]
        assert "password" not in str(choices)
