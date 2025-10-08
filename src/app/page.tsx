"use client"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import LoadingSpinner from "@/components/LoadingSpinner"

export default function HomePage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    // While the session status is being determined, do nothing.
    // The LoadingSpinner will be displayed.
    if (status === "loading") return

    // If a session exists (user is authenticated), redirect them to the dashboard.
    if (session) {
      router.push("/dashboard")
    } else {
      // If there is no session (user is not authenticated),
      // redirect them to the new public landing page.
      router.push("/landing")
    }
  }, [session, status, router])

  // Show a loading spinner while the redirection logic processes.
  return <LoadingSpinner />
}
