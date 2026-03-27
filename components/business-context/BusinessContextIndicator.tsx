"use client";

import Link from "next/link";
import { Text } from "@heroui/react";

type Props = {
  hasBusinessContext: boolean;
};

export function BusinessContextIndicator({ hasBusinessContext }: Props) {
  if (hasBusinessContext) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
        <Text className="text-xs font-medium text-emerald-800">
          Business context available — will be included in the prompt.
        </Text>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
      <Text className="text-xs font-medium text-amber-900">
        No business context set for this client. Generated content may use generic placeholders.{" "}
        <Link href="/business-context" className="underline underline-offset-2">
          Set it up in Business Info
        </Link>
        .
      </Text>
    </div>
  );
}
