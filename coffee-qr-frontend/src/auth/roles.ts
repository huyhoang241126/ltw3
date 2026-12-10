export const ROLES = ['ADMIN', 'STAFF', 'KITCHEN', 'CUSTOMER'] as const;
export type Role = (typeof ROLES)[number];

export interface AuthUser {
  username: string;
  role: Role;
}
