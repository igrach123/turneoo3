import { collection, doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { Bracket, Match, Registration } from '../types';

export interface Participant {
    id: string;
    name: string;
    seed?: number;
}

// Helper to determine traditional bracket placement order (e.g., 1v8, 4v5, 2v7, 3v6)
function getSeedingOrder(bracketSize: number): number[] {
    let rounds = Math.log2(bracketSize);
    let order = [1];
    for (let r = 1; r <= rounds; r++) {
        const sum = Math.pow(2, r) + 1;
        const nextOrder: number[] = [];
        for (const seed of order) {
            nextOrder.push(seed);
            nextOrder.push(sum - seed);
        }
        order = nextOrder;
    }
    return order;
}

export function generateSingleEliminationMatches(
    participants: Participant[],
    bracketId: string,
    tournamentId: string
): Match[] {
    const n = participants.length;
    if (n < 2) throw new Error("Need at least 2 participants.");

    const roundsCount = Math.ceil(Math.log2(n));
    const totalSlots = Math.pow(2, roundsCount);

    // If participants don't have explicit seeds, preserve array order
    const seededParticipants = [...participants].map((p, i) => ({ ...p, _internalSeed: p.seed ?? i + 1 }));

    // Sort by seed just in case
    seededParticipants.sort((a, b) => a._internalSeed - b._internalSeed);

    // Map theoretical seeds to participants, rest are undefined (BYEs)
    const seedMap = new Map<number, Participant>();
    for (let i = 0; i < n; i++) {
        seedMap.set(i + 1, seededParticipants[i]);
    }

    const order = getSeedingOrder(totalSlots);
    const matches: Match[] = [];

    // Used to track which next-matches feed into which
    const matchIdLookup: Record<string, string> = {}; // key: "round-matchNumber", value: matchId

    // Proper traversal: bottom-up (finale to R1)
    for (let r = roundsCount; r >= 1; r--) {
        const matchesInRound = totalSlots / Math.pow(2, r);
        for (let i = 0; i < matchesInRound; i++) {
            const id = doc(collection(db, 'tournaments', tournamentId, 'brackets', bracketId, 'matches')).id;
            matchIdLookup[`${r}-${i + 1}`] = id;
        }
    }

    // Populate Round 1 matches
    const round1MatchesCount = totalSlots / 2;
    for (let i = 0; i < round1MatchesCount; i++) {
        const p1Seed = order[i * 2];
        const p2Seed = order[i * 2 + 1];

        const p1 = seedMap.get(p1Seed);
        const p2 = seedMap.get(p2Seed);

        const isBye = !p1 || !p2;
        const matchId = matchIdLookup[`1-${i + 1}`];

        // Calculate next match ID correctly
        const nextMatchNumber = Math.floor(i / 2) + 1;
        const nextMatchId = roundsCount > 1 ? matchIdLookup[`2-${nextMatchNumber}`] : undefined;

        matches.push({
            id: matchId,
            tournamentId,
            bracketId,
            round: 1,
            matchNumber: i + 1,
            player1Id: p1?.id,
            player1Name: p1?.name,
            player2Id: p2?.id,
            player2Name: p2?.name,
            player1Score: isBye ? 1 : 0,
            player2Score: 0,
            winnerId: isBye ? (p1?.id || p2?.id) : undefined,
            status: isBye ? 'completed' : 'ready', // BYE advances immediately
            nextMatchId: nextMatchId,
        } as Match);
    }

    // Populate Round 2 and above matches
    for (let r = 2; r <= roundsCount; r++) {
        const matchesInRound = totalSlots / Math.pow(2, r);
        for (let i = 0; i < matchesInRound; i++) {
            const matchId = matchIdLookup[`${r}-${i + 1}`];
            const nextMatchNumber = Math.floor(i / 2) + 1;
            const nextMatchId = r < roundsCount ? matchIdLookup[`${r + 1}-${nextMatchNumber}`] : undefined;

            matches.push({
                id: matchId,
                tournamentId,
                bracketId,
                round: r,
                matchNumber: i + 1,
                status: 'pending',
                nextMatchId: nextMatchId,
            } as Match);
        }
    }

    // Auto-advance BYEs to Round 2
    // We simulate "onMatchComplete" logic locally for the BYEs immediately on generation
    const completedByes = matches.filter(m => m.round === 1 && m.status === 'completed');
    for (const byeMatch of completedByes) {
        if (byeMatch.nextMatchId) {
            const nextMatch = matches.find(m => m.id === byeMatch.nextMatchId);
            if (nextMatch) {
                // Determine if p1 or p2 won the current match. P1 is always the winner in R1 BYE because they have highest seed.
                const winnerId = byeMatch.player1Id || byeMatch.player2Id;
                const winnerName = byeMatch.player1Name || byeMatch.player2Name;

                // Which slot in the next match? Odd matchNumber feeds to player1, Even feeds to player2
                if (byeMatch.matchNumber % 2 !== 0) {
                    nextMatch.player1Id = winnerId;
                    nextMatch.player1Name = winnerName;
                } else {
                    nextMatch.player2Id = winnerId;
                    nextMatch.player2Name = winnerName;
                }

                if (nextMatch.player1Id && nextMatch.player2Id) {
                    nextMatch.status = 'ready';
                }
            }
        }
    }

    return matches;
}

export async function createAndSaveBracket(
    tournamentId: string,
    bracketData: Omit<Bracket, 'id' | 'createdAt' | 'updatedAt'>,
    registrations: (Registration & { displayName?: string })[]
): Promise<string> {
    const bracketRef = doc(collection(db, 'tournaments', tournamentId, 'brackets'));
    const bracketId = bracketRef.id;

    const participants: Participant[] = registrations.map((r, i) => ({
        id: r.id,
        name: r.displayName || r.id,
        seed: i + 1
    }));

    let matches: Match[] = [];
    if (bracketData.format === 'single_elimination') {
        matches = generateSingleEliminationMatches(participants, bracketId, tournamentId);
    } else {
        throw new Error(`Bracket type ${bracketData.format} not yet implemented.`);
    }

    const batch = writeBatch(db);

    // 1. Save Bracket
    batch.set(bracketRef, {
        ...bracketData,
        id: bracketId,
        status: 'generated',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    // 2. Save Matches
    for (const match of matches) {
        const matchRef = doc(db, 'tournaments', tournamentId, 'brackets', bracketId, 'matches', match.id);
        // Replace Date with serverTimestamp for firebase writes
        batch.set(matchRef, {
            ...match,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    }

    await batch.commit();

    return bracketId;
}

// Function to start the bracket natively inside the client
export async function startBracket(tournamentId: string, bracketId: string): Promise<void> {
    const batch = writeBatch(db);

    // Set bracket to active
    const bracketRef = doc(db, 'tournaments', tournamentId, 'brackets', bracketId);
    batch.update(bracketRef, { status: 'in_progress', updatedAt: serverTimestamp() });

    // Set tournament to active
    const tournamentRef = doc(db, 'tournaments', tournamentId);
    batch.update(tournamentRef, { status: 'in_progress', updatedAt: serverTimestamp() });

    await batch.commit();
}
