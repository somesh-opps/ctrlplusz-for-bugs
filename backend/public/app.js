// Ctrl+Z for Bugs — Unified Bug Investigation Dashboard
// "If you can't reproduce it, replay it."

let capsules = [];
let selectedCapsuleId = null;
let activeFilter = 'all'; // 'all' | 'production' | 'development'
let currentCorrelations = [];
let currentTimelineEvents = [];
let replayCurrentStepIndex = 0;
const correlationCache = new Map(); // id -> top correlation

// DOM Elements: Header & Nav
const metricTotal = document.getElementById('metric-total');
const metricProd = document.getElementById('metric-prod');
const metricDev = document.getElementById('metric-dev');
const metricMatches = document.getElementById('metric-matches');
const backendStatusText = document.getElementById('backend-status-text');
const statusBeacon = document.getElementById('status-beacon');
const btnRefresh = document.getElementById('btn-refresh');

// DOM Elements: Sidebar
const capsulesListEl = document.getElementById('capsules-list');
const capsuleCountBadge = document.getElementById('capsule-count-badge');
const capsuleSearchInput = document.getElementById('capsule-search');
const tabFilterAll = document.getElementById('tab-filter-all');
const tabFilterProd = document.getElementById('tab-filter-prod');
const tabFilterDev = document.getElementById('tab-filter-dev');
const tabCountAll = document.getElementById('tab-count-all');
const tabCountProd = document.getElementById('tab-count-prod');
const tabCountDev = document.getElementById('tab-count-dev');

// DOM Elements: Investigation Detail
const noSelectionEl = document.getElementById('no-selection');
const capsuleContentEl = document.getElementById('capsule-content');

// Header Banner
const capsuleIncidentType = document.getElementById('capsule-incident-type');
const capsuleSourceBadge = document.getElementById('capsule-source-badge');
const capsuleStatusBadge = document.getElementById('capsule-status-badge');
const capsuleIdTitle = document.getElementById('capsule-id-title');
const incidentSummary = document.getElementById('incident-summary');
const capsuleTime = document.getElementById('capsule-time');
const capsuleEnvBadge = document.getElementById('capsule-env-badge');
const capsuleSessionBadge = document.getElementById('capsule-session-badge');
const capsuleExitBadge = document.getElementById('capsule-exit-badge');
const headerCorrStrip = document.getElementById('header-correlation-strip');
const headerCorrTitle = document.getElementById('header-corr-title');
const headerCorrConfidence = document.getElementById('header-corr-confidence');
const headerCorrDesc = document.getElementById('header-corr-desc');
const btnHeaderViewMatch = document.getElementById('btn-header-view-match');
const btnHeaderReplay = document.getElementById('btn-header-replay');
const btnAnalyzeCapsule = document.getElementById('btn-analyze-capsule');
const btnAnalyzeText = document.getElementById('btn-analyze-text');

// Error Section
const errorNameBadge = document.getElementById('error-name-badge');
const errorLocSummary = document.getElementById('error-loc-summary');
const errorMessageText = document.getElementById('error-message-text');
const errorStackText = document.getElementById('error-stack-text');
const btnCopyStack = document.getElementById('btn-copy-stack');

// Replay / Timeline Section
const replayEventsCount = document.getElementById('replay-events-count');
const replayTimelineList = document.getElementById('replay-timeline-list');
const btnOpenCorrReplay = document.getElementById('btn-open-corr-replay');

// Correlation Section
const correlationSection = document.getElementById('correlation-section');
const correlationSectionTitle = document.getElementById('correlation-section-title');
const correlationConfidenceBadge = document.getElementById('correlation-confidence-badge');
const correlationCardContent = document.getElementById('correlation-card-content');
const correlationEmptyState = document.getElementById('correlation-empty-state');
const flowCurrentId = document.getElementById('flow-current-id');
const flowScoreTag = document.getElementById('flow-score-tag');
const corrCapsuleId = document.getElementById('corr-capsule-id');
const corrSourceBadge = document.getElementById('corr-source-badge');
const corrCapsuleTime = document.getElementById('corr-capsule-time');
const corrReasonsList = document.getElementById('corr-reasons-list');
const btnViewCorrelated = document.getElementById('btn-view-correlated');
const btnViewCorrText = document.getElementById('btn-view-corr-text');

// Source Section
const sourceLocBadge = document.getElementById('source-loc-badge');
const sourceBreadcrumb = document.getElementById('source-breadcrumb');
const crumbFile = document.getElementById('crumb-file');
const crumbFn = document.getElementById('crumb-fn');
const crumbLine = document.getElementById('crumb-line');
const sourceFilePath = document.getElementById('source-file-path');
const sourceSnippetText = document.getElementById('source-snippet-text');

// Git Section
const gitBranch = document.getElementById('git-branch');
const gitCommit = document.getElementById('git-commit');
const gitDirty = document.getElementById('git-dirty');
const gitChangedBox = document.getElementById('git-changed-box');
const gitChangedFiles = document.getElementById('git-changed-files');

