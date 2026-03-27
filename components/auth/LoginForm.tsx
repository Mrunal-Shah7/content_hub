"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Input, Label, Text, TextField } from "@heroui/react";
import { FullScreenLoadingOverlay } from "@/components/ui/FullScreenLoadingOverlay";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? "Sign in failed");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-xl shadow-slate-300/40 backdrop-blur-sm">
        <Card.Header className="flex flex-col gap-1 pb-2 text-center">
          <Card.Title className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
            SEO Content Platform
          </Card.Title>
          <Card.Description className="text-[var(--seo-mute)]">Sign in to your workspace</Card.Description>
        </Card.Header>
        <Card.Content>
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <TextField.Root name="email" type="email" isRequired isDisabled={loading} className="flex flex-col gap-1.5">
              <Label>Email</Label>
              <Input
                value={email}
                onChange={(ev) => setEmail(ev.target.value)}
                autoComplete="email"
                placeholder="you@agency.com"
              />
            </TextField.Root>
            <TextField.Root name="password" type="password" isRequired isDisabled={loading} className="flex flex-col gap-1.5">
              <Label>Password</Label>
              <Input
                value={password}
                onChange={(ev) => setPassword(ev.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
              />
            </TextField.Root>
            {error ? (
              <Text className="text-center text-sm text-red-600" role="alert">
                {error}
              </Text>
            ) : null}
            <Button
              type="submit"
              className="mt-1 w-full bg-[var(--seo-accent)] font-semibold text-[var(--seo-void)]"
              isDisabled={loading}
            >
              Sign In
            </Button>
          </form>
        </Card.Content>
      </Card>

      <FullScreenLoadingOverlay show={loading} message="Signing in…" />
    </>
  );
}
