import { execFileSync, ExecFileSyncOptionsWithStringEncoding } from 'child_process';
import { BugCapsuleGit } from '../models/bugCapsule';

export function getGitContext(workspaceRoot?: string): BugCapsuleGit | undefined {
    if (!workspaceRoot) {
        return undefined;
    }

    try {
        const execOptions: ExecFileSyncOptionsWithStringEncoding = {
            cwd: workspaceRoot,
            timeout: 2000,
            encoding: 'utf8',
            stdio: 'pipe'
        };

        let branch: string | undefined;
        try {
            const branchOut = execFileSync('git', ['branch', '--show-current'], execOptions).trim();
            branch = branchOut || undefined;
        } catch {
            // Might be detached HEAD or branch command unavailable
        }

        let commit: string | undefined;
        try {
            const commitOut = execFileSync('git', ['rev-parse', 'HEAD'], execOptions).trim();
            commit = commitOut || undefined;
        } catch {
            // No commits yet or git command unavailable
        }

        let dirty: boolean | undefined;
        let changedFiles: string[] | undefined;
        try {
            const statusOut = execFileSync('git', ['status', '--porcelain'], execOptions).trim();
            if (statusOut.length > 0) {
                dirty = true;
                changedFiles = statusOut
                    .split(/\r?\n/)
                    .map(line => line.substring(3).trim())
                    .filter(Boolean);
            } else {
                dirty = false;
                changedFiles = [];
            }
        } catch {
            // git status command unavailable
        }

        let author = '';
        let commitMessage = '';
        if (commit) {
            try {
                author = execFileSync('git', ['log', '-1', '--format=%an <%ae>'], execOptions).trim();
                commitMessage = execFileSync('git', ['log', '-1', '--format=%s'], execOptions).trim();
            } catch {
                // commit info unavailable
            }
        }

        let diffHunk = '';
        try {
            const rawDiff = execFileSync('git', ['diff', '-U3'], execOptions);
            diffHunk = rawDiff.length > 2000 ? rawDiff.substring(0, 1997) + '...' : rawDiff;
        } catch {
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
    } catch {
        return undefined;
    }
}
