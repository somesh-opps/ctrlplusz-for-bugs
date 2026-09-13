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
exports.openErrorLocation = openErrorLocation;
const vscode = __importStar(require("vscode"));
const sourceCollector_1 = require("./sourceCollector");
/**
 * Safely opens a source file at the exact error line and column in VS Code.
 * Handles relative, absolute, workspace-relative paths, and missing files gracefully.
 */
async function openErrorLocation(loc, workspaceRoot) {
    if (!loc || !loc.file) {
        vscode.window.showWarningMessage('Ctrl+Z for Bugs: No error location available.');
        return false;
    }
    const uri = (0, sourceCollector_1.resolveLocationUri)(loc.file, workspaceRoot);
    if (!uri) {
        vscode.window.showWarningMessage(`Ctrl+Z for Bugs: Could not find source file "${loc.file}" on disk.`);
        return false;
    }
    try {
        const doc = await vscode.workspace.openTextDocument(uri);
        const line = Math.max(0, (loc.line || 1) - 1);
        const col = Math.max(0, (loc.column || 1) - 1);
        const pos = new vscode.Position(line, col);
        await vscode.window.showTextDocument(doc, {
            selection: new vscode.Range(pos, pos),
            preserveFocus: false
        });
        return true;
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        vscode.window.showErrorMessage(`Ctrl+Z for Bugs: Unable to open "${loc.file}": ${message}`);
        return false;
    }
}
//# sourceMappingURL=locationNavigator.js.map