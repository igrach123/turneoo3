import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, Calendar, Users, Trophy } from 'lucide-react';
import { useTournamentStore } from '../../stores/tournamentStore';
import { getAllTournaments } from '../../lib/tournaments';
import type { Tournament } from '../../types';
import { Card, CardContent, Badge, Input, Select } from '../../components/ui';

export function BrowsePage() {
  const [searchParams] = useSearchParams();
  const { games } = useTournamentStore();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedGame, setSelectedGame] = useState(searchParams.get('game') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formatFilter, setFormatFilter] = useState('all');

  useEffect(() => {
    getAllTournaments().then(setTournaments).catch(console.error);
  }, []);

  const filteredTournaments = tournaments.filter(tournament => {
    if (searchQuery && !tournament.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    if (selectedGame && tournament.gameId !== selectedGame) {
      return false;
    }
    if (statusFilter !== 'all' && tournament.status !== statusFilter) {
      return false;
    }
    if (formatFilter !== 'all' && tournament.format !== formatFilter) {
      return false;
    }
    return true;
  });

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

  const formatOptions = [
    { value: 'all', label: 'All Formats' },
    { value: 'single_elimination', label: 'Single Elimination' },
    { value: 'double_elimination', label: 'Double Elimination' },
    { value: 'round_robin', label: 'Round Robin' },
    { value: 'swiss', label: 'Swiss' },
  ];

  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'registration_open', label: 'Registration Open' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'completed', label: 'Completed' },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[var(--color-text-primary)] mb-2">Browse Tournaments</h1>
          <p className="text-[var(--color-text-secondary)]">Find your next competition</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-4 mb-8">
          <div className="flex-1">
            <Input
              placeholder="Search tournaments..."
              icon={<Search className="w-4 h-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-4">
            <Select
              options={[
                { value: '', label: 'All Games' },
                ...games.map(g => ({ value: g.id, label: g.name }))
              ]}
              value={selectedGame}
              onChange={(e) => setSelectedGame(e.target.value)}
              className="w-40"
            />
            <Select
              options={statusOptions}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-44"
            />
            <Select
              options={formatOptions}
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
              className="w-44"
            />
          </div>
        </div>

        {filteredTournaments.length === 0 ? (
          <div className="text-center py-16">
            <Trophy className="w-16 h-16 text-[var(--color-text-muted)] mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-[var(--color-text-primary)] mb-2">No tournaments found</h3>
            <p className="text-[var(--color-text-secondary)]">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTournaments.map(tournament => {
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
                      {tournament.organizationName && (
                        <p className="text-sm text-[var(--color-text-muted)] mb-2">
                          by {tournament.organizationName}
                        </p>
                      )}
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
                      <div className="mt-3 flex items-center justify-between">
                        <Badge variant="info" className="capitalize">
                          {tournament.format.replace('_', ' ')}
                        </Badge>
                        {tournament.prizePool && (
                          <span className="text-sm font-semibold text-[var(--color-text-accent)]">
                            {tournament.prizePool}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
