"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error boundary caught:", error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6 py-20">
      <div className="max-w-md w-full bg-white border border-[#e8e2d8] rounded-3xl p-8 text-center space-y-4 luxury-shadow">
        <p className="text-[10px] uppercase tracking-[2.4px] text-[#895a21]">Something went wrong</p>
        <h1 className="font-serif-display text-3xl text-[#501422]">We hit a small hiccup</h1>
        <p className="text-xs text-[#756e67] leading-relaxed">
          Please try again, or head back to the homepage to continue browsing House of Midhuna.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="h-10 px-6 rounded-full bg-[#45151d] text-white text-[11px] uppercase tracking-wider hover:bg-[#79152a]"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="h-10 px-6 rounded-full border border-[#45151d] text-[#45151d] text-[11px] uppercase tracking-wider inline-flex items-center hover:bg-[#f6f3ec]"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
