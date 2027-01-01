"use client";

import React from "react";
import { Instagram, ExternalLink } from "lucide-react";
import PageLoader from "@/components/PageLoader";

export interface InstagramFeedItem {
  id: number | string;
  shortcode?: string;
  media_type?: string;
  is_video?: boolean;
  caption?: string;
  permalink?: string;
  embed_url?: string | null;
  image_url?: string | null;
  video_url?: string | null;
  source?: string;
}

interface Props {
  posts: InstagramFeedItem[];
  loading: boolean;
  handle?: string;
  profileUrl?: string;
}

function buildEmbedUrl(post: InstagramFeedItem): string | null {
  if (post.embed_url) return post.embed_url;
  if (post.shortcode) {
    const kind = post.media_type === "image" ? "p" : post.media_type === "video" ? "tv" : "reel";
    return `https://www.instagram.com/${kind}/${post.shortcode}/embed/`;
  }
  return null;
}

export default function InstagramReelsSection({
  posts,
  loading,
  handle = "@wardrobewins_3107",
  profileUrl = "https://www.instagram.com/wardrobewins_3107/",
}: Props) {
  if (!loading && posts.length === 0) {
    return null;
  }

  return (
    <section
      id="reels"
      className="max-w-[1440px] mx-auto px-[5%] sm:px-[6%] py-14 sm:py-20 text-center scroll-mt-20 border-t border-[#e8dfd1]"
    >
      <small className="inline-flex items-center gap-1.5 text-[11px] sm:text-[12px] uppercase tracking-[2.6px] text-[#895a21] font-medium">
        <Instagram size={13} />
        {handle}
      </small>
      <h2 className="font-serif-display font-medium text-[clamp(36px,3.6vw,64px)] leading-none text-[#501422] mt-3 mb-3">
        Style Reels &amp; Highlights
      </h2>
      <p className="text-sm text-[#6b5a51] max-w-lg mx-auto mb-10">
        Watch our latest drapes, festive edits &amp; behind-the-scenes stories straight from Instagram.
      </p>

      {loading ? (
        <PageLoader label="Loading reels..." />
      ) : (
        <div
          className={`grid gap-6 justify-center ${
            posts.length === 1
              ? "grid-cols-1 max-w-[380px] mx-auto"
              : posts.length === 2
              ? "grid-cols-1 sm:grid-cols-2 max-w-[780px] mx-auto"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          }`}
        >
          {posts.map((post) => {
            const embedUrl = buildEmbedUrl(post);
            const permalink = post.permalink || profileUrl;
            const title = post.caption || `${handle} ${post.media_type || "reel"}`;
            return (
              <div
                key={String(post.id)}
                className="bg-white border border-[#e8e0d3] rounded-2xl overflow-hidden shadow-xs flex flex-col text-left"
              >
                {embedUrl ? (
                  <div className="relative w-full bg-[#f6ecdc] h-[540px] sm:h-[580px]">
                    <iframe
                      src={embedUrl}
                      title={title}
                      loading="lazy"
                      allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                ) : post.video_url ? (
                  <video
                    src={post.video_url}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-[460px] object-cover bg-black"
                  />
                ) : post.image_url ? (
                  <img
                    src={post.image_url}
                    alt={title}
                    loading="lazy"
                    className="w-full h-[420px] object-cover"
                  />
                ) : null}

                <div className="p-4 flex items-center justify-between gap-3 border-t border-[#f0e9dd]">
                  <p className="text-xs text-[#501422] line-clamp-2 flex-1">
                    {post.caption || "Featured on Instagram"}
                  </p>
                  <a
                    href={permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 text-[10px] uppercase tracking-[1.4px] font-medium text-[#79152a] hover:underline"
                  >
                    Open <ExternalLink size={11} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-10">
        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 border border-[#501422] text-[#501422] px-7 py-3 text-[11px] uppercase tracking-[2px] hover:bg-[#501422] hover:text-[#fff8e9] transition-colors"
        >
          <Instagram size={13} /> Follow {handle} ↗
        </a>
      </div>
    </section>
  );
}