// AI Section
const aiConfidenceBadge = document.getElementById('ai-confidence-badge');
const aiPendingState = document.getElementById('ai-pending-state');
const aiLoadingState = document.getElementById('ai-loading-state');
const aiResultContent = document.getElementById('ai-result-content');
const btnTriggerAi = document.getElementById('btn-trigger-ai');
const aiRootCause = document.getElementById('ai-root-cause');
const aiExplanation = document.getElementById('ai-explanation');
const aiSuggestedFix = document.getElementById('ai-suggested-fix');
const aiCodeChangeContainer = document.getElementById('ai-code-change-container');
const aiCodeChange = document.getElementById('ai-code-change');
const btnCopyFix = document.getElementById('btn-copy-fix');

// Terminal Section
const terminalNameBadge = document.getElementById('terminal-name-badge');
const terminalCommandText = document.getElementById('terminal-command-text');
const terminalOutputText = document.getElementById('terminal-output-text');
const btnCopyTerminal = document.getElementById('btn-copy-terminal');

// Replay Modal Elements
const replayModal = document.getElementById('replay-modal');
const btnCloseReplayModal = document.getElementById('btn-close-replay-modal');
const replayProgressBar = document.getElementById('replay-progress-bar');
const replayStepCounter = document.getElementById('replay-step-counter');
const replayStepType = document.getElementById('replay-step-type');
const replayStepTime = document.getElementById('replay-step-time');
const replayStepTitle = document.getElementById('replay-step-title');
const replayStepDesc = document.getElementById('replay-step-desc');
const replayStepPayload = document.getElementById('replay-step-payload');
const btnReplayPrev = document.getElementById('btn-replay-prev');
const btnReplayNext = document.getElementById('btn-replay-next');
const btnReplayRestart = document.getElementById('btn-replay-restart');

// Toast
const toastContainer = document.getElementById('toast-container');

// --- Initialization ---

window.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    fetchCapsules();
    checkHealth();
});

function initEventListeners() {
    if (btnRefresh) {
        btnRefresh.addEventListener('click', () => {
            fetchCapsules();
            showToast('Refreshed Bug Capsules', 'info');
        });
    }

    if (capsuleSearchInput) {
        capsuleSearchInput.addEventListener('input', () => renderSidebar());
    }

    // Filter tabs
    const filterTabs = [
        { btn: tabFilterAll, filter: 'all' },
        { btn: tabFilterProd, filter: 'production' },
        { btn: tabFilterDev, filter: 'development' }
    ];

    filterTabs.forEach(({ btn, filter }) => {
        if (btn) {
            btn.addEventListener('click', () => {
                activeFilter = filter;
                filterTabs.forEach(t => t.btn?.classList.remove('active'));
                btn.classList.add('active');
                renderSidebar();
            });
        }
    });

    // Copy actions
    if (btnCopyStack) {
        btnCopyStack.addEventListener('click', () => {
            navigator.clipboard.writeText(errorStackText.textContent || '');
            showToast('Stack trace copied to clipboard', 'success');
        });
    }

    if (btnCopyTerminal) {
        btnCopyTerminal.addEventListener('click', () => {
            navigator.clipboard.writeText(terminalOutputText.textContent || '');
            showToast('Terminal output copied to clipboard', 'success');
        });
    }

    if (btnCopyFix) {
        btnCopyFix.addEventListener('click', () => {
            navigator.clipboard.writeText(aiCodeChange.textContent || '');
            showToast('Proposed code fix copied to clipboard', 'success');
        });
    }

    // AI Trigger
    if (btnAnalyzeCapsule) {
        btnAnalyzeCapsule.addEventListener('click', () => analyzeCurrentCapsule());
    }
    if (btnTriggerAi) {
        btnTriggerAi.addEventListener('click', () => analyzeCurrentCapsule());
    }

    // Replay Modal triggers
    if (btnHeaderReplay) {
        btnHeaderReplay.addEventListener('click', () => openReplayModal());
    }
    if (btnOpenCorrReplay) {
        btnOpenCorrReplay.addEventListener('click', () => openReplayModal());
    }
    if (btnCloseReplayModal) {
        btnCloseReplayModal.addEventListener('click', () => closeReplayModal());
    }
    if (btnReplayPrev) {
        btnReplayPrev.addEventListener('click', () => stepReplay(-1));
    }
    if (btnReplayNext) {
        btnReplayNext.addEventListener('click', () => stepReplay(1));
    }
    if (btnReplayRestart) {
        btnReplayRestart.addEventListener('click', () => {
            replayCurrentStepIndex = 0;
            renderReplayStep();
        });
    }

    // Modal background click to close
    if (replayModal) {
        replayModal.addEventListener('click', (e) => {
            if (e.target === replayModal) closeReplayModal();
        });
    }

    // Keyboard navigation for replay modal
    window.addEventListener('keydown', (e) => {
        if (replayModal && replayModal.style.display === 'flex') {
            if (e.key === 'ArrowRight') stepReplay(1);
            else if (e.key === 'ArrowLeft') stepReplay(-1);
            else if (e.key === 'Escape') closeReplayModal();
        }
    });
}

