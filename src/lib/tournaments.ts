import { collection, doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, query, where, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { Tournament, Registration } from '../types';

// Tournament CRUD

export async function createTournament(
    data: Omit<Tournament, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
    const newTourneyRef = doc(collection(db, 'tournaments'));
    const tournamentId = newTourneyRef.id;

    await setDoc(newTourneyRef, {
        ...data,
        id: tournamentId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    return tournamentId;
}

export async function getTournament(tournamentId: string): Promise<Tournament | null> {
    const docRef = doc(db, 'tournaments', tournamentId);
    const snapshot = await getDoc(docRef);

    if (!snapshot.exists()) return null;

    const data = snapshot.data();
    return {
        ...data,
        id: snapshot.id,
        startDate: data.startDate?.toDate(),
        endDate: data.endDate?.toDate(),
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
    } as Tournament;
}

export async function getTournamentsByOrganizer(organizerId: string): Promise<Tournament[]> {
    const q = query(
        collection(db, 'tournaments'),
        where('organizerId', '==', organizerId)
    );

    const snapshot = await getDocs(q);
    return mapTournaments(snapshot);
}

export async function getAllTournaments(): Promise<Tournament[]> {
    const q = query(collection(db, 'tournaments'));
    const snapshot = await getDocs(q);
    return mapTournaments(snapshot);
}

export async function getRecentTournaments(limitCount: number = 6): Promise<Tournament[]> {
    // Assuming descending order or just taking any 6 for simple display depending on indexes
    // Note: To order by createdAt, an index on 'status' and 'createdAt' may be needed
    // For now, simply fetch all and slice or apply basic query
    const q = query(
        collection(db, 'tournaments')
    );
    const snapshot = await getDocs(q);
    // Simple mock recent by taking the first items available
    return mapTournaments(snapshot).slice(0, limitCount);
}

function mapTournaments(snapshot: any): Tournament[] {
    return snapshot.docs.map((doc: any) => {
        const data = doc.data();
        return {
            ...data,
            id: doc.id,
            startDate: data.startDate?.toDate(),
            endDate: data.endDate?.toDate(),
            createdAt: data.createdAt?.toDate(),
            updatedAt: data.updatedAt?.toDate(),
        };
    }) as Tournament[];
}

export async function updateTournament(tournamentId: string, data: Partial<Tournament>): Promise<void> {
    const docRef = doc(db, 'tournaments', tournamentId);
    await updateDoc(docRef, { ...data, updatedAt: serverTimestamp() });
}

export async function deleteTournament(tournamentId: string): Promise<void> {
    const docRef = doc(db, 'tournaments', tournamentId);
    await deleteDoc(docRef);
}

// Local Users / Registrations

export async function addLocalParticipant(
    tournamentId: string,
    displayName: string
): Promise<string> {
    // Generates a mock local user ID
    const localUserId = `local_${Math.random().toString(36).substring(2, 9)}`;
    const registrationRef = doc(collection(db, 'tournaments', tournamentId, 'registrations'), localUserId);

    const registration: Registration = {
        id: localUserId,
        tournamentId,
        userId: localUserId, // Since they are local, their ID is local
        teamId: undefined,
        status: 'checked_in', // Automatically check-in local participants
        checkedInAt: new Date(),
        registeredAt: new Date(),
    };

    await setDoc(registrationRef, {
        ...registration,
        isLocal: true,
        displayName: displayName, // Store display name natively on the registration
        checkedInAt: serverTimestamp(),
        registeredAt: serverTimestamp(),
    });

    return localUserId;
}

export async function getTournamentRegistrations(tournamentId: string): Promise<(Registration & { displayName?: string, isLocal?: boolean })[]> {
    const q = query(collection(db, 'tournaments', tournamentId, 'registrations'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => {
        const data = doc.data();
        return {
            ...data,
            id: doc.id,
            checkedInAt: data.checkedInAt?.toDate(),
            registeredAt: data.registeredAt?.toDate(),
        };
    }) as any;
}
