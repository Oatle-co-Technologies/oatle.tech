import json
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from backend.api.mail import router
from backend.dependencies import get_current_staff


@pytest.fixture
def client():
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[get_current_staff] = lambda: SimpleNamespace(id=6)
    settings = {"6": [
        {"id": "primary", "label": "Info", "address": "info@example.com", "password_env": "TEST_INFO_PASSWORD"},
        {"id": "kids-support", "label": "Kids Support", "address": "support@example.com", "password_env": "TEST_SUPPORT_PASSWORD"}],
        "7": {"address": "other@example.com", "password_env": "TEST_OTHER_PASSWORD"}}
    with patch.dict("os.environ", {"PURELYMAIL_MAILBOXES_JSON": json.dumps(settings), "TEST_INFO_PASSWORD": "info-secret", "TEST_SUPPORT_PASSWORD": "support-secret", "TEST_OTHER_PASSWORD": "other-secret"}), TestClient(app) as client:
        yield client


def test_choices_are_only_own_assignments_and_never_credentials(client):
    result = client.get("/mail/mailboxes")
    assert result.status_code == 200
    assert [box["id"] for box in result.json()["mailboxes"]] == ["primary", "kids-support"]
    assert "secret" not in result.text and "password_env" not in result.text and "other@example.com" not in result.text
    assert result.headers["cache-control"] == "no-store"


def test_inbox_switch_and_default_are_server_scoped(client):
    with patch("backend.api.mail.inbox", return_value={"messages": []}) as inbox:
        assert client.get("/mail/inbox").status_code == 200
        assert inbox.call_args.args[0]["address"] == "info@example.com"
        assert client.get("/mail/inbox?mailbox=kids-support").status_code == 200
        assert inbox.call_args.args[0]["password"] == "support-secret"
        inbox.reset_mock()
        for identifier in ("other", "7", "support%40example.com"):
            assert client.get("/mail/inbox?mailbox=" + identifier).status_code in (404, 422)
        inbox.assert_not_called()


@pytest.mark.parametrize("method,path,target", [
    ("get", "/mail/inbox/8?uid_validity=2", "read_message"),
    ("get", "/mail/inbox/8/conversation?uid_validity=2", "conversation"),
    ("post", "/mail/inbox/8/read?uid_validity=2", "mark_message_read"),
])
def test_message_operations_keep_selected_mailbox(client, method, path, target):
    with patch("backend.api.mail." + target, return_value={}) as operation:
        response = getattr(client, method)(path + "&mailbox=kids-support")
        assert response.status_code == 200
        assert operation.call_args.args[0]["address"] == "support@example.com"
        operation.reset_mock()
        assert getattr(client, method)(path + "&mailbox=other").status_code == 404
        operation.assert_not_called()


@pytest.mark.parametrize("attachments", [False, True])
def test_sending_and_attachments_use_selected_sender(client, attachments):
    payload = {"recipient": "parent@example.com", "subject": "Hello", "body": "Body"}
    with patch("backend.api.mail.send_message", return_value={"sent": True}) as send:
        if attachments:
            response = client.post("/mail/send-with-attachments?mailbox=kids-support", data={"payload": json.dumps(payload)}, files={"attachments": ("note.txt", b"test", "text/plain")})
        else:
            response = client.post("/mail/send?mailbox=kids-support", json=payload)
        assert response.status_code == 200
        assert send.call_args.args[0] == {"address": "support@example.com", "password": "support-secret"}
        assert client.post("/mail/send?mailbox=other", json=payload).status_code == 404


def test_missing_support_password_does_not_break_info(client):
    with patch.dict("os.environ", {"TEST_SUPPORT_PASSWORD": ""}), patch("backend.api.mail.inbox", return_value={}) as inbox:
        assert client.get("/mail/mailboxes").status_code == 200
        assert client.get("/mail/inbox?mailbox=kids-support").status_code == 503
        inbox.assert_not_called()
        assert client.get("/mail/inbox").status_code == 200


def test_mailbox_choices_require_sign_in():
    app = FastAPI()
    app.include_router(router)
    with TestClient(app) as client:
        assert client.get("/mail/mailboxes").status_code == 401


def test_additional_mailbox_preserves_existing_staff_map(client):
    existing = {"6": {"address": "info@example.com", "password_env": "TEST_INFO_PASSWORD"},
                "7": {"address": "other@example.com", "password_env": "TEST_OTHER_PASSWORD"}}
    extra = {"6": [{"id": "kids-support", "label": "Kids Support", "address": "support@example.com", "password_env": "TEST_SUPPORT_PASSWORD"}]}
    with patch.dict("os.environ", {"PURELYMAIL_MAILBOXES_JSON": json.dumps(existing), "PURELYMAIL_ADDITIONAL_MAILBOXES_JSON": json.dumps(extra)}):
        result = client.get("/mail/mailboxes")
        assert [box["address"] for box in result.json()["mailboxes"]] == ["info@example.com", "support@example.com"]
        from backend.services.mailbox_service import mailbox_choices
        assert mailbox_choices(SimpleNamespace(id=7)) == [{"id": "primary", "address": "other@example.com", "label": "Oatle Technologies"}]
        with patch("backend.api.mail.inbox", return_value={}) as inbox:
            assert client.get("/mail/inbox?mailbox=kids-support").status_code == 200
            assert inbox.call_args.args[0]["address"] == "support@example.com"


def test_additional_mailbox_cannot_replace_primary(client):
    extra = {"6": [{"id": "primary", "address": "other@example.com", "password_env": "TEST_OTHER_PASSWORD"}]}
    with patch.dict("os.environ", {"PURELYMAIL_ADDITIONAL_MAILBOXES_JSON": json.dumps(extra)}):
        assert client.get("/mail/mailboxes").status_code == 503


def test_rejected_password_has_distinct_safe_error():
    from unittest.mock import MagicMock
    from backend.services import mailbox_service as mail
    from fastapi import HTTPException
    connection = MagicMock()
    connection.login.side_effect = mail.imaplib.IMAP4.error("authentication failed with private detail")
    with patch.object(mail.imaplib, "IMAP4_SSL", return_value=connection), pytest.raises(HTTPException) as error:
        with mail.connect({"address": "support@example.com", "password": "never-display-this"}):
            pass
    assert error.value.status_code == 502
    assert "did not accept this mailbox login" in error.value.detail
    assert "never-display" not in error.value.detail and "private detail" not in error.value.detail
    connection.logout.assert_called_once()
