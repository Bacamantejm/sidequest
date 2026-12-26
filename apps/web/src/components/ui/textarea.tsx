import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        "sq-field-control flex min-h-[96px] w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-base text-foreground shadow-sm placeholder:text-muted-foreground/80 hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm",
        className,
      )}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";
