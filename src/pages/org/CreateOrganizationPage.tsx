import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { createOrganization } from '../../lib/organizations';
import { Button, Card, CardContent, Input, Textarea } from '../../components/ui';

export function CreateOrganizationPage() {
    const navigate = useNavigate();
    const { userDoc, isAuthenticated } = useAuthStore();
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        description: '',
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isAuthenticated || !userDoc) {
            navigate('/login');
            return;
        }

        setIsSubmitting(true);

        try {
            await createOrganization(userDoc.id, {
                name: formData.name,
                slug: formData.name.toLowerCase().replace(/\s+/g, '-'),
                description: formData.description,
            });
            // A full app might navigate to /org/:id, but we'll go to profile or home
            navigate(`/profile/${userDoc.id}`);
        } catch (err) {
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isAuthenticated) {
        navigate('/login');
        return null;
    }

    return (
        <div className="min-h-screen bg-[var(--color-bg-primary)] pt-20 pb-12">
            <div className="max-w-xl mx-auto px-4">
                <div className="mb-8 text-center">
                    <h1 className="text-3xl font-bold text-[var(--color-text-primary)] mb-2">Create Organization</h1>
                    <p className="text-[var(--color-text-secondary)]">Establish a new tournament organization</p>
                </div>

                <form onSubmit={handleSubmit}>
                    <Card className="mb-6">
                        <CardContent className="space-y-4">
                            <Input
                                label="Organization Name"
                                placeholder="Enter organization name"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                required
                            />

                            <Textarea
                                label="Description"
                                placeholder="What is your organization about?"
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                rows={4}
                            />
                        </CardContent>
                    </Card>

                    <div className="flex gap-4 justify-end">
                        <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
                        <Button type="submit" isLoading={isSubmitting}>Create Organization</Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
