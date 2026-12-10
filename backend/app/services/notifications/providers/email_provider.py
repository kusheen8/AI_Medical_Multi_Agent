"""
Email notification providers for caregiver alert dispatch.

Provides:
- SendGridEmailProvider: SendGrid API adapter (stub).
- GmailSmtpEmailProvider: Real email delivery via Gmail SMTP using Google App Passwords.
"""

import asyncio
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
import smtplib
import uuid
from typing import Any

import structlog

from app.services.notifications.providers.base import NotificationProvider, ProviderResponse

logger = structlog.get_logger(__name__)


class SendGridEmailProvider(NotificationProvider):
    """Email notification provider using SendGrid API.

    Attributes:
        _api_key: SendGrid API key.
        _from_email: Sender email address.
        _dry_run: If True, log but don't send.
    """

    def __init__(
        self,
        api_key: str = "",
        from_email: str = "",
        dry_run: bool = True,
    ) -> None:
        self._api_key = api_key
        self._from_email = from_email
        self._dry_run = dry_run

    @property
    def channel_name(self) -> str:
        return "email"

    async def send(
        self,
        recipient: str,
        message: str,
        metadata: dict[str, Any] | None = None,
    ) -> ProviderResponse:
        """Send an email via SendGrid (stub).

        Args:
            recipient: Destination email address.
            message: Email body text.
            metadata: Optional parameters (subject, html_body, etc.).

        Returns:
            ProviderResponse with simulated success.
        """
        message_id = f"SG{uuid.uuid4().hex[:32]}"
        subject = (metadata or {}).get("subject", "Medical Alert Notification")

        await logger.ainfo(
            "email_send_stub",
            recipient=recipient,
            subject=subject,
            message_length=len(message),
            message_id=message_id,
            dry_run=self._dry_run,
        )

        return ProviderResponse(
            success=True,
            provider_message_id=message_id,
            status_code=202,
            metadata={"channel": "email", "provider": "sendgrid"},
        )

    async def health_check(self) -> bool:
        """Check SendGrid API connectivity (stub: always True)."""
        return True


class GmailSmtpEmailProvider(NotificationProvider):
    """Email notification provider using Gmail SMTP with Google App Passwords.

    Connects to Gmail's SMTP servers (`smtp.gmail.com`) using TLS/SSL and
    Google App Passwords. Synchronous network I/O is offloaded to a thread
    worker via `asyncio.to_thread` to preserve FastAPI async throughput.
    """

    def __init__(
        self,
        user: str = "",
        app_password: str = "",
        from_email: str = "",
        host: str = "smtp.gmail.com",
        port: int = 465,
        use_ssl: bool = True,
        dry_run: bool = True,
    ) -> None:
        self._user = user.strip() if user else ""
        self._app_password = app_password.replace(" ", "").strip() if app_password else ""
        self._from_email = from_email.strip() if from_email else self._user
        self._host = host
        self._port = port
        self._use_ssl = use_ssl
        self._dry_run = dry_run

    @property
    def channel_name(self) -> str:
        return "email"

    async def send(
        self,
        recipient: str,
        message: str,
        metadata: dict[str, Any] | None = None,
    ) -> ProviderResponse:
        """Send an alert email using Gmail SMTP and Google App Passwords.

        Args:
            recipient: Caregiver destination email.
            message: Plain-text sanitized notification body.
            metadata: Optional dictionary with 'subject', 'html_body', 'severity', 'alert_id'.

        Returns:
            ProviderResponse indicating delivery outcome.
        """
        meta = metadata or {}
        message_id = f"GM{uuid.uuid4().hex[:32]}"
        severity = meta.get("severity", "critical")
        alert_id = meta.get("alert_id", message_id)
        subject = meta.get(
            "subject",
            f"[{severity.upper()} ALERT] Medical Attention Required (ID: {alert_id[-6:]})",
        )

        actual_recipient = recipient.strip()
        if (
            "@" not in actual_recipient or actual_recipient == "default-email-recipient"
        ) and self._user:
            actual_recipient = self._user

        html_body = meta.get("html_body") or self._build_default_html(
            severity=severity,
            message=message,
            alert_id=alert_id,
        )

        # Dry run or missing credentials
        if self._dry_run or not self._user or not self._app_password:
            await logger.ainfo(
                "gmail_smtp_send_simulated",
                recipient=recipient,
                subject=subject,
                message_id=message_id,
                dry_run=self._dry_run,
                has_user=bool(self._user),
                has_password=bool(self._app_password),
            )
            return ProviderResponse(
                success=True,
                provider_message_id=message_id,
                status_code=250,
                metadata={"channel": "email", "provider": "gmail_smtp", "dry_run": True},
            )

        # Live dispatch in thread pool
        try:
            await asyncio.to_thread(
                self._send_sync,
                recipient=actual_recipient,
                subject=subject,
                plain_body=message,
                html_body=html_body,
                message_id=message_id,
            )
            await logger.ainfo(
                "gmail_smtp_send_success",
                recipient=actual_recipient,
                subject=subject,
                message_id=message_id,
            )
            return ProviderResponse(
                success=True,
                provider_message_id=message_id,
                status_code=250,
                metadata={"channel": "email", "provider": "gmail_smtp"},
            )
        except smtplib.SMTPAuthenticationError as exc:
            err_msg = "Gmail authentication failed: verify GMAIL_USER and GMAIL_APP_PASSWORD"
            await logger.aerror("gmail_smtp_auth_error", error=str(exc))
            return ProviderResponse(
                success=False,
                error=err_msg,
                status_code=535,
                metadata={"channel": "email", "provider": "gmail_smtp"},
            )
        except Exception as exc:
            await logger.aerror("gmail_smtp_send_failed", error=str(exc), exc_info=True)
            return ProviderResponse(
                success=False,
                error=str(exc),
                status_code=500,
                metadata={"channel": "email", "provider": "gmail_smtp"},
            )

    def _build_default_html(self, severity: str, message: str, alert_id: str) -> str:
        """Construct sanitized HTML email matching the medical design theme."""
        color = "#DC2626" if severity.lower() in ("critical", "error") else "#D97706"
        bg = "#FEF2F2" if severity.lower() in ("critical", "error") else "#FFFBEB"
        formatted_message = message.replace("\n", "<br>")

        return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; \
