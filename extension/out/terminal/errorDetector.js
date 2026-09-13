"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.containsError = containsError;
function containsError(output) {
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
//# sourceMappingURL=errorDetector.js.map