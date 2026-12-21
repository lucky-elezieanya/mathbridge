
import { db } from "@/prisma/db";

export type EnrollmentSource = "manual" | "payment";

interface CreateEnrollmentInput {
  userId: string;
  programmeId: string;
  source: EnrollmentSource;
  enrolledById?: string;
  paymentProvider?: string;
  paymentReference?: string;
  paymentAmount?: number;
  paymentCurrency?: string;
  notes?: string;
}

interface ReactivateEnrollmentInput {
  enrollmentId: string;
  enrolledById: string;
  notes?: string;
}

interface EnrollmentSummary {
  id: string;
  userId: string;
  programmeId: string;
  status: string;
  source: string;
  enrolledAt: Date;
}

type EnrollmentErrorCode =
  | "INVALID_INPUT"
  | "LEARNER_NOT_FOUND"
  | "PROGRAMME_NOT_FOUND"
  | "ADMIN_NOT_FOUND"
  | "PAYMENT_REFERENCE_EXISTS"
  | "ALREADY_ENROLLED"
  | "PREVIOUS_ENROLLMENT_EXISTS"
  | "ENROLLMENT_NOT_FOUND"
  | "ENROLLMENT_NOT_CANCELLABLE"
  | "ENROLLMENT_NOT_REACTIVATABLE";

type EnrollmentResult =
  | {
      success: true;
      enrollment: EnrollmentSummary;
      alreadyExists?: boolean;
    }
  | {
      success: false;
      code: EnrollmentErrorCode;
      message: string;
    };

function failure(
  code: EnrollmentErrorCode,
  message: string,
): EnrollmentResult {
  return {
    success: false,
    code,
    message,
  };
}

export async function createEnrollment(
  input: CreateEnrollmentInput,
): Promise<EnrollmentResult> {
  const {
    userId,
    programmeId,
    source,
    enrolledById,
    paymentProvider,
    paymentReference,
    paymentAmount,
    paymentCurrency,
    notes,
  } = input;

  if (!userId || !programmeId) {
    return failure(
      "INVALID_INPUT",
      "Learner and programme are required.",
    );
  }

  if (source !== "manual" && source !== "payment") {
    return failure(
      "INVALID_INPUT",
      "Invalid enrollment source.",
    );
  }

  if (source === "manual" && !enrolledById) {
    return failure(
      "INVALID_INPUT",
      "An administrator is required for manual enrollment.",
    );
  }

  if (
    source === "payment" &&
    (
      !paymentProvider?.trim() ||
      !paymentReference?.trim() ||
      paymentAmount === undefined ||
      !Number.isFinite(paymentAmount) ||
      paymentAmount < 0 ||
      !paymentCurrency?.trim()
    )
  ) {
    return failure(
      "INVALID_INPUT",
      "Complete and valid payment information is required.",
    );
  }

  return db.transaction(async (tx) => {
    const learner = await tx.orm.public.User
      .where({
        id: userId,
        role: "learner",
        isActive: true,
      })
      .first();

    if (!learner) {
      return failure(
        "LEARNER_NOT_FOUND",
        "The selected learner does not exist or is inactive.",
      );
    }

    const programme = await tx.orm.public.Programme
      .where({
        id: programmeId,
        isActive: true,
      })
      .first();

    if (!programme) {
      return failure(
        "PROGRAMME_NOT_FOUND",
        "The selected programme does not exist or is inactive.",
      );
    }

    if (source === "manual" && enrolledById) {
      const admin = await tx.orm.public.User
        .where({
          id: enrolledById,
          role: "admin",
          isActive: true,
        })
        .first();

      if (!admin) {
        return failure(
          "ADMIN_NOT_FOUND",
          "The administrator responsible for this enrollment is invalid.",
        );
      }
    }

    if (source === "payment" && paymentReference) {
      const existingPayment = await tx.orm.public.Enrollment
        .where({
          paymentReference: paymentReference.trim(),
        })
        .first();

      if (existingPayment) {
        return failure(
          "PAYMENT_REFERENCE_EXISTS",
          "This payment reference has already been processed.",
        );
      }
    }

    const existingEnrollment = await tx.orm.public.Enrollment
      .where({
        userId,
        programmeId,
      })
      .first();

    if (existingEnrollment) {
      if (existingEnrollment.status === "active") {
        return failure(
          "ALREADY_ENROLLED",
          "This learner is already enrolled in the programme.",
        );
      }

      return failure(
        "PREVIOUS_ENROLLMENT_EXISTS",
        "This learner has a previous enrollment. Use the reactivation process where eligible.",
      );
    }

    const enrollment = await tx.orm.public.Enrollment.create({
      userId,
      programmeId,
      status: "active",
      source,
      enrolledById: source === "manual" ? enrolledById : null,
      paymentProvider:
        source === "payment" ? paymentProvider?.trim() : null,
      paymentReference:
        source === "payment" ? paymentReference?.trim() : null,
      paymentAmount: source === "payment" ? String(paymentAmount) : null,
      paymentCurrency:
        source === "payment" ? paymentCurrency?.trim().toUpperCase() : null,
      notes: notes?.trim() || null,
    });

    await tx.orm.public.EnrollmentEvent.create({
      enrollmentId: enrollment.id,
      eventType: "created",
      source,
      actorUserId: source === "manual" ? enrolledById : null,
      notes: notes?.trim() || null,
    });

    return {
      success: true,
      enrollment: {
        id: enrollment.id,
        userId: enrollment.userId,
        programmeId: enrollment.programmeId,
        status: enrollment.status,
        source: enrollment.source,
        enrolledAt: enrollment.enrolledAt,
      },
    };
  });
}

