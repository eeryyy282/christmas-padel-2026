import { redirect } from 'next/navigation';
import { AdminLoginForm, type LoginTournamentSummary } from '@/components/admin/admin-login-form';
import { id as copy } from '@/i18n/id';
import { formatIndonesianDate, parseRulesConfig } from '@/lib/public-helpers';
import { getActiveTournamentSnapshot } from '@/lib/queries/tournament';
import { getAdminAccessState } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  const [access, snapshotResult] = await Promise.all([
    getAdminAccessState(),
    getActiveTournamentSnapshot(),
  ]);

  if (access.status === 'authorized') {
    redirect('/admin');
  }

  const activeTournament = snapshotResult.ok ? snapshotResult.snapshot?.tournament : undefined;
  const parsedRules = activeTournament ? parseRulesConfig(activeTournament.rules_config) : null;

  const tournamentSummary: LoginTournamentSummary = activeTournament
    ? {
        title: activeTournament.title,
        categoryLabel:
          parsedRules?.announcement.categoryLabel ?? copy.admin.login.fallbackCategoryBadge,
        venue: activeTournament.venue,
        formattedDate: formatIndonesianDate(activeTournament.event_date),
        timeRangeLabel: activeTournament.time_range_label,
        courtCount: activeTournament.court_count,
      }
    : {
        title: copy.admin.login.fallbackTournamentTitle,
        categoryLabel: copy.admin.login.fallbackCategoryBadge,
        venue: copy.admin.login.fallbackVenue,
        formattedDate: copy.admin.login.fallbackDate,
        timeRangeLabel: copy.admin.login.fallbackTimeRange,
        courtCount: copy.admin.login.fallbackCourtCount,
      };

  return <AdminLoginForm tournamentSummary={tournamentSummary} />;
}
