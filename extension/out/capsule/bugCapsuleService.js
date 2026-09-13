"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBugCapsule = createBugCapsule;
const vscode = __importStar(require("vscode"));
const gitCollector_1 = require("./gitCollector");
const sourceCollector_1 = require("./sourceCollector");
const sessionService_1 = require("../session/sessionService");
const shared_1 = require("@ctrlplus/shared");
function createBugCapsule(terminalDetails, parsedError, workspaceRoot) {
    const timestamp = Date.now();
    const sessionId = (0, sessionService_1.getDevelopmentSessionId)();
    const id = (0, sessionService_1.generateCapsuleId)();
    const effectiveWorkspace = workspaceRoot ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const errorLocations = parsedError ? parsedError.locations : [];
    const primaryLocation = errorLocations.length > 0 ? errorLocations[0] : undefined;
    const error = parsedError
        ? {
            name: parsedError.name,
            message: parsedError.message,
            stack: parsedError.stack,
            file: primaryLocation?.file,
            line: primaryLocation?.line,
            column: primaryLocation?.column,
            locations: parsedError.locations,
            raw: terminalDetails.output
        }
        : {
            name: 'Error',
            message: terminalDetails.output
                .split(/\r?\n/)
                .map(l => l.trim())
                .find(l => l.length > 0) ?? 'Unknown terminal error',
            stack: terminalDetails.output,
            locations: [],
            raw: terminalDetails.output
        };
    const sourceContextList = (0, sourceCollector_1.getSourceContext)(errorLocations, effectiveWorkspace);
    const gitContext = (0, gitCollector_1.getGitContext)(effectiveWorkspace);
    const environment = {
        platform: process.platform,
        userAgent: `VSCode/${vscode.version} (${process.platform}; ${process.arch})`,
        appVersion: vscode.version,
        url: '',
        referrer: '',
        screenWidth: 0,
        screenHeight: 0,
        language: vscode.env.language || 'en',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        arch: process.arch,
        nodeVersion: process.version,
        vscodeVersion: vscode.version,
        ...(effectiveWorkspace ? { workspace: effectiveWorkspace } : {})
    };
    // Construct conformant shared BugEvents
    const events = [];
    // 1. Terminal command event
    events.push({
        id: (0, shared_1.generateEventId)(),
        sessionId,
        timestamp: timestamp - 100,
        type: 'terminal_command',
        data: {
            command: terminalDetails.command,
            terminalName: terminalDetails.terminalName
        }
    });
    // 2. Terminal output event
    events.push({
        id: (0, shared_1.generateEventId)(),
        sessionId,
        timestamp: timestamp - 50,
        type: 'terminal_output',
        data: {
            output: terminalDetails.output,
            exitCode: terminalDetails.exitCode,
            terminalName: terminalDetails.terminalName
        }
    });
    // 3. Error event
    events.push({
        id: (0, shared_1.generateEventId)(),
        sessionId,
        timestamp,
        type: 'error',
        data: {
            name: error.name,
            message: error.message,
            stack: error.stack,
            locations: error.locations
        }
    });
    return {
        id,
        source: 'development',
        createdAt: timestamp,
        timestamp,
        sessionId,
        error,
        events,
        state: null,
        network: null,
        environment,
        status: 'investigating',
        codeContext: sourceContextList,
        gitContext,
        ai: null,
        // Backwards compatibility properties for existing UI / inspectors
        terminal: {
            name: terminalDetails.terminalName,
            command: terminalDetails.command,
            output: terminalDetails.output,
            exitCode: terminalDetails.exitCode
        },
        lifecycle: {
            status: 'investigating'
        },
        sourceContext: sourceContextList,
        git: gitContext,
        aiAnalysis: undefined
    };
}
//# sourceMappingURL=bugCapsuleService.js.map