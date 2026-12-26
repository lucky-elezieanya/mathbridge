
import { NextRequest, NextResponse } from "next/server";

import { sendContactEnquiryEmail } from "@/lib/email/resend";
import { db } from "@/prisma/db";

type ContactEnquiryInput = {
  parentName: string;
  email: string;
  phone: string | null;
  learnerClass: string;
  examinationGoal: string | null;
  message: string;
  marketingConsent: boolean;
};

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function validateInput(body: Record<string, unknown>):
  | { success: true; data: ContactEnquiryInput }
  | { success: false; message: string } {
  const parentName = readString(body.parentName);
  const email = readString(body.email).toLowerCase();
  const phone = readString(body.phone);
  const learnerClass = readString(body.learnerClass);
  const examinationGoal = readString(body.examinationGoal);
  const message = readString(body.message);

  if (!parentName || !email || !learnerClass || !message) {
    return {
      success: false,
      message: "Please complete all required fields.",
    };
  }

  if (parentName.length > 120) {
    return {
      success: false,
      message: "The name must not exceed 120 characters.",
    };
  }

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return {
      success: false,
      message: "Please provide a valid email address.",
    };
  }

  if (phone.length > 40) {
    return {
      success: false,
      message: "The phone number is too long.",
    };
  }

  if (learnerClass.length > 80) {
    return {
      success: false,
      message: "The learner's class must not exceed 80 characters.",
    };
  }

  if (examinationGoal.length > 120) {
    return {
      success: false,
      message: "The examination goal is too long.",
    };
  }

  if (message.length < 10 || message.length > 5000) {
    return {
      success: false,
      message: "Your message must be between 10 and 5,000 characters.",
    };
  }

  if (
    body.marketingConsent !== undefined &&
    typeof body.marketingConsent !== "boolean"
  ) {
    return {
      success: false,
      message: "Invalid email update preference.",
    };
  }

  return {
    success: true,
    data: {
      parentName,
      email,
      phone: phone || null,
      learnerClass,
      examinationGoal: examinationGoal || null,
      message,
      marketingConsent: body.marketingConsent === true,
    },
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid request body.", 400);
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return errorResponse("Invalid request body.", 400);
  }

  const payload = body as Record<string, unknown>;

  // Honeypot: silently accept bot submissions without storing them.
  if (readString(payload.website)) {
    return NextResponse.json({
      message: "Your enquiry has been received. Thank you.",
    });
  }

  const validation = validateInput(payload);

  if (!validation.success) {
    return errorResponse(validation.message, 400);
  }

  const input = validation.data;

 
  // Save the enquiry before attempting external delivery.
  let enquiry: { id: string };

  try {
    enquiry = await db.orm.public.ContactEnquiry.create({
      parentName: input.parentName,
      email: input.email,
      phone: input.phone,
      learnerClass: input.learnerClass,
      examinationGoal: input.examinationGoal,
      message: input.message,
      marketingConsent: input.marketingConsent,
      marketingConsentAt: input.marketingConsent
        ? new Date()
        : null,
    });
  } catch (error) {
    console.error("Contact enquiry database error:", error);

    return errorResponse(
      "We could not submit your enquiry right now. Please try again.",
      500,
    );
  }


  // Email delivery is independent of saving the enquiry.
  try {
    const result = await sendContactEnquiryEmail({
      enquiryId: enquiry.id,
      parentName: input.parentName,
      email: input.email,
      phone: input.phone,
      learnerClass: input.learnerClass,
      examinationGoal: input.examinationGoal,
      message: input.message,
    });

    await db.orm.public.ContactEnquiry
      .where({ id: enquiry.id })
      .update({
        emailStatus: "sent",
        emailSentAt: new Date(),
        emailProviderId: result.providerMessageId,
        emailFailureReason: null,
      });
  } catch (error) {
    console.error("Contact enquiry email delivery error:", error);

    try {
      await db.orm.public.ContactEnquiry
        .where({ id: enquiry.id })
        .update({
          emailStatus: "failed",
          emailFailureReason:
            error instanceof Error
              ? error.message.slice(0, 1000)
              : "Unknown email delivery error.",
        });
    } catch (trackingError) {
      console.error(
        "Contact enquiry email status update error:",
        trackingError,
      );
    }
  }

  return NextResponse.json(
    {
      message: "Your enquiry has been received. We'll be in touch soon.",
    },
    { status: 201 },
  );
}
