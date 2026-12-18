/**
 * Experimental composite weight sandbox UI — per-layer compact panels.
 */

import {
    buildPrepCache,
    computeCompositeForProperties,
    applyCustomCompositeToGeoJson,
    clearCustomCompositeFromGeoJson,
    slidersToWeights,
    redistributeSlidersToUnitSum,
    attachOverallPillarsToFeatures,
    scoreFeaturesOfficialRecipe,
    scoresByJoinFromGeoJson,
    pickJoinValue,
    CUSTOM_COMPOSITE_FIELD
} from './composite_score.js';
import {
    loadIndicatorWeightsConfig,
    getThemeConfig,
    isCompositeWeightEligible,
    isOverallPillarMode,
    COMPOSITE_WEIGHT_ENABLED_LAYERS,
    COMPOSITE_WEIGHT_ENABLED_RESOLUTIONS
} from './composite_weight_config.js';
import {
    setSandboxComputing,
    setSandboxView,
    isSandboxViewOn,
    isSandboxActive,
    isSandboxComputing,
    getSandboxLayerId,
    getSandboxState,
    getSandboxResolution,
    setSandboxResolution,
    getSliderValues,
    setSliderValues,
    setThemeScoreEntry,
    clearThemeScoreEntry,
    setOverallScoreEntry,
    getSession,
    clearResolutionSession,
    listCustomLayerIds,
    hasSandboxCustomSession
} from './composite_sandbox_state.js';
import { isColorOnlyMode } from './map_display_controls.js';
import { syncSandboxBodyClasses, installSandboxGuard } from './composite_sandbox_guard.js';
import { clearSubindicatorSelection, renderSVSubindicatorPanel } from './sv_subindicators.js';

function isCompositeSectionOpen() {
    const btn = document.querySelector('.social-vulnerability-btn');
    if (!btn) return false;
    const panel = btn.nextElementSibling;
    return Boolean(
        btn.classList.contains('active') &&
        panel &&
        panel.classList.contains('dropdown-container') &&
        panel.style.display === 'block'
    );
}

let context = null;
let activeLayerId = null;
let weightsConfig = null;

/**
 * true: moving a slider rescales the others so the visible weights sum to 1.
 * false: old method — each slider moves on its own, and slidersToWeights
 * normalizes them only when Create or Apply runs.
 */
const LIVE_UNIT_SUM_SLIDERS = false;

export function initCompositeWeightSandbox(appContext) {
    context = appContext;
    installSandboxGuard();
    bindPanelControls();
    void ensureWeightsConfig();
}

async function ensureWeightsConfig() {
    if (weightsConfig) return weightsConfig;
    weightsConfig = await loadIndicatorWeightsConfig();
    return weightsConfig;
}

function bindPanelControls() {
    document.addEventListener('click', event => {
        const target = event.target;
        if (!(target instanceof Element)) return;

        if (target.closest('#compositeSandboxToggleBtn')) {
            void toggleSandboxView();
            return;
        }
        if (target.closest('#compositeSandboxCreateBtn, .composite-sandbox-create-btn')) {
            const panel = target.closest('[data-sandbox-layer]');
            const layerId = panel?.dataset?.sandboxLayer || activeLayerId;
            void createWeightedMap(layerId);
            return;
        }
        if (target.closest('.composite-sandbox-apply-overall-btn')) {
            void recalculateOverallFromSession();
            return;
        }
        if (target.closest('.composite-sandbox-reset-btn')) {
            const panel = target.closest('[data-sandbox-layer]');
            const layerId = panel?.dataset?.sandboxLayer;
            if (layerId) void resetLayerWeights(layerId);
            return;
        }
        if (target.closest('#compositeSandboxBannerExportBtn')) {
            void exportWeightedMap();
            return;
        }
        if (target.closest('#compositeSandboxBannerDeleteBtn')) {
            void deleteWeightedMap();
            return;
        }
        const compareBtn = target.closest('.composite-sandbox-compare-btn');
        if (compareBtn?.dataset?.view) {
            void switchCompareView(compareBtn.dataset.view);
        }
    });

    document.addEventListener('input', event => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || !input.classList.contains('composite-sandbox-slider')) {
            return;
        }
        const panel = input.closest('[data-sandbox-layer]');
        const layerId = panel?.dataset?.sandboxLayer;
        if (!layerId || !weightsConfig) return;
        const resolution = context?.getActiveResolution?.() || getSandboxResolution();
        const themeConfig = getThemeConfig(layerId, resolution, weightsConfig);
        if (!themeConfig) return;

        if (!LIVE_UNIT_SUM_SLIDERS) {
            const valueEl = input.closest('.composite-sandbox-slider-row')?.querySelector('.composite-sandbox-slider-value');
            if (valueEl) valueEl.textContent = formatWeight(input.value);
            setSliderValues(resolution, layerId, collectSliderValues(panel, themeConfig));
            updatePanelButtons(panel, themeConfig, resolution);
            window.currentInfoPanel?.renderSandboxChanges?.();
            return;
        }

        const current = collectSliderValues(panel, themeConfig);
        const changedIndex = themeConfig.indicators.findIndex((indicator, index) => {
            const control = panel.querySelector(`#cs-slider-${layerId}-${index}`);
            return control === input;
        });
        const nextValues = redistributeSlidersToUnitSum(
            current,
            changedIndex < 0 ? 0 : changedIndex,
            Number(input.value)
        );
        writeSliderValues(panel, themeConfig, nextValues);
        setSliderValues(resolution, layerId, nextValues);
        updatePanelButtons(panel, themeConfig, resolution);
        window.currentInfoPanel?.renderSandboxChanges?.();
    });
}

