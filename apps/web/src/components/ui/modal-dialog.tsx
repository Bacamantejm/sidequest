"use client";

import * as React from "react";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  lightDismiss?: boolean;
  children: React.ReactNode;
}

/**
 * Accessible modal dialog built on the native <dialog> element (showModal()).
 * Avoids redundant role="dialog" / aria-modal and uses overscroll-behavior: contain via CSS.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  description,
  lightDismiss = true,
  children,
}: ModalDialogProps) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  const pressedOutsideRef = React.useRef(false);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = React.useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = "";
    }
    onClose();
  }, [onClose]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: lightDismiss ? "any" : "closerequest" } as Record<string, string>)}
      onClose={handleClose}
      onPointerDown={(e) => {
        if (!lightDismiss || !dialogRef.current) return;
        pressedOutsideRef.current = isOutsideDialog(e, dialogRef.current);
      }}
      onPointerUp={(e) => {
        if (!lightDismiss || !dialogRef.current) return;
        if (!("closedBy" in HTMLDialogElement.prototype)) {
          if (pressedOutsideRef.current && isOutsideDialog(e, dialogRef.current)) {
            dialogRef.current.close();
          }
        }
        pressedOutsideRef.current = false;
      }}
      className="m-auto max-h-[90dvh] w-[min(94vw,32rem)] overflow-y-auto overscroll-contain rounded-2xl border bg-card p-5 text-card-foreground shadow-elevated sm:p-6"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <h1 id={titleId} className="text-xl font-bold tracking-tight">
            {title}
          </h1>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close dialog"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-sm font-semibold hover:bg-muted"
          >
            ✕
          </button>
        </div>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        {children}
      </div>
    </dialog>
  );
}
