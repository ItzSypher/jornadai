export function isProtectedSuperAdmin(roles: readonly { role: string }[]) {
  return roles.some((row) => row.role === "super_admin");
}