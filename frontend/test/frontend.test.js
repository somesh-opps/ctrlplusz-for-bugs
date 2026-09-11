const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

describe('Fusionix Frontend Dashboard', () => {
  const htmlPath = path.join(__dirname, '..', 'src', 'index.html');
  const cssPath = path.join(__dirname, '..', 'src', 'style.css');
  const jsPath = path.join(__dirname, '..', 'src', 'app.js');

  test('1. Assets exist and are non-empty', () => {
    assert.ok(fs.existsSync(htmlPath), 'index.html must exist');
    assert.ok(fs.existsSync(cssPath), 'style.css must exist');
    assert.ok(fs.existsSync(jsPath), 'app.js must exist');

    assert.ok(fs.readFileSync(htmlPath, 'utf8').length > 500);
    assert.ok(fs.readFileSync(cssPath, 'utf8').length > 500);
    assert.ok(fs.readFileSync(jsPath, 'utf8').length > 500);
  });

  test('2. HTML Structure - contains all required sections and elements', () => {
    const html = fs.readFileSync(htmlPath, 'utf8');

    // Required 5 sections
    assert.ok(html.includes('AI ANALYSIS'), 'Must contain AI ANALYSIS section');
    assert.ok(html.includes('ERROR'), 'Must contain ERROR section');
    assert.ok(html.includes('SOURCE CODE CONTEXT'), 'Must contain SOURCE section');
    assert.ok(html.includes('GIT CONTEXT'), 'Must contain GIT section');
    assert.ok(html.includes('TERMINAL'), 'Must contain TERMINAL section');

    // AI Analysis detail fields
    assert.ok(html.includes('Root Cause'), 'Must contain Root Cause field');
    assert.ok(html.includes('Why It Happened'), 'Must contain Why It Happened field');
    assert.ok(html.includes('Suggested Fix'), 'Must contain Suggested Fix field');
    assert.ok(html.includes('CONFIDENCE'), 'Must contain Confidence badge');
    assert.ok(html.includes('Proposed Code Change'), 'Must contain Proposed Code Change');

    // Action buttons
    assert.ok(html.includes('btn-analyze-capsule') || html.includes('btn-trigger-ai'));
  });

  test('3. JavaScript logic - integrates with backend endpoints', () => {
    const js = fs.readFileSync(jsPath, 'utf8');

    assert.ok(js.includes('/api/bug-capsules'), 'Must call /api/bug-capsules');
    assert.ok(js.includes('/analyze'), 'Must call /analyze endpoint');
    assert.ok(js.includes('aiAnalysis'), 'Must handle aiAnalysis field');
    assert.ok(js.includes('Re-analyze') || js.includes('Analyze Bug with AI'));
  });

  test('4. CSS styling - contains design system tokens and glassmorphism', () => {
    const css = fs.readFileSync(cssPath, 'utf8');

    assert.ok(css.includes('--bg'), 'Must define dark background token');
    assert.ok(css.includes('--primary'), 'Must define primary color token');
    assert.ok(css.includes('section-ai'), 'Must style AI section');
    assert.ok(css.includes('confidence'), 'Must style confidence badge');
  });

  test('5. Branding - contains Ctrl+Z for Bugs product branding and tagline', () => {
    const html = fs.readFileSync(htmlPath, 'utf8');
    assert.ok(html.includes('Ctrl+Z for Bugs') || html.includes('CTRL+Z FOR BUGS'), 'Must contain Ctrl+Z for Bugs branding');
    assert.ok(html.includes("If you can't reproduce it, replay it."), 'Must contain product tagline');
  });

  test('6. Bug Correlation UI - contains Dev ↔ Prod correlation card, reasons list, and action buttons', () => {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');
    const css = fs.readFileSync(cssPath, 'utf8');

    assert.ok(html.includes('section-correlation'), 'HTML must contain section-correlation');
    assert.ok(html.includes('corr-reasons-list'), 'HTML must contain correlation reasons list');
    assert.ok(html.includes('btn-view-correlated'), 'HTML must contain view correlated bug button');
    assert.ok(html.includes('btn-open-corr-replay'), 'HTML must contain open replay button');

    assert.ok(js.includes('/correlations'), 'JS must fetch from /correlations endpoint');
    assert.ok(js.includes('renderCorrelationSection'), 'JS must have renderCorrelationSection');

    assert.ok(css.includes('.section-correlation'), 'CSS must style .section-correlation');
    assert.ok(css.includes('.corr-reasons-list'), 'CSS must style .corr-reasons-list');
  });

  test('7. Navigation Metrics & Sidebar Filtering - displays global counts and filter tabs', () => {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');
    const css = fs.readFileSync(cssPath, 'utf8');

    // Metrics bar
    assert.ok(html.includes('nav-metrics'), 'Must have nav-metrics container');
    assert.ok(html.includes('metric-total'), 'Must have total count metric');
    assert.ok(html.includes('metric-prod'), 'Must have production metric');
    assert.ok(html.includes('metric-dev'), 'Must have development metric');
    assert.ok(html.includes('metric-matches'), 'Must have correlations metric');

    // Filter tabs
    assert.ok(html.includes('sidebar-filter-tabs'), 'Must have filter tabs');
    assert.ok(html.includes('tab-filter-all'), 'Must have ALL tab');
    assert.ok(html.includes('tab-filter-prod'), 'Must have PROD tab');
    assert.ok(html.includes('tab-filter-dev'), 'Must have DEV tab');

    assert.ok(js.includes('updateGlobalMetrics'), 'JS must calculate global metrics');
    assert.ok(js.includes('activeFilter'), 'JS must track active filter state');
    assert.ok(css.includes('.sidebar-filter-tabs'), 'CSS must style filter tabs');
  });

  test('8. Investigation Header & Source Badges - distinguishes production and development failures', () => {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');
    const css = fs.readFileSync(cssPath, 'utf8');

    assert.ok(html.includes('capsule-incident-type'), 'Must have incident type element');
    assert.ok(html.includes('capsule-source-badge'), 'Must have source badge element');
    assert.ok(html.includes('header-correlation-strip'), 'Must have correlation quick strip in header');

    assert.ok(js.includes('PRODUCTION INCIDENT'), 'JS must set PRODUCTION INCIDENT header');
    assert.ok(js.includes('DEVELOPMENT FAILURE'), 'JS must set DEVELOPMENT FAILURE header');

    assert.ok(css.includes('.incident-production'), 'CSS must style production incident tag');
    assert.ok(css.includes('.incident-development'), 'CSS must style development incident tag');
    assert.ok(css.includes('.source-production'), 'CSS must style production badge');
    assert.ok(css.includes('.source-development'), 'CSS must style development badge');
  });

  test('9. Replay / Timeline Component - renders chronological events and step modal', () => {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');
    const css = fs.readFileSync(cssPath, 'utf8');

    assert.ok(html.includes('section-replay'), 'Must contain section-replay card');
    assert.ok(html.includes('replay-timeline-list'), 'Must contain replay timeline list');
    assert.ok(html.includes('replay-modal'), 'Must contain interactive replay modal');

    assert.ok(js.includes('buildAndRenderTimeline'), 'JS must have buildAndRenderTimeline');
    assert.ok(js.includes('openReplayModal'), 'JS must support opening replay modal');
    assert.ok(js.includes('stepReplay'), 'JS must support stepping replay');

    assert.ok(css.includes('.timeline-list'), 'CSS must style timeline list');
    assert.ok(css.includes('.timeline-node'), 'CSS must style timeline node markers');
    assert.ok(css.includes('.replay-modal-overlay'), 'CSS must style replay modal');
  });

  test('10. Source Code & Git Context - displays breadcrumb failure link and handles missing fields safely', () => {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');

    assert.ok(html.includes('source-breadcrumb'), 'Must have source breadcrumb');
    assert.ok(html.includes('crumb-file'), 'Must have breadcrumb file');
    assert.ok(html.includes('crumb-fn'), 'Must have breadcrumb function');
    assert.ok(html.includes('crumb-line'), 'Must have breadcrumb line');

    assert.ok(js.includes('Not captured'), 'JS must use "Not captured" for missing optional fields');
    assert.ok(js.includes('crumbFile'), 'JS must populate breadcrumb elements');
  });

  test('11. Empty, Loading, and Backend Offline States - provides resilient user feedback', () => {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');

    assert.ok(html.includes('no-selection'), 'Must have empty selection view');
    assert.ok(html.includes('sidebar-empty-state'), 'Must have empty sidebar state');
    assert.ok(html.includes('correlation-empty-state'), 'Must have correlation empty state');
    assert.ok(html.includes('ai-loading-state'), 'Must have AI loading spinner state');

    assert.ok(js.includes('checkHealth'), 'JS must check backend health status');
    assert.ok(js.includes('showToast'), 'JS must show user toasts for failures');
  });

  test('12. Judge Narrative Pipeline Bar & Demo Intro Experience', () => {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');
    const css = fs.readFileSync(cssPath, 'utf8');

    // Pipeline bar structure
    assert.ok(html.includes('judge-pipeline-bar'), 'HTML must have judge-pipeline-bar');
    assert.ok(html.includes('pipe-step-1'), 'Must have pipe-step-1 (Production Failure)');
    assert.ok(html.includes('pipe-step-2'), 'Must have pipe-step-2 (Automatic Correlation)');
    assert.ok(html.includes('pipe-step-3'), 'Must have pipe-step-3 (Development Failure)');
    assert.ok(html.includes('pipe-step-4'), 'Must have pipe-step-4 (Replay)');
    assert.ok(html.includes('pipe-step-5'), 'Must have pipe-step-5 (Root Cause)');
    assert.ok(html.includes('pipe-step-6'), 'Must have pipe-step-6 (Fix)');

    // Judge Intro card
    assert.ok(html.includes('judge-hero-card'), 'Must have judge-hero-card in empty state');
    assert.ok(html.includes('btn-judge-start-demo'), 'Must have demo launch button');
    assert.ok(html.includes('flow-prod') && html.includes('flow-corr'), 'Must have judge flow diagram');

    // JS Controller
    assert.ok(js.includes('updatePipelineBar'), 'JS must have updatePipelineBar');
    assert.ok(js.includes('jumpToPipelineStep'), 'JS must have jumpToPipelineStep');
    assert.ok(js.includes('startDemoHeroFlow'), 'JS must have startDemoHeroFlow');

    // CSS Styling
    assert.ok(css.includes('.judge-pipeline-bar'), 'CSS must style pipeline bar');
    assert.ok(css.includes('.pipeline-item.active'), 'CSS must style active pipeline step');
    assert.ok(css.includes('.pipeline-item.completed'), 'CSS must style completed pipeline step');
  });

  test('13. Hero 95% Correlation Mode & Responsive Layout Protection', () => {
    const js = fs.readFileSync(jsPath, 'utf8');
    const css = fs.readFileSync(cssPath, 'utf8');

    // Hero correlation styling
    assert.ok(css.includes('.hero-correlation-mode'), 'CSS must have hero correlation pulsing mode');
    assert.ok(css.includes('.hero-header-corr'), 'CSS must style hero header correlation banner');
    assert.ok(js.includes('hero-correlation-mode'), 'JS must dynamically apply hero-correlation-mode');
    assert.ok(js.includes('hero-header-corr'), 'JS must dynamically apply hero-header-corr');

    // Correlation cache to avoid repeated API requests
    assert.ok(js.includes('correlationCache.get'), 'JS must check correlationCache to avoid redundant API calls');

    // Responsive breakpoints for 1440x900, 1366x768, mobile
    assert.ok(css.includes('@media (max-width: 1440px)'), 'CSS must include 1440px responsive breakpoint');
    assert.ok(css.includes('@media (max-width: 1200px)'), 'CSS must include 1200px responsive breakpoint');
    assert.ok(css.includes('@media (max-width: 900px)'), 'CSS must include 900px responsive breakpoint');
    assert.ok(css.includes('overflow-x: hidden'), 'CSS must protect against horizontal overflow');
  });
});
