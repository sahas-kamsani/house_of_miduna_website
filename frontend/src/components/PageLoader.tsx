"use client";

import React from "react";

export default function PageLoader({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="py-20 flex flex-col items-center justify-center gap-3 text-center">
      <div className="w-8 h-8 rounded-full border-2 border-[#dccbbb] border-t-[#501422] animate-spin" />
      <p className="text-xs uppercase tracking-[2px] text-[#895a21]">{label}</p>
    </div>
  );
}
