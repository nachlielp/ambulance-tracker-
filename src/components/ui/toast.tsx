import * as React from "react"

import { cn } from "@/lib/utils"

type ToastVariant = "default" | "success" | "danger"
type ToastAction = { label: string; onClick: () => void }
type ToastOptions = { action?: ToastAction; duration?: number }
type ToastItem = { id: number; message: string; variant: ToastVariant; action?: ToastAction }

type ToastContextValue = {
  toast: (message: string, variant?: ToastVariant, options?: ToastOptions) => void
}

const ToastContext = React.createContext<ToastContextValue | null>(null)

/**
 * Wrap the app once; call `useToast().toast("Saved")` anywhere below it.
 * Pass `{ action: { label: "ביטול", onClick } }` for an Undo toast — it stays
 * up longer so there is time to reach the button.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])
  const nextId = React.useRef(0)

  const dismiss = React.useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = React.useCallback(
    (message: string, variant: ToastVariant = "default", options: ToastOptions = {}) => {
      const id = nextId.current++
      // Keep at most 3 on screen so a burst of actions doesn't stack up the page.
      setToasts((prev) => [...prev.slice(-2), { id, message, variant, action: options.action }])
      window.setTimeout(() => dismiss(id), options.duration ?? (options.action ? 6000 : 2600))
    },
    [dismiss]
  )

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+var(--dock,0px)+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "animate-content-in pointer-events-auto flex max-w-full items-center gap-3 rounded-md border-[1.5px] py-2 ps-4 text-sm font-semibold shadow-[0_2px_0_rgba(0,0,0,0.4)]",
              t.action ? "pe-1.5" : "pe-4",
              t.variant === "danger" ? "border-danger-dark bg-danger text-white" : "border-black bg-ink text-white"
            )}
          >
            <span className="min-w-0">
              {t.variant === "success" && <span className="me-1.5 text-[#7ddc5a]">✓</span>}
              {t.message}
            </span>
            {t.action && (
              <button
                type="button"
                className="h-[30px] shrink-0 cursor-pointer rounded-[5px] bg-white/15 px-3 text-[13px] font-bold text-white hover:bg-white/25"
                onClick={() => {
                  dismiss(t.id)
                  t.action!.onClick()
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = React.useContext(ToastContext)
  if (!ctx) throw new Error("useToast must be used within a <ToastProvider>")
  return ctx
}