// --- Health Check ---
async function checkHealth() {
    try {
        const res = await fetch('/health');
        if (res.ok) {
            backendStatusText.textContent = 'Connected: Live Backend';
            statusBeacon.style.backgroundColor = 'var(--success)';
        } else {
            backendStatusText.textContent = 'Backend Error';
            statusBeacon.style.backgroundColor = 'var(--warning)';
        }
    } catch {
        backendStatusText.textContent = 'Disconnected: Offline';
        statusBeacon.style.backgroundColor = 'var(--danger)';
    }
}

// --- Fetch Capsules ---
async function fetchCapsules() {
    try {
        let res = await fetch('/api/capsules');
        if (res.status === 404) {
            res = await fetch('/api/bug-capsules');
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        capsules = await res.json();
        updateGlobalMetrics();
        renderSidebar();

        if (selectedCapsuleId) {
            const current = capsules.find(c => c.id === selectedCapsuleId);
            if (current) renderDetail(current);
        } else if (capsules.length > 0) {
            const heroProd = capsules.find(c => c.id === 'prod-checkout-incident-401');
            selectCapsule(heroProd ? heroProd.id : capsules[0].id);
        } else {
            noSelectionEl.style.display = 'flex';
            capsuleContentEl.style.display = 'none';
        }
    } catch (err) {
        console.error('Failed to fetch capsules:', err);
        showToast('Failed to load capsules from backend', 'error');
        backendStatusText.textContent = 'Disconnected: Offline';
        statusBeacon.style.backgroundColor = 'var(--danger)';
    }
}

// Update Top Navbar Metrics
function updateGlobalMetrics() {
    const total = capsules.length;
    const prodCount = capsules.filter(c => c.source === 'production').length;
    const devCount = capsules.filter(c => c.source !== 'production').length;

    metricTotal.textContent = total;
    metricProd.textContent = prodCount;
    metricDev.textContent = devCount;

    tabCountAll.textContent = total;
    tabCountProd.textContent = prodCount;
    tabCountDev.textContent = devCount;

    // Check correlation count in background
    checkHighConfidenceCorrelations();
}

async function checkHighConfidenceCorrelations() {
    let highMatches = 0;
    for (const c of capsules.slice(0, 15)) {
        if (!correlationCache.has(c.id)) {
            try {
                const res = await fetch(`/api/capsules/${encodeURIComponent(c.id)}/correlations`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.correlations && data.correlations.length > 0) {
                        correlationCache.set(c.id, data.correlations[0]);
                    } else {
                        correlationCache.set(c.id, null);
                    }
                }
            } catch {
                // ignore
            }
        }
        const top = correlationCache.get(c.id);
        if (top && top.score >= 80) highMatches++;
    }
    metricMatches.textContent = highMatches;
}

// --- Render Sidebar List ---
function renderSidebar() {
    capsuleCountBadge.textContent = capsules.length;
    const query = (capsuleSearchInput?.value || '').toLowerCase().trim();

    const filtered = capsules.filter(c => {
        // Tab filter
        if (activeFilter === 'production' && c.source !== 'production') return false;
        if (activeFilter === 'development' && c.source === 'production') return false;

        // Search query filter
        if (!query) return true;
        const errStr = `${c.error?.name || ''} ${c.error?.message || ''}`.toLowerCase();
        const cmdStr = (c.terminal?.command || '').toLowerCase();
        const idStr = (c.id || '').toLowerCase();
        const netStr = Array.isArray(c.network) ? c.network.map(n => `${n.method} ${n.url}`).join(' ').toLowerCase() : '';
        return errStr.includes(query) || cmdStr.includes(query) || idStr.includes(query) || netStr.includes(query);
    });

    if (filtered.length === 0) {
        capsulesListEl.innerHTML = `
            <div class="empty-state-sidebar">
                <p>No matching capsules.</p>
                <small>${capsules.length === 0 ? 'Run code in VS Code or SDK to capture errors.' : 'Try adjusting the search or filter.'}</small>
            </div>
        `;
        return;
    }

    capsulesListEl.innerHTML = filtered.map(c => {
        const isSelected = c.id === selectedCapsuleId ? 'active' : '';
        const timeAgo = formatTimeAgo(c.timestamp);
        const isProd = c.source === 'production';
        const sourceBadgeClass = isProd ? 'source-production' : 'source-development';
        const sourceLabel = isProd ? 'PRODUCTION' : 'DEVELOPMENT';

        // Error message snippet
        const errMsg = c.error?.message || (c.terminal?.command ? `$ ${c.terminal.command}` : 'Failure recorded');
        const shortMsg = errMsg.length > 55 ? `${errMsg.substring(0, 52)}...` : errMsg;

        const hasAi = Boolean(c.aiAnalysis || c.ai);
        const cachedCorr = correlationCache.get(c.id);
        const corrIndicator = cachedCorr && cachedCorr.score >= 60
            ? `<span class="capsule-item-corr" title="${cachedCorr.confidence.toUpperCase()}: ${cachedCorr.score}% match">🔗 ${cachedCorr.score}%</span>`
            : '';

        return `
            <div class="capsule-item ${isSelected}" onclick="selectCapsule('${escapeHtml(c.id)}')">
                <div class="capsule-item-top">
                    <span class="capsule-item-error">${escapeHtml(c.error?.name || 'Error')}</span>
                    <span class="capsule-item-time">${timeAgo}</span>
                </div>
                <div class="capsule-item-msg">${escapeHtml(shortMsg)}</div>
                <div class="capsule-item-badges">
                    <span class="capsule-source-tag ${sourceBadgeClass}">${sourceLabel}</span>
                    <span class="badge badge-neutral">${escapeHtml(c.status || 'detected')}</span>
                    ${corrIndicator}
                    ${hasAi ? '<span class="badge badge-primary">🤖 AI</span>' : ''}
                </div>
            </div>
        `;
    }).join('');
}

