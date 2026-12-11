import { renderTournamentOgImage } from '@/lib/og-tournament-card';

export const alt = 'Christmas Mini Tournament Padel Beginner 2026 - Pusat Skor Resmi';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

export default function OpenGraphImage() {
  return renderTournamentOgImage();
}
