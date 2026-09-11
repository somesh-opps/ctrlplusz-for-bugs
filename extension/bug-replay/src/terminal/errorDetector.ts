export function containsError(output: string): boolean {
    const patterns = [
        /\bTypeError:/i,
        /\bReferenceError:/i,
        /\bSyntaxError:/i,
        /\bRangeError:/i,
        /\bURIError:/i,
        /\bError:/i,
        /\bException:/i,
        /UnhandledPromiseRejection/i,
        /npm ERR!/i,
        /\bTraceback\b/i
    ];

    return patterns.some(pattern => pattern.test(output));
}