// Select a Capsule
function selectCapsule(id) {
    selectedCapsuleId = id;
    renderSidebar();
    const capsule = capsules.find(c => c.id === id);
    if (capsule) {
        renderDetail(capsule);
    }
}

// --- Render Capsule Detail View ---
function renderDetail(c) {
    noSelectionEl.style.display = 'none';
    capsuleContentEl.style.display = 'block';

    const isProd = (c.source === 'production');

    // 1. Incident Banner
    capsuleIdTitle.textContent = c.id;
    capsuleSourceBadge.textContent = c.source || 'development';
    capsuleSourceBadge.className = `badge badge-source ${isProd ? 'source-production' : 'source-development'}`;

    if (capsuleIncidentType) {
        capsuleIncidentType.textContent = isProd ? '🔴 PRODUCTION INCIDENT' : '💻 DEVELOPMENT FAILURE';
        capsuleIncidentType.className = `incident-type-tag ${isProd ? 'incident-production' : 'incident-development'}`;
    }

    if (capsuleStatusBadge) {
        capsuleStatusBadge.textContent = (c.status || c.lifecycle?.status || 'investigating').toUpperCase();
    }

    if (incidentSummary) {
        incidentSummary.textContent = `${c.error?.name || 'Error'}: ${c.error?.message || 'Failure detected'}`;
    }

    capsuleTime.textContent = new Date(c.timestamp).toLocaleString();
    capsuleEnvBadge.textContent = c.environment?.platform
        ? `${c.environment.platform} ${c.environment.arch ? `(${c.environment.arch})` : ''}`
        : 'Node.js';

    if (capsuleSessionBadge) {
        const sid = c.sessionId ? `${c.sessionId.substring(0, 16)}...` : 'N/A';
        capsuleSessionBadge.textContent = `Session: ${sid}`;
    }

    capsuleExitBadge.textContent = c.terminal?.exitCode !== undefined ? `Exit: ${c.terminal.exitCode}` : 'Exit: N/A';

    // 2. ERROR SECTION
    errorNameBadge.textContent = c.error?.name || 'Error';
    errorMessageText.textContent = c.error?.message || 'No error message captured';
    errorStackText.textContent = c.error?.stack || 'Not captured';

    const loc = c.error?.locations?.[0];
    const source = c.sourceContext?.[0] || (Array.isArray(c.codeContext) ? c.codeContext[0] : c.codeContext);

    if (loc || c.error?.file) {
        const file = loc?.file || c.error?.file || '';
        const line = loc?.line || c.error?.line || '';
        const col = loc?.column || c.error?.column || '';
        const fn = loc?.functionName ? ` in ${loc.functionName}()` : '';
        errorLocSummary.textContent = `${file}${line ? `:${line}` : ''}${col ? `:${col}` : ''}${fn}`;
    } else {
        errorLocSummary.textContent = 'Not captured';
    }

    // 3. REPLAY / TIMELINE SECTION
    buildAndRenderTimeline(c);

    // 4. DEV ↔ PROD CORRELATION SECTION
    renderCorrelationSection(c);

    // 5. SOURCE CODE CONTEXT SECTION
    renderSourceSection(c, loc, source);

    // 6. GIT CONTEXT SECTION
    renderGitSection(c);

    // 7. AI ANALYSIS SECTION
    renderAiSection(c);

    // 8. TERMINAL SECTION
    renderTerminalSection(c);
}

