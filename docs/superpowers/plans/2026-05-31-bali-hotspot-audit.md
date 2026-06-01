# Bali Hotspot Audit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an audit-first Bali hotspot dataset while keeping the primary dashboard focused on Badung and Kota Denpasar.

**Architecture:** Extract pure data transformation helpers into `scripts/data-utils.js`, test them with Node `assert`, then wire `scripts/build-data.js` to fetch all-Bali hotspots and produce `auditHotspots`, focus `hotspots`, and focus `ranking`. Update `index.html` to display audit stats and map layers from the new data.

**Tech Stack:** Node.js CommonJS scripts, NASA FIRMS CSV API, GeoJSON polygon matching, Leaflet, static HTML/CSS/JS.

---

### Task 1: Data Transformation Utilities

**Files:**
- Create: `scripts/data-utils.js`
- Create: `scripts/data-utils.test.js`

- [ ] Write failing tests for audit classification and focus ranking.
- [ ] Run `node scripts/data-utils.test.js` and confirm it fails because `scripts/data-utils.js` is missing.
- [ ] Implement pure helper functions for point matching, centroid distance, audit item creation, and focus ranking.
- [ ] Re-run `node scripts/data-utils.test.js` and confirm it passes.

### Task 2: Pipeline Expansion

**Files:**
- Modify: `scripts/build-data.js`

- [ ] Replace focus bbox with Bali bbox for FIRMS fetches.
- [ ] Use `scripts/data-utils.js` for audit and ranking.
- [ ] Preserve output paths `data/dashboard-data.json` and `data/app-data.js`.
- [ ] Include `auditHotspots` and expanded `summary` fields.
- [ ] Run `node scripts/build-data.js` and confirm it completes.

### Task 3: UI Audit Panel

**Files:**
- Modify: `index.html`

- [ ] Add summary stats for Bali, focus, and audit status.
- [ ] Add audit table/list in the sidebar.
- [ ] Add audit point layer to Leaflet.
- [ ] Add click-to-focus behavior for audit rows.
- [ ] Verify in browser at `http://127.0.0.1:8088/`.

### Task 4: Final Verification

**Commands:**
- `node scripts/data-utils.test.js`
- `node scripts/build-data.js`
- Start server with `node scripts/serve.js`
- Open dashboard and inspect layout/map behavior.
