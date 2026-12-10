import { id } from '@/i18n/id';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-4 px-6 py-12">
      <p className="font-scoreboard text-sm font-medium text-accent">{id.foundation.statusLabel}</p>
      <h1 className="text-3xl font-bold tracking-tight text-ink">{id.meta.title}</h1>
      <p className="text-base text-ink-muted">{id.foundation.subtitle}</p>
    </main>
  );
}
