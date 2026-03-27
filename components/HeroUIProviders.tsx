"use client";

import { RouterProvider } from "@heroui/react";
import { useRouter } from "next/navigation";

export function HeroUIProviders({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <RouterProvider navigate={(href, _options) => router.push(String(href))}>
      {children}
    </RouterProvider>
  );
}
