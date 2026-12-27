
import { Resend } from "resend";

type SendProgressReportEmailInput = {
  deliveryId: string;
  recipientEmail: string;
  learnerName: string;
  className: string;
  periodLabel: string;
  pdfBytes: Uint8Array;
  filename: string;
  idempotencyKey: string;
};

type SendProgressReportEmailResult = {
  providerMessageId: string;
};

let resendClient: Resend | null = null;

function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }

  return resendClient;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character] ?? character;
  });
}

function sanitizeFilename(filename: string): string {
  const sanitized = filename
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^\.+/, "");

  return sanitized.toLowerCase().endsWith(".pdf")
    ? sanitized
    : `${sanitized || "progress-report"}.pdf`;
}

const emailStyles = `
  body {
    margin: 0 !important;
    padding: 0 !important;
    width: 100% !important;
    background-color: #f4f6fb;
    font-family: Arial, Helvetica, sans-serif;
    color: #1f2937;
    -webkit-text-size-adjust: 100%;
    -ms-text-size-adjust: 100%;
  }

  table {
    border-collapse: collapse;
    border-spacing: 0;
  }

  img {
    border: 0;
    display: block;
    outline: none;
  }

  .email-wrapper {
    width: 100%;
    padding: 32px 16px;
    box-sizing: border-box;
  }

  .email-container {
    width: 100%;
    max-width: 600px;
    margin: 0 auto;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    overflow: hidden;
  }

  .email-header {
    padding: 28px 32px;
    background: #173b70;
    color: #ffffff;
  }

  .email-content {
    padding: 32px;
  }

  .email-footer {
    padding: 20px 12px;
    text-align: center;
    color: #9ca3af;
    font-size: 12px;
    line-height: 1.6;
  }

  .wrap-text {
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  .detail-row {
    border-bottom: 1px solid #e5e7eb;
  }

  .detail-label {
    padding: 12px 0 4px;
    color: #64748b;
    font-size: 13px;
  }

  .detail-value {
    padding: 0 0 12px;
    font-size: 14px;
    line-height: 1.6;
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  @media only screen and (max-width: 480px) {
    .email-wrapper {
      padding: 12px 8px !important;
    }

    .email-container {
      border-radius: 8px !important;
    }

    .email-header {
      padding: 22px 18px !important;
    }

    .email-header h1 {
      font-size: 20px !important;
    }

    .email-content {
      padding: 22px 18px !important;
    }

    .email-footer {
      padding: 16px 8px !important;
      font-size: 11px !important;
    }
  }
`;