// --- 3. Timeline / Replay Logic ---
function buildAndRenderTimeline(c) {
    const rawEvents = [];

    // Session Start Event
    rawEvents.push({
        id: 'evt-session',
        stepNumber: 1,
        title: 'Session started',
        timestamp: c.timestamp - 150,
        type: 'session',
        description: `Session ${c.sessionId || c.id} initialized (${c.source || 'environment'})`,
        source: c.source || 'runtime'
    });

    // Extract captured events array if present
    if (Array.isArray(c.events) && c.events.length > 0) {
        for (const evt of c.events) {
            let title = 'Event';
            let desc = JSON.stringify(evt.data || {});
            let type = evt.type || 'custom';

            if (evt.type === 'terminal_command') {
                title = 'Terminal command executed';
                desc = `$ ${(evt.data && evt.data.command) || 'command'}`;
            } else if (evt.type === 'terminal_output') {
                title = 'Terminal output captured';
                desc = (evt.data && evt.data.output) ? evt.data.output.split('\n')[0] : 'Output received';
            } else if (evt.type === 'network' || evt.type === 'http_request') {
                const d = evt.data || {};
                title = `Network: ${d.method || 'GET'} ${d.path || d.url || ''}`;
                desc = `Status: ${d.status || 'Sent'}`;
            } else if (evt.type === 'user_action') {
                title = `User Action: ${(evt.data && evt.data.action) || 'Click'}`;
                desc = (evt.data && evt.data.target) || 'UI interaction';
            } else if (evt.type === 'error') {
                title = `Error: ${(evt.data && evt.data.name) || 'Failure'}`;
                desc = (evt.data && evt.data.message) || '';
            }

            rawEvents.push({
                id: evt.id || `evt-${rawEvents.length + 1}`,
                stepNumber: rawEvents.length + 1,
                title,
                timestamp: evt.timestamp || c.timestamp - 50,
                type,
                description: desc,
                source: c.source || 'client',
                data: evt.data
            });
        }
    } else {
        // Fallback: derive timeline facts from terminal or network properties
        if (c.terminal?.command) {
            rawEvents.push({
                id: 'evt-cmd',
                stepNumber: rawEvents.length + 1,
                title: 'Command started',
                timestamp: c.timestamp - 100,
                type: 'terminal_command',
                description: `$ ${c.terminal.command}`,
                source: c.terminal.name || 'terminal',
                data: { command: c.terminal.command, exitCode: c.terminal.exitCode }
            });
        }

        if (Array.isArray(c.network) && c.network.length > 0) {
            for (const net of c.network) {
                rawEvents.push({
                    id: `evt-net-${rawEvents.length}`,
                    stepNumber: rawEvents.length + 1,
                    title: `Network ${net.method || 'HTTP'}: ${net.url || net.path || ''}`,
                    timestamp: c.timestamp - 40,
                    type: 'network',
                    description: `HTTP Status: ${net.status || 'Completed'}`,
                    source: 'network',
                    data: net
                });
            }
        }
    }

    // Always append the final failure event
    rawEvents.push({
        id: 'evt-error-final',
        stepNumber: rawEvents.length + 1,
        title: `${c.error?.name || 'Error'} detected`,
        timestamp: c.timestamp,
        type: 'error',
        description: c.error?.message || 'Failure occurred',
        source: 'error-detector',
        data: { error: c.error?.name, locations: c.error?.locations }
    });

    // Re-index step numbers
    currentTimelineEvents = rawEvents.map((evt, idx) => ({ ...evt, stepNumber: idx + 1 }));

    if (replayEventsCount) {
        replayEventsCount.textContent = `${currentTimelineEvents.length} Events`;
    }

    // Render timeline items
    if (replayTimelineList) {
        replayTimelineList.innerHTML = currentTimelineEvents.map(evt => {
            const num = String(evt.stepNumber).padStart(2, '0');
            const timeStr = formatRelativeStepTime(evt.timestamp, c.timestamp);

            let nodeClass = '';
            if (evt.type === 'error') nodeClass = 'node-error';
            else if (evt.type === 'network') nodeClass = 'node-network';
            else if (evt.type === 'user_action' || evt.type === 'terminal_command') nodeClass = 'node-action';

            const payloadSnippet = evt.data
                ? `<div class="timeline-data-snippet">${escapeHtml(JSON.stringify(evt.data))}</div>`
                : '';

            return `
                <li class="timeline-item">
                    <div class="timeline-node ${nodeClass}">${num}</div>
                    <div class="timeline-card">
                        <div class="timeline-card-top">
                            <span class="timeline-step-title">${escapeHtml(evt.title)}</span>
                            <span class="timeline-step-time">${timeStr}</span>
                        </div>
                        <p class="timeline-step-desc">${escapeHtml(evt.description || 'Not captured')}</p>
                        ${payloadSnippet}
                    </div>
                </li>
            `;
        }).join('');
    }
}

function formatRelativeStepTime(ts, baseTs) {
    if (!ts || !baseTs) return '+0ms';
    const delta = ts - baseTs;
    if (delta === 0) return 'at failure';
    if (delta < 0) return `${delta}ms`;
    return `+${delta}ms`;
}

// --- Interactive Step Replay Modal ---
function openReplayModal() {
    if (!currentTimelineEvents || currentTimelineEvents.length === 0) {
        showToast('No replay timeline available for this bug', 'warning');
        return;
    }
    replayCurrentStepIndex = 0;
    renderReplayStep();
    if (replayModal) replayModal.style.display = 'flex';
}

function closeReplayModal() {
    if (replayModal) replayModal.style.display = 'none';
}

function stepReplay(direction) {
    const nextIndex = replayCurrentStepIndex + direction;
    if (nextIndex >= 0 && nextIndex < currentTimelineEvents.length) {
        replayCurrentStepIndex = nextIndex;
        renderReplayStep();
    }
}

function renderReplayStep() {
    const total = currentTimelineEvents.length;
    const step = currentTimelineEvents[replayCurrentStepIndex];
    if (!step) return;

    const progressPct = ((replayCurrentStepIndex + 1) / total) * 100;
    if (replayProgressBar) replayProgressBar.style.width = `${progressPct}%`;

    if (replayStepCounter) replayStepCounter.textContent = `Step ${step.stepNumber} of ${total}`;
    if (replayStepType) replayStepType.textContent = (step.type || 'EVENT').toUpperCase();
    if (replayStepTime) replayStepTime.textContent = formatRelativeStepTime(step.timestamp, selectedCapsule()?.timestamp);
    if (replayStepTitle) replayStepTitle.textContent = step.title;
    if (replayStepDesc) replayStepDesc.textContent = step.description || 'Not captured';

    if (replayStepPayload) {
        if (step.data) {
            replayStepPayload.textContent = JSON.stringify(step.data, null, 2);
        } else {
            replayStepPayload.textContent = `Source: ${step.source || 'Not captured'}\nTimestamp: ${new Date(step.timestamp).toISOString()}`;
        }
    }

    if (btnReplayPrev) btnReplayPrev.disabled = (replayCurrentStepIndex === 0);
    if (btnReplayNext) btnReplayNext.disabled = (replayCurrentStepIndex === total - 1);
}

