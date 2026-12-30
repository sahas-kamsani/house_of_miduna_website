"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { PolicyPage } from "@/lib/types";

function renderSimpleMarkdown(md: string) {
  return md.split("\n\n").map((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("## ")) {
      return <h2 key={idx} className="font-serif-display text-3xl text-[#2c2724] mt-6 mb-2">{trimmed.slice(3)}</h2>;
    }
    if (trimmed.startsWith("### ")) {
      return <h3 key={idx} className="font-serif-display text-2xl text-[#45151d] mt-5 mb-2">{trimmed.slice(4)}</h3>;
    }
    if (trimmed.startsWith("- ")) {
      return (
        <ul key={idx} className="list-disc pl-5 space-y-1.5 text-sm text-[#5e574f]">
          {trimmed.split("\n").map((line, li) => (
            <li key={li} dangerouslySetInnerHTML={{ __html: line.replace(/^- /, "").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>") }} />
          ))}
        </ul>
      );
    }
    if (trimmed.startsWith("1. ")) {
      return (
        <ol key={idx} className="list-decimal pl-5 space-y-1.5 text-sm text-[#5e574f]">
          {trimmed.split("\n").map((line, li) => (
            <li key={li} dangerouslySetInnerHTML={{ __html: line.replace(/^\d+\.\s*/, "").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>") }} />
          ))}
        </ol>
      );
    }
    return (
      <p
        key={idx}
        className="text-sm text-[#5e574f] leading-relaxed"
        dangerouslySetInnerHTML={{
          __html: trimmed
            .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*(.+?)\*/g, "<em>$1</em>"),
        }}
      />
    );
  });
}

export default function PolicyViewPage() {
  const { slug } = useParams<{ slug: string }>();
  const [policy, setPolicy] = useState<PolicyPage | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ policy: PolicyPage }>(`/policies/${slug}`)
      .then((d) => setPolicy(d.policy))
      .catch(() => setPolicy(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="py-24 text-center text-sm text-[#756e67]">Loading policy...</div>;
  if (!policy) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <h1 className="font-serif-display text-4xl">Policy page not found</h1>
        <Link href="/support" className="mt-4 inline-block underline text-[#79152a]">Back to Support</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-14">
      <p className="text-[10px] uppercase tracking-[2.4px] text-[#756e67] mb-2">Legal &amp; Policies</p>
      <h1 className="font-serif-display text-4xl sm:text-5xl text-[#2c2724] mb-2">{policy.title}</h1>
      <p className="text-xs text-[#9a8f84] border-b border-[#e8e2d8] pb-6 mb-8">
        Last updated: {formatDate(policy.updated_at)}
      </p>
      <article className="space-y-4">{renderSimpleMarkdown(policy.content_markdown)}</article>
    </div>
  );
}