function buildEmailDocument(content: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="format-detection" content="telephone=no,email=no,address=no" />
  <title>MathBridge Academy</title>
  <style>${emailStyles}</style>
</head>
<body>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td align="center" class="email-wrapper">
        ${content}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendProgressReportEmail(
  input: SendProgressReportEmailInput,
): Promise<SendProgressReportEmailResult> {
  const from = process.env.RESEND_FROM_EMAIL;

  if (!from) {
    throw new Error("RESEND_FROM_EMAIL is not configured.");
  }

  const deliveryId = input.deliveryId.trim();
  const recipientEmail = input.recipientEmail.trim();
  const learnerName = input.learnerName.trim();
  const className = input.className.trim();
  const periodLabel = input.periodLabel.trim();
  const idempotencyKey = input.idempotencyKey.trim();

  if (
    !deliveryId ||
    !recipientEmail ||
    !learnerName ||
    !className ||
    !periodLabel
  ) {
    throw new Error(
      "Required progress report email details are missing.",
    );
  }

  if (deliveryId.length > 256) {
    throw new Error("The delivery ID is too long.");
  }

  if (!idempotencyKey || idempotencyKey.length > 256) {
    throw new Error("A valid email idempotency key is required.");
  }

  if (
    !(input.pdfBytes instanceof Uint8Array) ||
    input.pdfBytes.length === 0
  ) {
    throw new Error("The progress report PDF is empty or invalid.");
  }

  const safeLearnerName = escapeHtml(learnerName);
  const safeClassName = escapeHtml(className);
  const safePeriodLabel = escapeHtml(periodLabel);
  const filename = sanitizeFilename(input.filename);

  const subject = `Your MathBridge Academy Progress Report – ${periodLabel}`;

  const html = buildEmailDocument(`
    <table
      role="presentation"
      width="100%"
      cellpadding="0"
      cellspacing="0"
      border="0"
      class="email-container"
    >
      <tr>
        <td class="email-header">
          <h1 style="margin:0;font-size:23px;line-height:1.4;">
            MathBridge Academy
          </h1>
          <p style="margin:8px 0 0;font-size:14px;line-height:1.5;color:#dbeafe;">
            Learner Progress Report
          </p>
        </td>
      </tr>

      <tr>
        <td class="email-content">
          <p style="font-size:16px;line-height:1.7;margin:0 0 16px;">
            Hello ${safeLearnerName},
          </p>

          <p style="font-size:15px;line-height:1.8;color:#4b5563;margin:0 0 20px;">
            Your academic progress report is ready. We have attached
            your report as a PDF document to this email.
          </p>

          <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;margin:24px 0;"
          >
            <tr>
              <td style="padding:18px 20px;">
                <p style="margin:0 0 14px;font-size:13px;color:#6b7280;font-weight:bold;">
                  REPORT DETAILS
                </p>

                <p class="wrap-text" style="margin:0 0 10px;font-size:14px;line-height:1.6;">
                  <strong>Class:</strong> ${safeClassName}
                </p>

                <p class="wrap-text" style="margin:0;font-size:14px;line-height:1.6;">
                  <strong>Reporting period:</strong> ${safePeriodLabel}
                </p>
              </td>
            </tr>
          </table>

          <p style="font-size:14px;line-height:1.8;color:#4b5563;margin:0;">
            Please review the attached report to see the assessment
            results, areas of strength, and topics that may need
            additional attention.
          </p>

          <p style="font-size:14px;line-height:1.8;color:#4b5563;margin:24px 0 0;">
            Thank you for learning with MathBridge Academy.
          </p>

          <p style="font-size:14px;line-height:1.7;margin:24px 0 0;">
            Best regards,<br />
            <strong>MathBridge Academy</strong>
          </p>
        </td>
      </tr>
    </table>

    <div class="email-footer">
      This is an automated academic progress report from MathBridge Academy.
      Please do not reply directly to this email.
    </div>
  `);

  const text = [
    `Hello ${learnerName},`,
    "",
    "Your MathBridge Academy academic progress report is ready.",
    "Please find the PDF report attached to this email.",
    "",
    `Class: ${className}`,
    `Reporting period: ${periodLabel}`,
    "",
    "The report contains your assessment results, areas of strength, and topics that may need additional attention.",
    "",
    "Thank you for learning with MathBridge Academy.",
    "",
    "Best regards,",
    "MathBridge Academy",
  ].join("\n");

  const { data, error } = await getResendClient().emails.send(
    {
      from,
      to: [recipientEmail],
      subject,
      html,
      text,
      tags: [
        {
          name: "delivery_id",
          value: deliveryId,
        },
      ],
      attachments: [
        {
          filename,
          content: Buffer.from(input.pdfBytes),
          contentType: "application/pdf",
        },
      ],
    },
    {
      idempotencyKey,
    },
  );

  if (error) {
    console.error("Resend progress report email error:", error);

    throw new Error(
      error.message || "Unable to send progress report email.",
    );
  }

  if (!data?.id) {
    throw new Error("Resend did not return an email message ID.");
  }

  return {
    providerMessageId: data.id,
  };
}

type SendContactEnquiryEmailInput = {
  enquiryId: string;
  parentName: string;
  email: string;
  phone?: string | null;
  learnerClass: string;
  examinationGoal?: string | null;
  message: string;
};

type SendContactEnquiryEmailResult = {
  providerMessageId: string;
};

export async function sendContactEnquiryEmail(
  input: SendContactEnquiryEmailInput,
): Promise<SendContactEnquiryEmailResult> {
  const from = process.env.RESEND_FROM_EMAIL;
  const to = process.env.CONTACT_NOTIFICATION_EMAIL;

  if (!from) {
    throw new Error("RESEND_FROM_EMAIL is not configured.");
  }

  if (!to) {
    throw new Error("CONTACT_NOTIFICATION_EMAIL is not configured.");
  }

  const enquiryId = input.enquiryId.trim();
  const parentName = input.parentName.trim();
  const email = input.email.trim();
  const phone = input.phone?.trim() || "";
  const learnerClass = input.learnerClass.trim();
  const examinationGoal = input.examinationGoal?.trim() || "";
  const message = input.message.trim();

  if (
    !enquiryId ||
    !parentName ||
    !email ||
    !learnerClass ||
    !message
  ) {
    throw new Error("Required contact enquiry email details are missing.");
  }

  if (enquiryId.length > 256) {
    throw new Error("The enquiry ID is too long.");
  }

  const safeParentName = escapeHtml(parentName);
  const safeEmail = escapeHtml(email);
  const safePhone = escapeHtml(phone || "Not provided");
  const safeClass = escapeHtml(learnerClass);
  const safeGoal = escapeHtml(examinationGoal || "Not specified");
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, "<br />");
  const safeEnquiryId = escapeHtml(enquiryId);

  const subject = `New MathBridge enquiry from ${parentName}`;

  const detailRows = [
    { label: "Parent's name", value: safeParentName },
    {
      label: "Email",
      value: `<a href="mailto:${safeEmail}" style="color:#173b70;text-decoration:none;overflow-wrap:anywhere;word-break:break-word;">${safeEmail}</a>`,
    },
    { label: "Phone", value: safePhone },
    { label: "Learner's class", value: safeClass },
    { label: "Examination goal", value: safeGoal },
  ];

  const detailsHtml = detailRows
    .map(
      ({ label, value }) => `
        <tr>
          <td class="detail-row">
            <table
              role="presentation"
              width="100%"
              cellpadding="0"
              cellspacing="0"
              border="0"
            >
              <tr>
                <td class="detail-label">
                  ${label}
                </td>
              </tr>
              <tr>
                <td class="detail-value wrap-text">
                  ${value}
                </td>
              </tr>
            </table>
          </td>
        </tr>
      `,
    )
    .join("");

  const html = buildEmailDocument(`
    <table
      role="presentation"
      width="100%"
      cellpadding="0"
      cellspacing="0"
      border="0"
      class="email-container"
    >
      <tr>
        <td class="email-header">
          <h1 style="margin:0;font-size:22px;line-height:1.4;">
            MathBridge Academy
          </h1>
          <p style="margin:8px 0 0;color:#dbeafe;font-size:14px;line-height:1.5;">
            New website contact enquiry
          </p>
        </td>
      </tr>

      <tr>
        <td class="email-content">
          <p style="font-size:15px;line-height:1.7;margin:0 0 20px;">
            A visitor has submitted a new enquiry through the MathBridge website.
          </p>

          <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="font-size:14px;"
          >
            ${detailsHtml}
          </table>

          <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="margin-top:24px;background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;"
          >
            <tr>
              <td style="padding:18px;">
                <p style="margin:0 0 10px;font-size:13px;font-weight:bold;color:#64748b;">
                  MESSAGE
                </p>

                <p class="wrap-text" style="margin:0;font-size:14px;line-height:1.8;">
                  ${safeMessage}
                </p>
              </td>
            </tr>
          </table>

          <p class="wrap-text" style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#9ca3af;">
            Enquiry reference: ${safeEnquiryId}
          </p>
        </td>
      </tr>
    </table>
  `);

  const text = [
    "New MathBridge Academy website enquiry",
    "",
    `Parent's name: ${parentName}`,
    `Email: ${email}`,
    `Phone: ${phone || "Not provided"}`,
    `Learner's class: ${learnerClass}`,
    `Examination goal: ${examinationGoal || "Not specified"}`,
    "",
    "Message:",
    message,
    "",
    `Enquiry reference: ${enquiryId}`,
  ].join("\n");

  const { data, error } = await getResendClient().emails.send(
    {
      from,
      to: [to],
      replyTo: email,
      subject,
      html,
      text,
      tags: [
        {
          name: "enquiry_id",
          value: enquiryId,
        },
      ],
    },
    {
      idempotencyKey: `contact-enquiry-${enquiryId}`,
    },
  );

  if (error) {
    console.error("Resend contact enquiry email error:", error);

    throw new Error(
      error.message || "Unable to send contact enquiry notification.",
    );
  }

  if (!data?.id) {
    throw new Error("Resend did not return an email message ID.");
  }

  return {
    providerMessageId: data.id,
  };
}
