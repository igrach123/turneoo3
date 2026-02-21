import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTournamentStore } from '../../stores/tournamentStore';
import { useAuthStore } from '../../stores/authStore';
import { Button, Card, CardContent, Input, Textarea, Select } from '../../components/ui';

export function CreateTournamentPage() {
  const navigate = useNavigate();
  const { currentUser, isAuthenticated } = useAuthStore();
  const { games, createTournament } = useTournamentStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    gameId: '',
    format: 'single_elimination',
    maxTeams: '16',
    teamSize: '5',
    prizePool: '',
    region: 'North America',
    rules: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !currentUser) {
      navigate('/login');
      return;
    }

    setIsSubmitting(true);
    
    const selectedGame = games.find(g => g.id === formData.gameId);
    
    await createTournament({
      name: formData.name,
      slug: formData.name.toLowerCase().replace(/\s+/g, '-'),
      description: formData.description,
      gameId: formData.gameId,
      gameName: selectedGame?.name || '',
      organizerId: currentUser.id,
      status: 'draft',
      format: formData.format as 'single_elimination' | 'double_elimination' | 'round_robin' | 'swiss',
      visibility: 'public',
      maxTeams: parseInt(formData.maxTeams),
      teamSize: parseInt(formData.teamSize),
      prizePool: formData.prizePool || undefined,
      region: formData.region,
      rules: formData.rules || undefined,
    });

    setIsSubmitting(false);
    navigate('/browse');
  };

  if (!isAuthenticated) {
    navigate('/login');
    return null;
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] pt-20 pb-12">
      <div className="max-w-3xl mx-auto px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[var(--color-text-primary)] mb-2">Create Tournament</h1>
          <p className="text-[var(--color-text-secondary)]">Set up your own tournament</p>
        </div>

        <form onSubmit={handleSubmit}>
          <Card className="mb-6">
            <CardContent className="space-y-4">
              <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">Basic Information</h3>
              
              <Input
                label="Tournament Name"
                placeholder="Enter tournament name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />

              <Textarea
                label="Description"
                placeholder="Describe your tournament"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Select
                  label="Game"
                  options={[
                    { value: '', label: 'Select a game' },
                    ...games.map(g => ({ value: g.id, label: g.name }))
                  ]}
                  value={formData.gameId}
                  onChange={(e) => setFormData({ ...formData, gameId: e.target.value })}
                  required
                />

                <Select
                  label="Format"
                  options={[
                    { value: 'single_elimination', label: 'Single Elimination' },
                    { value: 'double_elimination', label: 'Double Elimination' },
                    { value: 'round_robin', label: 'Round Robin' },
                    { value: 'swiss', label: 'Swiss' },
                  ]}
                  value={formData.format}
                  onChange={(e) => setFormData({ ...formData, format: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="mb-6">
            <CardContent className="space-y-4">
              <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">Settings</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Max Teams"
                  type="number"
                  placeholder="16"
                  value={formData.maxTeams}
                  onChange={(e) => setFormData({ ...formData, maxTeams: e.target.value })}
                />

                <Input
                  label="Team Size"
                  type="number"
                  placeholder="5"
                  value={formData.teamSize}
                  onChange={(e) => setFormData({ ...formData, teamSize: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Prize Pool"
                  placeholder="$500"
                  value={formData.prizePool}
                  onChange={(e) => setFormData({ ...formData, prizePool: e.target.value })}
                />

                <Select
                  label="Region"
                  options={[
                    { value: 'North America', label: 'North America' },
                    { value: 'Europe', label: 'Europe' },
                    { value: 'Asia', label: 'Asia' },
                    { value: 'Oceania', label: 'Oceania' },
                    { value: 'South America', label: 'South America' },
                  ]}
                  value={formData.region}
                  onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="mb-6">
            <CardContent className="space-y-4">
              <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">Rules</h3>
              
              <Textarea
                label="Tournament Rules"
                placeholder="Enter tournament rules..."
                value={formData.rules}
                onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
                rows={5}
              />
            </CardContent>
          </Card>

          <div className="flex gap-4 justify-end">
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" isLoading={isSubmitting}>Create Tournament</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
