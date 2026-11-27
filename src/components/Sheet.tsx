import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { IconX } from "@/components/Icons";

/**
 * Bottom sheet on phones (thumb-reachable, full width), a centered dialog from
 * md up. Body scrolls; the footer stays docked above the home indicator.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
  bodyClassName,
  onOpenAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  onOpenAutoFocus?: (e: Event) => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/50 data-[state=open]:animate-overlay-in" />
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4">
          <DialogPrimitive.Content
            onOpenAutoFocus={onOpenAutoFocus}
            className={cn(
              "card animate-sheet-in relative flex max-h-[92dvh] w-full flex-col rounded-b-none border-b-0 shadow-[0_-2px_0_rgba(0,0,0,0.06)] md:max-h-[85dvh] md:max-w-[520px] md:rounded-b-[8px] md:border-b-[1.5px] md:shadow-[0_4px_0_rgba(0,0,0,0.15)]",
              className,
            )}
          >
            <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line md:hidden" aria-hidden />
            <div className="flex shrink-0 items-start gap-3 px-[18px] pt-3 pb-3 md:px-5 md:pt-5">
              <div className="min-w-0 flex-1">
                <DialogPrimitive.Title className="text-lg font-extrabold tracking-tight text-ink">
                  {title}
                </DialogPrimitive.Title>
                {description ? (
                  <DialogPrimitive.Description className="mt-0.5 text-sm text-muted">
                    {description}
                  </DialogPrimitive.Description>
                ) : (
                  <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
                )}
              </div>
              <DialogPrimitive.Close aria-label="סגירה" className="btn-ghost -me-2 -mt-1 h-[34px] w-[34px] p-0">
                <IconX className="text-lg" />
              </DialogPrimitive.Close>
            </div>
            <div className={cn("min-h-0 flex-1 overflow-y-auto px-[18px] pb-4 md:px-5", bodyClassName)}>
              {children}
            </div>
            {footer && (
              <div className="shrink-0 border-t-[1.5px] border-line bg-white px-[18px] pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:rounded-b-[8px] md:px-5 md:pb-4">
                {footer}
              </div>
            )}
          </DialogPrimitive.Content>
        </div>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
