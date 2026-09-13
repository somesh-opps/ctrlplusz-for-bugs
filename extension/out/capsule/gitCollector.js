"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getGitContext = getGitContext;
const child_process_1 = require("child_process");
function getGitContext(workspaceRoot) {
    if (!workspaceRoot) {
        return undefined;
    }
    try {
        const execOptions = {
            cwd: workspaceRoot,
            timeout: 2000,
            encoding: 'utf8',
            stdio: 'pipe'
        };
        let branch;
        try {
            const branchOut = (0, child_process_1.execFileSync)('git', ['branch', '--show-current'], execOptions).trim();
            branch = branchOut || undefined;
        }
        catch {
            // Might be detached HEAD or branch command unavailable
        }
        let commit;
        try {
            const commitOut = (0, child_process_1.execFileSync)('git', ['rev-parse', 'HEAD'], execOptions).trim();
            commit = commitOut || undefined;
        }
        catch {
            // No commits yet or git command unavailable
        }
        let dirty;
        let changedFiles;
        try {
            const statusOut = (0, child_process_1.execFileSync)('git', ['status', '--porcelain'], execOptions).trim();
            if (statusOut.length > 0) {
                dirty = true;
                changedFiles = statusOut
                    .split(/\r?\n/)
                    .map(line => line.substring(3).trim())
                    .filter(Boolean);
            }
            else {
                dirty = false;
                changedFiles = [];
            }
        }
        catch {
            // git status command unavailable
        }
        let author = '';
        let commitMessage = '';
        if (commit) {
            try {
                author = (0, child_process_1.execFileSync)('git', ['log', '-1', '--format=%an <%ae>'], execOptions).trim();
                commitMessage = (0, child_process_1.execFileSync)('git', ['log', '-1', '--format=%s'], execOptions).trim();
            }
            catch {
                // commit info unavailable
            }
        }
        let diffHunk = '';
        try {
            const rawDiff = (0, child_process_1.execFileSync)('git', ['diff', '-U3'], execOptions);
            diffHunk = rawDiff.length > 2000 ? rawDiff.substring(0, 1997) + '...' : rawDiff;
        }
        catch {
            // diff unavailable
        }
        if (!branch && !commit && dirty === undefined) {
            return undefined;
        }
        return {
            commitHash: commit || '',
            branch: branch || '',
            author,
            commitMessage,
            diffHunk,
            commit,
            dirty,
            changedFiles
        };
    }
    catch {
        return undefined;
    }
}
//# sourceMappingURL=gitCollector.js.map