function getPanelForLayer(layerId) {
    return document.querySelector(`[data-sandbox-layer="${layerId}"]`);
}

export async function syncCompositeSandboxPanel(layerId = null, resolution = null) {
    await ensureWeightsConfig().catch(() => null);

    const computingOverlay = document.getElementById('compositeSandboxComputingOverlay');
    const res = resolution || context?.getActiveResolution?.() || 'district';
    const currentLayer = layerId || context?.getCurrentCompositeLayerId?.() || null;
    activeLayerId = currentLayer;

    const inSandbox = isSandboxActive();
    const computing = isSandboxComputing();
    const sectionOpen = isCompositeSectionOpen();
    setSandboxResolution(res);

    document.querySelectorAll('[data-sandbox-layer]').forEach(panel => {
        const panelLayerId = panel.dataset.sandboxLayer;
        const eligible =
            COMPOSITE_WEIGHT_ENABLED_RESOLUTIONS.has(res) &&
            isCompositeWeightEligible(panelLayerId, res, weightsConfig) &&
            context?.isLayerActive?.(panelLayerId);

        panel.hidden = !(sectionOpen && eligible);

        if (!panel.hidden) {
            const themeConfig = getThemeConfig(panelLayerId, res, weightsConfig);
            if (!themeConfig) {
                panel.hidden = true;
                return;
            }
            renderSliderRows(panel, themeConfig, res);
            updatePanelButtons(panel, themeConfig, res);
        }
    });

    const toggleBtn = document.getElementById('compositeSandboxToggleBtn');
    if (toggleBtn) {
        toggleBtn.setAttribute('aria-pressed', inSandbox ? 'true' : 'false');
        toggleBtn.classList.toggle('is-active', inSandbox);
        toggleBtn.disabled = computing;
    }

    if (computingOverlay) computingOverlay.hidden = !computing;

    syncSandboxBodyClasses();
    updateCompareControls();
    window.currentInfoPanel?.renderSandboxChanges?.();
}

function updatePanelButtons(panel, themeConfig = null, resolution = null) {
    const computing = isSandboxComputing();
    panel.querySelectorAll('.composite-sandbox-create-btn, .composite-sandbox-apply-overall-btn').forEach(button => {
        button.hidden = false;
        button.disabled = computing;
    });
    panel.querySelectorAll('.composite-sandbox-slider').forEach(input => {
        input.disabled = computing;
    });
    const resetBtn = panel.querySelector('.composite-sandbox-reset-btn');
    if (resetBtn) {
        const modified = Boolean(themeConfig) && panelIsModified(panel, themeConfig, resolution);
        resetBtn.hidden = !modified;
        resetBtn.disabled = computing;
    }
}

function panelIsModified(panel, themeConfig, resolution) {
    const saved = resolution ? getSliderValues(resolution, panel.dataset.sandboxLayer) : null;
    const values = panel.querySelector('.composite-sandbox-slider')
        ? collectSliderValues(panel, themeConfig)
        : (saved || themeConfig.indicators.map(indicator => indicator.defaultWeight));
    return !slidersMatchDefaults(values, themeConfig.indicators);
}

function updateCompareControls() {
    const sandbox = isSandboxActive();
    const computing = isSandboxComputing();
    const resolution = context?.getActiveResolution?.() || getSandboxResolution();
    const session = getSession(resolution);
    const hasCustom = Boolean(session.overall) || Object.keys(session.themes).length > 0;

    const bannerText = document.getElementById('compositeSandboxBannerText');
    if (bannerText) {
        const colorNote = isColorOnlyMode() ? 'color only' : 'patterns and icons';
        if (!sandbox) {
            bannerText.textContent = 'Sandbox is off. The map is showing official scores. Weight edits stay available for this session.';
        } else if (session.overall) {
            bannerText.textContent =
                `Sandbox on — customized overall from your theme weights (${colorNote}). Turn Sandbox off to see the official index.`;
        } else if (Object.keys(session.themes).length) {
            bannerText.textContent =
                `Sandbox on — customized theme scores (${colorNote}). Apply & recalculate overall vul. to update the overall index.`;
        } else {
            bannerText.textContent =
                'Sandbox on — adjust weights, then Apply & recalculate overall vul. The official map stays in place until then.';
        }
    }

    const exportBtn = document.getElementById('compositeSandboxBannerExportBtn');
    const deleteBtn = document.getElementById('compositeSandboxBannerDeleteBtn');
    if (exportBtn) exportBtn.disabled = computing || !hasCustom;
    if (deleteBtn) deleteBtn.disabled = computing || !hasCustom;
}

async function resetLayerWeights(layerId) {
    if (!context || isSandboxComputing() || !weightsConfig || !layerId) return;
    const resolution = context.getActiveResolution?.() || getSandboxResolution();
    const themeConfig = getThemeConfig(layerId, resolution, weightsConfig);
    const panel = getPanelForLayer(layerId);
    if (!themeConfig || !panel || !panelIsModified(panel, themeConfig, resolution)) return;

    const defaults = themeConfig.indicators.map(indicator => indicator.defaultWeight);
    setSliderValues(resolution, layerId, defaults);
    const host = panel.querySelector('.composite-sandbox-sliders');
    if (host) delete host.dataset.signature;
    renderSliderRows(panel, themeConfig, resolution);

    clearCustomCompositeFromGeoJson(context.getLayerGeoJson?.(layerId));
    if (layerId === 'svOverallTensionLayer') {
        if (getSession(resolution).overall?.method === 'sliders') {
            setOverallScoreEntry(resolution, null);
        }
    } else {
        clearThemeScoreEntry(resolution, layerId);
    }

    updatePanelButtons(panel, themeConfig, resolution);
    await context.refreshSandboxLayer?.(layerId);
    syncCompositeSandboxPanel(context.getCurrentCompositeLayerId?.(), resolution);
}

