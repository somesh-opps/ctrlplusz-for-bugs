/**
 * @file bugCapsule.ts
 * Re-exports the shared BugCapsule and BugEvent contracts from @ctrlplus/shared.
 * Ensures the extension's BugCapsule conforms EXACTLY to the shared schema.
 */

export type {
    BugCapsule,
    BugError,
    BugErrorLocation,
    EnvironmentInfo,
    CodeContext,
    GitContext,
    CapsuleAIAnalysis,
    CapsuleAIAnalysis as BugCapsuleAIAnalysis,
    CapsuleAICodeChange,
    CapsuleSource,
    CapsuleStatus,
    BugSource,
    BugStatus,
    NetworkEntry,
    ExtensionCodeContext,
    ExtensionGitContext,
    ExtensionAiContext
} from '@ctrlplus/shared';

export {
    generateCapsuleId
} from '@ctrlplus/shared';

export type {
    BugEvent,
    BugEventType
} from '@ctrlplus/shared';

export {
    createBugEvent,
    generateEventId
} from '@ctrlplus/shared';

// Compatibility type aliases for existing extension modules
import type {
    BugErrorLocation,
    CodeContext,
    GitContext,
    EnvironmentInfo
} from '@ctrlplus/shared';

export type BugCapsuleLocation = BugErrorLocation;
export type BugCapsuleSourceContext = CodeContext;
export type BugCapsuleGit = GitContext;
export type BugCapsuleEnvironment = EnvironmentInfo;
