"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/lib/context";

function ResetPasswordInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { toast } = useApp();
  const token = params.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast("Missing reset token. Please use the link from your email.", "error");
      return;
    }
    if (newPassword.length < 6) {
      toast("Password must be at least 6 characters.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast("Passwords do not match.", "error");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      setDone(true);
      toast("Password reset successfully!");
      setTimeout(() => router.push("/account"), 1800);
    } catch (err: any) {
      toast(err.message || "Could not reset password.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-6 py-16">
      <div className="bg-white border border-[#e8e2d8] rounded-3xl p-8 luxury-shadow space-y-6">
        <div className="text-center">
          <img src="/images/logo.png" alt="House of Midhuna" className="h-14 mx-auto mb-3 object-contain" />
          <h1 className="font-serif-display text-3xl text-[#2c2724]">Reset Password</h1>
          <p className="text-xs text-[#756e67] mt-1">Choose a new password for your account</p>
        </div>

        {done ? (
          <div className="text-center space-y-4 py-4">
            <CheckCircle2 size={44} className="mx-auto text-emerald-700" />
            <p className="text-sm text-[#2c2724]">Your password has been updated. Redirecting to Sign In...</p>
            <Link href="/account" className="inline-block px-6 py-2.5 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider">
              Go to Sign In
            </Link>
          </div>
        ) : !token ? (
          <div className="text-center space-y-4 py-4">
            <p className="text-sm text-rose-700">This password reset link is missing a valid token.</p>
            <Link href="/account" className="inline-block px-6 py-2.5 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider">
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-3.5">
            <div className="relative">
              <input
                type={showPw ? "text" : "password"}
                required
                minLength={6}
                placeholder="New Password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-11 pl-4 pr-11 rounded-xl border border-[#ddd5ca] text-sm focus:outline-none focus:border-[#79152a]"
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756e67] hover:text-[#45151d] p-1"
              >
                {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <input
              type={showPw ? "text" : "password"}
              required
              minLength={6}
              placeholder="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm focus:outline-none focus:border-[#79152a]"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 rounded-full bg-[#45151d] text-white text-[11px] font-medium uppercase tracking-[1.6px] hover:bg-[#79152a] disabled:opacity-50"
            >
              {busy ? "Updating..." : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm text-[#756e67]">Loading...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
