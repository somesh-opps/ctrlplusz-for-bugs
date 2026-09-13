import { BugCapsule } from '../models/bugCapsule';

export class BugCapsuleStore {
    private latestCapsule: BugCapsule | undefined;

    setLatest(capsule: BugCapsule): void {
        this.latestCapsule = capsule;
    }

    getLatest(): BugCapsule | undefined {
        return this.latestCapsule;
    }

    clear(): void {
        this.latestCapsule = undefined;
    }
}

export const bugCapsuleStore = new BugCapsuleStore();