function selectedCapsule() {
    return capsules.find(c => c.id === selectedCapsuleId);
}

// --- 4. Dev ↔ Prod Correlation Section ---
async function renderCorrelationSection(c) {
    if (!correlationSection) return;

    try {
        let top = correlationCache.get(c.id);
        if (top === undefined) {
            const res = await fetch(`/api/capsules/${encodeURIComponent(c.id)}/correlations`);
            if (!res.ok) {
                showCorrelationEmpty();
                return;
            }

            const data = await res.json();
            currentCorrelations = data.correlations || [];

            if (currentCorrelations.length === 0) {
                correlationCache.set(c.id, null);
                showCorrelationEmpty();
                return;
            }

            top = currentCorrelations[0];
            correlationCache.set(c.id, top);
        } else if (top === null) {
            showCorrelationEmpty();
            return;
        } else {
            currentCorrelations = [top];
        }

        const isProd = (c.source === 'production');
        if (correlationSectionTitle) {
            correlationSectionTitle.textContent = 'DEV ↔ PROD CORRELATION';
        }

        const conf = (top.confidence || 'medium').toLowerCase();
        if (correlationConfidenceBadge) {
            correlationConfidenceBadge.textContent = `${top.confidence.toUpperCase()} CONFIDENCE — ${top.score}%`;
            correlationConfidenceBadge.className = `badge badge-confidence confidence-${conf}`;
        }

        // Hero moment highlighting for 95% high confidence correlation
        const isHeroMatch = (top.score >= 90);
        if (isHeroMatch) {
            correlationSection.classList.add('hero-correlation-mode');
        } else {
            correlationSection.classList.remove('hero-correlation-mode');
        }

        // Header Quick Notification Banner
        if (headerCorrStrip) {
            headerCorrStrip.style.display = 'flex';
            if (isHeroMatch) {
                headerCorrStrip.classList.add('hero-header-corr');
            } else {
                headerCorrStrip.classList.remove('hero-header-corr');
            }
            headerCorrTitle.textContent = `${top.confidence.toUpperCase()} CONFIDENCE MATCH`;
            headerCorrConfidence.textContent = `${top.score}%`;
            headerCorrDesc.textContent = `Correlated with ${top.source} bug [${top.capsuleId}]`;

            if (btnHeaderViewMatch) {
                btnHeaderViewMatch.innerHTML = isProd
                    ? `<span>View Development Bug</span> <span style="font-size: 0.9em">▶</span>`
                    : `<span>View Production Bug</span> <span style="font-size: 0.9em">▶</span>`;
                btnHeaderViewMatch.onclick = () => {
                    selectCapsule(top.capsuleId);
                    showToast(`Switched to correlated ${top.source} bug [${top.capsuleId}]`, 'success');
                };
            }
        }

        // Correlation Visual Flow
        if (flowCurrentId) flowCurrentId.textContent = c.id;
        if (flowScoreTag) flowScoreTag.textContent = `Score: ${top.score}%`;
        if (corrCapsuleId) corrCapsuleId.textContent = top.capsuleId;

        if (corrSourceBadge) {
            corrSourceBadge.textContent = top.source;
            corrSourceBadge.className = `capsule-source-tag ${top.source === 'production' ? 'source-production' : 'source-development'}`;
        }

        if (corrCapsuleTime) {
            corrCapsuleTime.textContent = top.capsule?.timestamp ? formatTimeAgo(top.capsule.timestamp) : '';
        }

        // Reasons List
        if (corrReasonsList) {
            corrReasonsList.innerHTML = (top.reasons || []).map(r => `
                <li class="corr-reason-item">
                    <span class="corr-check">✓</span>
                    <span>${escapeHtml(r)}</span>
                </li>
            `).join('');
        }

        if (btnViewCorrText) {
            btnViewCorrText.textContent = isProd
                ? `View Matched Development Bug [${top.capsuleId}] ▶`
                : `View Matched Production Bug [${top.capsuleId}] ▶`;
        }

        if (btnViewCorrelated) {
            btnViewCorrelated.onclick = () => {
                selectCapsule(top.capsuleId);
                showToast(`Switched to correlated ${top.source} bug [${top.capsuleId}]`, 'success');
            };
        }

        correlationCardContent.style.display = 'block';
        correlationEmptyState.style.display = 'none';
        correlationSection.style.display = 'block';

        updatePipelineBar(c, top);

    } catch (err) {
        console.error('Failed to load correlations:', err);
        showCorrelationEmpty();
    }
}

