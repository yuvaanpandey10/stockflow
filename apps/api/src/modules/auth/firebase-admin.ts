import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";

export function getFirebaseAdminAuth() {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    throw new AppError(
      "Firebase Authentication is not configured on the server.",
      503,
    );
  }

  let serviceAccount: {
    project_id?: string;
    client_email?: string;
    private_key?: string;
  };
  try {
    serviceAccount = JSON.parse(
      env.FIREBASE_SERVICE_ACCOUNT_JSON,
    ) as typeof serviceAccount;
  } catch {
    throw new AppError("Firebase server credentials are invalid.", 503);
  }

  if (
    !serviceAccount.project_id ||
    !serviceAccount.client_email ||
    !serviceAccount.private_key
  ) {
    throw new AppError("Firebase server credentials are incomplete.", 503);
  }

  const app =
    getApps().find((candidate) => candidate.name === "stockflow-firebase") ??
    initializeApp(
      {
        credential: cert({
          projectId: serviceAccount.project_id,
          clientEmail: serviceAccount.client_email,
          privateKey: serviceAccount.private_key.replace(/\\n/g, "\n"),
        }),
      },
      "stockflow-firebase",
    );

  return getAuth(app);
}
