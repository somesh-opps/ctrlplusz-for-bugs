"use strict";
/**
 * @file bugCapsule.ts
 * Re-exports the shared BugCapsule and BugEvent contracts from @ctrlplus/shared.
 * Ensures the extension's BugCapsule conforms EXACTLY to the shared schema.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateEventId = exports.createBugEvent = exports.generateCapsuleId = void 0;
var shared_1 = require("@ctrlplus/shared");
Object.defineProperty(exports, "generateCapsuleId", { enumerable: true, get: function () { return shared_1.generateCapsuleId; } });
var shared_2 = require("@ctrlplus/shared");
Object.defineProperty(exports, "createBugEvent", { enumerable: true, get: function () { return shared_2.createBugEvent; } });
Object.defineProperty(exports, "generateEventId", { enumerable: true, get: function () { return shared_2.generateEventId; } });
//# sourceMappingURL=bugCapsule.js.map