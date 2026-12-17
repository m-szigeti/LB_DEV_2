/**
 * Session-wide experimental weight sandbox.
 * Custom scores are kept per resolution in memory. The map reads them only
 * while the sandbox view is on. Official score fields are never replaced.
 */

import { isColorOnlyMode } from './map_display_controls.js';

const OVERALL_LAYER_ID = 'svOverallTensionLayer';

const RESOLUTIONS = ['district', 'governorate', 'cadastre'];

function emptySession() {
    return {
        sliders: {},
        themes: {},
        overall: null
    };
}

const sessions = {
    district: emptySession(),
    governorate: emptySession(),
    cadastre: emptySession()
};

const state = {
    viewCustom: false,
    computing: false,
    resolution: 'district'
};

export function getSandboxResolution() {
    return state.resolution;
}

export function setSandboxResolution(resolution) {
    if (RESOLUTIONS.includes(resolution)) {
        state.resolution = resolution;
    }
}

export function isSandboxViewOn() {
    return state.viewCustom;
}

export function setSandboxView(on) {
    state.viewCustom = Boolean(on);
}

export function isSandboxActive() {
    return state.viewCustom;
}

export function isSandboxComputing() {
    return state.computing;
}

export function setSandboxComputing(computing) {
    state.computing = Boolean(computing);
}

/** Sidebar and layer switches stay available. Lock only while a calculation runs. */
export function isSandboxLocked() {
    return state.computing;
}

export function getSession(resolution = state.resolution) {
    if (!sessions[resolution]) sessions[resolution] = emptySession();
    return sessions[resolution];
}

export function getSliderValues(resolution, layerId) {
    const saved = getSession(resolution).sliders[layerId];
    return Array.isArray(saved) ? saved.slice() : null;
}

export function setSliderValues(resolution, layerId, values) {
    if (!layerId || !Array.isArray(values)) return;
    getSession(resolution).sliders[layerId] = values.map(value => Number(value) || 0);
}

export function setThemeScoreEntry(resolution, layerId, entry) {
    if (!layerId) return;
    getSession(resolution).themes[layerId] = entry;
}

export function clearThemeScoreEntry(resolution, layerId) {
    delete getSession(resolution).themes[layerId];
}

export function setOverallScoreEntry(resolution, entry) {
    getSession(resolution).overall = entry;
}

export function getLayerScoreEntry(resolution, layerId) {
    const session = getSession(resolution);
    if (layerId === OVERALL_LAYER_ID) return session.overall;
    return session.themes[layerId] || null;
}

export function usesCustomComposite(layerId) {
    if (!state.viewCustom || !layerId) return false;
    return Boolean(getLayerScoreEntry(state.resolution, layerId)?.byJoin);
}

export function hasSandboxCustomSession() {
    return RESOLUTIONS.some(resolution => {
        const session = sessions[resolution];
        if (!session) return false;
        return Boolean(session.overall) || Object.keys(session.themes).length > 0;
    });
}

export function sessionHasCustomScores(resolution = state.resolution) {
    const session = getSession(resolution);
    return Boolean(session.overall) || Object.keys(session.themes).length > 0;
}

export function listCustomLayerIds(resolution = state.resolution) {
    const session = getSession(resolution);
    const ids = Object.keys(session.themes);
    if (session.overall) ids.push(OVERALL_LAYER_ID);
    return ids;
}

export function clearResolutionSession(resolution = state.resolution) {
    sessions[resolution] = emptySession();
}

export function getSandboxState() {
    const session = getSession(state.resolution);
    return {
        viewCustom: state.viewCustom,
        computing: state.computing,
        resolution: state.resolution,
        sliders: session.sliders,
        themes: session.themes,
        overall: session.overall,
        layerId: session.overall ? OVERALL_LAYER_ID : Object.keys(session.themes)[0] || null
    };
}

export function getSandboxLayerId() {
    return getSandboxState().layerId;
}

export function isSandboxSingleColorMode() {
    return isColorOnlyMode();
}

export function isSandboxSingleColorForLayer(_layerId) {
    return isColorOnlyMode();
}
