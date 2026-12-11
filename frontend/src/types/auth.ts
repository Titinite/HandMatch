import type { Role } from "@/domain/roles";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}