function renderSliderRows(panel, themeConfig, resolution) {
    const host = panel.querySelector('.composite-sandbox-sliders');
    if (!host) return;

    const signature = `${resolution}|${themeConfig.indicators.map(ind => ind.field).join('|')}`;
    if (host.dataset.signature === signature && host.querySelector('.composite-sandbox-slider')) {
        return;
    }
    host.dataset.signature = signature;

    const saved = getSliderValues(resolution, panel.dataset.sandboxLayer);
    const computing = isSandboxComputing();
    host.innerHTML = themeConfig.indicators
        .map((ind, index) => {
            const initial = saved && Number.isFinite(Number(saved[index]))
                ? saved[index]
                : ind.defaultWeight;
            const safeLabel = escapeHtml(ind.label || ind.field);
            const safeField = escapeHtml(ind.field);
            return `
                <div class="composite-sandbox-slider-row">
                    <label class="composite-sandbox-slider-label" for="cs-slider-${panel.dataset.sandboxLayer}-${index}">
                        ${safeLabel}
                    </label>
                    <div class="composite-sandbox-slider-controls">
                        <input
                            type="range"
                            class="composite-sandbox-slider"
                            id="cs-slider-${panel.dataset.sandboxLayer}-${index}"
                            data-field="${safeField}"
                            min="0"
                            max="1"
                            step="0.001"
                            value="${initial}"
                            ${computing ? 'disabled' : ''}
                        >
                        <span class="composite-sandbox-slider-value">${formatWeight(initial)}</span>
                    </div>
                </div>
            `;
        })
        .join('');
}

function collectSliderValues(panel, themeConfig) {
    const host = panel?.querySelector('.composite-sandbox-sliders');
    if (!host) return themeConfig.indicators.map(ind => ind.defaultWeight);
    return themeConfig.indicators.map((ind, index) => {
        const input = host.querySelector(`#cs-slider-${panel.dataset.sandboxLayer}-${index}`);
        return input ? Number(input.value) : ind.defaultWeight;
    });
}

function writeSliderValues(panel, themeConfig, values) {
    themeConfig.indicators.forEach((indicator, index) => {
        const input = panel.querySelector(`#cs-slider-${panel.dataset.sandboxLayer}-${index}`);
        const valueEl = input?.closest('.composite-sandbox-slider-row')?.querySelector('.composite-sandbox-slider-value');
        const value = values[index];
        if (input) input.value = String(value);
        if (valueEl) valueEl.textContent = formatWeight(value);
    });
}

function slidersMatchDefaults(sliderValues, indicators) {
    return indicators.every((indicator, index) => {
        const value = Number(sliderValues[index]);
        const official = Number(indicator.defaultWeight) || 0;
        return Math.abs((Number.isFinite(value) ? value : official) - official) < 0.0005;
    });
}

function rememberSliderValues(layerId, resolution, themeConfig) {
    const panel = getPanelForLayer(layerId);
    const fromPanel = panel && !panel.hidden && panel.querySelector('.composite-sandbox-slider')
        ? collectSliderValues(panel, themeConfig)
        : null;
    const values = fromPanel || getSliderValues(resolution, layerId) || themeConfig.indicators.map(ind => ind.defaultWeight);
    setSliderValues(resolution, layerId, values);
    return values;
}

function scoreThemeGeoJson(geoJson, indicators, sliderValues, joinKeys) {
    const prep = buildPrepCache(geoJson.features, indicators);
    const weights = slidersToWeights(sliderValues);
    const byJoin = {};
    geoJson.features.forEach(feature => {
        if (!feature.properties) feature.properties = {};
        const score = computeCompositeForProperties(feature.properties, prep, weights);
        feature.properties[CUSTOM_COMPOSITE_FIELD] = score;
        const key = pickJoinValue(feature.properties, joinKeys);
        if (key) byJoin[key] = score;
    });
    return { byJoin, weights };
}

async function loadSourceGeoJson(layerId, resolution) {
    const loaded = context.getLayerGeoJson?.(layerId);
    if (loaded?.features?.length && context.isLayerActive?.(layerId)) return loaded;
    return context.getSourceLayerGeoJson?.(layerId, resolution);
}

async function pillarScoreMap(indicator, resolution, joinKeys) {
    const sourceLayerId = indicator.sourceLayerId;
    const sourceField = indicator.sourceField;
    const sourceGeoJson = await loadSourceGeoJson(sourceLayerId, resolution);
    if (!sourceGeoJson?.features?.length) {
        throw new Error(`Could not load ${indicator.label || sourceLayerId}.`);
    }

    const themeConfig = getThemeConfig(sourceLayerId, resolution, weightsConfig);
    const canReweight = Boolean(themeConfig && !isOverallPillarMode(themeConfig) && COMPOSITE_WEIGHT_ENABLED_LAYERS.has(sourceLayerId));
    if (!canReweight) {
        clearThemeScoreEntry(resolution, sourceLayerId);
        return scoresByJoinFromGeoJson(sourceGeoJson, joinKeys, sourceField);
    }

    const sliderValues = rememberSliderValues(sourceLayerId, resolution, themeConfig);
    if (slidersMatchDefaults(sliderValues, themeConfig.indicators)) {
        clearCustomCompositeFromGeoJson(sourceGeoJson);
        clearThemeScoreEntry(resolution, sourceLayerId);
        return scoresByJoinFromGeoJson(sourceGeoJson, joinKeys, sourceField);
    }

    const scored = scoreThemeGeoJson(sourceGeoJson, themeConfig.indicators, sliderValues, joinKeys);
    setThemeScoreEntry(resolution, sourceLayerId, {
        byJoin: scored.byJoin,
        joinKeys,
        weights: scored.weights,
        method: 'sliders'
    });
    return scored.byJoin;
}

