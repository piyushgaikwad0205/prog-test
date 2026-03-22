import { useEffect, useRef, useCallback, useState } from "react"

export interface ProctoringEvent {
  type: "tab-switch" | "face-not-detected" | "fullscreen-exit" | "multiple-faces" | "no-face"
  timestamp: Date
  details?: string
}

export interface ProctoringState {
  warnings: number
  events: ProctoringEvent[]
  autoSubmitted: boolean
}

interface UseProctoringOptions {
  attemptId: string | null
  maxWarnings: number
  enableFaceDetection: boolean
  enableTabSwitch: boolean
  enableFullscreen: boolean
  onAutoSubmit: () => void
  onWarning: (type: string, count: number) => void
  initialWarnings?: number
  isActive?: boolean
}

export function useProctoring({
  attemptId,
  maxWarnings,
  enableFaceDetection,
  enableTabSwitch,
  enableFullscreen,
  onAutoSubmit,
  onWarning,
  initialWarnings = 0,
  isActive = true,
}: UseProctoringOptions) {
  const [state, setState] = useState<ProctoringState>({
    warnings: initialWarnings,
    events: [],
    autoSubmitted: false,
  })

  const stateRef = useRef(state)
  stateRef.current = state
  const autoSubmittedRef = useRef(false)

  // Log event to DB and update local state
  const logEvent = useCallback(
    async (type: ProctoringEvent["type"], details?: string) => {
      if (autoSubmittedRef.current) return

      const event: ProctoringEvent = { type, timestamp: new Date(), details }

      setState((prev) => {
        const newWarnings = prev.warnings + 1
        const newEvents = [...prev.events, event]

        if (attemptId) {
          fetch(`/api/attempts/${attemptId}/proctor`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ event, warnings: newWarnings }),
          }).catch(() => {})
        }

        onWarning(type, newWarnings)

        if (newWarnings >= maxWarnings && !autoSubmittedRef.current) {
          autoSubmittedRef.current = true
          setTimeout(() => onAutoSubmit(), 1500)
          return { warnings: newWarnings, events: newEvents, autoSubmitted: true }
        }

        return { warnings: newWarnings, events: newEvents, autoSubmitted: false }
      })
    },
    [attemptId, maxWarnings, onAutoSubmit, onWarning]
  )

  // Tab switch / visibility change
  useEffect(() => {
    if (!enableTabSwitch || !isActive) return
    const handleVisibility = () => {
      if (document.hidden) {
        logEvent("tab-switch", "Student switched to another tab or minimized browser")
      }
    }
    document.addEventListener("visibilitychange", handleVisibility)
    return () => document.removeEventListener("visibilitychange", handleVisibility)
  }, [enableTabSwitch, logEvent])

  // Fullscreen exit
  useEffect(() => {
    if (!enableFullscreen || !isActive) return
    const handleFullscreen = () => {
      if (!document.fullscreenElement) {
        logEvent("fullscreen-exit", "Student exited fullscreen mode")
      }
    }
    document.addEventListener("fullscreenchange", handleFullscreen)
    return () => document.removeEventListener("fullscreenchange", handleFullscreen)
  }, [enableFullscreen, logEvent])

  // Request fullscreen on mount
  const requestFullscreen = useCallback(() => {
    if (enableFullscreen && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {})
    }
  }, [enableFullscreen])

  return { state, logEvent, requestFullscreen }
}
