export interface ParsedErrorLocation {
    file: string;
    line: number;
    column?: number;
    functionName?: string;
}

export interface ParsedTerminalError {
    name: string;
    message: string;
    stack: string;
    locations: ParsedErrorLocation[];
}

export function parseTerminalError(
    output: string
): ParsedTerminalError | undefined {
    const lines = output
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

    if (lines.length === 0) {
        return undefined;
    }

    // 1. First search for standard Error types (TypeError, ReferenceError, etc.)
    let errorLine = lines.find(line =>
        /^(?:[A-Z]\w*Error|Error|Exception):\s*(.*)/i.test(line)
    );

    // 2. If not found, check for other known error indicators
    if (!errorLine) {
        errorLine = lines.find(line =>
            /^(?:npm ERR!|UnhandledPromiseRejection)/i.test(line)
        );
    }

    // 3. If Python traceback, search backwards for the final exception line
    if (!errorLine && lines.some(l => /Traceback/i.test(l))) {
        for (let i = lines.length - 1; i >= 0; i--) {
            if (/^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*:\s*(.*)/.test(lines[i])) {
                errorLine = lines[i];
                break;
            }
        }
    }

    // 4. Fallback to any line containing "Error:"
    if (!errorLine) {
        errorLine = lines.find(line => /\bError:\s*(.*)/i.test(line));
    }

    if (!errorLine) {
        return undefined;
    }

    let name = 'Error';
    let message = errorLine;

    const errorMatch = errorLine.match(/^([^:]+):\s*(.*)$/);
    if (errorMatch) {
        name = errorMatch[1].trim();
        message = errorMatch[2].trim() || errorLine;
    } else if (/^npm ERR!/i.test(errorLine)) {
        name = 'npm ERR!';
        message = errorLine.replace(/^npm ERR!\s*/i, '').trim() || errorLine;
    }

    const locations: ParsedErrorLocation[] = [];

    // JS/TS stack location: at ... (/path/to/file.ts:42:17) or at /path/to/file.ts:42:17
    const jsLocationRegex =
        /(?:at\s+(?:.*?\s+\()?)?((?:file:\/\/\/|[a-zA-Z]:[\\/]|(?:\.{0,2}\/|\/))[^():\s]+|\[[^\]]+\]|[^():\s]+):(\d+)(?::(\d+))?\)?/;

    // Python location: File "path/to/file.py", line 42
    const pythonLocationRegex =
        /File\s+["']([^"']+)["'],\s+line\s+(\d+)(?:,\s+in\s+.*)?/;

    // Generic file:line:col location: /path/file.ts:42:15
    const genericLocationRegex =
        /(?:^|\s)((?:file:\/\/\/|[a-zA-Z]:[\\/]|(?:\.{0,2}\/|\/))[^():\s]+):(\d+):(\d+)/;

    for (const line of lines) {
        const pyMatch = line.match(pythonLocationRegex);
        if (pyMatch) {
            locations.push({
                file: pyMatch[1],
                line: Number(pyMatch[2])
            });
            continue;
        }

        if (line.startsWith('at ')) {
            const fnMatch = line.match(/^at\s+(?:async\s+)?([^\s(]+)\s+\(/);
            const functionName = fnMatch ? fnMatch[1] : undefined;
            const jsMatch = line.match(jsLocationRegex);
            if (jsMatch && jsMatch[1] && jsMatch[2]) {
                const filePath = jsMatch[1];
                if (
                    !filePath.startsWith('npm') &&
                    !filePath.startsWith('node_modules') ||
                    filePath.includes('/') ||
                    filePath.includes('\\') ||
                    filePath.startsWith('[')
                ) {
                    locations.push({
                        file: filePath,
                        line: Number(jsMatch[2]),
                        column: jsMatch[3] ? Number(jsMatch[3]) : undefined,
                        functionName
                    });
                }
            }
            continue;
        }

        // Check generic file:line:col for compiler errors
        const genMatch = line.match(genericLocationRegex);
        if (genMatch && genMatch[1] && genMatch[2] && genMatch[3]) {
            locations.push({
                file: genMatch[1],
                line: Number(genMatch[2]),
                column: Number(genMatch[3])
            });
        }
    }

    return {
        name,
        message,
        stack: output,
        locations
    };
}