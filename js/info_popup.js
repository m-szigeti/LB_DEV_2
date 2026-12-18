// info_popup.js - Information popup functionality

import { isAnalysisSelectionActive } from './analysis_selection.js';
import { getPrimarySubindicator } from './sv_subindicators.js';
import { getClassLabelForLayerValue, getQuantilePresentation } from './vector_layers.js';
import { getColorRamp } from './color_ramp_selector.js';
import {
    buildThemeSpiderModel,
    generateThemeSpiderHtml,
    paintThemeSpiderCharts,
    shortThemeLabel,
    vulnerabilityLevelLabel
} from './theme_spider.js';
import { layerVisualCueHtml } from './layer_cues.js';
import { getIndicatorDefinitionsForLayer } from './indicator_definitions.js';
import { matchDefinitionsToFields, isMetadataFieldKey } from './indicator_match.js';

const VULNERABILITY_CLASS_LABELS = ['Low', 'Medium', 'High'];

/** @type {null | ((properties: object, layerType: string, sourceLayer: object|null) => Promise<object|null>)} */
let enrichmentProvider = null;
let popupRequestId = 0;

/**
 * Register async enrichment for polygon popups (theme scores, Arabic name).
 * Wired from layer_controls to avoid circular imports.
 */
export function configureInfoPopupEnrichment(provider) {
    enrichmentProvider = typeof provider === 'function' ? provider : null;
}

/** Pillar scores shown in Additional Data (aligned with composite index names). */
const PILLAR_SCORE_FIELDS = [
    {
        field: 'overall_vulnerability_score',
        label: 'Overall Vulnerability Index',
        colorRampId: 'whiteToDarkBlue3'
    },
    {
        field: 'overall_tension_index_score',
        label: 'Overall Vulnerability Index',
        colorRampId: 'whiteToDarkBlue3'
    },
    {
        field: 'tension_peace_score',
        label: 'Tensions and Conflict Risk',
        colorRampId: 'whiteToDarkPurple3'
    },
    {
        field: 'displacement_pressure_score',
        label: 'Displacement Pressure',
        colorRampId: 'whiteToDarkGreen'
    },
    {
        field: 'economic_vulnerability_score',
        label: 'Socioeconomic Vulnerability',
        colorRampId: 'whiteToDarkBlue'
    }
];

const SV_LAYER_TYPE_TO_ID = {
    'sv-overall': 'svOverallTensionLayer',
    'sv-custom-overall': 'svCustomOverallLayer',
    'sv-admin1': 'svAdmin1Layer',
    'sv-admin2': 'svAdmin2Layer',
    'sv-admin3': 'svAdmin3Layer',
    'sv-admin4': 'svAdmin4Layer',
    'sv-climate': 'svClimateLayer',
    'sv-political': 'svPoliticalLayer',
    'sv-gender': 'svGenderLayer'
};

const COMPOSITE_LAYER_TYPES = new Set([
    'sv-overall',
    'sv-custom-overall',
    'sv-admin1',
    'sv-admin2',
    'sv-admin3',
    'sv-admin4',
    'sv-climate',
    'sv-political',
    'sv-gender'
]);

/**
 * Initialize the information popup system
 */
export function initializeInfoPopup() {
    const popup = document.getElementById('info-popup');
    const closeBtn = document.getElementById('info-popup-close');
    const header = popup?.querySelector('.info-popup-header');
    
    if (!popup || !closeBtn) {
        console.error('Info popup elements not found');
        return;
    }
    
    // Close popup when clicking close button
    closeBtn.addEventListener('click', hideInfoPopup);
    
    // Close popup when clicking outside
    popup.addEventListener('click', function(e) {
        if (e.target === popup) {
            hideInfoPopup();
        }
    });
    
    // Close popup with Escape key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && popup.style.display !== 'none') {
            hideInfoPopup();
        }
    });

    // Make popup draggable from header.
    if (header) {
        let isDragging = false;
        let dragOffsetX = 0;
        let dragOffsetY = 0;

        const onMouseMove = (e) => {
            if (!isDragging) return;
            const margin = 8;
            const popupWidth = popup.offsetWidth;
            const popupHeight = popup.offsetHeight;
            const maxLeft = Math.max(margin, window.innerWidth - popupWidth - margin);
            const maxTop = Math.max(margin, window.innerHeight - popupHeight - margin);
            const left = Math.max(margin, Math.min(e.clientX - dragOffsetX, maxLeft));
            const top = Math.max(margin, Math.min(e.clientY - dragOffsetY, maxTop));
            popup.style.left = `${left}px`;
            popup.style.top = `${top}px`;
            popup.style.transform = 'none';
        };

        const stopDragging = () => {
            isDragging = false;
            document.body.style.removeProperty('user-select');
            document.body.style.removeProperty('cursor');
        };

        header.addEventListener('mousedown', (e) => {
            if (e.target === closeBtn || closeBtn.contains(e.target)) {
                return;
            }
            const rect = popup.getBoundingClientRect();
            popup.style.left = `${rect.left}px`;
            popup.style.top = `${rect.top}px`;
            popup.style.transform = 'none';
            dragOffsetX = e.clientX - rect.left;
            dragOffsetY = e.clientY - rect.top;
            isDragging = true;
            document.body.style.userSelect = 'none';
            document.body.style.cursor = 'move';
        });

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', stopDragging);
    }
}

/**
 * Show the information popup with data for a clicked feature
 * @param {Object} feature - GeoJSON feature object
 * @param {string} layerType - Type of layer (e.g., 'sv-admin1', 'sv-admin2', etc.)
 */
