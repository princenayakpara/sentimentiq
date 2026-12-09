import { NextRequest } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/models/user";
import { hashPassword } from "@/lib/auth/password";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { handleApiError, jsonError, jsonOk, readJsonBody } from "@/lib/api/errors";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(1024),
});

export async function POST(request: NextRequest) {
  try {
    const rateLimitError = enforceRateLimit(request, "auth:register", 10, 15 * 60_000);
    if (rateLimitError) return rateLimitError;

    const secret = process.env.AUTH_SECRET?.trim() ?? "";
    if (secret.length < 32) {
      return jsonError("Authentication is not configured on the server.", 503, "AUTH_NOT_CONFIGURED");
    }

    const body = await readJsonBody(request, 16 * 1024);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ?? "Invalid registration details.",
        400,
        "VALIDATION_ERROR",
      );
    }

    const email = parsed.data.email.toLowerCase();
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (adminEmail && email === adminEmail) {
      return jsonError("An account with this email already exists.", 409, "EMAIL_EXISTS");
    }

    await connectToDatabase();

    const existing = await UserModel.findOne({ email }).select("_id").lean();
    if (existing) {
      return jsonError("An account with this email already exists.", 409, "EMAIL_EXISTS");
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const created = await UserModel.create({
      name: parsed.data.name,
      email,
      passwordHash,
      role: "user",
    });

    return jsonOk(
      {
        user: {
          id: created._id.toString(),
          name: created.name,
          email: created.email,
          role: created.role,
        },
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