function sourceMapsFromPillarScores(themeConfig, pillarScores) {
    const sourceMaps = {};
    themeConfig.indicators.forEach(indicator => {
        const byJoin = pillarScores[indicator.sourceLayerId] || {};
        const field = indicator.sourceField;
        sourceMaps[indicator.sourceLayerId] = {
            byKey: new Map(
                Object.entries(byJoin).map(([key, score]) => [key, { [field]: score }])
            ),
            field
        };
    });
    return sourceMaps;
}

async function collectPillarScores(themeConfig, resolution) {
    const joinKeys = themeConfig.joinKeys || [];
    const pillarScores = {};
    for (const indicator of themeConfig.indicators) {
        pillarScores[indicator.sourceLayerId] = await pillarScoreMap(indicator, resolution, joinKeys);
        await deferToNextFrame();
    }
    return { joinKeys, pillarScores };
}

function storeOverallScores(resolution, overallGeoJson, themeConfig, scoresByIndex, weights, method) {
    const joinKeys = themeConfig.joinKeys || [];
    const byJoin = {};
    overallGeoJson.features.forEach((feature, index) => {
        if (!feature.properties) feature.properties = {};
        const score = scoresByIndex[index];
        feature.properties[CUSTOM_COMPOSITE_FIELD] = score;
        const key = pickJoinValue(feature.properties, joinKeys);
        if (key && Number.isFinite(score)) byJoin[key] = score;
    });
    setOverallScoreEntry(resolution, {
        byJoin,
        joinKeys,
        weights,
        method,
        indicators: themeConfig.indicators.map((indicator, index) => ({
            field: indicator.field,
            label: indicator.label || indicator.field,
            sourceLayerId: indicator.sourceLayerId,
            weight: weights[index]
        }))
    });
}

async function createWeightedMap(layerId) {
    if (!context || isSandboxComputing()) return;

    const targetLayerId = layerId || activeLayerId || context.getCurrentCompositeLayerId?.();
    const resolution = context.getActiveResolution?.() || 'district';
    if (!targetLayerId || !context.isLayerActive?.(targetLayerId)) return;

    await ensureWeightsConfig();
    setSandboxResolution(resolution);
    const themeConfig = getThemeConfig(targetLayerId, resolution, weightsConfig);
    if (!themeConfig) return;

    const panel = getPanelForLayer(targetLayerId);
    const rawGeoJson = context.getLayerGeoJson?.(targetLayerId);
    if (!rawGeoJson?.features?.length) {
        showSandboxError(panel, 'Layer data is not loaded yet.');
        return;
    }

    const sliderValues = rememberSliderValues(targetLayerId, resolution, themeConfig);
    if (targetLayerId !== 'svOverallTensionLayer') {
        clearSubindicatorSelection(targetLayerId);
        renderSVSubindicatorPanel(targetLayerId);
        if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
            window.syncSVSubindicatorPanelsVisibility();
        }
    }

    setSandboxComputing(true);
    syncCompositeSandboxPanel(targetLayerId, resolution);

    try {
        await deferToNextFrame();
        let weights = slidersToWeights(sliderValues);
        if (isOverallPillarMode(themeConfig)) {
            const { pillarScores } = await collectPillarScores(themeConfig, resolution);
            attachOverallPillarsToFeatures(
                rawGeoJson,
                themeConfig,
                sourceMapsFromPillarScores(themeConfig, pillarScores)
            );
        }

        const prepCache = buildPrepCache(rawGeoJson.features, themeConfig.indicators);
        weights = slidersToWeights(sliderValues);
        const scoresByIndex = rawGeoJson.features.map(feature =>
            computeCompositeForProperties(feature.properties || {}, prepCache, weights)
        );
        if (isOverallPillarMode(themeConfig)) {
            storeOverallScores(resolution, rawGeoJson, themeConfig, scoresByIndex, weights, 'sliders');
        } else {
            applyCustomCompositeToGeoJson(rawGeoJson, prepCache, weights);
            const joinKeys = getThemeConfig('svOverallTensionLayer', resolution, weightsConfig)?.joinKeys || [];
            setThemeScoreEntry(resolution, targetLayerId, {
                byJoin: scoresByJoinFromGeoJson(rawGeoJson, joinKeys, CUSTOM_COMPOSITE_FIELD),
                joinKeys,
                weights,
                method: 'sliders'
            });
        }
        setSandboxView(true);
        await refreshCustomLayers(resolution);
        syncCompositeSandboxPanel(targetLayerId, resolution);
    } catch (error) {
        console.error('Composite sandbox compute failed:', error);
        clearCustomCompositeFromGeoJson(rawGeoJson);
        if (isOverallPillarMode(themeConfig)) {
            setOverallScoreEntry(resolution, null);
        } else {
            clearThemeScoreEntry(resolution, targetLayerId);
        }
        syncCompositeSandboxPanel(targetLayerId, resolution);
        showSandboxError(panel, error?.message || 'Could not calculate weighted composite.');
    } finally {
        setSandboxComputing(false);
        syncCompositeSandboxPanel(targetLayerId, resolution);
    }
}