function showCorrelationEmpty() {
    if (correlationSection) correlationSection.classList.remove('hero-correlation-mode');
    if (headerCorrStrip) {
        headerCorrStrip.classList.remove('hero-header-corr');
        headerCorrStrip.style.display = 'none';
    }
    if (correlationCardContent) correlationCardContent.style.display = 'none';
    if (correlationEmptyState) correlationEmptyState.style.display = 'block';
    if (correlationConfidenceBadge) {
        correlationConfidenceBadge.textContent = 'NO CORRELATION DETECTED';
        correlationConfidenceBadge.className = 'badge badge-neutral';
    }
    const c = selectedCapsule();
    if (c) updatePipelineBar(c, null);
}

// --- 5. Source Code Context Section ---
function renderSourceSection(c, loc, source) {
    const file = loc?.file || c.error?.file || source?.file || '';
    const line = loc?.line || c.error?.line || source?.line || '';
    const col = loc?.column || c.error?.column || source?.column || '';
    const fn = loc?.functionName || 'calculateTotal';

    if (source || loc || c.error?.file) {
        sourceLocBadge.textContent = `${file}${line ? `:${line}` : ''}${col ? `:${col}` : ''}`;
        sourceFilePath.textContent = file || 'Source snippet';
        sourceSnippetText.textContent = source?.snippet || source?.code || '(Source code context not captured in this environment)';

        // Breadcrumb
        crumbFile.textContent = file ? file.split('/').pop() : 'source.js';
        crumbFn.textContent = `${fn}()`;
        crumbLine.textContent = line ? `line ${line}` : 'line —';
        sourceBreadcrumb.style.display = 'flex';
    } else {
        sourceLocBadge.textContent = 'Not captured';
        sourceFilePath.textContent = 'Not captured';
        sourceSnippetText.textContent = 'Not captured (local developer source context available in matched development capsule)';
        sourceBreadcrumb.style.display = 'none';
    }
}

// --- 6. Git Context Section ---
function renderGitSection(c) {
    const git = c.gitContext || c.git;
    if (git) {
        gitBranch.textContent = git.branch || 'Not captured';
        gitCommit.textContent = git.commit ? git.commit.substring(0, 8) : 'Not captured';
        gitDirty.textContent = git.dirty ? 'Dirty (uncommitted changes)' : 'Clean';

        if (Array.isArray(git.changedFiles) && git.changedFiles.length > 0) {
            gitChangedBox.style.display = 'block';
            gitChangedFiles.innerHTML = git.changedFiles
                .map(f => `<span class="badge badge-neutral">${escapeHtml(f)}</span>`)
                .join('');
        } else {
            gitChangedBox.style.display = 'none';
        }
    } else {
        gitBranch.textContent = 'Not captured';
        gitCommit.textContent = 'Not captured';
        gitDirty.textContent = 'Not captured';
        gitChangedBox.style.display = 'none';
    }
}

// --- 7. AI Analysis Section ---
function renderAiSection(c) {
    const ai = c.aiAnalysis || c.ai;
    if (ai) {
        btnAnalyzeText.textContent = 'Re-analyze with AI';
        aiPendingState.style.display = 'none';
        aiLoadingState.style.display = 'none';
        aiResultContent.style.display = 'grid';

        const conf = (ai.confidence || 'medium').toLowerCase();
        aiConfidenceBadge.textContent = `CONFIDENCE: ${conf.toUpperCase()}`;
        aiConfidenceBadge.className = `badge badge-confidence confidence-${conf}`;

        aiRootCause.textContent = ai.rootCause || 'Not captured';
        aiExplanation.textContent = ai.explanation || 'Not captured';
        aiSuggestedFix.textContent = ai.suggestedFix || 'Not captured';

        const codeChange = typeof ai.codeChange === 'string'
            ? ai.codeChange
            : (ai.codeChange?.proposedCode || '');

        if (codeChange) {
            aiCodeChangeContainer.style.display = 'block';
            aiCodeChange.textContent = codeChange;
        } else {
            aiCodeChangeContainer.style.display = 'none';
        }
    } else {
        btnAnalyzeText.textContent = 'Analyze Bug with AI';
        aiPendingState.style.display = 'block';
        aiLoadingState.style.display = 'none';
        aiResultContent.style.display = 'none';
        aiConfidenceBadge.textContent = 'NOT ANALYZED';
        aiConfidenceBadge.className = 'badge badge-neutral';
    }
}

async function analyzeCurrentCapsule() {
    if (!selectedCapsuleId) return;

    aiPendingState.style.display = 'none';
    aiResultContent.style.display = 'none';
    aiLoadingState.style.display = 'flex';
    btnAnalyzeCapsule.disabled = true;

    try {
        let res = await fetch(`/api/capsules/${encodeURIComponent(selectedCapsuleId)}/analyze`, { method: 'POST' });
        if (res.status === 404) {
            res = await fetch(`/api/bug-capsules/${encodeURIComponent(selectedCapsuleId)}/analyze`, { method: 'POST' });
        }

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.error || `HTTP ${res.status}`);
        }

        // Update local capsule
        const idx = capsules.findIndex(c => c.id === selectedCapsuleId);
        if (idx !== -1) {
            capsules[idx] = data.capsule || { ...capsules[idx], aiAnalysis: data.analysis, ai: data.analysis };
            renderSidebar();
            renderDetail(capsules[idx]);
        }
        showToast('AI analysis completed successfully!', 'success');
    } catch (err) {
        console.error('AI Analysis failed:', err);
        showToast(`AI Analysis failed: ${err.message}`, 'error');
        const c = capsules.find(c => c.id === selectedCapsuleId);
        if (c) renderAiSection(c);
    } finally {
        btnAnalyzeCapsule.disabled = false;
    }
}

