import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/lib/auth"

/**
 * Call this at the top of every protected admin Server Component.
 * Returns the session. Redirects to /admin/login if not authenticated.
 */
export async function requireAdmin() {
  const session = await getServerSession(authOptions)
  if (!session || (session.user as { role?: string })?.role !== "admin") {
    redirect("/admin/login")
  }
  return session
}
