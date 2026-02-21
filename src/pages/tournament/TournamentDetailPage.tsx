import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Calendar, Users, MapPin, Trophy, DollarSign, Play, CheckCircle } from 'lucide-react';
import { useTournamentStore } from '../../stores/tournamentStore';
import { useAuthStore } from '../../stores/authStore';
import { Button, Card, CardContent, Badge, Tabs, Spinner } from '../../components/ui';
import { useEffect } from 'react';

export function TournamentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { fetchTournament, currentTournament, isLoading, registerForTournament, checkIn } = useTournamentStore();
  const { currentUser, isAuthenticated } = useAuthStore();
  const [activeTab, setActiveTab] = useState('overview');
  const [isRegistering, setIsRegistering] = useState(false);

  useEffect(() => {
    if (id) {
      fetchTournament(id);
    }
  }, [id, fetchTournament]);

  if (isLoading || !currentTournament) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-primary)]">
        <Spinner size="lg" />
      </div>
    );
  }

  const tournament = currentTournament;

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { variant: 'success' | 'warning' | 'info' | 'muted'; label: string }> = {
      registration_open: { variant: 'success', label: 'Registration Open' },
      registration_closed: { variant: 'warning', label: 'Registration Closed' },
      in_progress: { variant: 'warning', label: 'In Progress' },
      completed: { variant: 'muted', label: 'Completed' },
    };
    return statusMap[status] || { variant: 'info', label: status };
  };

  const status = getStatusBadge(tournament.status);
  const isRegistered = false;
  const isCheckedIn = false;

  const handleRegister = async () => {
    if (!isAuthenticated || !currentUser) return;
    setIsRegistering(true);
    await registerForTournament(tournament.id, currentUser.id);
    setIsRegistering(false);
  };

  const handleCheckIn = async () => {
    if (!isAuthenticated || !currentUser) return;
    await checkIn(tournament.id, currentUser.id);
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'participants', label: 'Participants' },
    { id: 'brackets', label: 'Brackets' },
    { id: 'rules', label: 'Rules' },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] pt-16">
      <div className="relative h-64 md:h-80 bg-[var(--color-bg-secondary)]">
        {tournament.bannerUrl ? (
          <img src={tournament.bannerUrl} alt={tournament.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[var(--color-bg-secondary)] to-[var(--color-bg-tertiary)]">
            <Trophy className="w-20 h-20 text-[var(--color-text-muted)]" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-bg-primary)] to-transparent" />
      </div>

      <div className="max-w-7xl mx-auto px-4 -mt-32 relative z-10">
        <div className="flex flex-col lg:flex-row gap-8">
          <div className="flex-1">
            <div className="flex items-start gap-4 mb-4">
              <Badge variant={status.variant} className="text-sm">{status.label}</Badge>
              <Badge variant="info">{tournament.gameName}</Badge>
              <Badge variant="info" className="capitalize">{tournament.format.replace('_', ' ')}</Badge>
            </div>

            <h1 className="text-3xl md:text-4xl font-bold text-[var(--color-text-primary)] mb-2">
              {tournament.name}
            </h1>
            
            {tournament.organizationName && (
              <p className="text-[var(--color-text-secondary)] mb-4">
                Organized by <Link to={`/org/${tournament.organizationId}`} className="text-[var(--color-text-accent)] hover:underline">{tournament.organizationName}</Link>
              </p>
            )}

            <div className="flex flex-wrap gap-6 text-sm text-[var(--color-text-secondary)] mb-8">
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                {formatDate(tournament.startDate!)}
              </span>
              {tournament.region && (
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {tournament.region}
                </span>
              )}
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                {tournament.participantCount}/{tournament.maxTeams} participants
              </span>
              {tournament.prizePool && (
                <span className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  {tournament.prizePool}
                </span>
              )}
            </div>

            <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} className="mb-6" />

            {activeTab === 'overview' && (
              <Card>
                <CardContent>
                  <h3 className="text-lg font-semibold text-[var(--color-text-primary)] mb-4">About this tournament</h3>
                  <p className="text-[var(--color-text-secondary)] whitespace-pre-wrap">
                    {tournament.description || 'No description provided.'}
                  </p>
                </CardContent>
              </Card>
            )}

            {activeTab === 'participants' && (
              <Card>
                <CardContent>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
                      Participants ({tournament.participantCount})
                    </h3>
                  </div>
                  <p className="text-[var(--color-text-muted)]">Participant list will appear here</p>
                </CardContent>
              </Card>
            )}

            {activeTab === 'brackets' && (
              <Card>
                <CardContent>
                  <h3 className="text-lg font-semibold text-[var(--color-text-primary)] mb-4">Bracket</h3>
                  {tournament.status === 'in_progress' ? (
                    <p className="text-[var(--color-text-muted)]">Bracket will be displayed here</p>
                  ) : (
                    <p className="text-[var(--color-text-muted)]">Bracket will be generated when tournament starts</p>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === 'rules' && (
              <Card>
                <CardContent>
                  <h3 className="text-lg font-semibold text-[var(--color-text-primary)] mb-4">Tournament Rules</h3>
                  <div className="text-[var(--color-text-secondary)] whitespace-pre-wrap">
                    {tournament.rules || 'No rules specified.'}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="lg:w-80">
            <Card className="sticky top-24">
              <CardContent className="space-y-4">
                {tournament.status === 'registration_open' && (
                  <>
                    <div className="text-center">
                      <div className="text-3xl font-bold text-[var(--color-text-primary)] mb-1">
                        {tournament.participantCount}
                      </div>
                      <div className="text-sm text-[var(--color-text-muted)]">
                        / {tournament.maxTeams} registered
                      </div>
                    </div>
                    
                    <div className="w-full bg-[var(--color-bg-tertiary)] rounded-full h-2">
                      <div 
                        className="bg-gradient-to-r from-primary-500 to-accent-500 h-2 rounded-full transition-all"
                        style={{ width: `${(tournament.participantCount / tournament.maxTeams!) * 100}%` }}
                      />
                    </div>

                    {isAuthenticated ? (
                      isRegistered ? (
                        <div className="space-y-2">
                          {isCheckedIn ? (
                            <div className="flex items-center gap-2 text-success">
                              <CheckCircle className="w-5 h-5" />
                              <span className="text-sm font-medium">Checked In</span>
                            </div>
                          ) : (
                            <Button onClick={handleCheckIn} className="w-full">
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Check In
                            </Button>
                          )}
                          <Button variant="ghost" className="w-full text-error">Withdraw</Button>
                        </div>
                      ) : (
                        <Button onClick={handleRegister} className="w-full" isLoading={isRegistering}>
                          Register Now
                        </Button>
                      )
                    ) : (
                      <Link to="/login">
                        <Button className="w-full">Log in to Register</Button>
                      </Link>
                    )}
                  </>
                )}

                {tournament.status === 'in_progress' && (
                  <div className="space-y-2">
                    <Button className="w-full">
                      <Play className="w-4 h-4 mr-2" />
                      View Bracket
                    </Button>
                  </div>
                )}

                {tournament.status === 'completed' && (
                  <div className="text-center py-4">
                    <Trophy className="w-12 h-12 text-[var(--color-text-accent)] mx-auto mb-2" />
                    <p className="text-[var(--color-text-secondary)]">Tournament Completed</p>
                  </div>
                )}

                <div className="pt-4 border-t border-[var(--color-border-default)]">
                  <h4 className="text-sm font-medium text-[var(--color-text-primary)] mb-3">Tournament Details</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--color-text-muted)]">Format</span>
                      <span className="text-[var(--color-text-secondary)] capitalize">{tournament.format.replace('_', ' ')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--color-text-muted)]">Team Size</span>
                      <span className="text-[var(--color-text-secondary)]">{tournament.teamSize}v{tournament.teamSize}</span>
                    </div>
                    {tournament.region && (
                      <div className="flex justify-between">
                        <span className="text-[var(--color-text-muted)]">Region</span>
                        <span className="text-[var(--color-text-secondary)]">{tournament.region}</span>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
