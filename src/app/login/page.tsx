"use client";

import { destination } from "@/lib/destination";
import { track } from "@/lib/track";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Outer export — Suspense wrapper is required because useSearchParams() must
// be inside a Suspense boundary during prerender (Next.js 15+ requirement).
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string>("");
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const next = destination(searchParams.get("next"), searchParams.get("intent"), searchParams.get("interval"));
  const reason = searchParams.get("reason");

  async function sendMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setError("");
    try {
      const supabase = createClient();
      document.cookie = "pt_next=" + encodeURIComponent(next) + "; Max-Age=3600; Path=/; SameSite=Lax; Secure";
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (error) throw error;
      track("magic_link_requested");
      setStatus("sent");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  if (status === "sent") {
    return (
      <main className="mx-auto max-w-md px-4 py-8 sm:px-6 sm:py-20 text-center">
        <h1 className="mb-4 text-4xl">
          Check your <em className="text-terra">email</em>.
        </h1>
        <p className="text-slate">
          We sent a magic link to <strong className="text-ink wrap-anywhere">{email}</strong>. Open the link in this same browser and profile. If your email app opens a different browser, copy the link here instead.
        </p>
        <p className="label mt-10">Didn&apos;t arrive? Check spam, or try again in a minute.</p>
        <button className="btn btn-light mt-4" onClick={() => setStatus("idle")}>Resend or change email</button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-8 sm:px-6 sm:py-20">
      <p className="label mb-4">§ Sign in</p>
      <h1 className="mb-3 text-4xl">
        Sign in or create a free account
      </h1>
      <p className="text-slate mb-5">
        Enter your email. We&apos;ll send a one-click magic link. No password to remember.
      </p>

      {searchParams.has("error") && <p className="mb-5 text-terra" role="alert">This link expired or opened in another browser. Request a fresh link here and open only the newest one.</p>}
      {next.startsWith("/pricing?") && <p className="mb-5">You’ll review your selected plan after signing in. No payment yet.</p>}
      {reason === "inactive" && (
        <p className="mb-6 rounded-xl border border-rule bg-paper-light px-4 py-3 text-sm text-slate" role="status">
          You were signed out after seven days without activity. Sign in again to continue.
        </p>
      )}
      {reason === "manual" && (
        <p className="mb-6 rounded-xl border border-rule bg-paper-light px-4 py-3 text-sm text-slate" role="status">
          You&apos;re signed out.
        </p>
      )}

      <form onSubmit={sendMagicLink} className="space-y-4">
        <label className="block">
          <span className="label mb-2 block">Email address</span>
          <input
            type="email"
            required
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="your@email.com"
            className="input"
            disabled={status === "sending"}
          />
        </label>
        <button
          type="submit"
          className="btn w-full justify-center"
          disabled={status === "sending" || !email}
        >
          {status === "sending" ? "Sending…" : "Send magic link →"}
        </button>
      </form>

      {error && (
        <p className="mt-6 text-sm text-terra">{error}</p>
      )}

      <p className="label mt-12">
        Prefer to try a photo first?{" "}
        <a href="/analyze" className="text-ink hover:text-terra underline-offset-2 underline">
          Try one guest photo
        </a>
      </p>
    </main>
  );
}
