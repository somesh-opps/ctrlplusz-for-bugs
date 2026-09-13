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
exports.ctrlplusClient = exports.CtrlPlusClient = void 0;
const vscode = __importStar(require("vscode"));
class CtrlPlusClient {
    getBaseUrl() {
        const config = vscode.workspace.getConfiguration('ctrlplusz');
        const url = config.get('backendUrl', 'http://localhost:8000');
        return url.replace(/\/+$/, '');
    }
    getApiKey() {
        const config = vscode.workspace.getConfiguration('ctrlplusz');
        return config.get('apiKey', '');
    }
    getHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        };
        const apiKey = this.getApiKey();
        headers['x-api-key'] = apiKey;
        return headers;
    }
    async sendCapsule(capsule) {
        const baseUrl = this.getBaseUrl();
        const targetUrl = `${baseUrl}/api/capsules`;
        const headers = this.getHeaders();
        try {
            let response = await fetch(targetUrl, {
                method: 'POST',
                headers,
                body: JSON.stringify(capsule)
            });
            // Graceful fallback to legacy endpoint if backend does not have /api/capsules
            if (response.status === 404) {
                const legacyUrl = `${baseUrl}/api/bug-capsules`;
                response = await fetch(legacyUrl, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(capsule)
                });
            }
            if (!response.ok) {
                const errorText = await response.text();
                return {
                    success: false,
                    error: `Backend returned HTTP ${response.status}: ${errorText}`
                };
            }
            const data = (await response.json());
            return {
                success: true,
                id: data.id ?? capsule.id
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return {
                success: false,
                error: `Failed to connect to Ctrl+Z for Bugs backend at ${baseUrl}: ${message}`
            };
        }
    }
    async analyzeCapsule(id) {
        const baseUrl = this.getBaseUrl();
        const targetUrl = `${baseUrl}/api/capsules/${encodeURIComponent(id)}/analyze`;
        const headers = this.getHeaders();
        try {
            let response = await fetch(targetUrl, {
                method: 'POST',
                headers
            });
            // Graceful fallback to legacy endpoint
            if (response.status === 404) {
                const legacyUrl = `${baseUrl}/api/bug-capsules/${encodeURIComponent(id)}/analyze`;
                response = await fetch(legacyUrl, {
                    method: 'POST',
                    headers
                });
            }
            if (!response.ok) {
                const errorData = (await response.json().catch(() => null));
                const errorText = errorData?.error || (await response.text().catch(() => ''));
                return {
                    success: false,
                    error: `Backend returned HTTP ${response.status}: ${errorText || response.statusText}`
                };
            }
            const data = (await response.json());
            return {
                success: Boolean(data.success),
                analysis: data.analysis,
                error: data.error
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return {
                success: false,
                error: `Failed to connect to Ctrl+Z for Bugs backend at ${baseUrl}: ${message}`
            };
        }
    }
    async getCapsules() {
        const baseUrl = this.getBaseUrl();
        const targetUrl = `${baseUrl}/api/capsules`;
        const headers = this.getHeaders();
        try {
            let response = await fetch(targetUrl, { headers });
            if (response.status === 404) {
                response = await fetch(`${baseUrl}/api/bug-capsules`, { headers });
            }
            if (!response.ok) {
                console.error(`[Ctrl+Z for Bugs] Failed to fetch capsules: HTTP ${response.status}`);
                return [];
            }
            return (await response.json());
        }
        catch (err) {
            console.error(`[Ctrl+Z for Bugs] Error fetching capsules from ${baseUrl}:`, err);
            return [];
        }
    }
    async getCapsule(id) {
        const baseUrl = this.getBaseUrl();
        const targetUrl = `${baseUrl}/api/capsules/${encodeURIComponent(id)}`;
        const headers = this.getHeaders();
        try {
            let response = await fetch(targetUrl, { headers });
            if (response.status === 404) {
                response = await fetch(`${baseUrl}/api/bug-capsules/${encodeURIComponent(id)}`, { headers });
            }
            if (!response.ok) {
                return undefined;
            }
            return (await response.json());
        }
        catch (err) {
            console.error(`[Ctrl+Z for Bugs] Error fetching capsule ${id} from ${baseUrl}:`, err);
            return undefined;
        }
    }
    async getCorrelations(id) {
        const baseUrl = this.getBaseUrl();
        const targetUrl = `${baseUrl}/api/capsules/${encodeURIComponent(id)}/correlations`;
        const headers = this.getHeaders();
        try {
            let response = await fetch(targetUrl, { headers });
            if (response.status === 404) {
                response = await fetch(`${baseUrl}/api/bug-capsules/${encodeURIComponent(id)}/correlations`, { headers });
            }
            if (!response.ok) {
                return { capsuleId: id, correlations: [] };
            }
            return (await response.json());
        }
        catch (err) {
            console.error(`[Ctrl+Z for Bugs] Error fetching correlations for capsule ${id} from ${baseUrl}:`, err);
            return { capsuleId: id, correlations: [] };
        }
    }
}
exports.CtrlPlusClient = CtrlPlusClient;
exports.ctrlplusClient = new CtrlPlusClient();
//# sourceMappingURL=ctrlplusClient.js.map