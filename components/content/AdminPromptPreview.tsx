"use client";

import { Accordion, Button, Label, TextArea } from "@heroui/react";

type Props = {
  systemPrompt: string;
  userPrompt: string;
  onSystemChange: (v: string) => void;
  onUserChange: (v: string) => void;
  onResetToAssembled: () => void;
  disabled?: boolean;
};

export function AdminPromptPreview({
  systemPrompt,
  userPrompt,
  onSystemChange,
  onUserChange,
  onResetToAssembled,
  disabled = false,
}: Props) {
  return (
    <div className="mt-6 border-t border-[var(--seo-border)] pt-6">
      <Accordion.Root defaultExpandedKeys={[]}>
        <Accordion.Item id="admin-prompts" className="border border-[var(--seo-border)] rounded-lg bg-slate-50/80">
          <Accordion.Heading>
            <Accordion.Trigger className="flex w-full items-center justify-between px-4 py-3 text-left">
              <span className="text-sm font-semibold text-[var(--seo-ink)]">
                Admin — full prompt preview
              </span>
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="space-y-4 px-4 pb-4">
              <Button size="sm" variant="secondary" type="button" onPress={onResetToAssembled} isDisabled={disabled}>
                Reset to auto-assembled
              </Button>
              <div className="flex flex-col gap-1.5">
                <Label>System prompt</Label>
                <TextArea
                  value={systemPrompt}
                  onChange={(e) => onSystemChange(e.target.value)}
                  disabled={disabled}
                  className="min-h-[12rem] font-mono text-sm leading-relaxed"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>User prompt</Label>
                <TextArea
                  value={userPrompt}
                  onChange={(e) => onUserChange(e.target.value)}
                  disabled={disabled}
                  className="min-h-[12rem] font-mono text-sm leading-relaxed"
                />
              </div>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    </div>
  );
}
