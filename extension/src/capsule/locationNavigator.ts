import * as vscode from 'vscode';
import { BugCapsuleLocation } from '../models/bugCapsule';
import { resolveLocationUri } from './sourceCollector';

/**
 * Safely opens a source file at the exact error line and column in VS Code.
 * Handles relative, absolute, workspace-relative paths, and missing files gracefully.
 */
export async function openErrorLocation(
    loc?: BugCapsuleLocation,
    workspaceRoot?: string
): Promise<boolean> {
    if (!loc || !loc.file) {
        vscode.window.showWarningMessage('Ctrl+Z for Bugs: No error location available.');
        return false;
    }

    const uri = resolveLocationUri(loc.file, workspaceRoot);
    if (!uri) {
        vscode.window.showWarningMessage(
            `Ctrl+Z for Bugs: Could not find source file "${loc.file}" on disk.`
        );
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
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        vscode.window.showErrorMessage(
            `Ctrl+Z for Bugs: Unable to open "${loc.file}": ${message}`
        );
        return false;
    }
}
