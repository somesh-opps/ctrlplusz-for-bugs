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
exports.resolveLocationUri = resolveLocationUri;
exports.getSourceContext = getSourceContext;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const vscode = __importStar(require("vscode"));
function resolveLocationUri(filePath, workspaceRoot) {
    if (!filePath) {
        return undefined;
    }
    // Filter out node internals, eval, virtual schemes, anonymous scripts
    if (filePath.startsWith('node:') ||
        filePath.startsWith('[') ||
        filePath.startsWith('<')) {
        return undefined;
    }
    let cleanPath = filePath;
    if (cleanPath.startsWith('file://')) {
        cleanPath = cleanPath.replace(/^file:\/\//, '');
    }
    if (path.isAbsolute(cleanPath)) {
        if (fs.existsSync(cleanPath)) {
            return vscode.Uri.file(cleanPath);
        }
    }
    // Try relative resolution
    const root = workspaceRoot ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (root) {
        const candidate = path.resolve(root, cleanPath);
        if (fs.existsSync(candidate)) {
            return vscode.Uri.file(candidate);
        }
    }
    if (vscode.workspace.workspaceFolders) {
        for (const folder of vscode.workspace.workspaceFolders) {
            const candidate = path.resolve(folder.uri.fsPath, cleanPath);
            if (fs.existsSync(candidate)) {
                return vscode.Uri.file(candidate);
            }
        }
    }
    return undefined;
}
function getSourceContext(locations, workspaceRoot) {
    if (!locations || locations.length === 0) {
        return undefined;
    }
    const root = workspaceRoot ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const contexts = [];
    for (const loc of locations) {
        const targetUri = resolveLocationUri(loc.file, root);
        if (!targetUri) {
            continue;
        }
        const absPath = targetUri.fsPath;
        try {
            const stat = fs.statSync(absPath);
            // Skip non-files and files larger than 1MB to avoid reading huge files
            if (!stat.isFile() || stat.size > 1024 * 1024) {
                continue;
            }
            const content = fs.readFileSync(absPath, 'utf8');
            const lines = content.split(/\r?\n/);
            const targetLine = loc.line; // 1-indexed
            const startLine = Math.max(1, targetLine - 5);
            const endLine = Math.min(lines.length, targetLine + 5);
            const snippet = lines.slice(startLine - 1, endLine).join('\n');
            let displayFile = absPath;
            if (root && absPath.startsWith(root)) {
                displayFile = path.relative(root, absPath);
            }
            contexts.push({
                filePath: displayFile,
                lineNumber: loc.line,
                symbolName: loc.functionName || 'anonymous',
                surroundingCode: snippet,
                file: displayFile,
                line: loc.line,
                column: loc.column,
                snippet,
                code: snippet
            });
            // Target top relevant locations (up to 3) to prevent reading unnecessary files
            if (contexts.length >= 3) {
                break;
            }
        }
        catch {
            // Gracefully continue if reading fails
        }
    }
    return contexts.length > 0 ? contexts : undefined;
}
//# sourceMappingURL=sourceCollector.js.map