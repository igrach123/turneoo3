import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Users, Trophy, ChevronRight } from 'lucide-react';
import { useTournamentStore } from '../../stores/tournamentStore';
import { getRecentTournaments } from '../../lib/tournaments';
import type { Tournament } from '../../types';
import { Button, Card, CardContent, Badge } from '../../components/ui';

export function HomePage() {
  const { games } = useTournamentStore();
  const [featuredTournaments, setFeaturedTournaments] = useState<Tournament[]>([]);
  const [upcomingTournaments, setUpcomingTournaments] = useState<Tournament[]>([]);

  useEffect(() => {
    getRecentTournaments(20).then(tournaments => {
      // Mock featuring logic: just divide them up
      setFeaturedTournaments(tournaments.filter(t => t.status === 'registration_open' || t.status === 'draft').slice(0, 3));
      setUpcomingTournaments(tournaments.filter(t => t.status === 'in_progress').slice(0, 3));
    }).catch(console.error);
  }, []);

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { variant: 'success' | 'warning' | 'info' | 'error' | 'muted'; label: string }> = {
      registration_open: { variant: 'success', label: 'Registration Open' },
      registration_closed: { variant: 'warning', label: 'Registration Closed' },
      in_progress: { variant: 'warning', label: 'In Progress' },
      completed: { variant: 'muted', label: 'Completed' },
      cancelled: { variant: 'error', label: 'Cancelled' },
    };
    return statusMap[status] || { variant: 'info', label: status };
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      <section className="relative py-20 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--color-bg-primary)] via-[var(--color-bg-secondary)] to-[var(--color-bg-primary)] opacity-50" />
        <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(199, 132, 59, 0.1) 0%, transparent 50%)' }} />

        <div className="relative max-w-7xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-[var(--color-text-primary)] mb-6">
            Create. Compete.{' '}
            <span className="text-[var(--color-text-accent)]">Conquer.</span>
          </h1>
          <p className="text-xl text-[var(--color-text-secondary)] mb-8 max-w-2xl mx-auto">
            The ultimate esports tournament platform. Create tournaments, find opponents, and prove you're the best.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/browse">
              <Button size="lg">Browse Tournaments</Button>
            </Link>
            <Link to="/create">
              <Button variant="secondary" size="lg">Create Tournament</Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-[var(--color-text-primary)]">Featured Tournaments</h2>
            <Link to="/browse" className="flex items-center gap-1 text-[var(--color-text-accent)] hover:underline">
              View all <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredTournaments.map(tournament => {
              const status = getStatusBadge(tournament.status);
              return (
                <Link key={tournament.id} to={`/tournament/${tournament.id}`}>
                  <Card hover className="overflow-hidden h-full">
                    <div className="relative h-40 bg-[var(--color-bg-tertiary)]">
                      {tournament.bannerUrl ? (
                        <img src={tournament.bannerUrl} alt={tournament.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Trophy className="w-12 h-12 text-[var(--color-text-muted)]" />
                        </div>
                      )}
                      <div className="absolute top-3 right-3">
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </div>
                      <div className="absolute top-3 left-3">
                        <Badge variant="info">{tournament.gameName}</Badge>
                      </div>
                    </div>
                    <CardContent>
                      <h3 className="text-lg font-semibold text-[var(--color-text-primary)] mb-2 line-clamp-1">
                        {tournament.name}
                      </h3>
                      <p className="text-sm text-[var(--color-text-secondary)] mb-3 line-clamp-2">
                        {tournament.description}
                      </p>
                      <div className="flex items-center gap-4 text-sm text-[var(--color-text-muted)]">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {formatDate(tournament.startDate!)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          {tournament.participantCount}/{tournament.maxTeams}
                        </span>
                      </div>
                      {tournament.prizePool && (
                        <div className="mt-3 text-sm font-semibold text-[var(--color-text-accent)]">
                          {tournament.prizePool} Prize Pool
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-16 px-4 bg-[var(--color-bg-secondary)]">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-2xl font-bold text-[var(--color-text-primary)] mb-8">Browse by Game</h2>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {games.map(game => (
              <Link key={game.id} to={`/browse?game=${game.id}`}>
                <Card hover className="p-4 text-center">
                  <div className="text-3xl mb-2">{game.icon}</div>
                  <p className="text-sm font-medium text-[var(--color-text-primary)]">{game.name}</p>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {upcomingTournaments.length > 0 && (
        <section className="py-16 px-4">
          <div className="max-w-7xl mx-auto">
            <h2 className="text-2xl font-bold text-[var(--color-text-primary)] mb-8">Tournaments In Progress</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {upcomingTournaments.map(tournament => {
                const status = getStatusBadge(tournament.status);
                return (
                  <Link key={tournament.id} to={`/tournament/${tournament.id}`}>
                    <Card hover className="overflow-hidden h-full">
                      <div className="relative h-32 bg-[var(--color-bg-tertiary)]">
                        {tournament.bannerUrl && (
                          <img src={tournament.bannerUrl} alt={tournament.name} className="w-full h-full object-cover" />
                        )}
                        <div className="absolute top-3 right-3">
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </div>
                      </div>
                      <CardContent>
                        <h3 className="text-lg font-semibold text-[var(--color-text-primary)] mb-2">
                          {tournament.name}
                        </h3>
                        <p className="text-sm text-[var(--color-text-secondary)]">
                          {tournament.gameName} • {tournament.format.replace('_', ' ')}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
