// Email delivery via Brevo (formerly Sendinblue). Uses the global fetch that
// ships with Node 18+, so no extra dependency is required.
//
// Configure BREVO_API_KEY and SENDER_EMAIL in .env to send real emails. When
// they are absent the caller falls back to a dev flow (OTP logged / returned).

function brevoConfigured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.SENDER_EMAIL);
}

async function sendBrevoEmail({ subject, htmlContent, senderName, to, toName, tags, params }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.SENDER_EMAIL;
  if (!apiKey || !senderEmail) {
    console.error("[email] BREVO_API_KEY or SENDER_EMAIL is not set in .env");
    return false;
  }

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName || "Staredge One" },
        to: [{ email: to, ...(toName ? { name: toName } : {}) }],
        subject,
        htmlContent,
        // Tags let the Brevo event webhook attribute opens/clicks/bounces back
        // to the originating campaign (see campaignController.brevoWebhook).
        ...(tags ? { tags } : {}),
        ...(params ? { params } : {}),
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[email] Brevo error:", res.status, detail);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] Brevo request failed:", err.message);
    return false;
  }
}

// Fetch the connected Brevo account (plan, credits, sender identity) so the
// admin console can show connection status. Returns null when unconfigured.
async function getBrevoAccount() {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return null;
  try {
    const res = await fetch("https://api.brevo.com/v3/account", {
      headers: { "api-key": apiKey, accept: "application/json" },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function otpTemplate(otp) {
  return `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px; color: #1e293b; background-color: #ffffff; border-radius: 24px; border: 1px solid #f1f5f9; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05);">
      <div style="margin-bottom: 32px; text-align: center;">
        <h1 style="font-size: 28px; font-weight: 800; margin: 0; letter-spacing: -0.025em; background: linear-gradient(90deg,#1864c6,#0fa6c0,#22b85a); -webkit-background-clip: text; background-clip: text; color: transparent;">STAREDGE</h1>
      </div>
      <h2 style="font-size: 20px; font-weight: 700; color: #0f172a; margin-bottom: 16px; text-align: center;">Verify your email address</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #64748b; margin-bottom: 32px; text-align: center;">
        To complete your account registration, please use the verification code below. This code will expire in 10 minutes.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; padding: 24px; text-align: center; margin-bottom: 32px; border: 1px solid #e2e8f0;">
        <span style="font-size: 36px; font-weight: 900; color: #0f172a; letter-spacing: 0.25em;">${otp}</span>
      </div>
      <p style="font-size: 13px; line-height: 1.6; color: #94a3b8; text-align: center;">
        If you didn't request this code, you can safely ignore this email.
      </p>
      <div style="margin-top: 40px; padding-top: 24px; border-top: 1px solid #f1f5f9; text-align: center;">
        <p style="font-size: 11px; font-weight: 600; color: #cbd5e1; text-transform: uppercase; letter-spacing: 0.05em; margin: 0;">
          &copy; ${new Date().getFullYear()} Staredge • EPC Operating System
        </p>
      </div>
    </div>`;
}

/**
 * Send a verification OTP. Returns true when the email was accepted by Brevo.
 * @param {string} email
 * @param {string} otp
 */
async function sendEmailOTP(email, otp) {
  return sendBrevoEmail({
    to: email,
    senderName: "Staredge Verification",
    subject: `${otp} is your Staredge verification code`,
    htmlContent: otpTemplate(otp),
  });
}

module.exports = { sendEmailOTP, brevoConfigured, sendBrevoEmail, getBrevoAccount };
