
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

  const html = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Your Progress Report</title>
      </head>
      <body style="margin:0;padding:0;background-color:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
        <div style="max-width:600px;margin:32px auto;padding:0 16px;">
          <div style="background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
            <div style="background-color:#173b70;padding:28px 32px;color:#ffffff;">
              <h1 style="margin:0;font-size:23px;line-height:1.4;">MathBridge Academy</h1>
              <p style="margin:8px 0 0;font-size:14px;color:#dbeafe;">
                Learner Progress Report
              </p>
            </div>

            <div style="padding:32px;">
              <p style="font-size:16px;line-height:1.7;margin:0 0 16px;">
                Hello ${safeLearnerName},
              </p>

              <p style="font-size:15px;line-height:1.8;color:#4b5563;margin:0 0 20px;">
                Your academic progress report is ready. We have attached
                your report as a PDF document to this email.
              </p>

              <div style="background-color:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;padding:18px 20px;margin:24px 0;">
                <p style="margin:0 0 10px;font-size:13px;color:#6b7280;">
                  REPORT DETAILS
                </p>
                <p style="margin:0 0 8px;font-size:14px;">
                  <strong>Class:</strong> ${safeClassName}
                </p>
                <p style="margin:0;font-size:14px;">
                  <strong>Reporting period:</strong> ${safePeriodLabel}
                </p>
              </div>

              <p style="font-size:14px;line-height:1.8;color:#4b5563;">
                Please review the attached report to see the assessment
                results, areas of strength, and topics that may need
                additional attention.
              </p>

              <p style="font-size:14px;line-height:1.8;color:#4b5563;margin-top:24px;">
                Thank you for learning with MathBridge Academy.
              </p>

              <p style="font-size:14px;line-height:1.7;margin:24px 0 0;">
                Best regards,<br />
                <strong>MathBridge Academy</strong>
              </p>
            </div>
          </div>

          <p style="font-size:12px;line-height:1.6;text-align:center;color:#9ca3af;margin:20px 0;">
            This is an automated academic progress report from MathBridge Academy.
            Please do not reply directly to this email.
          </p>
        </div>
      </body>
    </html>
  `;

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

  const subject = `New MathBridge enquiry from ${parentName}`;

  const html = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>New Contact Enquiry</title>
      </head>
      <body style="margin:0;padding:24px;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
        <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
          <div style="padding:24px 28px;background:#173b70;color:#ffffff;">
            <h1 style="margin:0;font-size:22px;">MathBridge Academy</h1>
            <p style="margin:8px 0 0;color:#dbeafe;font-size:14px;">
              New website contact enquiry
            </p>
          </div>

          <div style="padding:28px;">
            <p style="font-size:15px;line-height:1.7;">
              A visitor has submitted a new enquiry through the MathBridge website.
            </p>

            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <tr>
                <td style="padding:10px 0;color:#64748b;width:150px;">Parent's name</td>
                <td style="padding:10px 0;font-weight:bold;">${safeParentName}</td>
              </tr>
              <tr>
                <td style="padding:10px 0;color:#64748b;">Email</td>
                <td style="padding:10px 0;">
                  <a href="mailto:${safeEmail}" style="color:#173b70;">${safeEmail}</a>
                </td>
              </tr>
              <tr>
                <td style="padding:10px 0;color:#64748b;">Phone</td>
                <td style="padding:10px 0;">${safePhone}</td>
              </tr>
              <tr>
                <td style="padding:10px 0;color:#64748b;">Learner's class</td>
                <td style="padding:10px 0;">${safeClass}</td>
              </tr>
              <tr>
                <td style="padding:10px 0;color:#64748b;">Examination goal</td>
                <td style="padding:10px 0;">${safeGoal}</td>
              </tr>
            </table>

            <div style="margin-top:24px;padding:18px;background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;">
              <p style="margin:0 0 10px;font-size:13px;font-weight:bold;color:#64748b;">
                MESSAGE
              </p>
              <p style="margin:0;font-size:14px;line-height:1.8;white-space:normal;">
                ${safeMessage}
              </p>
            </div>

            <p style="margin:24px 0 0;font-size:12px;color:#9ca3af;">
              Enquiry reference: ${escapeHtml(enquiryId)}
            </p>
          </div>
        </div>
      </body>
    </html>
  `;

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