/**
 * Show information popup for a feature
 * @param {Object} feature - GeoJSON feature
 * @param {string} layerType - Type of layer
 * @param {Object} clickEvent - Optional click event for positioning
 * @param {Object} sourceLayer - Optional Leaflet layer for class labels
 */
export async function showInfoPopup(feature, layerType = 'default', clickEvent = null, sourceLayer = null) {
    if (isAnalysisSelectionActive()) {
        return;
    }

    const popup = document.getElementById('info-popup');
    const title = document.getElementById('info-popup-title');
    const body = document.getElementById('info-popup-body');

    if (!popup || !title || !body || !feature?.properties) {
        return;
    }

    window.currentInfoPanel?.revealActiveLayersFromWelcome?.();

    const requestId = ++popupRequestId;
    const properties = feature.properties;
    const areaName = getAreaName(properties, layerType);
    title.textContent = areaName || 'Area Information';
    setInfoPopupArabicTitle(getArabicNameFromProperties(properties));

    const useRichLayout = COMPOSITE_LAYER_TYPES.has(layerType);
    body.innerHTML = useRichLayout
        ? '<p class="info-no-data">Loading area details…</p>'
        : generatePopupContent(properties, layerType, sourceLayer, null);

    popup.style.display = 'block';
    positionInfoPopup(popup, clickEvent);

    if (!useRichLayout || !enrichmentProvider) {
        return;
    }

    let enrichment = null;
    try {
        enrichment = await enrichmentProvider(properties, layerType, sourceLayer);
    } catch (error) {
        console.warn('Info popup enrichment failed:', error);
    }

    if (requestId !== popupRequestId) {
        return;
    }

    body.innerHTML = generatePopupContent(properties, layerType, sourceLayer, enrichment);
    setInfoPopupArabicTitle(enrichment?.arabicName || getArabicNameFromProperties(properties));
    paintInfoPopupVisuals(body);
    positionInfoPopup(popup, clickEvent);
    clampPopupBodyToSpider(body);
}

/**
 * Hide the information popup
 */
export function hideInfoPopup() {
    const popup = document.getElementById('info-popup');
    if (popup) {
        popup.style.display = 'none';
        popup.style.left = '';
        popup.style.top = '';
        popup.style.transform = '';
        const body = document.getElementById('info-popup-body');
        if (body) body.style.maxHeight = '';
    }
    setInfoPopupArabicTitle('');
}

/**
 * Pin the popup to the top-left of the map.
 */
function positionInfoPopup(popup) {
    if (!popup) return;

    const margin = 12;
    const mapEl = document.getElementById('map');
    const rect = mapEl?.getBoundingClientRect();
    popup.style.transform = 'none';
    popup.style.left = `${(rect?.left ?? margin) + margin}px`;
    popup.style.top = `${(rect?.top ?? margin) + margin}px`;
}

/**
 * Keep the spider chart in view. Sub-indicator statistics sit below it and appear on scroll.
 */
function clampPopupBodyToSpider(body) {
    if (!body) return;
    const side = body.querySelector('.info-theme-spider-side');
    const spider = body.querySelector('.info-theme-spider');
    if (!side || !spider) {
        body.style.maxHeight = '';
        return;
    }
    const visibleHeight = Math.ceil(spider.getBoundingClientRect().bottom - body.getBoundingClientRect().top + 8);
    body.style.maxHeight = `${Math.max(160, visibleHeight)}px`;
    body.scrollTop = 0;
}

/**
 * Get the appropriate area name from properties
 * @param {Object} properties - Feature properties
 * @param {string} layerType - Type of layer
 * @returns {string} - Area name
 */
function getAreaName(properties, layerType) {
    // Prefer English admin names (adm*_name / ADM*_NAME) over Arabic locals (adm*_name1).
    const nameFields = [
        'adm3_name', 'ADM3_NAME', 'ADM3_Name',
        'adm2_name', 'ADM2_NAME', 'ADM2_Name',
        'adm1_name', 'ADM1_NAME', 'ADM1_Name',
        'adm3_name1', 'adm2_name1', 'adm1_name1',
        'NAME_3', 'NAME_2', 'NAME_1',
        'Districts', 'District', 'Cercle/District', 'Commune',
        'name', 'Name', 'NAME', 'AREA_NAME'
    ];

    for (const field of nameFields) {
        const value = properties[field];
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            return String(value).trim();
        }
    }

    return 'Unknown Area';
}

const ARABIC_NAME_FIELDS = ['adm3_name1', 'adm2_name1', 'adm1_name1'];

function getArabicNameFromProperties(properties) {
    if (!properties) return '';
    for (const field of ARABIC_NAME_FIELDS) {
        const value = properties[field];
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            return String(value).trim();
        }
    }
    return '';
}

function setInfoPopupArabicTitle(name) {
    const arabicTitle = document.getElementById('info-popup-arabic-title');
    if (!arabicTitle) return;
    const text = String(name || '').trim();
    arabicTitle.textContent = text;
    arabicTitle.hidden = !text;
}

/**
 * Generate popup content based on layer type and properties
 * @param {Object} properties - Feature properties
 * @param {string} layerType - Type of layer
 * @param {Object|null} sourceLayer - Leaflet source layer
 * @param {Object|null} enrichment - Async enrichment (themes, Arabic name)
 * @returns {string} - HTML content for popup
 */
