
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { db } from "@/prisma/db";

// ============================================================
// ADMIN SESSION CONFIGURATION
// ============================================================

const ADMIN_COOKIE_NAME = "mathbridge_admin_session";
const ADMIN_SESSION_DURATION = 60 * 60 * 8; // 8 hours

function getAdminSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "ADMIN_SESSION_SECRET must be configured with at least 32 characters.",
    );
  }

  return new TextEncoder().encode(secret);
}

// ============================================================
// LEARNER SESSION CONFIGURATION
// ============================================================

const LEARNER_COOKIE_NAME = "mathbridge_learner_session";
const LEARNER_SESSION_DURATION = 60 * 60 * 8; // 8 hours

function getLearnerSessionSecret() {
  const secret = process.env.LEARNER_SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "LEARNER_SESSION_SECRET must be configured with at least 32 characters.",
    );
  }

  return new TextEncoder().encode(secret);
}

// ============================================================
// ADMIN AUTHENTICATION
// ============================================================

export async function createAdminSession(userId: string) {
  const token = await new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_SESSION_DURATION}s`)
    .setIssuer("mathbridge-academy")
    .setAudience("mathbridge-admin")
    .sign(getAdminSessionSecret());

  const cookieStore = await cookies();

  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_DURATION,
  });
}

export async function getCurrentAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(
      token,
      getAdminSessionSecret(),
      {
        algorithms: ["HS256"],
        issuer: "mathbridge-academy",
        audience: "mathbridge-admin",
      },
    );

    if (
      typeof payload.sub !== "string" ||
      payload.role !== "admin"
    ) {
      return null;
    }

    const user = await db.orm.public.User
      .where({ id: payload.sub })
      .first();

    if (
      !user ||
      user.role !== "admin" ||
      !user.isActive
    ) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    };
  } catch {
    return null;
  }
}

export async function destroyAdminSession() {
  const cookieStore = await cookies();

  cookieStore.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

// ============================================================
// LEARNER AUTHENTICATION
// ============================================================

export async function createLearnerSession(userId: string) {
  const token = await new SignJWT({ role: "learner" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${LEARNER_SESSION_DURATION}s`)
    .setIssuer("mathbridge-academy")
    .setAudience("mathbridge-learner")
    .sign(getLearnerSessionSecret());

  const cookieStore = await cookies();

  cookieStore.set(LEARNER_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: LEARNER_SESSION_DURATION,
  });
}

export async function getCurrentLearner() {
  const cookieStore = await cookies();
  const token = cookieStore.get(LEARNER_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(
      token,
      getLearnerSessionSecret(),
      {
        algorithms: ["HS256"],
        issuer: "mathbridge-academy",
        audience: "mathbridge-learner",
      },
    );

    if (
      typeof payload.sub !== "string" ||
      payload.role !== "learner"
    ) {
      return null;
    }

    const user = await db.orm.public.User
      .where({ id: payload.sub })
      .first();

    if (
      !user ||
      user.role !== "learner" ||
      !user.isActive
    ) {
      return null;
    }

    const profile = await db.orm.public.LearnerProfile
      .where({ userId: user.id })
      .first();

    if (!profile) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      learnerProfileId: profile.id,
      currentClassLevelId: profile.currentClassLevelId,
    };
  } catch {
    return null;
  }
}

export async function destroyLearnerSession() {
  const cookieStore = await cookies();

  cookieStore.set(LEARNER_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
