import * as vscode from 'vscode';
import { BugCapsule, BugCapsuleAIAnalysis } from '../models/bugCapsule';

export interface SendCapsuleResult {
    success: boolean;
    id?: string;
    error?: string;
}

export interface AnalyzeCapsuleResult {
    success: boolean;
    analysis?: BugCapsuleAIAnalysis;
    error?: string;
}

export interface CorrelationItem {
    capsuleId: string;
    source: string;
    score: number;
    confidence: 'high' | 'medium' | 'low';
    reasons: string[];
    capsule?: BugCapsule;
}

export interface CorrelationsResult {
    capsuleId: string;
    correlations: CorrelationItem[];
}

export class CtrlPlusClient {
    getBaseUrl(): string {
        const config = vscode.workspace.getConfiguration('ctrlplusz');
        const url = config.get<string>('backendUrl', 'http://localhost:8000');
        return url.replace(/\/+$/, '');
    }

    getApiKey(): string {
        const config = vscode.workspace.getConfiguration('ctrlplusz');
        return config.get<string>('apiKey', '');
    }

    getHeaders(): Record<string, string> {
        const headers: Record<string, string> = {
            'Content-Type': 'application/json'
        };
        const apiKey = this.getApiKey();
        headers['x-api-key'] = apiKey;
        return headers;
    }

    async sendCapsule(capsule: BugCapsule): Promise<SendCapsuleResult> {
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

            const data = (await response.json()) as { success?: boolean; id?: string };
            return {
                success: true,
                id: data.id ?? capsule.id
            };
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : String(err);
            return {
                success: false,
                error: `Failed to connect to Ctrl+Z for Bugs backend at ${baseUrl}: ${message}`
            };
        }
    }

    async analyzeCapsule(id: string): Promise<AnalyzeCapsuleResult> {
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
                const errorData = (await response.json().catch(() => null)) as { error?: string } | null;
                const errorText = errorData?.error || (await response.text().catch(() => ''));
                return {
                    success: false,
                    error: `Backend returned HTTP ${response.status}: ${errorText || response.statusText}`
                };
            }

            const data = (await response.json()) as {
                success: boolean;
                analysis?: BugCapsuleAIAnalysis;
                error?: string;
            };

            return {
                success: Boolean(data.success),
                analysis: data.analysis,
                error: data.error
            };
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : String(err);
            return {
                success: false,
                error: `Failed to connect to Ctrl+Z for Bugs backend at ${baseUrl}: ${message}`
            };
        }
    }

    async getCapsules(): Promise<BugCapsule[]> {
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
            return (await response.json()) as BugCapsule[];
        } catch (err) {
            console.error(`[Ctrl+Z for Bugs] Error fetching capsules from ${baseUrl}:`, err);
            return [];
        }
    }

    async getCapsule(id: string): Promise<BugCapsule | undefined> {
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
            return (await response.json()) as BugCapsule;
        } catch (err) {
            console.error(`[Ctrl+Z for Bugs] Error fetching capsule ${id} from ${baseUrl}:`, err);
            return undefined;
        }
    }

    async getCorrelations(id: string): Promise<CorrelationsResult> {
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
            return (await response.json()) as CorrelationsResult;
        } catch (err) {
            console.error(`[Ctrl+Z for Bugs] Error fetching correlations for capsule ${id} from ${baseUrl}:`, err);
            return { capsuleId: id, correlations: [] };
        }
    }
}

export const ctrlplusClient = new CtrlPlusClient();
