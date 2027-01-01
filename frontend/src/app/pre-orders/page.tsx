"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function PreOrdersRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/#shop");
  }, [router]);
  return null;
}
