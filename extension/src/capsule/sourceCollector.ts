import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { BugCapsuleSourceContext } from '../models/bugCapsule';
import { ParsedErrorLocation } from '../terminal/errorParser';

export function resolveLocationUri(
    filePath: string,
    workspaceRoot?: string
): vscode.Uri | undefined {
    if (!filePath) {
        return undefined;
    }

    // Filter out node internals, eval, virtual schemes, anonymous scripts
    if (
        filePath.startsWith('node:') ||
        filePath.startsWith('[') ||
        filePath.startsWith('<')
    ) {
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

export function getSourceContext(
    locations: ParsedErrorLocation[],
    workspaceRoot?: string
): BugCapsuleSourceContext[] | undefined {
    if (!locations || locations.length === 0) {
        return undefined;
    }

    const root = workspaceRoot ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const contexts: BugCapsuleSourceContext[] = [];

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
        } catch {
            // Gracefully continue if reading fails
        }
    }

    return contexts.length > 0 ? contexts : undefined;
}