async function recalculateOverallFromSession() {
    if (!context || isSandboxComputing()) return;
    const resolution = context.getActiveResolution?.() || 'district';
    await ensureWeightsConfig();
    setSandboxResolution(resolution);
    const themeConfig = getThemeConfig('svOverallTensionLayer', resolution, weightsConfig);
    const panel = getPanelForLayer('svOverallTensionLayer') || getPanelForLayer(activeLayerId);
    if (!themeConfig) {
        showSandboxError(panel, 'Overall weights are not available for this resolution.');
        return;
    }

    setSandboxComputing(true);
    syncCompositeSandboxPanel('svOverallTensionLayer', resolution);
    let overallGeoJson = null;
    try {
        await deferToNextFrame();
        overallGeoJson = await loadSourceGeoJson('svOverallTensionLayer', resolution);
        if (!overallGeoJson?.features?.length) {
            throw new Error('Overall layer data is not available.');
        }
        const { pillarScores } = await collectPillarScores(themeConfig, resolution);
        attachOverallPillarsToFeatures(
            overallGeoJson,
            themeConfig,
            sourceMapsFromPillarScores(themeConfig, pillarScores)
        );
        const recipe = scoreFeaturesOfficialRecipe(overallGeoJson.features, themeConfig.indicators);
        storeOverallScores(
            resolution,
            overallGeoJson,
            themeConfig,
            recipe.scoresByIndex,
            recipe.weights,
            'kendall'
        );
        setSandboxView(true);
        await refreshCustomLayers(resolution);
    } catch (error) {
        console.error('Overall Kendall recalculation failed:', error);
        showSandboxError(panel, error?.message || 'Could not recalculate the overall index.');
    } finally {
        setSandboxComputing(false);
        syncCompositeSandboxPanel(context.getCurrentCompositeLayerId?.(), resolution);
    }
}

async function refreshCustomLayers(resolution) {
    const ids = listCustomLayerIds(resolution);
    if (typeof context.refreshSandboxLayers === 'function') {
        await context.refreshSandboxLayers(ids);
        return;
    }
    for (const layerId of ids) {
        await context.refreshSandboxLayer?.(layerId);
    }
}

async function deleteWeightedMap() {
    if (!context || isSandboxComputing()) return;
    const resolution = context.getActiveResolution?.() || getSandboxResolution();
    const layerIds = listCustomLayerIds(resolution);
    clearResolutionSession(resolution);
    setSandboxView(false);
    context.clearSandboxScoreFields?.();
    if (typeof context.refreshSandboxLayers === 'function') {
        await context.refreshSandboxLayers(layerIds);
    } else {
        for (const layerId of layerIds) {
            await context.refreshSandboxLayer?.(layerId);
        }
    }
    syncCompositeSandboxPanel(context.getCurrentCompositeLayerId?.(), resolution);
}

const EXPORT_DIR_IDB = {
    dbName: 'lb-dev-exports',
    storeName: 'directory-handles',
    handleKey: 'custom-weighted'
};

/**
 * Write sandbox GeoJSON + weights CSV into a project folder the user chooses
 * (recommended: LB_DEV/exports/custom_weighted). The folder handle is remembered.
 */
