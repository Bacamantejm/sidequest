"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error boundary:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-[#131525] px-4 text-[#f3f4fb]">
        <div className="w-full max-w-md rounded-2xl border border-[#2f3554] bg-[#1b2038] p-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Unable to load SideQuest</h1>
          <p className="mt-2 text-sm text-[#a6aecb]">
            Please refresh the page or try again in a moment.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-[#f4bf4f] px-5 text-sm font-semibold text-[#181b2c] transition active:scale-95"
          >
            Reload Page
          </button>
        </div>
      </body>
    </html>
  );
}
