import { collection, doc, setDoc, getDoc, getDocs, query, where, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { Organization } from '../types';

export async function createOrganization(
    userId: string,
    data: Omit<Organization, 'id' | 'ownerId' | 'memberIds' | 'createdAt'>
): Promise<string> {
    const newOrgRef = doc(collection(db, 'organizations'));
    const orgId = newOrgRef.id;

    const organization: Organization = {
        id: orgId,
        ownerId: userId,
        memberIds: [userId],
        createdAt: new Date(),
        ...data,
    };

    // Convert Date to Firestore Timestamp for saving
    await setDoc(newOrgRef, {
        ...organization,
        createdAt: serverTimestamp(),
    });

    // Also store the user's role in the organization's members subcollection
    const memberRef = doc(db, 'organizations', orgId, 'members', userId);
    await setDoc(memberRef, {
        userId,
        role: 'owner',
        joinedAt: serverTimestamp()
    });

    return orgId;
}

export async function getUserOrganizations(userId: string): Promise<Organization[]> {
    const q = query(
        collection(db, 'organizations'),
        where('memberIds', 'array-contains', userId)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id,
        createdAt: doc.data().createdAt?.toDate(),
    })) as Organization[];
}

export async function getOrganization(orgId: string): Promise<Organization | null> {
    const docRef = doc(db, 'organizations', orgId);
    const snapshot = await getDoc(docRef);

    if (!snapshot.exists()) return null;

    const data = snapshot.data();
    return {
        ...data,
        id: snapshot.id,
        createdAt: data.createdAt?.toDate(),
    } as Organization;
}