async function exportWeightedMap() {
    if (!context || !isSandboxActive()) return;

    const exportBtn = document.getElementById('compositeSandboxBannerExportBtn');
    const originalLabel = exportBtn?.textContent?.trim() || 'Export to folder';
    if (exportBtn) {
        exportBtn.disabled = true;
        exportBtn.textContent = 'Exporting…';
    }

    try {
        await ensureWeightsConfig();
        const sandbox = getSandboxState();
        const resolution = sandbox.resolution || context.getActiveResolution?.() || 'district';
        const session = getSession(resolution);
        const layerId = session.overall ? 'svOverallTensionLayer' : Object.keys(session.themes)[0];
        const themeConfig = getThemeConfig(layerId, resolution, weightsConfig);
        const sliderValues = session.overall && layerId === 'svOverallTensionLayer'
            ? session.overall.weights
            : (getSliderValues(resolution, layerId) || themeConfig?.indicators?.map(ind => ind.defaultWeight) || []);

        if (!layerId || !themeConfig?.indicators?.length) {
            throw new Error('Nothing to export yet.');
        }

        const rawGeoJson = await loadSourceGeoJson(layerId, resolution);
        if (!rawGeoJson?.features?.length) {
            throw new Error('Layer data is not loaded.');
        }

        const officialField = themeConfig.compositeField || 'composite_score';
        const customWeights = slidersToWeights(sliderValues);
        const weightRows = themeConfig.indicators.map((ind, index) => {
            const before = Number(ind.defaultWeight) || 0;
            const sliderRaw = Number(sliderValues[index]);
            const after = Number(customWeights[index]) || 0;
            return {
                field: ind.field,
                label: ind.label || ind.field,
                weight_before_official: before,
                slider_raw: Number.isFinite(sliderRaw) ? sliderRaw : before,
                weight_after_normalized: after,
                delta: after - before,
                inverted: Boolean(ind.inverted)
            };
        });

        const exportedAt = new Date().toISOString();
        const slug = slugifyFilename(themeConfig.themeName || layerId);
        const stamp = exportedAt.slice(0, 19).replace(/[:T]/g, '-');
        const baseName = `${slug}_custom_weighted_${resolution}_${stamp}`;
        const geoJsonName = `${baseName}.geojson`;
        const csvName = `${baseName}_weights_before_after.csv`;

        const csvHeader = [
            'indicator_field',
            'indicator_label',
            'weight_before_official',
            'slider_raw',
            'weight_after_normalized',
            'delta',
            'inverted',
            'layer_id',
            'resolution',
            'theme_name',
            'exported_at'
        ];
        const csvRows = weightRows.map(row => [
            row.field,
            row.label,
            formatExportNumber(row.weight_before_official),
            formatExportNumber(row.slider_raw),
            formatExportNumber(row.weight_after_normalized),
            formatExportNumber(row.delta),
            row.inverted ? 'true' : 'false',
            layerId,
            resolution,
            themeConfig.themeName || '',
            exportedAt
        ]);
        const csvText = `${[csvHeader, ...csvRows].map(line => line.map(csvEscape).join(',')).join('\n')}\n`;

        const exportFeatures = rawGeoJson.features.map(feature => {
            const props = { ...(feature.properties || {}) };
            const beforeScore = Number(props[officialField]);
            const afterScore = Number(props[CUSTOM_COMPOSITE_FIELD]);
            props.score_before_official = Number.isFinite(beforeScore) ? beforeScore : null;
            props.score_after_custom = Number.isFinite(afterScore) ? afterScore : null;
            props.custom_weighted_score = props.score_after_custom;
            return {
                type: feature.type || 'Feature',
                properties: props,
                geometry: feature.geometry || null
            };
        });

        const exportGeoJson = {
            type: 'FeatureCollection',
            metadata: {
                exportType: 'custom-weighted-composite',
                exportedAt,
                layerId,
                resolution,
                themeName: themeConfig.themeName || layerId,
                mode: themeConfig.mode || null,
                officialScoreField: officialField,
                customScoreField: CUSTOM_COMPOSITE_FIELD,
                indicators: weightRows.map(row => ({
                    field: row.field,
                    label: row.label,
                    weightBeforeOfficial: row.weight_before_official,
                    sliderRaw: row.slider_raw,
                    weightAfterNormalized: row.weight_after_normalized,
                    delta: row.delta,
                    inverted: row.inverted
                }))
            },
            features: exportFeatures
        };
        const geoJsonText = JSON.stringify(exportGeoJson, null, 2);

        if (exportBtn) exportBtn.textContent = 'Saving…';
        const saved = await saveCustomWeightedExportFiles({
            geoJsonName,
            csvName,
            geoJsonText,
            csvText
        });

        if (exportBtn) exportBtn.textContent = 'Saved';
        setExportBannerMessage(saved.message);
        setTimeout(() => {
            if (exportBtn && exportBtn.textContent === 'Saved') {
                exportBtn.textContent = originalLabel;
            }
        }, 2500);
    } catch (error) {
        if (error?.name === 'AbortError') {
            setExportBannerMessage('Export cancelled — no files written.');
            if (exportBtn) exportBtn.textContent = originalLabel;
            return;
        }
        const message = error?.message || 'Export failed.';
        showSandboxError(getPanelForLayer(getSandboxLayerId()), message);
        setExportBannerMessage(`Export failed: ${message}`);
        if (exportBtn) exportBtn.textContent = 'Export failed';
        setTimeout(() => {
            if (exportBtn && exportBtn.textContent === 'Export failed') {
                exportBtn.textContent = originalLabel;
            }
        }, 2500);
        console.error('Weighted map export failed:', error);
    } finally {
        if (exportBtn) exportBtn.disabled = false;
        if (
            exportBtn &&
            (exportBtn.textContent === 'Exporting…' ||
                exportBtn.textContent === 'Choose folder…' ||
                exportBtn.textContent === 'Saving…')
        ) {
            exportBtn.textContent = originalLabel;
        }
    }
}

/**
 * Save order:
 * 1) local Python helper → exports/custom_weighted
 * 2) Chrome/Edge folder picker
 * 3) browser download (zip) as last resort
 */
async function saveCustomWeightedExportFiles({ geoJsonName, csvName, geoJsonText, csvText }) {
    const local = await tryLocalProjectExport([
        { name: geoJsonName, content: geoJsonText },
        { name: csvName, content: csvText }
    ]);
    if (local?.ok) {
        const folder = local.exportDir || 'exports/custom_weighted';
        return {
            method: 'local-server',
            message: `Saved to ${folder} (${geoJsonName} + CSV).`
        };
    }

    if (typeof window.showDirectoryPicker === 'function') {
        const dirHandle = await ensureCustomWeightedExportDirectory();
        await writeTextFileToDirectory(dirHandle, geoJsonName, geoJsonText);
        await writeTextFileToDirectory(dirHandle, csvName, csvText);
        const folderLabel = dirHandle.name || 'exports/custom_weighted';
        return {
            method: 'directory-picker',
            message: `Saved to ${folderLabel}/${geoJsonName} (+ weights CSV).`
        };
    }

    // Last resort for browsers without folder write support.
    const encoder = new TextEncoder();
    const zipBlob = buildStoreZipBlob([
        { name: csvName, bytes: encoder.encode(csvText) },
        { name: geoJsonName, bytes: encoder.encode(geoJsonText) }
    ]);
    downloadBlob(`${geoJsonName.replace(/\.geojson$/i, '')}.zip`, zipBlob);
    return {
        method: 'download',
        message:
            'Downloaded a ZIP (folder write unavailable here). For direct project saves, run: python scripts/serve_custom_weighted_export.py'
    };
}

async function tryLocalProjectExport(files) {
    const endpoints = [
        '/__lb_export__/custom_weighted',
        'http://127.0.0.1:8765/__lb_export__/custom_weighted',
        'http://localhost:8765/__lb_export__/custom_weighted'
    ];

    for (const url of endpoints) {
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ files })
            });
            if (!response.ok) continue;
            const payload = await response.json();
            if (payload?.ok) return payload;
        } catch {
            // Try next endpoint.
        }
    }
    return null;
}

