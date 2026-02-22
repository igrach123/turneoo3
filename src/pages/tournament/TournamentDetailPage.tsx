import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Calendar, Users, MapPin, Trophy, DollarSign, Play } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { Button, Card, CardContent, Badge, Tabs, Spinner, Input } from '../../components/ui';
import { getTournament, getTournamentRegistrations, addLocalParticipant, updateTournament } from '../../lib/tournaments';
import { createAndSaveBracket } from '../../lib/bracket';
import type { Tournament, Registration } from '../../types';

export function TournamentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { userDoc } = useAuthStore();

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [registrations, setRegistrations] = useState<(Registration & { displayName?: string, isLocal?: boolean })[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const [newLocalName, setNewLocalName] = useState('');
  const [isAddingLocal, setIsAddingLocal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!id) return;
      setIsLoading(true);
      try {
        const t = await getTournament(id);
        setTournament(t);
        if (t) {
          const r = await getTournamentRegistrations(id);
          setRegistrations(r);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [id]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-primary)]">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-primary)] text-white">
        Tournament not found.
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { variant: 'success' | 'warning' | 'info' | 'muted'; label: string }> = {
      draft: { variant: 'info', label: 'Draft' },
      registration_open: { variant: 'success', label: 'Registration Open' },
      registration_closed: { variant: 'warning', label: 'Registration Closed' },
      in_progress: { variant: 'warning', label: 'In Progress' },
      completed: { variant: 'muted', label: 'Completed' },
    };
    return statusMap[status] || { variant: 'info', label: status };
  };

  const status = getStatusBadge(tournament.status);
  const isOrganizer = userDoc?.id === tournament.organizerId;

  const handleAddLocal = async () => {
    if (!newLocalName.trim() || !id) return;
    setIsAddingLocal(true);
    try {
      await addLocalParticipant(id, newLocalName);
      setNewLocalName('');
      const r = await getTournamentRegistrations(id);
      setRegistrations(r);
      await updateTournament(id, { participantCount: r.length, checkedInCount: r.length });
      setTournament(prev => prev ? { ...prev, participantCount: r.length, checkedInCount: r.length } : null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsAddingLocal(false);
    }
  };

  const handleGenerateBracket = async () => {
    if (!id || registrations.length < 2) return;
    setIsGenerating(true);
    try {
      const bracketData = {
        tournamentId: id,
        format: tournament.format,
        status: 'pending' as const,
        rounds: Math.ceil(Math.log2(registrations.length)),
        matches: []
      };
      await createAndSaveBracket(id, bracketData, registrations);
      await updateTournament(id, { status: 'registration_closed' });
      setTournament(prev => prev ? { ...prev, status: 'registration_closed' } : null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStartTournament = async () => {
    if (!id) return;
    setIsStarting(true);
    try {
      // For MVP we just assume the first bracket is the active one, or we'd fetch it.
      // But startBracket actually needs the bracketId. 
      // It's easier to just change tournament status directly for this immediate MVP block if bracketId isn't stored.
      // Let's just update the tournament status to active directly if we dont have bracket tracking here.
      await updateTournament(id, { status: 'in_progress' });
      setTournament(prev => prev ? { ...prev, status: 'in_progress' } : null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsStarting(false);
    }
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

            {tournament.organizationName ? (
              <p className="text-[var(--color-text-secondary)] mb-4">
                Organized by <Link to={`/org/${tournament.organizationId}`} className="text-[var(--color-text-accent)] hover:underline">{tournament.organizationName}</Link>
              </p>
            ) : (
              <p className="text-[var(--color-text-secondary)] mb-4">
                Organized by individual
              </p>
            )}

            <div className="flex flex-wrap gap-6 text-sm text-[var(--color-text-secondary)] mb-8">
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                {tournament.startDate ? formatDate(tournament.startDate) : 'TBD'}
              </span>
              {tournament.region && (
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {tournament.region}
                </span>
              )}
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                {tournament.participantCount}{tournament.maxTeams ? `/${tournament.maxTeams}` : ''} participants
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
                      Participants ({registrations.length})
                    </h3>
                  </div>

                  <div className="space-y-2 mb-6">
                    {registrations.length === 0 ? (
                      <p className="text-[var(--color-text-muted)]">No participants yet.</p>
                    ) : (
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {registrations.map(r => (
                          <li key={r.id} className="bg-[var(--color-bg-secondary)] p-3 rounded-lg flex justify-between items-center text-white">
                            <span>{r.displayName || r.userId}</span>
                            {r.isLocal && <Badge variant="muted">Local</Badge>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {isOrganizer && tournament.status === 'draft' && (
                    <div className="border-t border-[var(--color-border-default)] pt-4 mt-4">
                      <h4 className="text-white font-medium mb-2">Add Local Participant</h4>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Participant Name"
                          value={newLocalName}
                          onChange={(e) => setNewLocalName(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddLocal()}
                        />
                        <Button onClick={handleAddLocal} isLoading={isAddingLocal}>Add</Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === 'brackets' && (
              <Card>
                <CardContent>
                  <h3 className="text-lg font-semibold text-[var(--color-text-primary)] mb-4">Bracket</h3>
                  {tournament.status === 'in_progress' ? (
                    <p className="text-[var(--color-text-muted)]">Bracket UI will be rendered here...</p>
                  ) : (
                    <p className="text-[var(--color-text-muted)]">Bracket will be visible when tournament starts</p>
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

                {/* Admin controls */}
                {isOrganizer && (
                  <div className="pb-4 mb-4 border-b border-[var(--color-border-default)] space-y-3">
                    <h4 className="text-[var(--color-text-primary)] font-semibold">Admin Panel</h4>
                    {tournament.status === 'draft' && registrations.length >= 2 && (
                      <Button onClick={handleGenerateBracket} isLoading={isGenerating} className="w-full">
                        Generate Bracket
                      </Button>
                    )}
                    {tournament.status === 'registration_closed' && (
                      <Button onClick={handleStartTournament} isLoading={isStarting} className="w-full bg-green-600 hover:bg-green-700">
                        <Play className="w-4 h-4 mr-2" />
                        Start Tournament
                      </Button>
                    )}
                    {(tournament.status === 'draft' && registrations.length < 2) && (
                      <p className="text-xs text-[var(--color-text-muted)] text-center">Add at least 2 participants to generate bracket.</p>
                    )}
                  </div>
                )}

                {tournament.status === 'registration_open' && (
                  <>
                    <div className="text-center">
                      <div className="text-3xl font-bold text-[var(--color-text-primary)] mb-1">
                        {tournament.participantCount}
                      </div>
                      <div className="text-sm text-[var(--color-text-muted)]">
                        {tournament.maxTeams ? `/ ${tournament.maxTeams} registered` : 'registered'}
                      </div>
                    </div>

                    {tournament.maxTeams && (
                      <div className="w-full bg-[var(--color-bg-tertiary)] rounded-full h-2">
                        <div
                          className="bg-gradient-to-r from-primary-500 to-accent-500 h-2 rounded-full transition-all"
                          style={{ width: `${(tournament.participantCount / tournament.maxTeams) * 100}%` }}
                        />
                      </div>
                    )}
                  </>
                )}

                {tournament.status === 'in_progress' && (
                  <div className="space-y-2">
                    <Button className="w-full" onClick={() => setActiveTab('brackets')}>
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