function generatePopupContent(properties, layerType, sourceLayer = null, enrichment = null) {
    if (COMPOSITE_LAYER_TYPES.has(layerType)) {
        return generateEnrichedCompositePopup(properties, layerType, sourceLayer, enrichment);
    }

    let content = '';

    if (
        layerType.includes('sv-admin') ||
        layerType === 'sv-overall' ||
        layerType === 'sv-climate' ||
        layerType === 'sv-political' ||
        layerType === 'sv-gender' ||
        getPrimaryVulnerabilityField(properties, layerType)
    ) {
        content += generateSocialVulnerabilitySection(properties, layerType, sourceLayer);
    }

    content += generateStatisticsSection(properties, layerType);
    content += generateAdditionalDataSection(properties, sourceLayer);

    return content || '<p class="info-no-data">No detailed information available for this area.</p>';
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function generateEnrichedCompositePopup(properties, layerType, sourceLayer, enrichment) {
    const model = getThemeSpiderModel(enrichment, layerType);
    const sideHtml = model.stacked
        ? ''
        : generateThemeSubindicatorTableHtml(properties, layerType);
    let content = '';
    if (model.stacked) {
        content += generateMultiThemeScoreHeroes(model);
    } else {
        content += generateClickedLayerScoreHero(properties, layerType, sourceLayer);
    }
    content += generateThemeSpiderHtml(model, {
        showLegend: false,
        levelLegend: model.stacked,
        sideHtml
    });

    return content || '<p class="info-no-data">No detailed information available for this area.</p>';
}

function generateMultiThemeScoreHeroes(model) {
    const cards = (model?.items || []).map(theme => {
        const level = vulnerabilityLevelLabel(theme.value);
        return `
            <div class="info-score-hero info-score-hero-multi" style="border-top-color:${escapeHtml(theme.color)}">
                <div class="info-score-hero-head">
                    ${layerVisualCueHtml(theme.layerId, { compact: true, idSuffix: `hero-${theme.layerId}` })}
                    <div class="info-score-hero-label" title="${escapeHtml(theme.label)}">${escapeHtml(shortThemeLabel(theme))}</div>
                </div>
                <div class="info-score-hero-value">${escapeHtml(level)}</div>
            </div>
        `;
    }).join('');
    if (!cards) return '';
    return `<div class="info-section info-score-section"><div class="info-score-hero-grid">${cards}</div></div>`;
}

function getActiveLayerIdSet(enrichment, layerType) {
    if (Array.isArray(enrichment?.activeLayerIds) && enrichment.activeLayerIds.length) {
        return new Set(enrichment.activeLayerIds);
    }
    return new Set([SV_LAYER_TYPE_TO_ID[layerType]].filter(Boolean));
}

function getThemeSpiderModel(enrichment, layerType) {
    return buildThemeSpiderModel({
        themes: enrichment?.themes || [],
        activeLayerIds: Array.from(getActiveLayerIdSet(enrichment, layerType)),
        activeScores: enrichment?.activeScores || []
    });
}

const THEME_SUBINDICATOR_TABLE_LAYERS = new Set([
    'svAdmin1Layer',
    'svAdmin2Layer',
    'svAdmin3Layer',
    'svAdmin4Layer',
    'svClimateLayer',
    'svPoliticalLayer',
    'svGenderLayer'
]);

const PEACE_LEGACY_FIELD_LABELS = {
    peace_si_intersectarian_per_1k: 'Inter-sectarian and inter-communal conflict incidents',
    peace_si_battle_events_count: 'Number of violent incidents',
    peace_si_ss_typology_non_state: 'Number of crime incidents',
    peace_si_fatalities_per_1k_12m: 'Number of fatalities in tension incidents',
    peace_si_worry_travel_hh_share: 'Fear of traveling within Lebanon safely',
    peace_si_unsafe_night_pct: 'Feeling lack of safety during the night'
};

function generateThemeSubindicatorTableHtml(properties, layerType) {
    const layerId = SV_LAYER_TYPE_TO_ID[layerType];
    if (!THEME_SUBINDICATOR_TABLE_LAYERS.has(layerId) || !properties) {
        return '';
    }

    const rows = [];
    const seenLabels = new Set();
    const addRow = (label, rawValue) => {
        if (!label || rawValue === undefined || rawValue === null || rawValue === '') return;
        if (seenLabels.has(label)) return;
        seenLabels.add(label);
        rows.push({ label, value: formatValue(rawValue) });
    };

    const definitions = getIndicatorDefinitionsForLayer(layerId);
    const fieldKeys = Object.keys(properties).filter(key => !isMetadataFieldKey(key));
    const matched = matchDefinitionsToFields(definitions, fieldKeys);
    matched.forEach(entry => addRow(entry.indicator, properties[entry.field]));

    if (layerId === 'svAdmin3Layer') {
        Object.entries(PEACE_LEGACY_FIELD_LABELS).forEach(([field, label]) => {
            addRow(label, properties[field]);
        });
        PEACE_SUBINDICATOR_DEFS.forEach(({ key, label }) => {
            if (key.startsWith('peace_si_')) return;
            addRow(label, properties[key]);
        });
    }

    if (!rows.length) return '';

    return `
        <table class="info-subindicator-table">
            <thead>
                <tr>
                    <th>Indicator</th>
                    <th>Value</th>
                </tr>
            </thead>
            <tbody>
                ${rows
                    .map(
                        row => `
                    <tr>
                        <td>${escapeHtml(row.label)}</td>
                        <td>${escapeHtml(row.value)}</td>
                    </tr>`
                    )
                    .join('')}
            </tbody>
        </table>
    `;
}

function generateClickedLayerScoreHero(properties, layerType, sourceLayer) {
    if (isAcsCodeNoData(properties)) {
        return `
            <div class="info-section info-score-section">
                <div class="info-score-hero">
                    <div class="info-score-hero-label">${escapeHtml(getLayerScoreSectionTitle(layerType))}</div>
                    <div class="info-score-hero-value">no-data</div>
                </div>
            </div>
        `;
    }

    const primaryField = getPrimaryVulnerabilityField(properties, layerType);
    if (!primaryField) return '';

    const rawValue = properties[primaryField];
    const numericValue = Number(rawValue);
    const category = formatScoreHeroCategory(numericValue, primaryField, layerType, sourceLayer);
    const label = getPrimaryFieldDisplayLabel(primaryField, layerType);
    return `
        <div class="info-section info-score-section">
            <div class="info-score-hero">
                <div class="info-score-hero-label">${escapeHtml(label)}</div>
                <div class="info-score-hero-value">${escapeHtml(formatValue(rawValue))}${escapeHtml(category)}</div>
            </div>
        </div>
    `;
}

function paintInfoPopupVisuals(root) {
    paintThemeSpiderCharts(root);
}

function formatScoreHeroCategory(numericValue, attributeKey, layerType, sourceLayer) {
    if (!Number.isFinite(numericValue)) return '';
    const skipVulnCategory =
        attributeKey && String(attributeKey).startsWith('peace_si_');
    if (skipVulnCategory) return '';
    const categoryLabel =
        getSubindicatorCategoryLabel(numericValue, attributeKey, layerType, sourceLayer) ||
        categorizeSVScore(numericValue);
    return categoryLabel ? ` (${categoryLabel})` : '';
}

/**
 * Generate administrative information section
 * @param {Object} properties - Feature properties
 * @returns {string} - HTML content
 */
function generateAdministrativeSection(properties) {
    const adminFields = {
        'Country': ['COUNTRY', 'GID_0', 'NAME_0'],
        'Region/State': ['NAME_1', 'ADM1_NAME', 'adm1_name', 'adm1_name1', 'REGION'],
        'District/Province': ['NAME_2', 'ADM2_NAME', 'adm2_name', 'adm2_name1', 'Districts', 'Cercle/District', 'District'],
        'Administrative ID': ['GID_1', 'GID_2', 'GID_3', 'ADMIN_ID']
    };
    
    let content = '<div class="info-section"><h4>Administrative Information</h4>';
    let hasData = false;
    
    Object.entries(adminFields).forEach(([label, fields]) => {
        const value = getFirstAvailableValue(properties, fields);
        if (value) {
            content += createInfoItem(label, value);
            hasData = true;
        }
    });
    
    if (!hasData) {
        content += '<p class="info-no-data">No administrative information available.</p>';
    }
    
    content += '</div>';
    return content;
}

/** Legacy cadastre peace_si_* fields and canonical Theme 2 sub-indicator property names. */
const PEACE_SUBINDICATOR_DEFS = [
    {
        key: 'peace_si_intersectarian_per_1k',
        label: 'Annual rate of UNDPTMS incidents tagged as “intersectarian” or “intercommunal” per 1000 residents'
    },
    {
        key: 'peace_si_battle_events_count',
        label: 'Number of incidents/events involving battles, explosions, violence against civilians, armed clashes, and airstrikes.'
    },
    {
        key: 'peace_si_ss_typology_non_state',
        label: 'Safety and Security typology incidents without state operations'
    },
    {
        key: 'peace_si_fatalities_per_1k_12m',
        label: 'Fatalities per 1000 residents in the last 12 months'
    },
    {
        key: 'peace_si_worry_travel_hh_share',
        label: 'Share of households who worry about travelling to key destinations within Lebanon safely'
    },
    {
        key: 'peace_si_unsafe_night_pct',
        label: '% of population reporting feeling "unsafe" or "very unsafe" in their neighborhoods during the night'
    },
    {
        key: 'Inter-sectarian and inter-communal conflict incidents',
        label: 'Inter-sectarian and inter-communal conflict incidents'
    },
    { key: 'Number of violent incidents', label: 'Number of violent incidents' },
    { key: 'Number of crime incidents', label: 'Number of crime incidents' },
    {
        key: 'Number of fatalities in tension incidents',
        label: 'Number of fatalities in tension incidents'
    },
    {
        key: 'Fear of traveling within Lebanon safely',
        label: 'Fear of traveling within Lebanon safely'
    },
    {
        key: 'Feeling lack of safety during the night',
        label: 'Feeling lack of safety during the night'
    }
];

function isAcsCodeNoData(properties) {
    if (!properties || properties.ACS_CODE === undefined || properties.ACS_CODE === null) {
        return false;
    }
    const raw = properties.ACS_CODE;
    if (raw === 0 || raw === '0') return true;
    const n = Number(raw);
    return Number.isFinite(n) && n === 0;
}

function generateSocialVulnerabilitySection(properties, layerType = 'default', sourceLayer = null) {
    const sectionTitle = getLayerScoreSectionTitle(layerType);
    let content = `<div class="info-section info-score-section">`;

    if (isAcsCodeNoData(properties)) {
        content += `<h4>${sectionTitle}</h4>`;
        content += createInfoItem('Status', 'no-data', true);
        content += '</div>';
        return content;
    }
    
    // Main vulnerability score (field depends on active composite index dataset)
    const primaryField = getPrimaryVulnerabilityField(properties, layerType);
    let hasVulnData = Boolean(primaryField);
    if (primaryField) {
        const rawValue = properties[primaryField];
        const numericValue = Number(rawValue);
        const svValue = formatValue(rawValue);
        const skipVulnCategory =
            primaryField && String(primaryField).startsWith('peace_si_');
        let svCategory = '';
        if (!skipVulnCategory && Number.isFinite(numericValue)) {
            const categoryLabel =
                getSubindicatorCategoryLabel(numericValue, primaryField, layerType, sourceLayer) ||
                categorizeSVScore(numericValue);
            if (categoryLabel) {
                svCategory = ` (${categoryLabel})`;
            }
        }
        const label = getPrimaryFieldDisplayLabel(primaryField, layerType);
        content += `
            <div class="info-score-hero">
                <div class="info-score-hero-label">${escapeHtml(label)}</div>
                <div class="info-score-hero-value">${escapeHtml(svValue)}${escapeHtml(svCategory)}</div>
            </div>
        `;
    } else {
        content += `<h4>${sectionTitle}</h4>`;
    }
    
    // Look for other vulnerability-related fields
    const vulnerabilityFields = {
        'Poverty Rate': ['POVERTY_RATE', 'poverty', 'poor_rate'],
        'Education Index': ['EDUCATION', 'education_index', 'EDU_INDEX'],
        'Health Index': ['HEALTH', 'health_index', 'HEALTH_IDX'],
        'Infrastructure': ['INFRASTRUCTURE', 'infra_index', 'INFRA'],
        'Economic Index': ['ECONOMIC', 'econ_index', 'ECO_INDEX']
    };

    Object.entries(vulnerabilityFields).forEach(([label, fields]) => {
        const value = getFirstAvailableValue(properties, fields);
        if (value !== null) {
            content += createInfoItem(label, formatValue(value));
            hasVulnData = true;
        }
    });
    
    if (!hasVulnData) {
        content += '<p class="info-no-data">No composite score data available for this layer.</p>';
    }
    
    content += '</div>';
    return content;
}

function getPrimaryVulnerabilityField(properties, layerType = '') {
    if (!properties) return null;

    if (layerType === 'sv-admin1') {
        const key = getPrimarySubindicator('svAdmin1Layer');
        if (key && properties[key] !== undefined && properties[key] !== null && properties[key] !== '') {
            return key;
        }
        if (
            properties['Displacement Ratio'] !== undefined &&
            properties['Displacement Ratio'] !== null &&
            properties['Displacement Ratio'] !== ''
        ) {
            return 'Displacement Ratio';
        }
        if (
            properties['Displacement Pressure Score'] !== undefined &&
            properties['Displacement Pressure Score'] !== null &&
            properties['Displacement Pressure Score'] !== ''
        ) {
            return 'Displacement Pressure Score';
        }
    }

    if (layerType === 'sv-admin2') {
        const key = getPrimarySubindicator('svAdmin2Layer');
        if (key && properties[key] !== undefined && properties[key] !== null && properties[key] !== '') {
            return key;
        }
        if (
            properties.composite_score !== undefined &&
            properties.composite_score !== null &&
            properties.composite_score !== ''
        ) {
            return 'composite_score';
        }
    }

    if (layerType === 'sv-admin3') {
        const activeResolution =
            typeof document !== 'undefined' &&
            document.querySelector('.sv-admin-resolution-btn.active')?.dataset?.resolution;
        const subindicatorActive =
            activeResolution === 'cadastre' ||
            activeResolution === 'district' ||
            activeResolution === 'governorate';
        const key = getPrimarySubindicator('svAdmin3Layer');
        if (subindicatorActive && key && properties[key] !== undefined && properties[key] !== null && properties[key] !== '') {
            return key;
        }
        if (
            properties.composite_score !== undefined &&
            properties.composite_score !== null &&
            properties.composite_score !== ''
        ) {
            return 'composite_score';
        }
    }

    const themeLayerId = SV_LAYER_TYPE_TO_ID[layerType];
    if (themeLayerId && ['sv-climate', 'sv-political', 'sv-gender'].includes(layerType)) {
        const key = getPrimarySubindicator(themeLayerId);
        if (key && properties[key] !== undefined && properties[key] !== null && properties[key] !== '') {
            return key;
        }
        if (
            properties.composite_score !== undefined &&
            properties.composite_score !== null &&
            properties.composite_score !== ''
        ) {
            return 'composite_score';
        }
    }

    if (layerType === 'sv-overall') {
        if (
            properties.overall_vulnerability_score !== undefined &&
            properties.overall_vulnerability_score !== null &&
            properties.overall_vulnerability_score !== ''
        ) {
            return 'overall_vulnerability_score';
        }
        if (
            properties.composite_score !== undefined &&
            properties.composite_score !== null &&
            properties.composite_score !== ''
        ) {
            return 'composite_score';
        }
        if (
            properties.composite_score_mean !== undefined &&
            properties.composite_score_mean !== null &&
            properties.composite_score_mean !== ''
        ) {
            return 'composite_score_mean';
        }
        if (
            properties.overall_tension_index_score !== undefined &&
            properties.overall_tension_index_score !== null &&
            properties.overall_tension_index_score !== ''
        ) {
            return 'overall_tension_index_score';
        }
    }

    const priorityFields = [
        'Social-Vulnerability',
        'overall_vulnerability_score',
        'overall_tension_index_score',
        'Displacement Pressure Score',
        'displace_composite_score',
        'displace_composite_score_mean',
        'socio_composite_score',
        'socio_composite_score_mean',
        'peace_composite_score',
        'peace_composite_score_mean_mean',
        'peace_composite_score_mean',
        'composite_score',
        'capacityNightlight Intensity (mean)',
        'age_13_18Nightlight Intensity (mean)',
        '2age_13_18Nightlight Intensity (mean)',
        'peace_composite_score',
        'sv',
        'vulnerability'
    ];

    for (const field of priorityFields) {
        if (properties[field] !== undefined && properties[field] !== null && properties[field] !== '') {
            return field;
        }
    }

    const fallbackField = Object.keys(properties).find(key => {
        const normalized = key.toLowerCase();
        return (
            normalized.includes('vulnerability') ||
            normalized.includes('capacity') ||
            normalized.includes('idp') ||
            normalized.includes('displacement')
        );
    });

    return fallbackField || null;
}

function getLayerScoreSectionTitle(layerType) {
    if (layerType === 'sv-overall') return 'Overall Vulnerability Index';
    if (layerType === 'sv-admin1') return 'Displacement Pressure';
    if (layerType === 'sv-admin2') return 'Socioeconomic Vulnerability';
    if (layerType === 'sv-admin3') return 'Tensions and Conflict Risk';
    if (layerType === 'sv-climate') return 'Climate Risk';
    if (layerType === 'sv-political') return 'Political Vulnerability';
    if (layerType === 'sv-gender') return 'Gender Based Vulnerabilities';
    if (layerType === 'population') return 'Population';
    return 'Layer Score';
}

function getPrimaryFieldDisplayLabel(fieldName, layerType) {
    if (layerType === 'sv-admin1' && fieldName === 'Displacement Ratio') {
        return 'Displacement Ratio';
    }
    if (layerType === 'sv-admin1' && fieldName === 'Displacement Pressure Score') {
        return 'Displacement Pressure Score';
    }
    if (layerType === 'sv-admin1' && fieldName === 'composite_score') {
        return 'Displacement Pressure Score';
    }
    if (layerType === 'sv-overall' && fieldName === 'composite_score') {
        return 'Overall Vulnerability Index';
    }
    if (layerType === 'sv-overall' && fieldName === 'composite_score_mean') {
        return 'Overall Vulnerability Index';
    }
    if (layerType === 'sv-admin3' && fieldName === 'composite_score') {
        return 'Tensions and Conflict Risk';
    }
    if (layerType === 'sv-admin2' && fieldName === 'composite_score') {
        return 'Socioeconomic Vulnerability';
    }
    if (layerType === 'sv-climate' && fieldName === 'composite_score') {
        return 'Climate Risk';
    }
    if (layerType === 'sv-political' && fieldName === 'composite_score') {
        return 'Political Vulnerability';
    }
    if (layerType === 'sv-gender' && fieldName === 'composite_score') {
        return 'Gender Based Vulnerabilities';
    }
    if (layerType === 'population' && fieldName === 'All Populations') {
        return 'All Populations';
    }

    const labelByField = {
        'Social-Vulnerability': 'Composite Score',
        'Demographic Factor': 'Demographic Shock Factor',
        'Demographic_Factor (DF = S*H)': 'Demographic Shock Factor',
        'Demographic_Factor (DF = S*H)_mean': 'Demographic Shock Factor (mean)',
        'Resident Population': 'Resident Population',
        'Displaced Population': 'Displaced Population',
        'Displacement Ratio': 'Displacement Ratio',
        'Resident_Population (R)': 'Resident Population',
        'Resident_Population (R)_mean': 'Resident Population (mean)',
        'Displaced_Population (D)': 'Displaced Population',
        'Displaced_Population (D)_mean': 'Displaced Population (mean)',
        'Heterogeneity (H)': 'Heterogeneity',
        'Heterogeneity (H)_mean': 'Heterogeneity (mean)',
        'Displacement_Ratio (S = D/R)': 'Displacement Ratio',
        'Displacement_Ratio (S = D/R)_mean': 'Displacement Ratio (mean)',
        'Displacement Ratio': 'Displacement Ratio',
        'Displacement Pressure Score': 'Displacement Pressure Score',
        'Number of IDPs': 'Number of IDPs',
        'Number of of Palestinians': 'Number of Palestinians',
        'Number of registered Syrians': 'Number of registered Syrians',
        'Ratio of IDPs, SYR, and palestinians per host residents, at cadastre level':
            'Ratio of IDPs, Syrians, and Palestinians per host residents',
        'displace_composite_score': 'Displacement Pressure Score',
        'displace_composite_score_mean': 'Displacement Pressure Score (mean)',
        overall_vulnerability_score: 'Overall Vulnerability Index',
        overall_tension_index_score: 'Overall Vulnerability Index',
        tension_peace_score: 'Tensions and Conflict Risk',
        displacement_pressure_score: 'Displacement Pressure',
        economic_vulnerability_score: 'Socioeconomic Vulnerability',
        composite_score: 'Socioeconomic Vulnerability',
        'Unemployment Rate': 'Unemployment rate',
        'Nightlight Intensity': 'Nightlight intensity',
        '332 Vulnerability Map': '332 vulnerability map',
        Coping: 'Coping',
        'Population dependency ratio': 'Population dependency ratio',
        'Unemployment rate': 'Unemployment rate',
        'Unemployment rate_max_mean': 'Unemployment rate',
        'Nighttime light radiance': 'Nighttime light radiance',
        'Total decline in Employees since Feb 26': 'Total decline in Employees since Feb 26',
        'Negative coping tendency': 'Negative coping tendency',
        'Negative Coping Tendency': 'Negative coping tendency',
        'Food insecurity level (IPC)': 'Food insecurity level (IPC)',
        HDS: 'HDS',
        'Household Deprivation Score': 'Household Deprivation Score',
        'Poverty Level (Relative Vulnerability - AMAAN)':
            'Poverty Level',
        'Poverty Level (Internal Vulnerability - AMAAN)':
            'Poverty Level',
        'Inter-sectarian and inter-communal conflict incidents':
            'Inter-sectarian and inter-communal conflict incidents',
        'Number of violent incidents': 'Number of violent incidents',
        'Number of crime incidents': 'Number of crime incidents',
        'Number of fatalities in tension incidents': 'Number of fatalities in tension incidents',
        'Fear of traveling within Lebanon safely': 'Fear of traveling within Lebanon safely',
        'Feeling lack of safety during the night': 'Feeling lack of safety during the night',
        'Absolute Vulnerability': 'Poverty Level',
        'Solid waste pressure (displacement)': 'Solid waste pressure (kg)',
        'Municipal elections turnout': 'Abstantion municipal elections turnout',
        'Trust in Parliament': 'Distrust in Parliament',
        'Faith in politics': 'Lack of faith in politics',
        'Trust in LAF': 'Lack in trust in LAF',
        'Faith in elections': 'Lack of faith in elections',
        'Trust in the court system': 'Distrust in the court system',
        'Trust in security forces': 'Distrust in security forces',
        'Distrust in ISF': 'Distrust in ISF',
        'Distrust in LAF': 'Distrust in LAF',
        'Distrust in municipal authorities': 'Distrust in municipal authorities',
        'State Citizen Incidents ': 'Number of state Citizen Incidents',
        'State Citizen Incidents': 'Number of state Citizen Incidents',
        'Safety at night (female)': 'lack of safety at night (female)',
        'Female unemployment rate': 'Unemployment rate (female)',
        'All Populations': 'All Populations',
        LEB: 'Lebanese (LEB)',
        PRL: 'Palestinians — Lebanon (PRL)',
        PRS: 'Palestinians — Syria (PRS)',
        SYR: 'Syrians (SYR)',
        'socio_composite_score': 'Socioeconomic Vulnerability',
        'socio_composite_score_mean': 'Socioeconomic Vulnerability (mean)',
        'peace_composite_score': 'Tensions and Conflict Risk',
        'peace_composite_score_mean_mean': 'Tensions and Conflict Risk (Mean)',
        'peace_composite_score_mean': 'Tensions and Conflict Risk (Mean)',
        peace_si_intersectarian_per_1k:
            'Annual rate of UNDPTMS incidents tagged as “intersectarian” or “intercommunal” per 1000 residents',
        peace_si_battle_events_count:
            'Number of incidents/events involving battles, explosions, violence against civilians, armed clashes, and airstrikes.',
        peace_si_ss_typology_non_state: 'Safety and Security typology incidents without state operations',
        peace_si_fatalities_per_1k_12m: 'Fatalities per 1000 residents in the last 12 months',
        peace_si_worry_travel_hh_share:
            'Share of households who worry about travelling to key destinations within Lebanon safely',
        peace_si_unsafe_night_pct:
            '% of population reporting feeling "unsafe" or "very unsafe" in their neighborhoods during the night'
    };
    if (labelByField[fieldName]) return labelByField[fieldName];

    if (layerType === 'sv-admin1') return 'Displacement Pressure Score';
    if (layerType === 'sv-admin2') return 'Socioeconomic Vulnerability';
    if (layerType === 'sv-admin3') return 'Tensions and Conflict Risk';
    return fieldName.replace(/_/g, ' ');
}

/**
 * Generate statistics section
 * @param {Object} properties - Feature properties
 * @param {string} layerType - Type of layer
 * @returns {string} - HTML content
 */
function generateStatisticsSection(properties, layerType) {
    return '';
}

/**
 * Generate additional data section for other available fields
 * @param {Object} properties - Feature properties
 * @returns {string} - HTML content
 */
function getThreeClassColorRamp(rampId) {
    const ramp = getColorRamp(rampId);
    if (!ramp?.colors?.length) return null;
    if (ramp.colors.length === 3) return ramp;
    const colors = ramp.colors;
    return {
        ...ramp,
        colors: [colors[0], colors[Math.floor((colors.length - 1) / 2)], colors[colors.length - 1]]
    };
}

function getOviReferenceGeoJson(sourceLayer) {
    return (
        window.mapLayers?.vector?.svOverallTensionLayer?.layerData?.raw ||
        (sourceLayer?.layerData?.raw?.features ? sourceLayer.layerData.raw : null)
    );
}

const LAYER_TYPE_TO_MAP_LAYER_ID = {
    'sv-overall': 'svOverallTensionLayer',
    'sv-admin1': 'svAdmin1Layer',
    'sv-admin2': 'svAdmin2Layer',
    'sv-admin3': 'svAdmin3Layer',
    'sv-climate': 'svClimateLayer',
    'sv-political': 'svPoliticalLayer',
    'sv-gender': 'svGenderLayer'
};

function getPillarScoreClassLabel(value, field, colorRampId, referenceGeoJson) {
    const ramp = getThreeClassColorRamp(colorRampId);
    if (!ramp || !referenceGeoJson) return null;
    const presentation = getQuantilePresentation(value, referenceGeoJson, field, ramp, VULNERABILITY_CLASS_LABELS);
    return presentation?.label || null;
}

function getSubindicatorCategoryLabel(numericValue, fieldKey, layerType, sourceLayer) {
    if (layerType === 'sv-overall') {
        return getClassLabelForLayerValue(numericValue, sourceLayer, VULNERABILITY_CLASS_LABELS);
    }
    const mapLayerId = LAYER_TYPE_TO_MAP_LAYER_ID[layerType];
    const mapLayer = mapLayerId ? window.mapLayers?.vector?.[mapLayerId] : null;
    if (mapLayer?.layerData?.colorSpec) {
        return getClassLabelForLayerValue(numericValue, mapLayer, VULNERABILITY_CLASS_LABELS);
    }
    if (mapLayer?.layerData?.raw && fieldKey) {
        const rampId = layerType === 'sv-admin3' ? 'whiteToDarkPurple3' : null;
        if (rampId) {
            return getPillarScoreClassLabel(numericValue, fieldKey, rampId, mapLayer.layerData.raw);
        }
    }
    return null;
}

function createScoreInfoItem(label, rawValue, classLabel = null) {
    const formatted = formatValue(rawValue);
    const classSuffix = classLabel ? ` (${classLabel})` : '';
    return createInfoItem(label, `${formatted}${classSuffix}`, false);
}

function generateAdditionalDataSection(properties, sourceLayer = null) {
    const pillarFieldKeys = new Set(PILLAR_SCORE_FIELDS.map(entry => entry.field));

    // Fields to exclude from additional data (already shown in other sections)
    const excludeFields = new Set([
        'fid', 'GID_0', 'GID_1', 'GID_2', 'GID_3',
        'NAME_0', 'NAME_1', 'NAME_2', 'NAME_3',
        'Cercle/District', 'COUNTRY', 'REGION',
        'ADM1_NAME', 'ADM2_NAME', 'ADM3_NAME',
        'ADM1_Name', 'ADM2_Name', 'ADM3_Name',
        'adm1_name', 'adm2_name', 'adm3_name',
        'adm1_name1', 'adm2_name1', 'adm3_name1',
        'adm3_pcode',
        'ADMIN_ID', 'Social-Vulnerability', 'POPULATION', 'POP',
        'AREA', 'DENSITY', 'HOUSEHOLDS', 'GDP_PC',
        'Shape_Area', 'Shape_Length',
        'CODE', 'ACS_CODE', 'CODE_2', 'CODE_2_int', 'ACS_Code_2',
        ...pillarFieldKeys
    ]);
    
    let content = '<div class="info-section"><h4>Additional Data</h4>';
    let hasAdditionalData = false;

    const referenceGeoJson = getOviReferenceGeoJson(sourceLayer);
    PILLAR_SCORE_FIELDS.forEach(({ field, label, colorRampId }) => {
        const rawValue = properties[field];
        if (rawValue === undefined || rawValue === null || rawValue === '') return;
        const classLabel = getPillarScoreClassLabel(rawValue, field, colorRampId, referenceGeoJson);
        content += createScoreInfoItem(label, rawValue, classLabel);
        hasAdditionalData = true;
    });
    
    Object.entries(properties).forEach(([key, value]) => {
        if (!excludeFields.has(key) && value !== null && value !== undefined && value !== '') {
            const displayLabel = getPrimaryFieldDisplayLabel(key, 'default');
            content += createInfoItem(displayLabel, formatValue(value));
            hasAdditionalData = true;
        }
    });
    
    if (!hasAdditionalData) {
        content += '<p class="info-no-data">No additional data available.</p>';
    }
    
    content += '</div>';
    return content;
}

/**
 * Get the first available value from a list of field names
 * @param {Object} properties - Feature properties
 * @param {Array} fields - Array of field names to check
 * @returns {*} - First available value or null
 */
function getFirstAvailableValue(properties, fields) {
    for (const field of fields) {
        if (properties[field] !== undefined && properties[field] !== null && properties[field] !== '') {
            return properties[field];
        }
    }
    return null;
}

/**
 * Create an info item HTML element
 * @param {string} label - Label for the item
 * @param {*} value - Value to display
 * @param {boolean} highlight - Whether to highlight the value
 * @returns {string} - HTML string
 */
function createInfoItem(label, value, highlight = false) {
    const highlightClass = highlight ? ' highlight' : '';
    return `
        <div class="info-item">
            <span class="info-label">${label}:</span>
            <span class="info-value${highlightClass}">${value}</span>
        </div>
    `;
}

/**
 * Format a value for display
 * @param {*} value - Value to format
 * @returns {string} - Formatted value
 */
function formatValue(value) {
    if (value === null || value === undefined) {
        return 'N/A';
    }
    
    if (typeof value === 'number') {
        // Format numbers with appropriate precision
        if (value > 1000000) {
            return (value / 1000000).toFixed(2) + 'M';
        } else if (value > 1000) {
            return (value / 1000).toFixed(1) + 'K';
        } else if (value % 1 !== 0) {
            return value.toFixed(3);
        }
        return value.toLocaleString();
    }
    
    return String(value);
}

/**
 * Categorize Social Vulnerability score
 * @param {number} score - Social-Vulnerability score
 * @returns {string} - Category label
 */
function categorizeSVScore(score) {
    if (score < 0.2) return 'Very Low';
    if (score < 0.4) return 'Low';
    if (score < 0.6) return 'Medium';
    if (score < 0.8) return 'High';
    return 'Very High';
}

/**
 * Add click handler to a layer for showing info popup
 * @param {Object} layer - Leaflet layer
 * @param {string} layerType - Type of layer
 */
export function addInfoPopupHandler(layer, layerType = 'default') {
    if (!layer || !layer.eachLayer) return;
    
    layer.eachLayer(function(featureLayer) {
        if (featureLayer.feature) {
            featureLayer.on('click', function(e) {
                // Prevent event propagation
                L.DomEvent.stopPropagation(e);
                
                // Show info popup
                showInfoPopup(featureLayer.feature, layerType, e, layer);
            });
            
            // Change cursor on hover
            featureLayer.on('mouseover', function() {
                const cursorTarget = getFeatureLayerCursorTarget(featureLayer);
                if (cursorTarget) {
                    cursorTarget.style.cursor = 'pointer';
                }
            });
            
            featureLayer.on('mouseout', function() {
                const cursorTarget = getFeatureLayerCursorTarget(featureLayer);
                if (cursorTarget) {
                    cursorTarget.style.cursor = '';
                }
            });
        }
    });
}

function getFeatureLayerCursorTarget(featureLayer) {
    if (!featureLayer) return null;
    if (featureLayer._path && featureLayer._path.style) return featureLayer._path;
    if (featureLayer._icon && featureLayer._icon.style) return featureLayer._icon;
    return null;
}