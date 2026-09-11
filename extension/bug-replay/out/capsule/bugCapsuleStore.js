"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bugCapsuleStore = exports.BugCapsuleStore = void 0;
class BugCapsuleStore {
    latestCapsule;
    setLatest(capsule) {
        this.latestCapsule = capsule;
    }
    getLatest() {
        return this.latestCapsule;
    }
    clear() {
        this.latestCapsule = undefined;
    }
}
exports.BugCapsuleStore = BugCapsuleStore;
exports.bugCapsuleStore = new BugCapsuleStore();
//# sourceMappingURL=bugCapsuleStore.js.map