function setExportBannerMessage(message) {
    const bannerText = document.getElementById('compositeSandboxBannerText');
    if (!bannerText) return;
    bannerText.dataset.prevText = bannerText.dataset.prevText || bannerText.textContent;
    bannerText.textContent = message;
    setTimeout(() => {
        if (bannerText.dataset.prevText) {
            bannerText.textContent = bannerText.dataset.prevText;
            delete bannerText.dataset.prevText;
        }
    }, 8000);
}

async function ensureCustomWeightedExportDirectory() {
    let handle = await loadExportDirectoryHandle();
    if (handle) {
        const permitted = await ensureDirectoryWritePermission(handle);
        if (permitted) return handle;
    }

    handle = await window.showDirectoryPicker({
        id: 'lb-custom-weighted-exports',
        mode: 'readwrite',
        startIn: 'documents'
    });
    await saveExportDirectoryHandle(handle);
    return handle;
}

async function ensureDirectoryWritePermission(handle) {
    const opts = { mode: 'readwrite' };
    if ((await handle.queryPermission(opts)) === 'granted') return true;
    if ((await handle.requestPermission(opts)) === 'granted') return true;
    return false;
}

async function writeTextFileToDirectory(dirHandle, filename, text) {
    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(text);
    await writable.close();
}

function openExportHandleDb() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(EXPORT_DIR_IDB.dbName, 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(EXPORT_DIR_IDB.storeName)) {
                db.createObjectStore(EXPORT_DIR_IDB.storeName);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('IndexedDB open failed.'));
    });
}

async function loadExportDirectoryHandle() {
    try {
        const db = await openExportHandleDb();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(EXPORT_DIR_IDB.storeName, 'readonly');
            const req = tx.objectStore(EXPORT_DIR_IDB.storeName).get(EXPORT_DIR_IDB.handleKey);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
            tx.oncomplete = () => db.close();
        });
    } catch {
        return null;
    }
}

async function saveExportDirectoryHandle(handle) {
    const db = await openExportHandleDb();
    await new Promise((resolve, reject) => {
        const tx = db.transaction(EXPORT_DIR_IDB.storeName, 'readwrite');
        tx.objectStore(EXPORT_DIR_IDB.storeName).put(handle, EXPORT_DIR_IDB.handleKey);
        tx.oncomplete = () => {
            db.close();
            resolve();
        };
        tx.onerror = () => reject(tx.error);
    });
}

function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Minimal ZIP (store / no compression) so CSV + GeoJSON download as one file. */
function buildStoreZipBlob(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach(file => {
        const nameBytes = new TextEncoder().encode(file.name);
        const data = file.bytes;
        const crc = crc32(data);
        const local = new Uint8Array(30 + nameBytes.length + data.length);
        const localView = new DataView(local.buffer);
        localView.setUint32(0, 0x04034b50, true);
        localView.setUint16(4, 20, true);
        localView.setUint16(6, 0, true);
        localView.setUint16(8, 0, true);
        localView.setUint16(10, 0, true);
        localView.setUint16(12, 0, true);
        localView.setUint32(14, crc, true);
        localView.setUint32(18, data.length, true);
        localView.setUint32(22, data.length, true);
        localView.setUint16(26, nameBytes.length, true);
        localView.setUint16(28, 0, true);
        local.set(nameBytes, 30);
        local.set(data, 30 + nameBytes.length);
        localParts.push(local);

        const central = new Uint8Array(46 + nameBytes.length);
        const centralView = new DataView(central.buffer);
        centralView.setUint32(0, 0x02014b50, true);
        centralView.setUint16(4, 20, true);
        centralView.setUint16(6, 20, true);
        centralView.setUint16(8, 0, true);
        centralView.setUint16(10, 0, true);
        centralView.setUint16(12, 0, true);
        centralView.setUint16(14, 0, true);
        centralView.setUint32(16, crc, true);
        centralView.setUint32(20, data.length, true);
        centralView.setUint32(24, data.length, true);
        centralView.setUint16(28, nameBytes.length, true);
        centralView.setUint16(30, 0, true);
        centralView.setUint16(32, 0, true);
        centralView.setUint16(34, 0, true);
        centralView.setUint16(36, 0, true);
        centralView.setUint32(38, 0, true);
        centralView.setUint32(42, offset, true);
        central.set(nameBytes, 46);
        centralParts.push(central);

        offset += local.length;
    });

    const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const endView = new DataView(end.buffer);
    endView.setUint32(0, 0x06054b50, true);
    endView.setUint16(4, 0, true);
    endView.setUint16(6, 0, true);
    endView.setUint16(8, files.length, true);
    endView.setUint16(10, files.length, true);
    endView.setUint32(12, centralSize, true);
    endView.setUint32(16, offset, true);
    endView.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, end], { type: 'application/zip' });
}

