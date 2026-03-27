import { Card, Text } from "@heroui/react";

type PlaceholderPageProps = {
  title: string;
  description: string;
};

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <Card className="max-w-3xl border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm shadow-slate-200/60 backdrop-blur-sm">
      <Card.Header>
        <Card.Title className="seo-display text-xl tracking-tight text-[var(--seo-ink)]">{title}</Card.Title>
      </Card.Header>
      <Card.Content className="pt-0">
        <Text className="text-[var(--seo-mute)] leading-relaxed">{description}</Text>
      </Card.Content>
    </Card>
  );
}
