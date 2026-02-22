import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Calendar, Trophy, Users, Edit, MapPin, Plus } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { Button, Card, CardContent, Badge, Avatar, Input, Textarea, Modal, Tabs, Spinner } from '../../components/ui';
import { getTournamentsByOrganizer } from '../../lib/tournaments';
import type { Tournament } from '../../types';

export function ProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { userDoc, isAuthenticated, setUserDoc } = useAuthStore();

  const [isEditing, setIsEditing] = useState(false);
  const [userTournaments, setUserTournaments] = useState<Tournament[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [editForm, setEditForm] = useState({
    displayName: userDoc?.displayName || '',
    bio: userDoc?.bio || '',
    country: userDoc?.country || '',
  });
  const [activeTab, setActiveTab] = useState('tournaments');

  const isOwnProfile = isAuthenticated && userDoc?.id === userId;
  const user = userDoc;

  useEffect(() => {
    if (userId) {
      setIsLoading(true);
      getTournamentsByOrganizer(userId).then(setUserTournaments).finally(() => setIsLoading(false));
    }
  }, [userId]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-primary)]">
        <p className="text-[var(--color-text-secondary)]">User not found</p>
      </div>
    );
  }

  const handleSaveProfile = async () => {
    if (!user) return;
    setIsEditing(false);
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      const { db } = await import('../../lib/firebase');
      await updateDoc(doc(db, 'users', user.id), editForm);
      setUserDoc({ ...user, ...editForm });
    } catch (err) {
      console.error(err);
    }
  };

  const calculateLevel = (xp: number) => {
    return Math.floor(Math.sqrt(xp / 100)) + 1;
  };

  const xpForNextLevel = Math.pow(calculateLevel(user.xp), 2) * 100;
  const currentLevelXp = Math.pow(calculateLevel(user.xp) - 1, 2) * 100;
  const progress = ((user.xp - currentLevelXp) / (xpForNextLevel - currentLevelXp)) * 100;

  const tabs = [
    { id: 'tournaments', label: 'Tournaments' },
    { id: 'teams', label: 'Teams' },
    { id: 'stats', label: 'Stats' },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] pt-16">
      <div className="relative h-48 md:h-64 bg-[var(--color-bg-secondary)]">
        {user.bannerUrl ? (
          <img src={user.bannerUrl} alt="Banner" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary-900/50 to-accent-600/30" />
        )}
      </div>

      <div className="max-w-7xl mx-auto px-4">
        <div className="relative -mt-20 mb-6">
          <div className="flex flex-col md:flex-row items-start md:items-end gap-4">
            <Avatar
              src={user.avatarUrl}
              alt={user.displayName}
              size="2xl"
              level={user.level}
              className="border-4 border-[var(--color-bg-primary)]"
            />

            <div className="flex-1">
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">{user.displayName}</h1>
                <Badge variant="info">Level {user.level}</Badge>
              </div>
              <p className="text-[var(--color-text-muted)] mb-2">@{user.username}</p>
              {user.country && (
                <p className="text-sm text-[var(--color-text-secondary)] flex items-center gap-1">
                  <MapPin className="w-4 h-4" /> {user.country}
                </p>
              )}
            </div>

            {isOwnProfile && (
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setIsEditing(true)}>
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Profile
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <Card className="lg:col-span-2">
            <CardContent>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">XP Progress</h3>
                <span className="text-sm text-[var(--color-text-muted)]">{user.xp} / {xpForNextLevel} XP</span>
              </div>
              <div className="w-full bg-[var(--color-bg-tertiary)] rounded-full h-3 mb-2">
                <div
                  className="bg-gradient-to-r from-primary-500 to-accent-500 h-3 rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-sm text-[var(--color-text-muted)]">
                {xpForNextLevel - user.xp} XP to Level {user.level + 1}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <h3 className="text-lg font-semibold text-[var(--color-text-primary)] mb-4">Stats</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--color-text-muted)] flex items-center gap-2">
                    <Trophy className="w-4 h-4" /> Tournaments
                  </span>
                  <span className="text-[var(--color-text-primary)] font-medium">{userTournaments.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--color-text-muted)] flex items-center gap-2">
                    <Users className="w-4 h-4" /> Teams
                  </span>
                  <span className="text-[var(--color-text-primary)] font-medium">0</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--color-text-muted)] flex items-center gap-2">
                    <Calendar className="w-4 h-4" /> Joined
                  </span>
                  <span className="text-[var(--color-text-primary)] font-medium">
                    {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="mb-8">
          {user.bio && (
            <Card className="mb-6">
              <CardContent>
                <h3 className="text-lg font-semibold text-[var(--color-text-primary)] mb-2">About</h3>
                <p className="text-[var(--color-text-secondary)]">{user.bio}</p>
              </CardContent>
            </Card>
          )}

          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

          <div className="mt-6">
            {activeTab === 'tournaments' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {isLoading ? (
                  <div className="col-span-full flex justify-center py-8">
                    <Spinner size="md" />
                  </div>
                ) : userTournaments.length > 0 ? (
                  userTournaments.map(tournament => (
                    <Link key={tournament.id} to={`/tournament/${tournament.id}`}>
                      <Card hover>
                        <CardContent>
                          <h4 className="font-semibold text-[var(--color-text-primary)] mb-1">{tournament.name}</h4>
                          <p className="text-sm text-[var(--color-text-muted)]">{tournament.gameName}</p>
                          <Badge variant={tournament.status === 'in_progress' ? 'warning' : 'info'} className="mt-2 text-xs">
                            {tournament.status.replace('_', ' ')}
                          </Badge>
                        </CardContent>
                      </Card>
                    </Link>
                  ))
                ) : (
                  <div className="col-span-full text-center py-8">
                    <Trophy className="w-12 h-12 text-[var(--color-text-muted)] mx-auto mb-2" />
                    <p className="text-[var(--color-text-muted)]">No tournaments yet</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'teams' && (
              <Card>
                <CardContent>
                  <div className="text-center py-8">
                    <Users className="w-12 h-12 text-[var(--color-text-muted)] mx-auto mb-2" />
                    <p className="text-[var(--color-text-muted)] mb-4">No teams yet</p>
                    {isOwnProfile && (
                      <Button>
                        <Plus className="w-4 h-4 mr-2" />
                        Create Team
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {activeTab === 'stats' && (
              <Card>
                <CardContent>
                  <div className="text-center py-8">
                    <Trophy className="w-12 h-12 text-[var(--color-text-muted)] mx-auto mb-2" />
                    <p className="text-[var(--color-text-muted)]">No stats available yet</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      <Modal isOpen={isEditing} onClose={() => setIsEditing(false)} title="Edit Profile" size="lg">
        <div className="space-y-4">
          <Input
            label="Display Name"
            value={editForm.displayName}
            onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
          />
          <Textarea
            label="Bio"
            value={editForm.bio}
            onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
            rows={3}
          />
          <Input
            label="Country"
            value={editForm.country}
            onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
          />
          <div className="flex gap-2 justify-end pt-4">
            <Button variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
            <Button onClick={handleSaveProfile}>Save Changes</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
