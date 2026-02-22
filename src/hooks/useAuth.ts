import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useAuthStore } from '../stores/authStore';
import type { UserDocument } from '../types';

export function useAuthInit() {
    const { setFirebaseUser, setUserDoc, setLoading } = useAuthStore();

    useEffect(() => {
        const unsubAuth = onAuthStateChanged(auth, (user) => {
            setFirebaseUser(user);

            if (user) {
                // Subscribe to user's Firestore document for live updates
                const unsubDoc = onSnapshot(doc(db, 'users', user.uid), (snap) => {
                    if (snap.exists()) {
                        setUserDoc({ id: snap.id, ...snap.data() } as UserDocument);
                    }
                    setLoading(false);
                });
                return () => unsubDoc();
            } else {
                setUserDoc(null);
                setLoading(false);
            }
        });

        return () => unsubAuth();
    }, [setFirebaseUser, setLoading, setUserDoc]);
}