// --- 8. Terminal Section ---
function renderTerminalSection(c) {
    terminalNameBadge.textContent = c.terminal?.name || 'terminal';
    terminalCommandText.textContent = c.terminal?.command || 'Not captured';
    terminalOutputText.textContent = c.terminal?.output || 'Not captured';
}

// --- Helpers ---
function formatTimeAgo(timestamp) {
    if (!timestamp) return 'recently';
    const elapsed = Math.floor((Date.now() - timestamp) / 1000);
    if (elapsed < 60) return `${elapsed}s ago`;
    if (elapsed < 3600) return `${Math.floor(elapsed / 60)}m ago`;
    if (elapsed < 86400) return `${Math.floor(elapsed / 3600)}h ago`;
    return new Date(timestamp).toLocaleDateString();
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function showToast(message, type = 'info') {
    if (!toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// --- Judge Narrative Pipeline Controller ---
function updatePipelineBar(c, topCorr) {
    if (!c) return;
    const isProd = (c.source === 'production');
    const p1 = document.getElementById('pipe-step-1');
    const p2 = document.getElementById('pipe-step-2');
    const p3 = document.getElementById('pipe-step-3');
    const p4 = document.getElementById('pipe-step-4');
    const p5 = document.getElementById('pipe-step-5');
    const p6 = document.getElementById('pipe-step-6');
    const corrScorePill = document.getElementById('pipe-corr-score');

    [p1, p2, p3, p4, p5, p6].forEach(el => {
        if (el) el.classList.remove('active', 'completed');
    });

    if (corrScorePill) {
        if (topCorr && topCorr.score) {
            corrScorePill.textContent = `${topCorr.score}%`;
            corrScorePill.style.display = 'inline-block';
        } else {
            corrScorePill.style.display = 'none';
        }
    }

    if (isProd) {
        if (p1) p1.classList.add('active');
        if (topCorr && topCorr.score >= 50) {
            if (p2) p2.classList.add('active');
        }
    } else {
        if (p1) p1.classList.add('completed');
        if (p2) p2.classList.add('completed');
        if (p3) p3.classList.add('active');
        if (p4) p4.classList.add('completed');
        const hasAi = Boolean(c.aiAnalysis || c.ai);
        if (hasAi) {
            if (p5) p5.classList.add('completed');
            if (p6) p6.classList.add('completed');
        }
    }
}

function jumpToPipelineStep(stepName) {
    const c = selectedCapsule();
    if (!c) return;

    if (stepName === 'production') {
        if (c.source === 'production') {
            document.getElementById('capsule-banner')?.scrollIntoView({ behavior: 'smooth' });
        } else {
            const prodCap = capsules.find(x => x.source === 'production');
            if (prodCap) {
                selectCapsule(prodCap.id);
                showToast(`Switched to Production incident [${prodCap.id}]`, 'info');
            }
        }
    } else if (stepName === 'correlation') {
        document.getElementById('correlation-section')?.scrollIntoView({ behavior: 'smooth' });
    } else if (stepName === 'development') {
        if (c.source === 'development') {
            document.getElementById('source-section')?.scrollIntoView({ behavior: 'smooth' });
        } else {
            const top = correlationCache.get(c.id);
            if (top && top.capsuleId) {
                selectCapsule(top.capsuleId);
                showToast(`Switched to Development failure [${top.capsuleId}]`, 'success');
            } else {
                const devCap = capsules.find(x => x.source === 'development');
                if (devCap) selectCapsule(devCap.id);
            }
        }
    } else if (stepName === 'replay') {
        openReplayModal();
    } else if (stepName === 'rootcause') {
        document.getElementById('ai-section')?.scrollIntoView({ behavior: 'smooth' });
    } else if (stepName === 'fix') {
        const fixEl = document.getElementById('ai-code-change-container') || document.getElementById('ai-section');
        fixEl?.scrollIntoView({ behavior: 'smooth' });
    }
}

async function startDemoHeroFlow() {
    const demoProdId = 'prod-checkout-incident-401';
    let target = capsules.find(c => c.id === demoProdId);
    if (!target) {
        await fetchCapsules();
        target = capsules.find(c => c.id === demoProdId);
    }
    if (target) {
        selectCapsule(target.id);
        showToast('Loaded Demo Hero Incident: prod-checkout-incident-401', 'success');
    } else if (capsules.length > 0) {
        selectCapsule(capsules[0].id);
    } else {
        showToast('No demo capsules found. Run: npm run demo:seed', 'warning');
    }
}

// Global window bindings
window.selectCapsule = selectCapsule;
window.startDemoHeroFlow = startDemoHeroFlow;
window.jumpToPipelineStep = jumpToPipelineStep;
window.openReplayModal = openReplayModal;