export async function reactivateEnrollment(
  input: ReactivateEnrollmentInput,
): Promise<EnrollmentResult> {
  const { enrollmentId, enrolledById, notes } = input;

  if (!enrollmentId || !enrolledById) {
    return failure(
      "INVALID_INPUT",
      "Enrollment and administrator are required.",
    );
  }

  return db.transaction(async (tx) => {
    const admin = await tx.orm.public.User
      .where({
        id: enrolledById,
        role: "admin",
        isActive: true,
      })
      .first();

    if (!admin) {
      return failure(
        "ADMIN_NOT_FOUND",
        "The administrator responsible for reactivation is invalid.",
      );
    }
  
    const enrollment = await tx.orm.public.Enrollment
      .where({
        id: enrollmentId,
      })
      .first();

    if (!enrollment) {
      return failure(
        "ENROLLMENT_NOT_FOUND",
        "Enrollment not found.",
      );
    }

    if (enrollment.status === "active") {
      return failure(
        "ALREADY_ENROLLED",
        "This enrollment is already active.",
      );
    }

    if (enrollment.status !== "cancelled") {
      return failure(
        "ENROLLMENT_NOT_REACTIVATABLE",
        "Only cancelled enrollments can be reactivated. Suspended and completed enrollments require their respective management actions.",
      );
    }

    const learner = await tx.orm.public.User
      .where({
        id: enrollment.userId,
        role: "learner",
        isActive: true,
      })
      .first();

    if (!learner) {
      return failure(
        "LEARNER_NOT_FOUND",
        "The learner account does not exist or is inactive.",
      );
    }

    const programme = await tx.orm.public.Programme
      .where({
        id: enrollment.programmeId,
        isActive: true,
      })
      .first();

    if (!programme) {
      return failure(
        "PROGRAMME_NOT_FOUND",
        "The programme does not exist or is inactive.",
      );
    }

   const enrolledAt = new Date();

    await tx.orm.public.Enrollment
      .where({
        id: enrollmentId,
      })
      .update({
        status: "active",
        enrolledAt,
        completedAt: null,
        enrolledById,
        notes: notes?.trim() || enrollment.notes,
      });

    await tx.orm.public.EnrollmentEvent.create({
      enrollmentId,
      eventType: "reactivated",
      source: "manual",
      actorUserId: enrolledById,
      notes: notes?.trim() || null,
    });

    return {
      success: true,
      enrollment: {
        id: enrollment.id,
        userId: enrollment.userId,
        programmeId: enrollment.programmeId,
        status: "active",
        source: enrollment.source,
        enrolledAt,
      },
    }
  });
}


interface ChangeEnrollmentStatusInput {
  enrollmentId: string;
  actorUserId: string;
  status: "active" | "suspended" | "completed" | "cancelled";
  notes?: string;
}

export async function changeEnrollmentStatus(
  input: ChangeEnrollmentStatusInput,
): Promise<EnrollmentResult> {
  const { enrollmentId, actorUserId, status, notes } = input;

  if (!enrollmentId || !actorUserId) {
    return failure(
      "INVALID_INPUT",
      "Enrollment and administrator are required.",
    );
  }

  return db.transaction(async (tx) => {
    const admin = await tx.orm.public.User
      .where({
        id: actorUserId,
        role: "admin",
        isActive: true,
      })
      .first();

    if (!admin) {
      return failure(
        "ADMIN_NOT_FOUND",
        "The administrator responsible for this action is invalid.",
      );
    }

    const enrollment = await tx.orm.public.Enrollment
      .where({ id: enrollmentId })
      .first();

    if (!enrollment) {
      return failure(
        "ENROLLMENT_NOT_FOUND",
        "Enrollment not found.",
      );
    }

    let eventType:
      | "suspended"
      | "unsuspended"
      | "completed"
      | "cancelled";

    if (status === "suspended") {
      if (enrollment.status !== "active") {
        return failure(
          "ENROLLMENT_NOT_REACTIVATABLE",
          "Only active enrollments can be suspended.",
        );
      }

      eventType = "suspended";
    } else if (status === "active") {
      if (enrollment.status !== "suspended") {
        return failure(
          enrollment.status === "active"
            ? "ALREADY_ENROLLED"
            : "ENROLLMENT_NOT_REACTIVATABLE",
          enrollment.status === "active"
            ? "This enrollment is already active."
            : "Only suspended enrollments can be restored through this action. Cancelled enrollments require reactivation.",
        );
      }

      eventType = "unsuspended";
    } else if (status === "completed") {
      if (enrollment.status !== "active") {
        return failure(
          "ENROLLMENT_NOT_REACTIVATABLE",
          "Only active enrollments can be marked as completed.",
        );
      }

      eventType = "completed";
    } else {
      if (
        enrollment.status !== "active" &&
        enrollment.status !== "suspended"
      ) {
        return failure(
          "ENROLLMENT_NOT_CANCELLABLE",
          "Only active or suspended enrollments can be cancelled.",
        );
      }

      eventType = "cancelled";
    }

    const occurredAt = new Date();

    await tx.orm.public.Enrollment
      .where({ id: enrollmentId })
      .update({
        status,
        completedAt: status === "completed" ? occurredAt : null,
        notes: notes?.trim() || enrollment.notes,
      });

    await tx.orm.public.EnrollmentEvent.create({
      enrollmentId,
      eventType,
      source: "manual",
      actorUserId,
      notes: notes?.trim() || null,
    });

    return {
      success: true,
      enrollment: {
        id: enrollment.id,
        userId: enrollment.userId,
        programmeId: enrollment.programmeId,
        status,
        source: enrollment.source,
        enrolledAt: enrollment.enrolledAt,
      },
    };
  });
}