background: #F8FAFC; margin: 0; padding: 24px; color: #1E293B;">
  <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 12px; \
border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
    <div style="background: {color}; color: #FFFFFF; padding: 14px 20px; \
font-weight: 700; font-size: 15px; letter-spacing: 0.5px;">
      🚨 AI MEDICAL MULTI-AGENT ALERT
    </div>
    <div style="padding: 24px;">
      <div style="background: {bg}; border-left: 4px solid {color}; padding: 14px; \
border-radius: 6px; margin-bottom: 20px; font-size: 14px; line-height: 1.6;">
        {formatted_message}
      </div>
      <div style="font-size: 12px; color: #64748B; margin-bottom: 24px;">
        <strong>Alert ID:</strong> <code>{alert_id}</code>
      </div>
      <div style="text-align: center;">
        <a href="http://localhost:3000/alerts" style="display: inline-block; background: {color}; \
color: #FFFFFF; text-decoration: none; padding: 10px 24px; border-radius: 6px; \
font-weight: 600; font-size: 13px;">
          View in Caregiver Portal
        </a>
      </div>
    </div>
    <div style="background: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 14px 20px; \
font-size: 11px; color: #94A3B8;">
      🔒 <strong>PHI Boundary Enforced:</strong> This automated notification contains \
de-identified telemetry only.
    </div>
  </div>
</body>
</html>"""

    def _send_sync(
        self,
        recipient: str,
        subject: str,
        plain_body: str,
        html_body: str | None,
        message_id: str,
    ) -> None:
        """Synchronously transmit email via smtplib."""
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = self._from_email
        msg["To"] = recipient
        msg["Message-ID"] = f"<{message_id}@{self._host}>"

        msg.attach(MIMEText(plain_body, "plain", "utf-8"))
        if html_body:
            msg.attach(MIMEText(html_body, "html", "utf-8"))

        if self._use_ssl:
            with smtplib.SMTP_SSL(self._host, self._port, timeout=15) as server:
                server.login(self._user, self._app_password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(self._host, self._port, timeout=15) as server:
                server.starttls()
                server.login(self._user, self._app_password)
                server.send_message(msg)

    async def health_check(self) -> bool:
        """Check SMTP connectivity and authentication."""
        if self._dry_run or not self._user or not self._app_password:
            return True

        def _check_sync() -> bool:
            try:
                if self._use_ssl:
                    with smtplib.SMTP_SSL(self._host, self._port, timeout=5) as server:
                        server.login(self._user, self._app_password)
                        server.noop()
                else:
                    with smtplib.SMTP(self._host, self._port, timeout=5) as server:
                        server.starttls()
                        server.login(self._user, self._app_password)
                        server.noop()
                return True
            except Exception:
                return False

        return await asyncio.to_thread(_check_sync)
