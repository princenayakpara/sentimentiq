import "next-auth";
import type { DefaultSession } from "next-auth";

export type AppUserRole = "admin" | "user";

declare module "next-auth" {
  interface User {
    role?: AppUserRole;
  }
  interface Session {
    user: {
      role?: AppUserRole;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: AppUserRole;
  }
}