function crc32(bytes) {
    if (!crc32.table) {
        const table = new Uint32Array(256);
        for (let i = 0; i < 256; i += 1) {
            let c = i;
            for (let j = 0; j < 8; j += 1) {
                c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
            }
            table[i] = c;
        }
        crc32.table = table;
    }
    let crc = 0xffffffff;
    const table = crc32.table;
    for (let i = 0; i < bytes.length; i += 1) {
        crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function csvEscape(value) {
    const text = value === null || value === undefined ? '' : String(value);
    if (/[",\n\r]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
}

function formatExportNumber(value, digits = 6) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '';
    return String(Number(num.toFixed(digits)));
}

function slugifyFilename(value) {
    return String(value || 'layer')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60) || 'layer';
}

async function toggleSandboxView() {
    if (!context || isSandboxComputing()) return;
    const resolution = context.getActiveResolution?.() || getSandboxResolution();
    setSandboxResolution(resolution);
    setSandboxView(!isSandboxViewOn());
    const refreshIds = new Set(listCustomLayerIds(resolution));
    COMPOSITE_WEIGHT_ENABLED_LAYERS.forEach(layerId => {
        if (context.isLayerActive?.(layerId)) refreshIds.add(layerId);
    });
    if (typeof context.refreshSandboxLayers === 'function') {
        await context.refreshSandboxLayers([...refreshIds]);
    }
    syncCompositeSandboxPanel(context.getCurrentCompositeLayerId?.(), resolution);
}

async function switchCompareView() {
    await toggleSandboxView();
}

function deferToNextFrame() {
    return new Promise(resolve => {
        requestAnimationFrame(() => resolve());
    });
}

function formatWeight(value) {
    return Number(value).toFixed(3);
}

function escapeHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function showSandboxError(panel, message) {
    const errorEl =
        panel?.querySelector('.composite-sandbox-error') ||
        document.getElementById('compositeSandboxError');
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.hidden = false;
    window.setTimeout(() => {
        errorEl.hidden = true;
    }, 6000);
}

function changedWeightRows(indicators, values) {
    const rows = [];
    indicators.forEach((indicator, index) => {
        const official = Number(indicator.defaultWeight) || 0;
        const current = Number(values?.[index]);
        if (!Number.isFinite(current)) return;
        if (Math.abs(current - official) < 0.0005) return;
        rows.push({
            label: indicator.label || indicator.field,
            official,
            current
        });
    });
    return rows;
}

function weightChangeTone(delta) {
    if (Math.abs(delta) < 0.05) return 'is-moderate';
    return delta > 0 ? 'is-up' : 'is-down';
}

function weightChangeTable(rows) {
    const body = rows.map(row => {
        const delta = row.current - row.official;
        const tone = weightChangeTone(delta);
        return `
        <tr class="${tone}">
            <td>${escapeHtml(row.label)}</td>
            <td>${row.official.toFixed(3)}</td>
            <td>${row.current.toFixed(3)}</td>
            <td class="sandbox-change-delta">${delta > 0 ? '+' : ''}${delta.toFixed(3)}</td>
        </tr>
    `;
    }).join('');
    return `
        <table class="sandbox-change-table">
            <thead>
                <tr><th>Weight</th><th>Official</th><th>Yours</th><th>Change</th></tr>
            </thead>
            <tbody>${body}</tbody>
        </table>
    `;
}

function getSandboxWeightChangeReport() {
    const resolution = document.querySelector('.sv-admin-resolution-btn.active')?.dataset?.resolution
        || getSandboxResolution();
    if (!weightsConfig) {
        void ensureWeightsConfig().then(() => {
            window.currentInfoPanel?.renderSandboxChanges?.();
        }).catch(() => {});
        return { html: '<p class="sandbox-changes-empty">Weight settings are still loading.</p>' };
    }

    const session = getSession(resolution);
    const sections = [];
    COMPOSITE_WEIGHT_ENABLED_LAYERS.forEach(layerId => {
        const theme = getThemeConfig(layerId, resolution, weightsConfig);
        const saved = getSliderValues(resolution, layerId);
        if (!theme?.indicators?.length || !saved) return;
        const rows = changedWeightRows(theme.indicators, saved);
        if (!rows.length) return;
        const kendallReplaced = layerId === 'svOverallTensionLayer' && session.overall?.method === 'kendall';
        sections.push({
            title: theme.themeName || layerId,
            note: kendallReplaced
                ? 'Slider edits. The map overall is using the Kendall weights below.'
                : 'Slider edits',
            rows
        });
    });

    if (session.overall?.method === 'kendall' && Array.isArray(session.overall.indicators)) {
        const theme = getThemeConfig('svOverallTensionLayer', resolution, weightsConfig);
        const rows = session.overall.indicators.flatMap(indicator => {
            const official = theme?.indicators?.find(item => item.field === indicator.field);
            const officialWeight = Number(official?.defaultWeight) || 0;
            const current = Number(indicator.weight) || 0;
            if (Math.abs(current - officialWeight) < 0.0005) return [];
            return [{
                label: indicator.label || official?.label || indicator.field,
                official: officialWeight,
                current
            }];
        });
        if (rows.length) {
            sections.push({
                title: 'Overall Vulnerability Index',
                note: 'Kendall weights calculated from the edited theme scores',
                rows
            });
        }
    }

    if (!sections.length) {
        return {
            html: '<p class="sandbox-changes-empty">No weights have been changed for this resolution. Open a layer’s Weights panel and move a slider.</p>'
        };
    }

    const body = sections.map(section => `
        <section class="sandbox-change-layer">
            <h5>${escapeHtml(section.title)}</h5>
            <p class="sandbox-changes-status">${escapeHtml(section.note)}</p>
            ${weightChangeTable(section.rows)}
        </section>
    `).join('');

    return { html: body };
}

window.getSandboxWeightChangeReport = getSandboxWeightChangeReport;

export function blockCompositeSandboxNavigation() {
    return isSandboxComputing();
}

export function blockCustomOverallForSandbox() {
    return isSandboxComputing() || hasSandboxCustomSession();
}

window.syncCompositeSandboxPanel = syncCompositeSandboxPanel;

export { usesCustomComposite, hasSandboxCustomSession } from './composite_sandbox_state.js';
export { CUSTOM_COMPOSITE_FIELD } from './composite_score.js';
