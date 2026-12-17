// layer_controls.js - Event handlers for layer controls

import { loadVectorLayer, 
    loadPointLayer, 
    updateTooltip, 
    updateVectorLayerStyle, 
    updatePointLayerStyle, 
    populateAttributeSelector,
    isAcsCodeNoData,
    layerHasAcsCodeNoData,
    ACS_CODE_NO_DATA_COLOR,
    ACS_CODE_NO_DATA_LEGEND_LABEL,
    getValueClassIndex,
    formatClassLegendRanges,
    resolveClassificationBreaks } from './vector_layers.js';
import { loadTiff } from './zoom-adaptive-tiff-loader.js';
import { setupColorRampSelector, getColorRamp } from './color_ramp_selector.js';
import { legendColorsForMapOpacity } from './color_scales.js';
import { generateAdminLabels, setAdminLabelLayersEnabled } from './admin_labels.js';
import { addInfoPopupHandler, hideInfoPopup, configureInfoPopupEnrichment, showInfoPopup } from './info_popup.js';
import {
    configureSVSubindicators,
    registerSVSubindicatorPanel,
    getSelectedSubindicators,
    getPrimarySubindicator,
    renderSVSubindicatorPanels,
    renderSVSubindicatorPanel,
} from './sv_subindicators.js';
import {
    isAnalysisSelectionActive,
    toggleAnalysisSelectionFeature,
    reapplyAnalysisSelectionStyles,
    rematchAnalysisSelectionToLayer,
    clearAnalysisSelection,
    setAnalysisSelectionActive,
    getFeatureSelectionKey
} from './analysis_selection.js';
import {
    INTERVENTION_MAPPING_LAYER_ID,
    INTERVENTION_GEOJSON_URL,
    loadInterventionMappingLayer
} from './intervention_mapping.js';
import { CUSTOM_COMPOSITE_FIELD, clearCustomCompositeFromGeoJson, pickJoinValue } from './composite_score.js';
import { getIndicatorDefinitionsForLayer } from './indicator_definitions.js';
import {
    matchDefinitionsToFields,
    subindicatorOptionsFromDefinitions
} from './indicator_match.js';
import {
    usesCustomComposite,
    isSandboxViewOn,
    getLayerScoreEntry,
    setSandboxResolution,
    isSandboxComputing
} from './composite_sandbox_state.js';
import {
    initCompositeWeightSandbox,
    syncCompositeSandboxPanel,
    blockCompositeSandboxNavigation,
    blockCustomOverallForSandbox
} from './composite_weight_ui.js';
import {
    CUSTOM_OVERALL_BUILDER_ENABLED,
    CUSTOM_OVERALL_LAYER_ID,
    CUSTOM_OVERALL_SCORE_FIELD,
    initCustomOverallBuilder,
    getCustomOverallGeoJson,
    isCustomOverallActive,
    clearCustomOverallOnResolutionChange
} from './custom_overall_builder.js';
import {
    initMapDisplayControls,
    isColorOnlyMode,
    isShowLabelsMode,
    getClassificationMode,
    getIsolatedLayerId,
    setIsolatedLayerId,
    setColorOnlyMode
} from './map_display_controls.js';
import { configureAoiProviders } from './aoi_context.js';
import { sumPillars } from './aoi_summary.js';
import { configureAoiSpotlight, forceAoiStyleRecovery } from './aoi_spotlight.js';

const JUNE17_DATA = 'data/June17';
const DATA = 'data';

function dataFile(name) {
    return `${DATA}/${encodeURIComponent(name)}`;
}

const JUNE17_FILES = {
    overall: {
        governorate: dataFile('GOV_Overall_Vulnerability__from_dis_spatial.geojson'),
        district: dataFile('DIS_Overall_Vulnerability.geojson'),
        cadastre: dataFile('CAD_Overall_Vulnerability.geojson')
    },
    theme1: {
        governorate: dataFile('GOV Theme 1 - Displacement Pressure__from_dis_spatial.geojson'),
        district: dataFile('DIS Theme 1 - Displacement Pressure__joined.geojson'),
        cadastre: dataFile('CAD Theme 1 - Displacement Pressure__joined.geojson')
    },
    theme2: {
        governorate: dataFile('GOV Theme 2 - Tensions and Conflict Risk__from_dis_spatial.geojson'),
        district: dataFile('DIS Theme 2 - Tensions and Conflict Risk__joined.geojson'),
        cadastre: dataFile('CAD Theme 2 - Tensions and Conflict Risk__joined.geojson')
    },
    theme3: {
        governorate: dataFile('GOV Theme 3 - Socioeconomic Vulnerability__from_dis_spatial.geojson'),
        district: dataFile('DIS Theme 3 - Socioeconomic Vulnerability__joined.geojson'),
        cadastre: dataFile('CAD Theme 3 - Socioeconomic Vulnerability__joined.geojson')
    },
    theme4: {
        governorate: dataFile('GOV Theme 4 - Service & Infrastructure Vulnerability__from_dis_spatial.geojson'),
        district: dataFile('DIS Theme 4 - Service & Infrastructure Vulnerability__joined.geojson'),
        cadastre: dataFile('CAD Theme 4 - Service & Infrastructure Vulnerability_predicted.geojson')
    },
    theme6: {
        governorate: dataFile('GOV Theme 6 - Climate and Environmental Risk__from_dis_spatial.geojson'),
        district: dataFile('DIS Theme 6 - Climate Change and Environmental Risk__joined.geojson'),
        cadastre: dataFile('CAD Theme 6 - Climate Change and Environmental Risk__joined.geojson')
    },
    theme7: {
        governorate: dataFile('GOV Theme 7 - Political Vulnerability__from_dis_spatial.geojson'),
        district: dataFile('DIS Theme 7 - Political Vulnerability__joined.geojson'),
        cadastre: dataFile('CAD Theme 7 - Political Vulnerability_predicted.geojson')
    },
    theme8: {
        governorate: dataFile('GOV Theme 8 - Gender Based Vulnerabilities__from_dis_spatial.geojson'),
        district: dataFile('DIS Theme 8 - Gender Based Vulnerabilities__joined.geojson'),
        cadastre: dataFile('CAD Theme 8 - Gender Based Vulnerabilities_predicted.geojson')
    }
};

const OVERALL_VULNERABILITY_SCORE_FIELD = 'overall_vulnerability_score';
const DISPLACEMENT_RATIO_FIELD = 'Displacement Ratio';

// Layer configuration - maps checkbox IDs to loading functions and parameters
const layerConfig = {
    // Vector layers
    geojsonLayer: {
        type: 'vector',
        url: 'data/adm1_summary_stats_1.geojson',
        style: {
            color: "#3388ff",
            weight: 0.5,
            opacity: 1,
            fillOpacity: 0.5
        },
        opacityControl: 'geojsonOpacity',
        opacityDisplay: 'geojsonOpacityValue',
        attributeSelector: 'vectorAttribute1',
        colorRampSelector: 'vectorColorRamp1',
        colorRampPreview: 'vectorColorPreview1'
    },
    geojsonLayer2: {
        type: 'vector',
        url: 'data/adm2_summary_stats_3.geojson',
        style: {
            color: "#FF5733",
            weight: 0.5,
            opacity: 1,
            fillOpacity: 0.4
        },
        opacityControl: 'geojsonOpacity2',
        opacityDisplay: 'geojsonOpacityValue2',
        attributeSelector: 'vectorAttribute2',
        colorRampSelector: 'vectorColorRamp2',
        colorRampPreview: 'vectorColorPreview2'
    },
    geojsonLayer3: {
        type: 'vector',
        url: 'data/adm3_summary_stats_1.geojson',
        style: {
            color: "#45358f",
            weight: 0.5,
            opacity: 1,
            fillOpacity: 0.4
        },
        opacityControl: 'geojsonOpacity3',
        opacityDisplay: 'geojsonOpacityValue3',
        attributeSelector: 'vectorAttribute3',
        colorRampSelector: 'vectorColorRamp3',
        colorRampPreview: 'vectorColorPreview3'
    },

    svOverallTensionLayer: {
        fixedColorRamp: 'whiteToDarkBlue3',
        type: 'sv-vector',
        url: JUNE17_FILES.overall.cadastre,
        legendName: 'Overall Vulnerability Index',
        style: {
            color: '#2b83ba',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        },
        opacityControl: 'svOpacity',
        opacityDisplay: 'svOpacityValue',
        colorRampSelector: 'svColorRamp',
        colorRampPreview: 'svColorPreview',
        svAttribute: OVERALL_VULNERABILITY_SCORE_FIELD,
        layerType: 'sv-overall'
    },
    svCustomOverallLayer: {
        fixedColorRamp: 'whiteToDarkBlue3',
        type: 'sv-vector',
        url: JUNE17_FILES.overall.cadastre,
        legendName: 'Custom Overall Index',
        style: {
            color: '#0f766e',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        },
        opacityControl: 'svOpacity',
        opacityDisplay: 'svOpacityValue',
        colorRampSelector: 'svColorRamp',
        colorRampPreview: 'svColorPreview',
        svAttribute: CUSTOM_OVERALL_SCORE_FIELD,
        layerType: 'sv-custom-overall',
        customOverall: true
    },
    svAdmin1Layer: {
        fixedColorRamp: 'whiteToDarkGreen',
        type: 'sv-vector',
        url: JUNE17_FILES.theme1.cadastre,
        renderMode: 'proportional-circles',
        minRadius: 7,
        maxRadius: 22,
        markerColor: '#f59e0b',
        style: {
            color: "#2b83ba",
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        },
        opacityControl: 'svOpacity',
        opacityDisplay: 'svOpacityValue',
        colorRampSelector: 'svColorRamp',
        colorRampPreview: 'svColorPreview',
        svAttribute: 'Displacement Ratio',
        layerType: 'sv-admin1'
    },
    svAdmin2Layer: {
        fixedColorRamp: 'whiteToDarkBlue',
        type: 'sv-vector',
        url: JUNE17_FILES.theme3.cadastre,
        renderMode: 'stripe-pattern',
        patternColor: '#2b83ba',
        style: {
            color: "#2b83ba",
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        },
        opacityControl: 'svOpacity',
        opacityDisplay: 'svOpacityValue',
        colorRampSelector: 'svColorRamp',
        colorRampPreview: 'svColorPreview',
        svAttribute: 'composite_score',
        layerType: 'sv-admin2'
    },
    svAdmin3Layer: {
        fixedColorRamp: 'whiteToDarkPurple3',
        type: 'sv-vector',
        url: JUNE17_FILES.theme2.cadastre,
        legendName: 'Tensions and Conflict Risk',
        style: {
            color: "#2b83ba",
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        },
        opacityControl: 'svOpacity',
        opacityDisplay: 'svOpacityValue',
        colorRampSelector: 'svColorRamp',
        colorRampPreview: 'svColorPreview',
        svAttribute: 'composite_score',
        layerType: 'sv-admin3'
    },
    svAdmin4Layer: {
        fixedColorRamp: 'whiteToDarkPurple',
        type: 'sv-vector',
        url: null,
        legendName: 'Service & Infrastructure Vulnerability',
        renderMode: 'service-symbol',
        patternColor: '#8b5cf6',
        serviceSymbolColors: ['#22c55e', '#f59e0b', '#dc2626'],
        classIcons: [
            'assets/service-symbol-low.svg',
            'assets/service-symbol-medium.svg',
            'assets/service-symbol-high.svg'
        ],
        style: {
            color: "#2b83ba",
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        },
        opacityControl: 'svOpacity',
        opacityDisplay: 'svOpacityValue',
        colorRampSelector: 'svColorRamp',
        colorRampPreview: 'svColorPreview',
        svAttribute: 'composite_score',
        layerType: 'sv-admin4'
    },
    svClimateLayer: {
        fixedColorRamp: 'whiteToDarkRed',
        type: 'sv-vector',
        url: JUNE17_FILES.theme6.district,
        legendName: 'Climate Risk',
        renderMode: 'forest-fire-symbol',
        forestFireIcons: [
            'assets/forest-fire-low.svg',
            'assets/forest-fire-medium.svg',
            'assets/forest-fire-high.svg'
        ],
        style: {
            color: '#2b83ba',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        },
        opacityControl: 'svOpacity',
        opacityDisplay: 'svOpacityValue',
        colorRampSelector: 'svColorRamp',
        colorRampPreview: 'svColorPreview',
        svAttribute: 'composite_score',
        layerType: 'sv-climate'
    },
    svPoliticalLayer: {
        fixedColorRamp: 'whiteToDarkBlue3',
        type: 'sv-vector',
        url: JUNE17_FILES.theme7.district,
        legendName: 'Political Vulnerability',
        renderMode: 'edge-fade-ring',
        edgeFadeColors: ['#ffffff', '#93c5fd', '#1e3a8a'],
        style: {
            color: '#2b83ba',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        },
        opacityControl: 'svOpacity',
        opacityDisplay: 'svOpacityValue',
        colorRampSelector: 'svColorRamp',
        colorRampPreview: 'svColorPreview',
        svAttribute: 'composite_score',
        layerType: 'sv-political'
    },
    svGenderLayer: {
        fixedColorRamp: 'whiteToDarkPink',
        type: 'sv-vector',
        url: JUNE17_FILES.theme8.district,
        legendName: 'Gender Based Vulnerabilities',
        renderMode: 'forest-fire-symbol',
        classIcons: [
            'assets/gender-symbol-low.svg',
            'assets/gender-symbol-medium.svg',
            'assets/gender-symbol-high.svg'
        ],
        style: {
            color: '#2b83ba',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        },
        opacityControl: 'svOpacity',
        opacityDisplay: 'svOpacityValue',
        colorRampSelector: 'svColorRamp',
        colorRampPreview: 'svColorPreview',
        svAttribute: 'composite_score',
        layerType: 'sv-gender'
    },
    streetNetworkLayer: {
        type: 'vector',
        url: 'data/street_subset.geojson',
        style: {
            color: "#3388ff",
            weight: 0.5,
            opacity: 1,
            fillOpacity: 0
        },
        opacityControl: 'streetNetworkOpacity',
        opacityDisplay: 'streetNetworkOpacityValue',
        attributeSelector: 'streetNetworkAttribute',
        colorRampSelector: 'streetNetworkColorRamp',
        colorRampPreview: 'streetNetworkColorPreview'
    },
    roadStatusLayer: {
        type: 'vector',
        url: 'data/Road Physical Accessibility_2026-09-03 (1).geojson',
        style: feature => ({
            color: getRoadStatusColor(getRoadStatusValue(feature?.properties)),
            weight: 3,
            opacity: 1
        }),
        layerType: 'road-status'
    },
    ttfHotspotsLayer: {
        type: 'vector',
        url: 'data/TTF_HOTSPOTS_ADM3.geojson',
        style: feature => ({
            color: '#8a8f98',
            weight: 0.8,
            opacity: 1,
            fillColor: getTTFTensionColor(feature?.properties?.Tension),
            fillOpacity: 0.72
        }),
        layerType: 'ttf-hotspots'
    },
    pilotZonesLayer: {
        type: 'vector',
        url: 'data/Pilot_Zones.geojson',
        legendName: 'Pilot Zones',
        layerType: 'pilot-zones'
    },
    yellowLineLayer: {
        type: 'vector',
        url: 'data/Yellow_line.geojson',
        legendName: 'Areas affected by Israel’s continued presence and restricted access in southern Lebanon',
        layerType: 'yellow-line'
    },
    populationLayer: {
        type: 'sv-vector',
        stressorLayer: true,
        url: 'data/ADM3_POP.geojson',
        fixedColorRamp: 'whiteToDarkGreen',
        legendName: 'Population',
        svAttribute: 'All Populations',
        thinBoundaries: true,
        style: {
            color: '#2b83ba',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.65
        },
        layerType: 'population'
    },
    vulnerabilityCadastreLayer: {
        type: 'vector',
        url: 'data/cadastre_join_ntl_night_safety_vul7_v2.geojson',
        style: {
            color: '#4b5563',
            weight: 0.6,
            opacity: 0.9,
            fillOpacity: 0
        },
        opacityControl: 'vulnerabilityOpacity',
        opacityDisplay: 'vulnerabilityOpacityValue',
        attributeSelector: 'vulnerabilityAttribute',
        fixedColorRamp: 'whiteToDarkGreen',
        thinBoundaries: true,
        layerType: 'vulnerability-cadastre'
    },
    pointLayer: {
        type: 'point',
        url: 'data/DHS_stats.geojson',
        opacityControl: 'pointOpacity',
        opacityDisplay: 'pointOpacityValue',
        selectorId: 'pointValueSelector',
        colorRampSelector: 'pointColorRamp',
        colorRampPreview: 'pointColorPreview',
        attributeSelector: 'pointValueSelector'
    },
    pointLayer2: {
        type: 'point',
        url: 'data/cities.geojson',
        opacityControl: 'pointOpacity2',
        opacityDisplay: 'pointOpacityValue2',
        selectorId: 'pointValueSelector2',
        colorRampSelector: 'pointColorRamp2',
        colorRampPreview: 'pointColorPreview2',
        attributeSelector: 'pointValueSelector2'
    },
    escalationLayer: {
        type: 'point',
        url: 'data/IDPs_Inside_CS_03_09_26.geojson',
        pointToLayer: createEscalationMarker,
        tooltipFunction: escalationTooltip,
        clusterOptions: {
            showCoverageOnHover: false,
            spiderfyOnMaxZoom: true,
            zoomToBoundsOnClick: true,
            disableClusteringAtZoom: 11,
            maxClusterRadius: 50,
            iconCreateFunction: createEscalationClusterIcon
        }
    },
    interventionMappingLayer: {
        type: 'point',
        url: INTERVENTION_GEOJSON_URL,
        layerType: 'intervention-mapping'
    },
    // Raster layers
    tiffLayer1: {
        type: 'raster',
        url: 'data/celltower.tif',
        opacityControl: 'tiffOpacity1',
        opacityDisplay: 'tiffOpacityValue1',
        colorScale: 'cellTowerDensity',
        legendTitle: 'Cell Tower Density',
        legendDescription: 'Color gradient representing cell tower density.',
        legendLabels: ['Low', 'Medium-Low', 'Medium', 'High', 'Very High']
    },
    tiffLayer2: {
        type: 'raster',
        url: 'data/pop.tif',
        opacityControl: 'tiffOpacity2',
        opacityDisplay: 'tiffOpacityValue2',
        colorScale: 'populationDensity',
        legendTitle: 'Population Density',
        legendDescription: 'White to Dark Gray gradient representing population density.',
        legendLabels: ['Very Low', 'Low', 'Medium', 'High', 'Very High']
    },
    tiffLayer3: {
        type: 'raster',
        url: 'data/SV_May23_HR_IR_MIS_2021_agg.tif',
        opacityControl: 'tiffOpacity3',
        opacityDisplay: 'tiffOpacityValue3',
        colorScale: 'socialVulnerability',
        legendTitle: 'Social Vulnerability',
        legendDescription: 'Gradient representing social vulnerability index.',
        legendLabels: ['Low', 'Medium-Low', 'Medium', 'High', 'Very High']
    },
    tiffLayer4: {
        type: 'raster',
        url: 'data/rwi.tif',
        opacityControl: 'tiffOpacity4',
        opacityDisplay: 'tiffOpacityValue4',
        colorScale: 'relativeWealth',
        legendTitle: 'Relative Wealth',
        legendDescription: 'Gradient representing relative wealth index.',
        legendLabels: ['Low', 'Medium-Low', 'Medium', 'High', 'Very High']
    },
    tiffLayer5: {
        type: 'raster',
        url: 'data/.tif',
        opacityControl: 'tiffOpacity5',
        opacityDisplay: 'tiffOpacityValue5',
        colorScale: 'nightlightintensity',
        legendTitle: 'Nightlights',
        legendDescription: 'Gradient representing nightlight intensity.',
        legendLabels: ['Low', 'Medium-Low', 'Medium', 'High', 'Very High']
    },
    tiffLayer6: {
        type: 'raster',
        url: 'data/ndvi2.tif',
        opacityControl: 'tiffOpacity6',
        opacityDisplay: 'tiffOpacityValue6',
        colorScale: 'ndvi',
        legendTitle: 'Vegetation Health',
        legendDescription: 'Gradient representing NorLebanonzed Difference Vegetation Index.',
        legendLabels: ['Low', 'Medium-Low', 'Medium', 'High', 'Very High']
    },
    tiffLayer7: {
        type: 'raster',
        url: 'data/conflict.tif',
        opacityControl: 'tiffOpacity7',
        opacityDisplay: 'tiffOpacityValue7',
        colorScale: 'conflict',
        legendTitle: 'Conflicts (ACLED)',
        legendDescription: 'Gradient representing number of conflict events in the past 15 years.',
        legendLabels: ['Low', 'Medium-Low', 'Medium', 'High', 'Very High']
    },
    tiffLayer8: {
        type: 'raster',
        url: 'data/temp_compr.tif',
        opacityControl: 'tiffOpacity8',
        opacityDisplay: 'tiffOpacityValue8',
        colorScale: 'temp',
        legendTitle: 'Temperature',
        legendDescription: 'Gradient representing temperature.',
        legendLabels: ['Low', 'Medium-Low', 'Medium', 'High', 'Very High']
    }
};

// Store reference to current active Social-Vulnerability layer
const activeSVLayers = new Set();
let currentSVLayer = null;
let svResolutionVersion = 0;
const selectedPolygonByLayer = new Map();
const escalationDataCache = new Map();
const svPillarLookupCache = new Map();
const svPillarLookupInflight = new Map();
const svPatternCache = new Map();
const SV_SERVICE_PRIORITY_TOGGLE_ID = 'svServicePriorityToggle';
const SV_SERVICE_HIGH_PRIORITY_CLASS_INDEX = 2;

const SV_PILLAR_DEFINITIONS = [
    {
        layerId: 'svAdmin1Layer',
        label: 'Displacement Pressure',
        color: '#2e8b57',
        attribute: 'Displacement Pressure Score'
    },
    {
        layerId: 'svAdmin2Layer',
        label: 'Socioeconomic Vulnerability',
        color: '#2b83ba',
        attribute: 'composite_score'
    },
    {
        layerId: 'svAdmin3Layer',
        label: 'Tensions and Conflict Risk',
        color: '#7b3294',
        attribute: 'composite_score'
    }
];

/** All theme pillars shown in polygon click popups (resolution-filtered). */
const SV_THEME_SCORE_DEFINITIONS = [
    {
        layerId: 'svAdmin1Layer',
        label: 'Displacement Pressure',
        color: '#2e8b57'
    },
    {
        layerId: 'svAdmin2Layer',
        label: 'Socioeconomic Vulnerability',
        color: '#2b83ba'
    },
    {
        layerId: 'svAdmin3Layer',
        label: 'Tensions and Conflict Risk',
        color: '#7b3294'
    },
    {
        layerId: 'svAdmin4Layer',
        label: 'Service & Infrastructure Vulnerability',
        color: '#8b5cf6'
    },
    {
        layerId: 'svClimateLayer',
        label: 'Climate Risk',
        color: '#b2182b'
    },
    {
        layerId: 'svPoliticalLayer',
        label: 'Political Vulnerability',
        color: '#e66101'
    },
    {
        layerId: 'svGenderLayer',
        label: 'Gender Based Vulnerabilities',
        color: '#c51b7d'
    }
];

const ARABIC_NAME_FIELDS = [
    'adm3_name1',
    'adm2_name1',
    'adm1_name1'
];

const SV_ADMIN_RESOLUTION_BUTTON_SELECTOR = '.sv-admin-resolution-btn';
const DEFAULT_SV_ADMIN_RESOLUTION = 'district';
const SV_LAYER_IDS = [
    'svOverallTensionLayer',
    CUSTOM_OVERALL_LAYER_ID,
    'svAdmin1Layer',
    'svAdmin2Layer',
    'svAdmin3Layer',
    'svAdmin4Layer',
    'svClimateLayer',
    'svPoliticalLayer',
    'svGenderLayer'
];
const SV_OVERALL_LAYER_ID = 'svOverallTensionLayer';
const SV_COMPOSITE_LAYER_IDS = SV_LAYER_IDS.filter(
    id => id !== SV_OVERALL_LAYER_ID && id !== CUSTOM_OVERALL_LAYER_ID
);
/** Pillar layers that may be shown together with Overall Vulnerability. */
const SV_OVERALL_COMPATIBLE_LAYER_IDS = ['svAdmin1Layer', 'svAdmin2Layer', 'svAdmin4Layer'];
/** Pillar layers that cannot be shown while Overall Vulnerability is on. */
const SV_OVERALL_INCOMPATIBLE_LAYER_IDS = SV_COMPOSITE_LAYER_IDS.filter(
    id => !SV_OVERALL_COMPATIBLE_LAYER_IDS.includes(id)
);

function reconcileSVLayerSelection(layerIds) {
    const unique = [...new Set(layerIds)];
    if (isColorOnlyMode() && unique.length > 1) {
        return [unique[unique.length - 1]];
    }
    const hasOfficial = unique.includes(SV_OVERALL_LAYER_ID);
    const hasCustom = unique.includes(CUSTOM_OVERALL_LAYER_ID);
    if (hasOfficial || hasCustom) {
        const master = hasCustom && isCustomOverallActive() ? CUSTOM_OVERALL_LAYER_ID : SV_OVERALL_LAYER_ID;
        const compatible = unique.filter(id => SV_OVERALL_COMPATIBLE_LAYER_IDS.includes(id));
        return [master, ...compatible];
    }
    return unique.filter(id => SV_COMPOSITE_LAYER_IDS.includes(id));
}

/**
 * When color-only mode is enabled with multiple active layers, keep only the
 * most-recently selected one and fully remove the others from the map.
 */
function enforceColorOnlySingleLayer(map, layers, removeLegendEntry) {
    if (!isColorOnlyMode()) return;
    if (activeSVLayers.size <= 1) return;

    const keep = currentSVLayer || Array.from(activeSVLayers).at(-1);
    const toRemove = Array.from(activeSVLayers).filter(id => id !== keep);

    toRemove.filter(id => id !== DISPLACEMENT_LAYER_ID).forEach(layerId => {
        const config = layerConfig[layerId];
        const layer = layers.vector[layerId];
        if (layer) {
            if (config?.renderMode === 'proportional-circles') {
                restoreSVDisplacementCirclesFromColorOnly(map, layers, layerId);
                detachSVDisplacementZoom(map, layer);
            }
            if (config?.renderMode === 'stripe-pattern' || config?.renderMode === 'service-pattern') {
                detachSVPatternZoom(map, layer);
                const pc = svPatternCache.get(layerId);
                disposeSocioStripePatterns(pc);
                svPatternCache.delete(layerId);
            }
            if (config?.renderMode === 'service-symbol') {
                setSVServiceMarkersOnMap(map, layer, false);
                setSVServiceChoroplethOnMap(map, layer, false);
            }
            if (config?.renderMode === 'forest-fire-symbol') {
                setSVForestFireMarkersOnMap(map, layer, false);
                setSVServiceChoroplethOnMap(map, layer, false);
            }
            if (config?.renderMode === 'edge-fade-ring') {
                setSVEdgeFadeChoroplethOnMap(map, layer, false);
            }
            removeSVAuxiliaryLayers(map, layer);
            removeSubindicatorMapExtras(map, layer);
            clearPolygonSelection(layerId, layers);
            if (map.hasLayer(layer)) map.removeLayer(layer);
            removeLegendEntry(layerId);
            delete layers.vector[layerId];
        }
        activeSVLayers.delete(layerId);
        const toggle = document.getElementById(layerId);
        if (toggle?.checked) {
            toggle.checked = false;
        }
        if (window.currentInfoPanel) {
            window.currentInfoPanel.removeLayer(layerId);
        }
    });

    if (keep) {
        currentSVLayer = keep;
    }
}

/**
 * Activate one SV layer alone for Isolate / color-only viewing.
 * Turns the target checkbox on (loading the layer if needed) and turns others off.
 */
async function isolateSvLayer(layerId, map, layers, removeLegendEntry) {
    if (!layerId || !SV_LAYER_IDS.includes(layerId)) return;

    const target = document.getElementById(layerId);
    if (!target || target.disabled) return;

    // Turn off every other SV layer first so exclusivity stays clean.
    SV_LAYER_IDS.forEach(id => {
        if (id === layerId || id === DISPLACEMENT_LAYER_ID) return;
        const checkbox = document.getElementById(id);
        if (!checkbox?.checked) return;
        checkbox.checked = false;
        checkbox.dispatchEvent(new Event('change'));
    });

    currentSVLayer = layerId;
    if (!target.checked) {
        target.checked = true;
        target.dispatchEvent(new Event('change'));
        await waitUntil(() => activeSVLayers.has(layerId) && Boolean(layers.vector[layerId]), 15000);
    } else {
        applySVLayerExclusivity(layerId);
        enforceColorOnlySingleLayer(map, layers, removeLegendEntry);
    }
}

function waitUntil(predicate, timeoutMs = 5000) {
    return new Promise(resolve => {
        const start = Date.now();
        const tick = () => {
            if (predicate()) {
                resolve(true);
                return;
            }
            if (Date.now() - start >= timeoutMs) {
                resolve(false);
                return;
            }
            window.setTimeout(tick, 50);
        };
        tick();
    });
}

function uncheckSVLayerToggles(layerIds) {
    layerIds.forEach(id => {
        const checkbox = document.getElementById(id);
        if (!checkbox?.checked) return;
        checkbox.checked = false;
        checkbox.dispatchEvent(new Event('change'));
    });
}

const DISPLACEMENT_LAYER_ID = 'svAdmin1Layer';

function applySVLayerExclusivity(selectedLayerId) {
    if (selectedLayerId === DISPLACEMENT_LAYER_ID) return;
    if (isColorOnlyMode()) {
        const allOthers = SV_LAYER_IDS.filter(id => id !== selectedLayerId && id !== DISPLACEMENT_LAYER_ID);
        uncheckSVLayerToggles(allOthers);
        return;
    }
    const isMaster =
        selectedLayerId === SV_OVERALL_LAYER_ID || selectedLayerId === CUSTOM_OVERALL_LAYER_ID;
    if (isMaster) {
        uncheckSVLayerToggles(SV_OVERALL_INCOMPATIBLE_LAYER_IDS);
        if (selectedLayerId === SV_OVERALL_LAYER_ID) {
            uncheckSVLayerToggles([CUSTOM_OVERALL_LAYER_ID]);
        } else {
            uncheckSVLayerToggles([SV_OVERALL_LAYER_ID]);
        }
        return;
    }
    if (SV_OVERALL_INCOMPATIBLE_LAYER_IDS.includes(selectedLayerId)) {
        uncheckSVLayerToggles([SV_OVERALL_LAYER_ID, CUSTOM_OVERALL_LAYER_ID]);
    }
}
const SV_BASE_LAYER_CONFIG = {
    svOverallTensionLayer: {
        fixedColorRamp: 'whiteToDarkBlue3',
        legendName: 'Overall Vulnerability Index ',
        renderMode: 'choropleth',
        svAttribute: OVERALL_VULNERABILITY_SCORE_FIELD
    },
    svCustomOverallLayer: {
        fixedColorRamp: 'whiteToDarkBlue3',
        legendName: 'Custom Overall Index',
        renderMode: 'choropleth',
        svAttribute: CUSTOM_OVERALL_SCORE_FIELD
    },
    svAdmin1Layer: {
        fixedColorRamp: 'whiteToDarkGreen',
        legendName: 'Displacement Pressure',
        renderMode: 'proportional-circles',
        minRadius: 7,
        maxRadius: 22,
        markerColor: '#f59e0b',
        svAttribute: DISPLACEMENT_RATIO_FIELD
    },
    svAdmin2Layer: {
        fixedColorRamp: 'whiteToDarkBlue',
        legendName: 'Socioeconomic Vulnerability',
        renderMode: 'stripe-pattern',
        patternColor: '#2b83ba',
        svAttribute: 'composite_score'
    },
    svAdmin3Layer: {
        fixedColorRamp: 'whiteToDarkPurple3',
        legendName: 'Tensions and Conflict Risk',
        renderMode: 'choropleth',
        svAttribute: 'composite_score'
    },
    svAdmin4Layer: {
        fixedColorRamp: 'whiteToDarkPurple',
        legendName: 'Service & Infrastructure Vulnerability',
        renderMode: 'service-symbol',
        patternColor: '#8b5cf6',
        serviceSymbolColors: ['#22c55e', '#f59e0b', '#dc2626'],
        classIcons: [
            'assets/service-symbol-low.svg',
            'assets/service-symbol-medium.svg',
            'assets/service-symbol-high.svg'
        ],
        svAttribute: 'composite_score'
    },
    svClimateLayer: {
        fixedColorRamp: 'whiteToDarkRed',
        legendName: 'Climate Risk',
        renderMode: 'forest-fire-symbol',
        forestFireIcons: [
            'assets/forest-fire-low.svg',
            'assets/forest-fire-medium.svg',
            'assets/forest-fire-high.svg'
        ],
        svAttribute: 'composite_score'
    },
    svPoliticalLayer: {
        fixedColorRamp: 'whiteToDarkBlue3',
        legendName: 'Political Vulnerability',
        renderMode: 'edge-fade-ring',
        edgeFadeColors: ['#ffffff', '#93c5fd', '#1e3a8a'],
        svAttribute: 'composite_score'
    },
    svGenderLayer: {
        fixedColorRamp: 'whiteToDarkPink',
        legendName: 'Gender Based Vulnerabilities',
        renderMode: 'forest-fire-symbol',
        classIcons: [
            'assets/gender-symbol-low.svg',
            'assets/gender-symbol-medium.svg',
            'assets/gender-symbol-high.svg'
        ],
        svAttribute: 'composite_score'
    }
};

const SV_RESOLUTION_CONFIG = {
    district: {
        svOverallTensionLayer: {
            url: JUNE17_FILES.overall.district,
            available: true,
            svAttribute: OVERALL_VULNERABILITY_SCORE_FIELD
        },
        svCustomOverallLayer: {
            url: JUNE17_FILES.overall.district,
            available: true,
            svAttribute: CUSTOM_OVERALL_SCORE_FIELD
        },
        svAdmin1Layer: {
            url: JUNE17_FILES.theme1.district,
            available: true,
            svAttribute: DISPLACEMENT_RATIO_FIELD
        },
        svAdmin2Layer: {
            url: JUNE17_FILES.theme3.district,
            available: true,
            svAttribute: 'composite_score'
        },
        svAdmin3Layer: {
            url: JUNE17_FILES.theme2.district,
            available: true,
            svAttribute: 'composite_score'
        },
        svAdmin4Layer: {
            url: JUNE17_FILES.theme4.district,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: false
        },
        svClimateLayer: {
            url: JUNE17_FILES.theme6.district,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: false
        },
        svPoliticalLayer: {
            url: JUNE17_FILES.theme7.district,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: false
        },
        svGenderLayer: {
            url: JUNE17_FILES.theme8.district,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: false
        }
    },
    cadastre: {
        svOverallTensionLayer: {
            url: JUNE17_FILES.overall.cadastre,
            available: true,
            svAttribute: OVERALL_VULNERABILITY_SCORE_FIELD,
            thinBoundaries: true
        },
        svCustomOverallLayer: {
            url: JUNE17_FILES.overall.cadastre,
            available: true,
            svAttribute: CUSTOM_OVERALL_SCORE_FIELD,
            thinBoundaries: true
        },
        svAdmin1Layer: {
            url: JUNE17_FILES.theme1.cadastre,
            available: true,
            svAttribute: DISPLACEMENT_RATIO_FIELD,
            thinBoundaries: true
        },
        svAdmin2Layer: {
            url: JUNE17_FILES.theme3.cadastre,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: true
        },
        svAdmin3Layer: {
            url: JUNE17_FILES.theme2.cadastre,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: true
        },
        svAdmin4Layer: {
            url: JUNE17_FILES.theme4.cadastre,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: true,
            mlPredicted: true
        },
        svClimateLayer: {
            url: JUNE17_FILES.theme6.cadastre,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: true
        },
        svPoliticalLayer: {
            url: JUNE17_FILES.theme7.cadastre,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: true,
            mlPredicted: true
        },
        svGenderLayer: {
            url: JUNE17_FILES.theme8.cadastre,
            available: true,
            svAttribute: 'composite_score',
            thinBoundaries: true,
            mlPredicted: true
        }
    },
    governorate: {
        svOverallTensionLayer: {
            url: JUNE17_FILES.overall.governorate,
            available: true,
            svAttribute: OVERALL_VULNERABILITY_SCORE_FIELD
        },
        svCustomOverallLayer: {
            url: JUNE17_FILES.overall.governorate,
            available: true,
            svAttribute: CUSTOM_OVERALL_SCORE_FIELD
        },
        svAdmin1Layer: {
            url: JUNE17_FILES.theme1.governorate,
            available: true,
            svAttribute: DISPLACEMENT_RATIO_FIELD
        },
        svAdmin2Layer: {
            url: JUNE17_FILES.theme3.governorate,
            available: true,
            svAttribute: 'composite_score'
        },
        svAdmin3Layer: {
            url: JUNE17_FILES.theme2.governorate,
            available: true,
            svAttribute: 'composite_score'
        },
        svAdmin4Layer: {
            url: JUNE17_FILES.theme4.governorate,
            available: true,
            svAttribute: 'composite_score'
        },
        svClimateLayer: {
            url: JUNE17_FILES.theme6.governorate,
            available: true,
            svAttribute: 'composite_score'
        },
        svPoliticalLayer: {
            url: JUNE17_FILES.theme7.governorate,
            available: true,
            svAttribute: 'composite_score'
        },
        svGenderLayer: {
            url: JUNE17_FILES.theme8.governorate,
            available: true,
            svAttribute: 'composite_score'
        }
    }
};

const DISPLACEMENT_SCORE_FIELD = 'Displacement Pressure Score';

const DISPLACEMENT_ID_FIELDS = new Set([
    'ADM1_NAME',
    'ADM2_NAME',
    'ADM2_Name',
    'ADM3_NAME',
    'adm1_name',
    'adm2_name',
    'adm3_name',
    'adm3_pcode',
    'ACS_CODE',
    'CODE',
    'CODE_NEW',
    'rank'
]);

const DISPLACEMENT_SUBINDICATOR_OPTIONS_DISTRICT = [
    { value: DISPLACEMENT_RATIO_FIELD, label: 'Displacement Ratio' }
];

const DISPLACEMENT_SUBINDICATOR_OPTIONS_CADASTRE = [
    { value: 'Number of IDPs', label: 'Number of IDPs' },
    { value: 'Number of of Palestinians', label: 'Number of Palestinians' },
    {
        value: 'Number of registered Syrians',
        label: 'Number of registered Syrians'
    },
    {
        value: 'Ratio of IDPs, SYR, and palestinians per host residents, at cadastre level',
        label: 'Ratio of IDPs, Syrians, and Palestinians per host residents'
    }
];

const DISPLACEMENT_SUBINDICATOR_OPTIONS = DISPLACEMENT_SUBINDICATOR_OPTIONS_CADASTRE;

const POPULATION_SCORE_FIELD = 'All Populations';

const POP_SUBINDICATOR_OPTIONS = [
    { value: 'LEB', label: 'Lebanese (LEB)' },
    { value: 'PRL', label: 'Palestinians — Lebanon (PRL)' },
    { value: 'PRS', label: 'Palestinians — Syria (PRS)' },
    { value: 'SYR', label: 'Syrians (SYR)' }
];

const POP_RESOLUTION_CONFIG = {
    governorate: {
        url: 'data/ADM1_POP.geojson',
        thinBoundaries: false
    },
    district: {
        url: 'data/ADM2_POP.geojson',
        thinBoundaries: false
    },
    cadastre: {
        url: 'data/ADM3_POP.geojson',
        thinBoundaries: true
    }
};

const ECONOMIC_SCORE_FIELD = 'composite_score';

/** Property keys from CAD Theme 3- Socioeconomic Vulnerability__joined.geojson (cadastre). */
const ECONOMIC_SUBINDICATOR_OPTIONS_CADASTRE = [
    { value: 'Absolute Vulnerability', label: 'Poverty Level' },
    { value: 'Household Deprivation Score', label: 'Household Deprivation Score' },
    { value: 'Nighttime light radiance', label: 'Nighttime light radiance' }
];

/** Property keys from GOV/DIS Theme 3 socioeconomic layers (updated joined/spatial files). */
const ECONOMIC_SUBINDICATOR_OPTIONS_GOVERNORATE = [
    { value: 'Absolute Vulnerability', label: 'Poverty Level' },
    { value: 'Household Deprivation Score', label: 'Household Deprivation Score' },
    { value: 'Nighttime light radiance', label: 'Nighttime light radiance' }
];

const ECONOMIC_ID_FIELDS = new Set([
    'adm1_name',
    'adm1_name1',
    'adm2_name',
    'adm2_name1',
    'adm3_name',
    'adm3_name1',
    'adm3_pcode',
    'ADM1_NAME',
    'ADM2_NAME',
    'ADM2_Name',
    'ADM3_NAME',
    'Dist Name',
    'ACS_CODE',
    'CODE',
    'CODE_NEW',
    'rank'
]);

/** District / governorate tension: field keys from ADM2 and ADM1 GeoJSON layers. */
const PEACE_DISTRICT_SUBINDICATOR_OPTIONS = [
    {
        value: 'Inter-sectarian and inter-communal conflict incidents',
        label: 'Inter-sectarian and inter-communal conflict incidents'
    },
    {
        value: 'Number of violent incidents',
        label: 'Number of violent incidents'
    },
    {
        value: 'Number of crime incidents',
        label: 'Number of crime incidents'
    },
    {
        value: 'Number of fatalities in tension incidents',
        label: 'Number of fatalities in tension incidents'
    },
    {
        value: 'Fear of traveling within Lebanon safely',
        label: 'Fear of traveling within Lebanon safely'
    },
    {
        value: 'Feeling lack of safety during the night',
        label: 'Feeling lack of safety during the night'
    }
];

const PEACE_GOVERNORATE_SUBINDICATOR_OPTIONS = PEACE_DISTRICT_SUBINDICATOR_OPTIONS;

const PEACE_ID_FIELDS = new Set([
    'adm1_name',
    'adm1_name1',
    'adm2_name',
    'adm2_name1',
    'adm3_name',
    'adm3_name1',
    'adm3_pcode',
    'ADM1_NAME',
    'ADM2_NAME',
    'ADM3_NAME',
    'ADM3_INT',
    'ACS_CODE',
    'ACS Code',
    'CODE',
    'CODE_NEW',
    'rank'
]);

const SERVICE_SCORE_FIELD = 'composite_score';

/** Property keys from DIS/GOV Theme 4 Service and Infrastructure Vulnerability. */
const SERVICE_SUBINDICATOR_OPTIONS_DISTRICT = [
    { value: 'Service-related incidents', label: 'Service-related incidents' },
    { value: 'Perceptions on quality of services: Water', label: 'Perceptions on quality of services: Water' },
    { value: 'Perceptions on quality of services: Electricity', label: 'Perceptions on quality of services: Electricity' },
    { value: 'Perceptions on quality of services: Waste Removal', label: 'Perceptions on quality of services: Waste Removal' },
    { value: 'Worry about access to healthcare services', label: 'Worry about access to healthcare services' },
    { value: 'Worry about access to safe drinking water', label: 'Worry about access to safe drinking water' },
    { value: 'Water availability and accessibility', label: 'Water availability and accessibility' },
    { value: 'Services as a tension driver', label: 'Services as a tension driver' },
    { value: 'Solid waste pressure (displacement)', label: 'Solid waste pressure (kg)' },
    { value: 'Quality of education', label: 'Quality of education' },
    { value: 'Quality of healthcare services', label: 'Quality of healthcare services' },
    { value: 'Incidents around electricity', label: 'Incidents around electricity' },
    { value: 'Incidents around generator', label: 'Incidents around generator' },
    { value: 'Incidents around health', label: 'Incidents around health' },
    { value: 'Incidents around education', label: 'Incidents around education' },
    { value: 'Incidents around civil defence', label: 'Incidents around civil defence' }
];

const SERVICE_SUBINDICATOR_OPTIONS_GOVERNORATE = SERVICE_SUBINDICATOR_OPTIONS_DISTRICT;

/** Property keys from NEW_ADM3_CAD Theme 4 Service and Infrastructure Stress (cadastre). */
const SERVICE_SUBINDICATOR_OPTIONS_CADASTRE = [
    { value: 'Service-related tension incidents', label: 'Service-related incidents' },
    {
        value: 'Perceptions on quality of services (water, electricity, waste removal)',
        label: 'Perceptions on quality of services (water, electricity, waste removal)'
    },
    { value: 'Worry about access to healthcare services', label: 'Worry about access to healthcare services' },
    { value: 'Worry about access to safe drinking water', label: 'Worry about access to safe drinking water' },
    {
        value: 'Competition for services believed to be driving tensions',
        label: 'Services as a tension driver'
    },
    {
        value: 'Additional solid waste generation following displacement',
        label: 'Solid waste pressure (kg)'
    }
];

const SERVICE_ID_FIELDS = new Set([
    'adm1_name',
    'adm1_name1',
    'adm2_name',
    'adm2_name1',
    'adm3_name',
    'adm3_name1',
    'adm3_pcode',
    'ADM3_INT',
    'ADM2_NAME',
    'ADM3_NAME',
    'ACS_CODE',
    'ACS Code',
    'CODE',
    'CODE_NEW',
    'rank'
]);

function isSubindicatorMetadataKey(key) {
    if (!key || typeof key !== 'string') return true;
    if (key.startsWith('__') || key.startsWith('_pillar_') || key === CUSTOM_COMPOSITE_FIELD) return true;
    const lower = key.toLowerCase();
    if (/^adm\d+_/.test(lower)) return true;
    if (lower.includes('pcode') || lower.includes('_ref_')) return true;
    if (['acs_code', 'acs code', 'code', 'code_new', 'rank', 'adm3_int', 'dist name'].includes(lower)) {
        return true;
    }
    return false;
}

function isSubindicatorCandidateKey(key, compositeAttr, extraExclude = null) {
    if (isSubindicatorMetadataKey(key)) return false;
    if (key === compositeAttr) return false;
    if (extraExclude?.has(key)) return false;
    return true;
}

function featureHasIndicatorProperties(props) {
    if (!props || typeof props !== 'object') return false;
    return Object.keys(props).some(key => !isSubindicatorMetadataKey(key));
}

/** First feature with score/indicator fields (cadastre joins often leave admin-only rows at index 0). */
function getLayerSampleProperties(layerId) {
    const features = window.mapLayers?.vector?.[layerId]?.layerData?.raw?.features;
    if (!Array.isArray(features) || features.length === 0) return null;
    for (const feature of features) {
        const props = feature?.properties;
        if (featureHasIndicatorProperties(props)) return props;
    }
    return features[0]?.properties ?? null;
}

function buildSubindicatorOptionsFromProps(props, compositeAttr, idFields, labelFn = key => key) {
    if (!props) return [];
    return Object.keys(props)
        .filter(key => isSubindicatorCandidateKey(key, compositeAttr, idFields))
        .map(key => ({ value: key, label: labelFn(key) }));
}

const SV_SUBINDICATOR_LAYER_IDS = new Set([
    'svAdmin1Layer',
    'svAdmin2Layer',
    'svAdmin3Layer',
    'svAdmin4Layer',
    'svClimateLayer',
    'svPoliticalLayer',
    'svGenderLayer'
]);

const THEME_SUBINDICATOR_LAYER_IDS = ['svClimateLayer', 'svPoliticalLayer', 'svGenderLayer'];

function getSheetMatchedSubindicatorOptions(layerId) {
    const definitions = getIndicatorDefinitionsForLayer(layerId);
    if (!definitions.length) return [];
    const config = layerConfig[layerId];
    const compositeAttr = config?.svAttribute || 'composite_score';
    const props = getLayerSampleProperties(layerId);
    const fieldKeys = props
        ? Object.keys(props).filter(key => isSubindicatorCandidateKey(key, compositeAttr, PEACE_ID_FIELDS))
        : [];
    if (fieldKeys.length) {
        return subindicatorOptionsFromDefinitions(matchDefinitionsToFields(definitions, fieldKeys));
    }
    return definitions
        .filter(entry => entry?.indicator)
        .map(entry => ({ value: entry.indicator, label: entry.indicator }));
}

function getThemeSubindicatorFieldLabel(layerId, fieldKey) {
    const matched = getSheetMatchedSubindicatorOptions(layerId).find(o => o.value === fieldKey);
    if (matched?.label) return matched.label;
    const definitions = getIndicatorDefinitionsForLayer(layerId);
    const byName = definitions.find(entry => entry.indicator === fieldKey);
    return byName?.indicator || fieldKey;
}

function getThemeSubindicatorOptions(layerId) {
    const fromSheet = getSheetMatchedSubindicatorOptions(layerId);
    if (fromSheet.length) return fromSheet;

    const config = layerConfig[layerId];
    const compositeAttr = config?.svAttribute || 'composite_score';
    return buildSubindicatorOptionsFromProps(
        getLayerSampleProperties(layerId),
        compositeAttr,
        PEACE_ID_FIELDS,
        key => getThemeSubindicatorFieldLabel(layerId, key)
    );
}

function isActiveThemeLayer(layerId) {
    if (!THEME_SUBINDICATOR_LAYER_IDS.includes(layerId)) return false;
    const resolution = getActiveAdminResolution();
    const resolutionConfig = SV_RESOLUTION_CONFIG[resolution]?.[layerId];
    return Boolean(resolutionConfig?.available && resolutionConfig?.url);
}

function isActiveThemeDistrictLayer(layerId) {
    if (!THEME_SUBINDICATOR_LAYER_IDS.includes(layerId)) return false;
    if (getActiveAdminResolution() !== 'district') return false;
    return Boolean(SV_RESOLUTION_CONFIG.district?.[layerId]?.available);
}

function supportsThemeSubindicators(layerId) {
    if (!isActiveThemeLayer(layerId)) return false;
    return getThemeSubindicatorOptions(layerId).length > 0;
}

function getThemeSubindicatorLegendTitle(layerId, attributeKey, config) {
    const compositeAttr = config?.svAttribute || 'composite_score';
    if (attributeKey === compositeAttr) {
        return config?.legendName || getLayerDisplayName(layerId, config);
    }
    const opt = getThemeSubindicatorOptions(layerId).find(o => o.value === attributeKey);
    return opt ? opt.label : config?.legendName || getLayerDisplayName(layerId, config);
}

function populateThemeSubindicatorPanels() {
    THEME_SUBINDICATOR_LAYER_IDS.forEach(layerId => renderSVSubindicatorPanel(layerId));
}

function refreshSVSubindicatorPanelAfterLoad(layerId) {
    if (!SV_SUBINDICATOR_LAYER_IDS.has(layerId)) return;
    renderSVSubindicatorPanel(layerId);
    if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
        window.syncSVSubindicatorPanelsVisibility();
    }
}

function getPeaceFieldLabel(fieldKey) {
    const opt = PEACE_DISTRICT_SUBINDICATOR_OPTIONS.find(o => o.value === fieldKey);
    return opt ? opt.label : fieldKey;
}

function getPeaceSubindicatorOptions(resolution = getActiveAdminResolution()) {
    const config = layerConfig.svAdmin3Layer;
    const compositeAttr = config?.svAttribute || 'composite_score';
    const fromLayer = buildSubindicatorOptionsFromProps(
        getLayerSampleProperties('svAdmin3Layer'),
        compositeAttr,
        PEACE_ID_FIELDS,
        key => getPeaceFieldLabel(key)
    );
    if (fromLayer.length) return fromLayer;
    if (resolution === 'governorate') {
        return PEACE_GOVERNORATE_SUBINDICATOR_OPTIONS;
    }
    return PEACE_DISTRICT_SUBINDICATOR_OPTIONS;
}

function getActiveAdminResolution() {
    return document.querySelector('.sv-admin-resolution-btn.active')?.dataset?.resolution || DEFAULT_SV_ADMIN_RESOLUTION;
}

registerSVSubindicatorPanel('svAdmin3Layer', {
    wrapId: 'svPeaceSubindicatorsWrap',
    getOptions: () => getPeaceSubindicatorOptions(),
    getDefaultValues: () => [],
    resolveLabelForValue: value => getPeaceFieldLabel(value)
});
registerSVSubindicatorPanel('svAdmin1Layer', {
    wrapId: 'svDisplacementSubindicatorsWrap',
    getOptions: () => getDisplacementSubindicatorOptions(),
    getDefaultValues: () => [],
    resolveLabelForValue: value => getDisplacementFieldLabel(value)
});
registerSVSubindicatorPanel('svAdmin2Layer', {
    wrapId: 'svEconomicSubindicatorsWrap',
    getOptions: () => getEconomicSubindicatorOptions(),
    getDefaultValues: () => [],
    resolveLabelForValue: value => getEconomicFieldLabel(value)
});
registerSVSubindicatorPanel('svAdmin4Layer', {
    wrapId: 'svServiceSubindicatorsWrap',
    getOptions: () => getServiceSubindicatorOptions(),
    getDefaultValues: () => [],
    resolveLabelForValue: value => getServiceFieldLabel(value)
});
registerSVSubindicatorPanel('svClimateLayer', {
    wrapId: 'svClimateSubindicatorsWrap',
    getOptions: () => getThemeSubindicatorOptions('svClimateLayer'),
    getDefaultValues: () => [],
    resolveLabelForValue: value =>
        getThemeSubindicatorLegendTitle('svClimateLayer', value, layerConfig.svClimateLayer)
});
registerSVSubindicatorPanel('svPoliticalLayer', {
    wrapId: 'svPoliticalSubindicatorsWrap',
    getOptions: () => getThemeSubindicatorOptions('svPoliticalLayer'),
    getDefaultValues: () => [],
    resolveLabelForValue: value =>
        getThemeSubindicatorLegendTitle('svPoliticalLayer', value, layerConfig.svPoliticalLayer)
});
registerSVSubindicatorPanel('svGenderLayer', {
    wrapId: 'svGenderSubindicatorsWrap',
    getOptions: () => getThemeSubindicatorOptions('svGenderLayer'),
    getDefaultValues: () => [],
    resolveLabelForValue: value =>
        getThemeSubindicatorLegendTitle('svGenderLayer', value, layerConfig.svGenderLayer)
});
registerSVSubindicatorPanel('populationLayer', {
    wrapId: 'svPopulationSubindicatorsWrap',
    getOptions: () => POP_SUBINDICATOR_OPTIONS,
    getDefaultValues: () => []
});

const SUBINDICATOR_OVERLAY_OUTLINE = ['#7c3aed', '#0891b2', '#ca8a04', '#be185d'];
const DISPLACEMENT_EXTRA_COLORS = ['#6366f1', '#0d9488', '#d97706', '#be185d'];

function supportsPeaceSubindicators(config, resolution = getActiveAdminResolution()) {
    return Boolean(
        config?.thinBoundaries || resolution === 'district' || resolution === 'governorate'
    );
}

function getEconomicFieldLabel(fieldKey) {
    const labels = {
        'Unemployment Rate': 'Unemployment rate',
        'Unemployment rate': 'Unemployment rate',
        'Unemployment rate_max_mean': 'Unemployment rate',
        'Nightlight Intensity': 'Nightlight intensity',
        'Nighttime light radiance': 'Nighttime light radiance',
        '332 Vulnerability Map': '332 vulnerability map',
        Coping: 'Coping',
        'Negative coping tendency': 'Negative coping tendency',
        'Negative Coping Tendency': 'Negative coping tendency',
        'Population dependency ratio': 'Population dependency ratio',
        'Food insecurity level (IPC)': 'Food insecurity level (IPC)',
        HDS: 'HDS',
        'Household Deprivation Score': 'Household Deprivation Score',
        'Absolute Vulnerability': 'Poverty Level',
        'Poverty Level (Relative Vulnerability - AMAAN)':
            'Poverty Level',
        'Poverty Level (Internal Vulnerability - AMAAN)':
            'Poverty Level',
        composite_score: 'Composite score'
    };
    return labels[fieldKey] || fieldKey;
}

function getEconomicSubindicatorOptions(resolution = getActiveAdminResolution()) {
    const config = layerConfig.svAdmin2Layer;
    const compositeAttr = config?.svAttribute || ECONOMIC_SCORE_FIELD;
    const fromLayer = buildSubindicatorOptionsFromProps(
        getLayerSampleProperties('svAdmin2Layer'),
        compositeAttr,
        ECONOMIC_ID_FIELDS,
        key => getEconomicFieldLabel(key)
    );
    if (fromLayer.length) return fromLayer;
    if (resolution === 'governorate') {
        return ECONOMIC_SUBINDICATOR_OPTIONS_GOVERNORATE;
    }
    if (resolution === 'cadastre') {
        return ECONOMIC_SUBINDICATOR_OPTIONS_CADASTRE;
    }
    return [];
}

function getServiceFieldLabel(fieldKey) {
    const cadastreOpt = SERVICE_SUBINDICATOR_OPTIONS_CADASTRE.find(o => o.value === fieldKey);
    if (cadastreOpt) return cadastreOpt.label;
    const districtOpt = SERVICE_SUBINDICATOR_OPTIONS_DISTRICT.find(o => o.value === fieldKey);
    if (districtOpt) return districtOpt.label;
    const legacyLabels = {
        'Perceptions on quality of services: Water': 'Perceptions on quality of services: Water',
        'Perceptions on quality of services: Electricity': 'Perceptions on quality of services: Electricity',
        'Perceptions on quality of services: Waste Removal': 'Perceptions on quality of services: Waste Removal',
        'Perceptions on quality of services: water': 'Perceptions on quality of services: Water',
        'Perceptions on quality of services: electricity': 'Perceptions on quality of services: Electricity',
        'Perceptions on quality of services: waste removal': 'Perceptions on quality of services: Waste Removal',
        'Service-related incidents': 'Service-related incidents',
        'Services as a tension driver': 'Services as a tension driver',
        'Solid waste pressure (displacement)': 'Solid waste pressure (kg)',
        'Incidents around civil defence': 'Incidents around civil defence',
        'Incidents around education': 'Incidents around education',
        'Incidents around electricity': 'Incidents around electricity',
        'Incidents around generator': 'Incidents around generator',
        'Incidents around health': 'Incidents around health',
        'Quality of education': 'Quality of education',
        'Quality of healthcare services': 'Quality of healthcare services'
    };
    return legacyLabels[fieldKey] || fieldKey;
}

function supportsServiceSubindicators(resolution = getActiveAdminResolution()) {
    return resolution === 'district' || resolution === 'governorate' || resolution === 'cadastre';
}

function orderServiceOptionsByKnownFields(fromLayer, preferred) {
    const byValue = new Map(fromLayer.map(opt => [opt.value, opt]));
    const ordered = [];
    const seen = new Set();
    for (const pref of preferred) {
        const opt = byValue.get(pref.value);
        if (!opt || seen.has(opt.value)) continue;
        seen.add(opt.value);
        ordered.push({ value: opt.value, label: pref.label || opt.label });
    }
    for (const opt of fromLayer) {
        if (seen.has(opt.value)) continue;
        ordered.push(opt);
    }
    return ordered;
}

function getServiceSubindicatorOptions(resolution = getActiveAdminResolution()) {
    if (!supportsServiceSubindicators(resolution)) return [];
    const config = layerConfig.svAdmin4Layer;
    const compositeAttr = config?.svAttribute || SERVICE_SCORE_FIELD;
    const preferred =
        resolution === 'governorate'
            ? SERVICE_SUBINDICATOR_OPTIONS_GOVERNORATE
            : SERVICE_SUBINDICATOR_OPTIONS_DISTRICT;
    const fromLayer = buildSubindicatorOptionsFromProps(
        getLayerSampleProperties('svAdmin4Layer'),
        compositeAttr,
        SERVICE_ID_FIELDS,
        key => getServiceFieldLabel(key)
    );
    if (!fromLayer.length) return [];
    return orderServiceOptionsByKnownFields(fromLayer, preferred);
}

function populateEconomicSubindicatorSelect(resolution = getActiveAdminResolution()) {
    renderSVSubindicatorPanel('svAdmin2Layer');
}

function getEffectiveEconomicAttribute(config) {
    if (usesCustomComposite('svAdmin2Layer')) {
        return CUSTOM_COMPOSITE_FIELD;
    }
    return getPrimarySubindicator('svAdmin2Layer') || config?.svAttribute || ECONOMIC_SCORE_FIELD;
}

function getEconomicSubindicatorLegendTitle(attributeKey, config) {
    if (attributeKey === CUSTOM_COMPOSITE_FIELD) {
        return `${config?.legendName || 'Socioeconomic Vulnerability'} (experimental weighted)`;
    }
    const opt = getEconomicSubindicatorOptions().find(o => o.value === attributeKey);
    return opt ? opt.label : config?.legendName || 'Socioeconomic Vulnerability';
}

function populateServiceSubindicatorSelect(resolution = getActiveAdminResolution()) {
    renderSVSubindicatorPanel('svAdmin4Layer');
}

function getEffectiveServiceAttribute(config) {
    if (usesCustomComposite('svAdmin4Layer')) {
        return CUSTOM_COMPOSITE_FIELD;
    }
    return getPrimarySubindicator('svAdmin4Layer') || config?.svAttribute || SERVICE_SCORE_FIELD;
}

function getServiceSubindicatorLegendTitle(attributeKey, config) {
    if (attributeKey === CUSTOM_COMPOSITE_FIELD) {
        return `${config?.legendName || 'Service & Infrastructure Vulnerability'} (experimental weighted)`;
    }
    const opt = getServiceSubindicatorOptions().find(o => o.value === attributeKey);
    return opt ? opt.label : config?.legendName || 'Service & Infrastructure Vulnerability';
}

function getDisplacementFieldLabel(fieldKey) {
    const labels = {
        [DISPLACEMENT_RATIO_FIELD]: 'Displacement Ratio',
        [DISPLACEMENT_SCORE_FIELD]: 'Displacement Pressure Score',
        'Number of IDPs': 'Number of IDPs',
        'Number of of Palestinians': 'Number of Palestinians',
        'Number of registered Syrians': 'Number of registered Syrians',
        'Ratio of IDPs, SYR, and palestinians per host residents, at cadastre level':
            'Ratio of IDPs, Syrians, and Palestinians per host residents',
        composite_score: 'Composite score'
    };
    return labels[fieldKey] || fieldKey;
}

function getDisplacementSubindicatorOptions(resolution = getActiveAdminResolution()) {
    return [];
}

function populateDisplacementSubindicatorSelect() {
    renderSVSubindicatorPanel('svAdmin1Layer');
}

function getEffectiveDisplacementCircleAttribute(config) {
    return config?.svAttribute || DISPLACEMENT_RATIO_FIELD;
}

function resolveDisplacementPropertyKey(props, attr) {
    if (!props) return attr;
    const compositeAttr = layerConfig.svAdmin1Layer?.svAttribute || DISPLACEMENT_SCORE_FIELD;
    if (attr === DISPLACEMENT_SCORE_FIELD || attr === compositeAttr) {
        const fallbacks = [compositeAttr, DISPLACEMENT_RATIO_FIELD, DISPLACEMENT_SCORE_FIELD, 'composite_score'];
        for (const key of fallbacks) {
            if (key && props[key] !== undefined && props[key] !== null && props[key] !== '') {
                return key;
            }
        }
    }
    return attr;
}

function resolveDisplacementPropertyValue(props, attr) {
    const key = resolveDisplacementPropertyKey(props, attr);
    return Number(props?.[key]);
}

function getDisplacementSubindicatorLegendTitle(attributeKey, config) {
    const opt = getDisplacementSubindicatorOptions().find(o => o.value === attributeKey);
    return opt ? opt.label : config?.legendName || 'Displacement Pressure';
}

function recomputeSVDisplacementCircleMeta(layer, attr, minRadius = 4, maxRadius = 16) {
    const markerSub = layer?._svDisplacementMarkerLayer;
    if (!markerSub) return;

    const values = [];
    markerSub.eachLayer(marker => {
        const props = marker.feature?.properties;
        if (!props || isAcsCodeNoData(props)) return;
        const value = resolveDisplacementPropertyValue(props, attr);
        if (Number.isFinite(value)) values.push(value);
    });

    const minValue = values.length ? Math.min(...values) : 0;
    const maxValue = values.length ? Math.max(...values) : 1;
    layer._svCircleMeta = {
        ...(layer._svCircleMeta || {}),
        minValue,
        maxValue,
        minRadius,
        maxRadius,
        svAttribute: attr
    };
}

function getPopulationSubindicatorOptions() {
    return POP_SUBINDICATOR_OPTIONS;
}

function getPopulationChoroplethLegendTitle(attributeKey, config) {
    if (attributeKey === POPULATION_SCORE_FIELD) {
        return config?.legendName || 'Population';
    }
    const opt = POP_SUBINDICATOR_OPTIONS.find(o => o.value === attributeKey);
    return opt ? opt.label : config?.legendName || 'Population';
}

function getEffectiveChoroplethAttribute(layerId, config) {
    if (layerId === CUSTOM_OVERALL_LAYER_ID) {
        return CUSTOM_OVERALL_SCORE_FIELD;
    }
    if (usesCustomComposite(layerId)) {
        return CUSTOM_COMPOSITE_FIELD;
    }
    if (layerId === 'svAdmin3Layer' && supportsPeaceSubindicators(config)) {
        return getPrimarySubindicator(layerId) || config?.svAttribute;
    }
    if (THEME_SUBINDICATOR_LAYER_IDS.includes(layerId) && isActiveThemeLayer(layerId)) {
        return getPrimarySubindicator(layerId) || config?.svAttribute;
    }
    if (layerId === 'populationLayer') {
        return getPrimarySubindicator(layerId) || config?.svAttribute || POPULATION_SCORE_FIELD;
    }
    if (layerId === 'svAdmin2Layer') {
        return getEffectiveEconomicAttribute(config);
    }
    return config?.svAttribute;
}

function buildSubindicatorLegendNote(layerId, labelForValue) {
    const selected = getSelectedSubindicators(layerId);
    if (selected.length <= 1) return '';
    const extras = selected
        .slice(1)
        .map(value => labelForValue(value))
        .filter(Boolean);
    if (!extras.length) return '';
    return `Overlays: ${extras.join(' · ')}`;
}

function removeSubindicatorMapExtras(map, layer) {
    if (!layer) return;
    (layer._svSubindicatorOverlays || []).forEach(overlay => {
        if (map?.hasLayer(overlay)) map.removeLayer(overlay);
    });
    layer._svSubindicatorOverlays = [];
    (layer._svDisplacementExtraGroups || []).forEach(group => {
        if (map?.hasLayer(group)) map.removeLayer(group);
    });
    layer._svDisplacementExtraGroups = [];
}

function syncChoroplethSubindicatorOverlays(map, layerId, layers, config) {
    const layer = layers.vector[layerId];
    if (!map || !layer?.layerData?.raw) return;

    const extras = getSelectedSubindicators(layerId).slice(1);
    (layer._svSubindicatorOverlays || []).forEach(overlay => {
        if (map.hasLayer(overlay)) map.removeLayer(overlay);
    });
    layer._svSubindicatorOverlays = [];
    if (!extras.length) return;

    const opacitySlider = document.getElementById('svOpacity');
    const baseOpacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
    const overlayOpacity = Math.min(0.5, baseOpacity * 0.7);
    const fixedRamp = getColorRamp(config.fixedColorRamp);
    if (!fixedRamp) return;

    extras.forEach((attr, idx) => {
        const overlay = L.geoJSON(layer.layerData.raw, {
            ...(usesCadastrePolygonRendering(config)
                ? getCadastrePolygonGeoJsonOptions({ interactive: false, useCanvas: true })
                : {}),
            interactive: false,
            style: { weight: 0, opacity: 0, fillOpacity: 0 }
        });
        overlay.layerData = {
            raw: layer.layerData.raw,
            selectedProperty: attr,
            colorRamp: fixedRamp
        };
        updateVectorLayerStyle(overlay, attr, fixedRamp, overlayOpacity, null, { skipTooltips: true });
        const outlineColor = SUBINDICATOR_OVERLAY_OUTLINE[idx % SUBINDICATOR_OVERLAY_OUTLINE.length];
        overlay.eachLayer(featureLayer => {
            if (typeof featureLayer.setStyle !== 'function') return;
            const style = featureLayer.options || {};
            featureLayer.setStyle({
                ...style,
                weight: 0.5,
                color: outlineColor,
                opacity: 0.85
            });
        });
        overlay.addTo(map);
        layer._svSubindicatorOverlays.push(overlay);
    });
    keepRoadLayerOnTop(layers);
}

function syncDisplacementSubindicatorExtras(map, layerId, layers, config) {
    const layer = layers.vector[layerId];
    if (!map || !layer?._svDisplacementMarkerLayer) return;

    const extras = getSelectedSubindicators(layerId).slice(1);
    (layer._svDisplacementExtraGroups || []).forEach(group => {
        if (map.hasLayer(group)) map.removeLayer(group);
    });
    layer._svDisplacementExtraGroups = [];
    if (!extras.length) return;

    const scale = getSVDisplacementRadiusScale(map);
    applyDisplacementCircleRadiusBounds(config);
    const minR = (config.minRadius || layer._svCircleMeta?.minRadius || 7) * scale * 0.65;
    const maxR = (config.maxRadius || layer._svCircleMeta?.maxRadius || 22) * scale * 0.65;
    const fillOpacity = getSVDisplacementCircleFillOpacity(map) * 0.55;

    extras.forEach((attr, idx) => {
        const values = [];
        layer._svDisplacementMarkerLayer.eachLayer(marker => {
            const props = marker.feature?.properties;
            if (!props || isAcsCodeNoData(props)) return;
            const value = resolveDisplacementPropertyValue(props, attr);
            if (Number.isFinite(value)) values.push(value);
        });
        const minValue = values.length ? Math.min(...values) : 0;
        const maxValue = values.length ? Math.max(...values) : 1;
        const fillColor = DISPLACEMENT_EXTRA_COLORS[idx % DISPLACEMENT_EXTRA_COLORS.length];
        const group = L.layerGroup();

        layer._svDisplacementMarkerLayer.eachLayer(marker => {
            const props = marker.feature?.properties;
            if (!props || isAcsCodeNoData(props)) return;
            const value = resolveDisplacementPropertyValue(props, attr);
            if (!Number.isFinite(value)) return;
            const t = maxValue > minValue ? (value - minValue) / (maxValue - minValue) : 0;
            const radius = minR + t * (maxR - minR);
            group.addLayer(
                L.circleMarker(marker.getLatLng(), {
                    radius,
                    fillColor,
                    fillOpacity,
                    color: fillColor,
                    weight: 1.5,
                    opacity: 0.9,
                    interactive: false
                })
            );
        });
        group.addTo(map);
        layer._svDisplacementExtraGroups.push(group);
    });
}

function getEffectiveStripeAttribute(layerId, config) {
    if (layerId === 'svAdmin2Layer' && config?.renderMode === 'stripe-pattern') {
        return getEffectiveEconomicAttribute(config);
    }
    return config?.svAttribute;
}

function getPeaceCadastreChoroplethLegendTitle(layerId, attributeKey, config) {
    if (layerId !== 'svAdmin3Layer') {
        return config?.legendName || 'Layer';
    }
    const resolution = getActiveAdminResolution();
    if (!supportsPeaceSubindicators(config, resolution)) {
        return config?.legendName || 'Layer';
    }
    const opt = getPeaceSubindicatorOptions(resolution).find(o => o.value === attributeKey);
    return opt ? opt.label : config.legendName || 'Tensions and Conflict Risk';
}

function getChoroplethLegendScaleOptions(layerId) {
    if (isColorOnlyMode()) {
        return { scaleDirection: 'white-to-red' };
    }
    if (layerId === 'svAdmin3Layer') {
        return { scaleDirection: 'yellow-orange-red' };
    }
    if (layerId === 'svClimateLayer') {
        return { scaleDirection: 'white-to-red' };
    }
    if (layerId === 'svPoliticalLayer') {
        return { scaleDirection: 'white-to-dark-blue' };
    }
    if (layerId === 'svGenderLayer') {
        return { scaleDirection: 'white-to-pink' };
    }
    return {};
}

function pushSVChoroplethLegendEntry(layerId, chAttr, config, layerName, colorScheme, description, labels, addLegendEntry) {
    if (!addLegendEntry) return;
    addLegendEntry(layerId, {
        layerName: getChoroplethLegendTitle(layerId, chAttr, config) || config?.legendName || layerName,
        colorScheme,
        description,
        labels: getChoroplethLegendLabels(layerId, labels),
        ...getChoroplethLegendScaleOptions(layerId)
    });
}

function getChoroplethLegendTitle(layerId, attributeKey, config) {
    if (attributeKey === CUSTOM_COMPOSITE_FIELD) {
        return `${config?.legendName || getLayerDisplayName(layerId, config)} (experimental weighted)`;
    }
    if (layerId === 'svAdmin1Layer') {
        return getDisplacementSubindicatorLegendTitle(attributeKey, config);
    }
    if (layerId === 'svAdmin3Layer') {
        return getPeaceCadastreChoroplethLegendTitle(layerId, attributeKey, config);
    }
    if (THEME_SUBINDICATOR_LAYER_IDS.includes(layerId)) {
        return getThemeSubindicatorLegendTitle(layerId, attributeKey, config);
    }
    if (layerId === 'populationLayer') {
        return getPopulationChoroplethLegendTitle(attributeKey, config);
    }
    return config?.legendName || 'Layer';
}

const OVERALL_VULNERABILITY_LEGEND_LABELS = ['Low', 'Medium', 'High'];
const THREE_CLASS_LEGEND_LABELS = ['Low', 'Medium', 'High'];
const FIVE_CLASS_LEGEND_LABELS = ['Very Low', 'Low', 'Medium', 'High', 'Very High'];

function countScoreClassLabels(labels) {
    const noData = ACS_CODE_NO_DATA_LEGEND_LABEL.toLowerCase();
    return (labels || []).filter(
        label => String(label || '').trim().toLowerCase() !== noData
    ).length;
}

function getQualitativeClassLabels(classCount) {
    if (classCount <= 3) return THREE_CLASS_LEGEND_LABELS;
    if (classCount === 4) return ['Low', 'Medium-Low', 'Medium-High', 'High'];
    return FIVE_CLASS_LEGEND_LABELS.slice(0, classCount);
}

function combineQualitativeAndRangeLabels(qualitativeLabels, rangeLabels) {
    const noDataLabel = ACS_CODE_NO_DATA_LEGEND_LABEL;
    const combined = qualitativeLabels.map((term, index) => {
        const range = String(rangeLabels[index] || '').trim();
        if (!range || range.toLowerCase() === noDataLabel.toLowerCase()) {
            return term;
        }
        return `${term} (${range})`;
    });
    const hasNoData = (rangeLabels || []).some(
        label => String(label || '').trim().toLowerCase() === noDataLabel.toLowerCase()
    );
    if (hasNoData && rangeLabels.length > qualitativeLabels.length) {
        combined.push(noDataLabel);
    }
    return combined;
}

function getScoreLayerQualitativeLabels(rangeLabels) {
    const classCount = countScoreClassLabels(rangeLabels);
    if (isColorOnlyMode()) {
        return getQualitativeClassLabels(classCount || 5);
    }
    if (classCount > 0 && classCount !== OVERALL_VULNERABILITY_LEGEND_LABELS.length) {
        return getQualitativeClassLabels(classCount);
    }
    return OVERALL_VULNERABILITY_LEGEND_LABELS;
}

function getChoroplethLegendLabels(layerId, labels) {
    if (
        layerId === 'svAdmin1Layer' ||
        layerId === 'svAdmin3Layer' ||
        layerId === 'svOverallTensionLayer' ||
        layerId === CUSTOM_OVERALL_LAYER_ID
    ) {
        return combineQualitativeAndRangeLabels(getScoreLayerQualitativeLabels(labels), labels);
    }
    if (layerId === 'svGenderLayer' || THEME_SUBINDICATOR_LAYER_IDS.includes(layerId)) {
        return combineQualitativeAndRangeLabels(
            getQualitativeClassLabels(countScoreClassLabels(labels)),
            labels
        );
    }
    return labels;
}

function buildOverallVulnerabilityLegendEntry(config, colorScheme, rawGeoJson, opacity = 1, rangeLabels = null) {
    // Color-only mode paints the shared red ramp; keep the legend on that same
    // ramp. Default mode uses the fixed 3-class blue overall ramp.
    const colorOnly = isColorOnlyMode();
    const ramp = getColorRamp(
        colorOnly
            ? SV_SANDBOX_SINGLE_COLOR_RAMP_ID
            : config?.fixedColorRamp || 'whiteToDarkBlue3'
    );
    const baseColors =
        Array.isArray(ramp?.colors) && ramp.colors.length
            ? ramp.colors
            : Array.isArray(colorScheme)
              ? colorScheme
              : [];
    const scheme = legendColorsForMapOpacity(baseColors, opacity);
    const qualitative = getScoreLayerQualitativeLabels(rangeLabels);
    const labels = Array.isArray(rangeLabels) && rangeLabels.length
        ? combineQualitativeAndRangeLabels(qualitative, rangeLabels)
        : [...qualitative];
    if (
        layerHasAcsCodeNoData(rawGeoJson) &&
        !labels.some(label => String(label || '').trim().toLowerCase() === ACS_CODE_NO_DATA_LEGEND_LABEL.toLowerCase())
    ) {
        scheme.push(legendColorsForMapOpacity([ACS_CODE_NO_DATA_COLOR], opacity)[0]);
        labels.push(ACS_CODE_NO_DATA_LEGEND_LABEL);
    } else if (
        labels.some(label => String(label || '').trim().toLowerCase() === ACS_CODE_NO_DATA_LEGEND_LABEL.toLowerCase()) &&
        scheme.length < labels.length
    ) {
        scheme.push(legendColorsForMapOpacity([ACS_CODE_NO_DATA_COLOR], opacity)[0]);
    }
    return {
        layerName: (config?.legendName || 'Overall Vulnerability Index').trim(),
        colorScheme: scheme,
        description: '',
        labels,
        scaleDirection: colorOnly ? 'white-to-red' : 'white-to-dark-blue'
    };
}

function pushOverallVulnerabilityLegend(layerId, config, colorScheme, addLegendEntry, rawGeoJson, opacity = 1, rangeLabels = null) {
    if (!addLegendEntry || layerId !== 'svOverallTensionLayer') {
        return;
    }
    addLegendEntry(
        layerId,
        buildOverallVulnerabilityLegendEntry(config, colorScheme, rawGeoJson, opacity, rangeLabels)
    );
}

function refreshSVPeaceCadastreChoropleth(map, layers, addLegendEntry, options = {}) {
    const layerId = 'svAdmin3Layer';
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    if (!config || !layer || !activeSVLayers.has(layerId)) return;
    if (config.renderMode) return;
    const resolution = getActiveAdminResolution();
    if (!supportsPeaceSubindicators(config, resolution)) return;

    const attr = getEffectiveChoroplethAttribute(layerId, config);
    const opacitySlider = document.getElementById('svOpacity');
    const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
    const fixedRamp = options.singleColorMode
        ? getColorRamp(SV_SANDBOX_SINGLE_COLOR_RAMP_ID)
        : getColorRamp(config.fixedColorRamp);
    if (!fixedRamp) return;

    const legendTitle = getPeaceCadastreChoroplethLegendTitle(layerId, attr, config);
    const overlayNote = buildSubindicatorLegendNote(layerId, value =>
        getPeaceCadastreChoroplethLegendTitle(layerId, value, config)
    );
    const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
        addLegendEntry(layerId, {
            layerName: legendTitle,
            colorScheme,
            description: [description, overlayNote].filter(Boolean).join(' '),
            labels: getChoroplethLegendLabels(layerId, labels),
            scaleDirection: options.singleColorMode ? 'white-to-red' : 'yellow-orange-red'
        });
    };
    updateVectorLayerStyle(layer, attr, fixedRamp, opacity, updateLegendForLayer, getSVFillStyleOptions(config));
    applySVPolygonOutlineStyle(layer, config, { hide: Boolean(options.singleColorMode), map });
    updateSVHoverTooltips(layer, layerId, config);
    reapplySelectedPolygonHighlight(layerId);
    syncChoroplethSubindicatorOverlays(map, layerId, layers, config);
}

function refreshPopulationChoropleth(map, layers, addLegendEntry) {
    const layerId = 'populationLayer';
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    const toggle = document.getElementById(layerId);
    if (!config || !layer || !toggle?.checked) return;

    const attr = getEffectiveChoroplethAttribute(layerId, config);
    const opacitySlider = document.getElementById('svOpacity');
    const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.65;
    const fixedRamp = getColorRamp(config.fixedColorRamp);
    if (!fixedRamp) return;

    const legendTitle = getPopulationChoroplethLegendTitle(attr, config);
    const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
        addLegendEntry(layerId, {
            layerName: legendTitle,
            colorScheme,
            description,
            labels
        });
    };
    updateVectorLayerStyle(layer, attr, fixedRamp, opacity, updateLegendForLayer, getSVFillStyleOptions(config));
    applySVPolygonOutlineStyle(layer, config, { map });
    updateSVHoverTooltips(layer, layerId, config);
    reapplySelectedPolygonHighlight(layerId);
}

function refreshSVThemeSubindicatorChoropleth(layerId, map, layers, addLegendEntry, options = {}) {
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    if (!config || !layer || !activeSVLayers.has(layerId)) return;
    if (config.renderMode) return;
    if (!isActiveThemeLayer(layerId)) return;

    const attr = getEffectiveChoroplethAttribute(layerId, config);
    const opacitySlider = document.getElementById('svOpacity');
    const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
    const fixedRamp = options.singleColorMode
        ? getColorRamp(SV_SANDBOX_SINGLE_COLOR_RAMP_ID)
        : getColorRamp(config.fixedColorRamp);
    if (!fixedRamp) return;

    const overlayNote = buildSubindicatorLegendNote(layerId, value =>
        getThemeSubindicatorLegendTitle(layerId, value, config)
    );
    const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
        pushSVChoroplethLegendEntry(
            layerId,
            attr,
            config,
            layerName,
            colorScheme,
            [description, overlayNote].filter(Boolean).join(' '),
            labels,
            addLegendEntry
        );
    };
    updateVectorLayerStyle(layer, attr, fixedRamp, opacity, updateLegendForLayer, getSVFillStyleOptions(config));
    applySVPolygonOutlineStyle(layer, config, { hide: Boolean(options.singleColorMode), map });
    updateSVHoverTooltips(layer, layerId, config);
    reapplySelectedPolygonHighlight(layerId);
    syncChoroplethSubindicatorOverlays(map, layerId, layers, config);
}

function refreshSVDisplacementLayerCircles(layerId, layers, config, map) {
    const layer = layers.vector[layerId];
    if (!layer || !layer._isSVProportionalLayer) return;

    applyDisplacementCircleRadiusBounds(config);
    const attr = getEffectiveDisplacementCircleAttribute(config);
    recomputeSVDisplacementCircleMeta(
        layer,
        attr,
        config.minRadius || layer._svCircleMeta?.minRadius || 7,
        config.maxRadius || layer._svCircleMeta?.maxRadius || 22
    );
    refreshSVDisplacementCircles(layerId, layers, config, map);
}

function getSVPolygonSourceData(layer) {
    return layer?._svPolygonGeoJson || layer?.layerData?.raw || null;
}

function layerUsesAuxiliaryColorFill(layer, config) {
    const mode = config?.renderMode;
    return (
        mode === 'proportional-circles' ||
        mode === 'edge-fade-ring' ||
        mode === 'service-symbol' ||
        mode === 'forest-fire-symbol' ||
        mode === 'sectarian-glyph' ||
        Boolean(layer?._isSVProportionalLayer) ||
        Boolean(layer?._isSVEdgeFadeRingLayer) ||
        Boolean(layer?._isSVServiceSymbolLayer) ||
        Boolean(layer?._isSVForestFireSymbolLayer)
    );
}

function getColorOnlyAttribute(layerId, config) {
    if (layerId === 'svAdmin1Layer' || config?.renderMode === 'proportional-circles') {
        return getEffectiveDisplacementCircleAttribute(config);
    }
    if (layerId === 'svAdmin4Layer' || config?.renderMode === 'service-symbol') {
        return getEffectiveServiceAttribute(config);
    }
    return getEffectiveChoroplethAttribute(layerId, config);
}

function getColorOnlyRamp(_layerId, config) {
    return getColorRamp(SV_SANDBOX_SINGLE_COLOR_RAMP_ID) || getColorRamp(config?.fixedColorRamp);
}

function decimateRing(ring, stride) {
    if (!Array.isArray(ring) || ring.length <= stride + 2) return ring;
    const out = [];
    for (let i = 0; i < ring.length - 1; i++) {
        if (i % stride === 0) out.push(ring[i]);
    }
    if (!out.length) return ring;
    const first = out[0];
    const last = ring[ring.length - 1];
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== last[0] || prev[1] !== last[1]) out.push(last);
    if (first && (out[out.length - 1][0] !== first[0] || out[out.length - 1][1] !== first[1])) {
        out.push(first);
    }
    return out.length >= 4 ? out : ring;
}

const SV_CANVAS_FILL_STRIDE = 4;
const SV_CANVAS_HIGHLIGHT_COLORS = new Set(['#f59e0b', '#7c3aed']);

function svClimateColorPerfReset() {
    window.__svClimateColorPerf = [];
}

function svClimateColorPerf(label, startedAt, extra) {
    const ms = +(performance.now() - startedAt).toFixed(1);
    const rec = extra ? { phase: label, ms, ...extra } : { phase: label, ms };
    if (!Array.isArray(window.__svClimateColorPerf)) window.__svClimateColorPerf = [];
    window.__svClimateColorPerf.push(rec);
    if (extra) console.info(`[sv-climate-color] ${label}: ${ms} ms`, extra);
    else console.info(`[sv-climate-color] ${label}: ${ms} ms`);
    return ms;
}

function ringToFlatLngLat(ring, stride) {
    const decimated = decimateRing(ring, stride);
    if (!Array.isArray(decimated) || decimated.length < 4) return null;
    const flat = new Float32Array(decimated.length * 2);
    for (let i = 0; i < decimated.length; i++) {
        const pt = decimated[i];
        flat[i * 2] = +pt[0];
        flat[i * 2 + 1] = +pt[1];
    }
    return flat;
}

function extractCadastreFillItems(data, stride = SV_CANVAS_FILL_STRIDE) {
    const items = [];
    let vertexCount = 0;
    const features = data?.features || [];
    for (let f = 0; f < features.length; f++) {
        const feature = features[f];
        const geom = feature?.geometry;
        if (!geom) continue;
        const polygonsSrc = geom.type === 'Polygon'
            ? [geom.coordinates]
            : (geom.type === 'MultiPolygon' ? geom.coordinates : null);
        if (!polygonsSrc?.length) continue;
        const polygons = [];
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let p = 0; p < polygonsSrc.length; p++) {
            const poly = polygonsSrc[p];
            if (!poly?.length) continue;
            const rings = [];
            for (let r = 0; r < poly.length; r++) {
                const flat = ringToFlatLngLat(poly[r], stride);
                if (!flat || flat.length < 8) continue;
                rings.push(flat);
                vertexCount += flat.length / 2;
                for (let i = 0; i < flat.length; i += 2) {
                    const lng = flat[i];
                    const lat = flat[i + 1];
                    if (lng < minX) minX = lng;
                    if (lat < minY) minY = lat;
                    if (lng > maxX) maxX = lng;
                    if (lat > maxY) maxY = lat;
                }
            }
            if (rings.length) polygons.push({ rings });
        }
        if (!polygons.length) continue;
        items.push({
            feature,
            polygons,
            bbox: [minX, minY, maxX, maxY]
        });
    }
    return { items, vertexCount };
}

function getCadastreCanvasFillItems(layer, data, stride = SV_CANVAS_FILL_STRIDE) {
    const cache = layer._svCanvasFillCache;
    if (cache && cache.data === data && cache.stride === stride) return cache;
    const startedAt = performance.now();
    const extracted = extractCadastreFillItems(data, stride);
    svClimateColorPerf('extract rings', startedAt, {
        features: extracted.items.length,
        vertices: extracted.vertexCount,
        stride
    });
    layer._svCanvasFillCache = { data, stride, ...extracted };
    return layer._svCanvasFillCache;
}

function bboxIntersects(a, b) {
    return !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
}

function pointInFlatRing(lng, lat, flat) {
    let inside = false;
    const n = flat.length / 2;
    if (n < 3) return false;
    let j = n - 1;
    for (let i = 0; i < n; i++) {
        const xi = flat[i * 2];
        const yi = flat[i * 2 + 1];
        const xj = flat[j * 2];
        const yj = flat[j * 2 + 1];
        if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi) {
            inside = !inside;
        }
        j = i;
    }
    return inside;
}

function itemContainsPoint(item, lng, lat) {
    const polygons = item?.polygons;
    if (!polygons?.length) return false;
    for (let p = 0; p < polygons.length; p++) {
        const rings = polygons[p].rings;
        if (!rings?.length || !pointInFlatRing(lng, lat, rings[0])) continue;
        let inHole = false;
        for (let r = 1; r < rings.length; r++) {
            if (pointInFlatRing(lng, lat, rings[r])) {
                inHole = true;
                break;
            }
        }
        if (!inHole) return true;
    }
    return false;
}

function traceCanvasItem(path, map, item, ll) {
    const polygons = item.polygons;
    for (let p = 0; p < polygons.length; p++) {
        const rings = polygons[p].rings;
        for (let r = 0; r < rings.length; r++) {
            const flat = rings[r];
            const len = flat.length;
            if (len < 8) continue;
            ll.lat = flat[1];
            ll.lng = flat[0];
            let pt = map.latLngToContainerPoint(ll);
            path.moveTo(pt.x, pt.y);
            for (let i = 2; i < len; i += 2) {
                ll.lat = flat[i + 1];
                ll.lng = flat[i];
                pt = map.latLngToContainerPoint(ll);
                path.lineTo(pt.x, pt.y);
            }
            path.closePath();
        }
    }
}

let SVCanvasChoroplethClass = null;

function getSVCanvasChoroplethClass() {
    if (SVCanvasChoroplethClass) return SVCanvasChoroplethClass;
    SVCanvasChoroplethClass = L.Layer.extend({
        initialize(items, options) {
            L.setOptions(this, options);
            this._items = items || [];
            this._styleFn = null;
            this._highlightItems = new Set();
            this._svIsCanvasChoropleth = true;
            this._ll = L.latLng(0, 0);
        },

        onAdd(map) {
            this._map = map;
            if (!this._canvas) {
                this._canvas = L.DomUtil.create('canvas', 'leaflet-zoom-hide sv-canvas-choropleth');
                this._ctx = this._canvas.getContext('2d', { alpha: true });
                this._container = this._canvas;
                this._canvas.style.pointerEvents = this.options.interactive === false ? 'none' : 'auto';
                this._canvas.style.position = 'absolute';
            }
            const pane = map.getPane(this.options.pane) || map.getPanes().overlayPane;
            pane.appendChild(this._canvas);
            if (this.options.interactive !== false) {
                L.DomEvent.on(this._canvas, 'click', this._onClick, this);
                L.DomEvent.on(this._canvas, 'mousemove', this._onMouseMove, this);
                L.DomEvent.on(this._canvas, 'mouseout', this._onMouseOut, this);
            }
            map.on('moveend', this._onViewChange, this);
            map.on('zoomend', this._onViewChange, this);
            map.on('resize', this._onViewChange, this);
            this._redrawNow();
        },

        onRemove(map) {
            this._cancelRedraw();
            this._closeHoverTooltip();
            if (this._canvas) {
                L.DomEvent.off(this._canvas, 'click', this._onClick, this);
                L.DomEvent.off(this._canvas, 'mousemove', this._onMouseMove, this);
                L.DomEvent.off(this._canvas, 'mouseout', this._onMouseOut, this);
                L.DomUtil.remove(this._canvas);
            }
            map.off('moveend', this._onViewChange, this);
            map.off('zoomend', this._onViewChange, this);
            map.off('resize', this._onViewChange, this);
            this._map = null;
        },

        setStyle(style) {
            this._styleFn = style;
            this.redraw();
            return this;
        },

        setItems(items) {
            this._items = items || [];
            this._highlightItems.clear();
            this.redraw();
            return this;
        },

        eachLayer(callback) {
            if (typeof callback !== 'function') return this;
            for (let i = 0; i < this._items.length; i++) {
                callback(this._stubFor(this._items[i]));
            }
            return this;
        },

        clearLayers() {
            this._items = [];
            this._highlightItems.clear();
            this.redraw();
            return this;
        },

        redraw() {
            this._scheduleRedraw();
            return this;
        },

        bringToFront() {
            if (this._canvas?.parentNode) {
                this._canvas.parentNode.appendChild(this._canvas);
            }
            return this;
        },

        _cancelRedraw() {
            if (this._redrawRaf) {
                cancelAnimationFrame(this._redrawRaf);
                this._redrawRaf = null;
            }
        },

        _scheduleRedraw() {
            if (!this._map || !this._canvas) return;
            if (this._redrawRaf) return;
            this._redrawRaf = requestAnimationFrame(() => {
                this._redrawRaf = null;
                this._redrawNow();
            });
        },

        _onViewChange() {
            this._scheduleRedraw();
        },

        _syncCanvasBox() {
            const map = this._map;
            const size = map.getSize();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const topLeft = map.containerPointToLayerPoint([0, 0]);
            L.DomUtil.setPosition(this._canvas, topLeft);
            const width = Math.max(1, Math.round(size.x * dpr));
            const height = Math.max(1, Math.round(size.y * dpr));
            if (this._canvas.width !== width || this._canvas.height !== height) {
                this._canvas.width = width;
                this._canvas.height = height;
                this._canvas.style.width = `${size.x}px`;
                this._canvas.style.height = `${size.y}px`;
            }
            this._dpr = dpr;
            this._size = size;
        },

        _resolveStyle(feature) {
            if (typeof this._styleFn === 'function') return this._styleFn(feature) || {};
            return this._styleFn || {};
        },

        _redrawNow() {
            if (!this._map || !this._canvas || !this._ctx) return;
            const startedAt = performance.now();
            this._syncCanvasBox();
            const map = this._map;
            const ctx = this._ctx;
            const size = this._size;
            const dpr = this._dpr || 1;
            const ll = this._ll;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, size.x, size.y);
            if (!this._styleFn) return;

            const bounds = map.getBounds().pad(0.12);
            const viewBBox = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()];
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            const usePath2D = typeof Path2D === 'function';
            const canBatchGray = usePath2D
                && typeof Path2D.prototype.addPath === 'function'
                && this.options.drawGrayOutlines !== false;
            const grayPath = canBatchGray ? new Path2D() : null;

            for (let i = 0; i < this._items.length; i++) {
                const item = this._items[i];
                if (!bboxIntersects(item.bbox, viewBBox)) continue;
                const style = this._resolveStyle(item.feature);
                const path = usePath2D ? new Path2D() : ctx;
                if (!usePath2D) ctx.beginPath();
                traceCanvasItem(path, map, item, ll);
                ctx.globalAlpha = style.fillOpacity != null ? style.fillOpacity : 0.6;
                ctx.fillStyle = style.fillColor || '#cbd5e1';
                if (usePath2D) ctx.fill(path, 'evenodd');
                else ctx.fill('evenodd');
                if ((style.weight || 0) > 0 && style.color) {
                    ctx.globalAlpha = style.opacity != null ? style.opacity : 1;
                    ctx.strokeStyle = style.color;
                    ctx.lineWidth = style.weight;
                    if (usePath2D) ctx.stroke(path);
                    else ctx.stroke();
                }
                if (grayPath) grayPath.addPath(path);
            }

            if (grayPath) {
                ctx.globalAlpha = SV_OUTLINE_CADASTRE_OPACITY;
                ctx.strokeStyle = SV_OUTLINE_CADASTRE_COLOR;
                ctx.lineWidth = SV_OUTLINE_CADASTRE_WEIGHT;
                ctx.stroke(grayPath);
            } else if (this.options.drawGrayOutlines !== false) {
                ctx.beginPath();
                for (let i = 0; i < this._items.length; i++) {
                    const item = this._items[i];
                    if (!bboxIntersects(item.bbox, viewBBox)) continue;
                    traceCanvasItem(ctx, map, item, ll);
                }
                ctx.globalAlpha = SV_OUTLINE_CADASTRE_OPACITY;
                ctx.strokeStyle = SV_OUTLINE_CADASTRE_COLOR;
                ctx.lineWidth = SV_OUTLINE_CADASTRE_WEIGHT;
                ctx.stroke();
            }

            this._highlightItems.forEach(item => {
                const style = item._highlightStyle;
                if (!style) return;
                ctx.beginPath();
                traceCanvasItem(ctx, map, item, ll);
                ctx.globalAlpha = style.opacity != null ? style.opacity : 1;
                ctx.strokeStyle = style.color || '#f59e0b';
                ctx.lineWidth = style.weight || 3;
                ctx.stroke();
            });

            if (isShowLabelsMode() && shouldShowPermanentScoreLabels(map) && this.options.layerId) {
                this._drawScoreLabels(ctx, map, size, viewBBox);
            }

            const ms = performance.now() - startedAt;
            if (!this._loggedFirstDraw || ms > 40) {
                svClimateColorPerf(this._loggedFirstDraw ? 'canvas redraw' : 'canvas first draw', startedAt, {
                    items: this._items.length,
                    view: `${size.x}x${size.y}`
                });
                this._loggedFirstDraw = true;
            }
        },

        _drawScoreLabels(ctx, map, size, viewBBox) {
            const layerId = this.options.layerId;
            const config = this.options.config;
            if (!layerId || !config) return;
            ctx.save();
            ctx.globalAlpha = 1;
            const cadastreLabels = getActiveAdminResolution() === 'cadastre';
            const labelFont = cadastreLabels
                ? CADASTRE_LABEL_FONT
                : '600 11px Calibri, "Segoe UI", sans-serif';
            const labelFontSize = cadastreLabels ? CADASTRE_LABEL_FONT_SIZE : 11;
            ctx.fillStyle = '#111827';
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 3;
            ctx.font = labelFont;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const ll = this._ll;
            for (let i = 0; i < this._items.length; i++) {
                const item = this._items[i];
                if (!bboxIntersects(item.bbox, viewBBox)) continue;
                const text = buildSVPermanentScoreLabelText(item.feature.properties, layerId, config);
                if (!text) continue;
                if (cadastreLabels) {
                    const box = latLngBoxSizePx(map, item.bbox[1], item.bbox[0], item.bbox[3], item.bbox[2]);
                    if (!box || !screenBoxFitsLabel(box.width, box.height, text, labelFont, labelFontSize)) continue;
                }
                ll.lat = (item.bbox[1] + item.bbox[3]) / 2;
                ll.lng = (item.bbox[0] + item.bbox[2]) / 2;
                const pt = map.latLngToContainerPoint(ll);
                if (pt.x < 0 || pt.y < 0 || pt.x > size.x || pt.y > size.y) continue;
                ctx.strokeText(text, pt.x, pt.y);
                ctx.fillText(text, pt.x, pt.y);
            }
            ctx.restore();
        },

        _stubFor(item) {
            if (item.stub) return item.stub;
            const host = this;
            item.stub = {
                feature: item.feature,
                options: {
                    color: SV_OUTLINE_CADASTRE_COLOR,
                    weight: SV_OUTLINE_CADASTRE_WEIGHT,
                    opacity: SV_OUTLINE_CADASTRE_OPACITY,
                    fill: true
                },
                setStyle(style) {
                    Object.assign(this.options, style || {});
                    const isHighlight = Boolean(
                        style
                        && SV_CANVAS_HIGHLIGHT_COLORS.has(style.color)
                        && (style.weight || 0) >= 1
                    );
                    if (isHighlight) {
                        item._highlightStyle = style;
                        host._highlightItems.add(item);
                    } else {
                        item._highlightStyle = null;
                        host._highlightItems.delete(item);
                    }
                    host.redraw();
                    return this;
                },
                bringToFront() {
                    if (item._highlightStyle) {
                        host._highlightItems.delete(item);
                        host._highlightItems.add(item);
                        host.redraw();
                    }
                    return this;
                },
                on() { return this; },
                off() { return this; },
                bindTooltip() { return this; },
                unbindTooltip() { return this; },
                closeTooltip() { return this; }
            };
            return item.stub;
        },

        _hitTest(latlng) {
            const lng = latlng.lng;
            const lat = latlng.lat;
            for (let i = this._items.length - 1; i >= 0; i--) {
                const item = this._items[i];
                const bbox = item.bbox;
                if (lng < bbox[0] || lng > bbox[2] || lat < bbox[1] || lat > bbox[3]) continue;
                if (itemContainsPoint(item, lng, lat)) return item;
            }
            return null;
        },

        _onClick(event) {
            const map = this._map;
            if (!map) return;
            const latlng = map.mouseEventToLatLng(event);
            const item = this._hitTest(latlng);
            if (!item) return;
            L.DomEvent.stopPropagation(event);
            const stub = this._stubFor(item);
            const fakeEvent = {
                latlng,
                containerPoint: map.mouseEventToContainerPoint(event),
                originalEvent: event
            };
            showInfoPopup(item.feature, this.options.layerType || 'sv-default', fakeEvent, this);
            if (this.options.layerId && this.options.layers) {
                handlePolygonSelection(this.options.layerId, this, stub, this.options.layers, this.options.config);
            }
        },

        _onMouseMove(event) {
            const map = this._map;
            if (!map) return;
            if (svHoverTooltipsSuppressed()) {
                if (this._canvas) this._canvas.style.cursor = '';
                this._closeHoverTooltip();
                return;
            }
            const latlng = map.mouseEventToLatLng(event);
            const item = this._hitTest(latlng);
            this._canvas.style.cursor = item ? 'pointer' : '';
            if (!item) {
                this._closeHoverTooltip();
                this._hoverItem = null;
                return;
            }
            if (typeof L.tooltip !== 'function') return;
            const getText = this.options.getTooltipText;
            const text = typeof getText === 'function'
                ? getText(item.feature.properties)
                : '';
            if (!this._hoverTooltip) {
                this._hoverTooltip = L.tooltip({
                    sticky: true,
                    direction: 'top',
                    opacity: 0.95
                });
            }
            this._hoverTooltip.setLatLng(latlng);
            if (text && item !== this._hoverItem) this._hoverTooltip.setContent(text);
            this._hoverItem = item;
            if (text && !map.hasLayer(this._hoverTooltip)) this._hoverTooltip.addTo(map);
        },

        _onMouseOut() {
            if (this._canvas) this._canvas.style.cursor = '';
            this._hoverItem = null;
            this._closeHoverTooltip();
        },

        _closeHoverTooltip() {
            const map = this._map;
            if (map && this._hoverTooltip && map.hasLayer(this._hoverTooltip)) {
                map.removeLayer(this._hoverTooltip);
            }
        }
    });
    return SVCanvasChoroplethClass;
}

function createSVCanvasChoroplethLayer(items, options = {}) {
    const CanvasClass = getSVCanvasChoroplethClass();
    return new CanvasClass(items, {
        interactive: true,
        drawGrayOutlines: true,
        ...options
    });
}

function bindSVCanvasChoroplethContext(fillLayer, layerId, layers, config) {
    if (!fillLayer?._svIsCanvasChoropleth) return;
    fillLayer.options.layerId = layerId;
    fillLayer.options.layers = layers;
    fillLayer.options.config = config;
    fillLayer.options.layerType = config?.layerType || 'sv-default';
    fillLayer.options.getTooltipText = props => buildSVHoverTooltipText(props, layerId, config);
}

function ensureSVPolygonChoroplethLayer(layer, config) {
    const data = getSVPolygonSourceData(layer);
    if (!data?.features?.length) return null;
    const cadastre = usesCadastrePolygonRendering(config);
    const deferred = layerDefersCadastrePolygons(config);
    const useCanvasFill = deferred && cadastre && typeof L?.Layer?.extend === 'function';

    if (layer._svChoroplethFillLayer && useCanvasFill && !layer._svChoroplethFillLayer._svIsCanvasChoropleth) {
        const stale = layer._svChoroplethFillLayer;
        if (typeof stale.clearLayers === 'function') stale.clearLayers();
        layer._svChoroplethFillLayer = null;
    }

    if (!layer._svChoroplethFillLayer) {
        if (useCanvasFill) {
            const cache = getCadastreCanvasFillItems(layer, data, SV_CANVAS_FILL_STRIDE);
            const startedAt = performance.now();
            layer._svChoroplethFillLayer = createSVCanvasChoroplethLayer(cache.items, {
                interactive: true,
                drawGrayOutlines: true
            });
            svClimateColorPerf('create canvas layer', startedAt, { items: cache.items.length });
        } else {
            const renderer = getCadastreCanvasRenderer();
            layer._svChoroplethFillLayer = L.geoJSON(data, {
                ...(cadastre ? getCadastrePolygonGeoJsonOptions({
                    interactive: deferred,
                    useCanvas: true
                }) : {}),
                ...(cadastre && renderer ? { renderer } : {}),
                interactive: deferred,
                style: {
                    weight: 0,
                    opacity: 0,
                    fill: true,
                    fillOpacity: 0.6
                }
            });
        }
        layer._svChoroplethFillLayer.layerData = {
            raw: data,
            propertyFields: Object.keys(data.features[0]?.properties || {}),
            selectedProperty: config?.svAttribute,
            colorRamp: null
        };
    } else if (layer._svChoroplethFillLayer.layerData) {
        layer._svChoroplethFillLayer.layerData.raw = data;
        if (layer._svChoroplethFillLayer._svIsCanvasChoropleth) {
            const cache = getCadastreCanvasFillItems(layer, data, SV_CANVAS_FILL_STRIDE);
            if (layer._svChoroplethFillLayer._items !== cache.items) {
                layer._svChoroplethFillLayer.setItems(cache.items);
            }
        }
    }
    return layer._svChoroplethFillLayer;
}

function destroySVChoroplethFill(map, layer) {
    if (!layer) return;
    if (layer._svChoroplethFillRaf) {
        cancelAnimationFrame(layer._svChoroplethFillRaf);
        layer._svChoroplethFillRaf = null;
    }
    layer._svChoroplethFillPending = null;
    layer._svChoroplethFillReadyCbs = [];
    const fill = layer._svChoroplethFillLayer;
    if (!fill) return;
    removeCadastreChoroplethOutline(map, fill);
    const outline = fill._svVisualOutlineLayer;
    if (typeof fill.clearLayers === 'function') fill.clearLayers();
    if (map && map.hasLayer(fill)) map.removeLayer(fill);
    if (outline) {
        if (typeof outline.clearLayers === 'function') outline.clearLayers();
        if (map && map.hasLayer(outline)) map.removeLayer(outline);
    }
    layer._svChoroplethFillLayer = null;
}

function setSVChoroplethFillOnMap(map, layer, onMap) {
    if (!map || !layer?._svChoroplethFillLayer) return;
    const fill = layer._svChoroplethFillLayer;
    const outline = fill._svVisualOutlineLayer;
    if (onMap) {
        if (!map.hasLayer(fill)) {
            fill.addTo(map);
        }
        if (outline && !map.hasLayer(outline)) {
            outline.addTo(map);
        }
    } else {
        if (map.hasLayer(fill)) {
            map.removeLayer(fill);
        }
        if (outline && map.hasLayer(outline)) {
            map.removeLayer(outline);
        }
    }
}

/**
 * One color-only path for every theme: a plain choropleth fill, no default
 * symbols/glow/circles, and hit polygons stay invisible click targets.
 */
function applySVColorOnlyChoropleth(layerId, map, layers, addLegendEntry) {
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    if (!config || !layer || !activeSVLayers.has(layerId)) return;

    const colorPerf = layerId === 'svClimateLayer' || config.renderMode === 'forest-fire-symbol';
    const colorPerfStartedAt = colorPerf ? performance.now() : 0;
    if (colorPerf) svClimateColorPerfReset();

    if (layer._isSVServiceSymbolLayer || layer._isSVForestFireSymbolLayer) {
        syncServicePolygonScoresFromMarkers(layer);
    }

    const usesAux = layerUsesAuxiliaryColorFill(layer, config);
    const deferredCadastre = layerDefersCadastrePolygons(config);
    const ensureStartedAt = colorPerf ? performance.now() : 0;
    const fillLayer = usesAux ? ensureSVPolygonChoroplethLayer(layer, config) : layer;
    if (colorPerf && usesAux) svClimateColorPerf('ensure fill layer', ensureStartedAt, {
        canvas: Boolean(fillLayer?._svIsCanvasChoropleth),
        deferredCadastre
    });
    if (!fillLayer) return;

    const attr = getColorOnlyAttribute(layerId, config);
    const fixedRamp = getColorOnlyRamp(layerId, config);
    if (!attr || !fixedRamp) return;

    const opacitySlider = document.getElementById(config.opacityControl || 'svOpacity');
    const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;

    if (usesAux) {
        if (layer._isSVProportionalLayer || config.renderMode === 'proportional-circles') {
            if (map?.hasLayer(layer)) map.removeLayer(layer);
            layer._svDisplacementColorOnly = true;
        } else if (layer._isSVEdgeFadeRingLayer || config.renderMode === 'edge-fade-ring') {
            setSVEdgeFadeVisualsOnMap(map, layer, false);
            layer._svEdgeFadeColorOnly = true;
        } else if (layer._isSVServiceSymbolLayer) {
            setSVServiceMarkersOnMap(map, layer, false);
        } else if (layer._isSVForestFireSymbolLayer) {
            const hideStartedAt = colorPerf ? performance.now() : 0;
            setSVForestFireMarkersOnMap(map, layer, false, layers);
            if (colorPerf) svClimateColorPerf('hide forest-fire icons', hideStartedAt);
        }
    } else if (config.renderMode === 'stripe-pattern' || config.renderMode === 'service-pattern') {
        clearStripePatternFill(layer);
    }

    const polygonData = getSVPolygonSourceData(layer);
    if (layerId === 'svAdmin1Layer' && polygonData?.features) {
        polygonData.features.forEach(feature => {
            const props = feature.properties;
            if (!props) return;
            const value = resolveDisplacementPropertyValue(props, attr);
            if (Number.isFinite(value) && (props[attr] === undefined || props[attr] === null || props[attr] === '')) {
                props[attr] = value;
            }
        });
    }
    if (fillLayer.layerData) {
        fillLayer.layerData.raw = polygonData || fillLayer.layerData.raw;
        fillLayer.layerData.selectedProperty = attr;
    }

    const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
        if (layerId === 'svOverallTensionLayer' && attr !== CUSTOM_COMPOSITE_FIELD) {
            pushOverallVulnerabilityLegend(
                layerId,
                config,
                fixedRamp.colors,
                addLegendEntry,
                layer.layerData?.raw,
                opacity,
                labels
            );
            return;
        }
        pushSVChoroplethLegendEntry(
            layerId,
            attr,
            config,
            layerName,
            colorScheme,
            `${description || ''} Color-only mode.`.trim(),
            labels,
            addLegendEntry
        );
    };

    const paintColorOnly = () => {
        if (fillLayer._svIsCanvasChoropleth) {
            bindSVCanvasChoroplethContext(fillLayer, layerId, layers, config);
        }

        if (usesAux) {
            const skipIconChrome = deferredCadastre;
            if (!skipIconChrome) {
                ensureSVIconPolygonChrome(layer, map, config, layerId, layers);
            }
            if (layer._svAdminOutlineLayer) {
                layer._svAdminOutlineLayer._svKeepOutlinesWhenZoomedOut = false;
            }
            layer._svKeepOutlinesWhenZoomedOut = false;
        } else if (map && !map.hasLayer(layer)) {
            layer.addTo(map);
        }

        const styleStartedAt = colorPerf ? performance.now() : 0;
        updateVectorLayerStyle(fillLayer, attr, fixedRamp, opacity, updateLegendForLayer, getSVFillStyleOptions(config, {
            skipTooltips: true,
            hideOutline: true
        }));
        if (colorPerf) svClimateColorPerf('updateVectorLayerStyle', styleStartedAt);

        if (usesAux) {
            const addStartedAt = colorPerf ? performance.now() : 0;
            setSVChoroplethFillOnMap(map, layer, true);
            if (colorPerf) svClimateColorPerf('add fill to map', addStartedAt);
            const outline = layer._svAdminOutlineLayer;
            if (outline && map && !map.hasLayer(outline)) {
                outline.addTo(map);
            }
            if (outline) {
                applySVHitPolygonStyle(outline, { thinBoundaries: Boolean(config.thinBoundaries) });
                applySVPolygonOutlineStyle(outline, config, { map });
            }
            if (layer._svAdminOutlineLayer) {
                layer._svAdminOutlineLayer._svKeepOutlinesWhenZoomedOut = false;
            }
            layer._svKeepOutlinesWhenZoomedOut = false;
            if (!deferredCadastre) {
                applySVPolygonOutlineStyle(fillLayer, config, { hide: true, map });
                applySVPolygonOutlineStyle(layer._svAdminOutlineLayer, config, { map });
            }
            if (!fillLayer._svIsCanvasChoropleth) {
                bindSVIconPolygonInteractions(fillLayer, config, layerId, layers);
            }
        } else {
            layer._svKeepOutlinesWhenZoomedOut = false;
            applySVPolygonOutlineStyle(fillLayer, config, { map });
        }

        if (!fillLayer._svIsCanvasChoropleth) {
            const hoverTarget = layer._svAdminOutlineLayer || fillLayer;
            updateSVHoverTooltips(hoverTarget, layerId, config);
        }
        reapplySelectedPolygonHighlight(layerId);
        if (layerId === 'svAdmin1Layer') {
            syncDisplacementSubindicatorExtras(map, layerId, layers, config);
        } else if (
            layerId === 'svAdmin2Layer' ||
            layerId === 'svAdmin3Layer'
        ) {
            syncChoroplethSubindicatorOverlays(map, layerId, layers, config);
        }
        if (window.currentInfoPanel) {
            window.currentInfoPanel.updateLayer(layerId, { selectedAttribute: attr, opacity });
        }
    };

    paintColorOnly();
    if (colorPerf) {
        svClimateColorPerf('TOTAL applySVColorOnlyChoropleth', colorPerfStartedAt, {
            layerId,
            canvas: Boolean(fillLayer._svIsCanvasChoropleth)
        });
        console.info('[sv-climate-color] Paste every [sv-climate-color] line if color mode is still slow. Details: window.__svClimateColorPerf');
    }
}

function refreshSVDisplacementSingleColorMode(map, layers, addLegendEntry) {
    applySVColorOnlyChoropleth('svAdmin1Layer', map, layers, addLegendEntry);
}

function restoreSVDisplacementCirclesFromColorOnly(map, layers, layerId) {
    const layer = layers.vector[layerId];
    if (!layer?._isSVProportionalLayer) return;

    setSVChoroplethFillOnMap(map, layer, false);
    const outline = layer._svAdminOutlineLayer;
    const isCadastre = Boolean(layerConfig[layerId]?.thinBoundaries);
    if (outline?.eachLayer) {
        applySVHitPolygonStyle(outline, { thinBoundaries: isCadastre });
        if (outline.layerData) {
            outline.layerData._styleSignature = null;
        }
        if (map && !map.hasLayer(outline)) {
            outline.addTo(map);
        }
    }

    if (map && !map.hasLayer(layer)) {
        layer.addTo(map);
    }
    layer._svDisplacementColorOnly = false;
    if (outline) outline._svKeepOutlinesWhenZoomedOut = true;
    layer._svKeepOutlinesWhenZoomedOut = true;
    if (outline && map) {
        attachCadastreOutlineZoomSync(map, outline, layerConfig[layerId]);
    }
}


function refreshSVEconomicStripePattern(map, layers, addLegendEntry) {
    const layerId = 'svAdmin2Layer';
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    if (!config || !layer || !activeSVLayers.has(layerId)) return;

    svPatternCache.delete(layerId);
    const opacitySlider = document.getElementById(config.opacityControl);
    const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
    applySVLayerOpacity(layerId, layers, opacity, map, addLegendEntry);
    if (layer.layerData) {
        layer.layerData.selectedProperty = getEffectiveEconomicAttribute(config);
    }
    if (map) {
        syncChoroplethSubindicatorOverlays(map, layerId, layers, config);
    }
    keepRoadLayerOnTop(layers);
}

function clearStripePatternFill(vectorLayer) {
    if (!vectorLayer?.eachLayer) return;
    vectorLayer.eachLayer(featureLayer => {
        if (typeof featureLayer?.setStyle !== 'function') return;
        featureLayer.setStyle({
            fillPattern: null,
            fill: true
        });
        const path = featureLayer._path || featureLayer.getElement?.();
        if (path && String(path.getAttribute('fill')).startsWith('url(')) {
            path.removeAttribute('fill');
        }
    });
}

function syncServicePolygonScoresFromMarkers(layer) {
    const polygons = layer._svPolygonGeoJson?.features;
    const points = layer.layerData?.raw?.features;
    if (!polygons?.length || !points?.length) return;
    const count = Math.min(polygons.length, points.length);
    for (let i = 0; i < count; i++) {
        const markerProps = points[i]?.properties;
        const polygonProps = polygons[i]?.properties;
        if (!markerProps || !polygonProps) continue;
        if (markerProps[CUSTOM_COMPOSITE_FIELD] !== undefined) {
            polygonProps[CUSTOM_COMPOSITE_FIELD] = markerProps[CUSTOM_COMPOSITE_FIELD];
        }
    }
}

function ensureSVServiceChoroplethLayer(layer, config) {
    return ensureSVPolygonChoroplethLayer(layer, config);
}

function setSVServiceMarkersOnMap(map, layer, onMap) {
    if (!map || !layer) return;
    const markerHost = layer._svServiceClusterLayer || layer._svServiceMarkerLayer || layer;
    if (onMap) {
        if (!map.hasLayer(markerHost)) markerHost.addTo(map);
    } else if (map.hasLayer(markerHost)) {
        map.removeLayer(markerHost);
    }
}

function setSVServiceChoroplethOnMap(map, layer, onMap) {
    setSVChoroplethFillOnMap(map, layer, onMap);
}

function refreshSVServiceSingleColorMode(map, layers, addLegendEntry) {
    applySVColorOnlyChoropleth('svAdmin4Layer', map, layers, addLegendEntry);
}

function refreshSVEconomicSingleColorMode(map, layers, addLegendEntry) {
    applySVColorOnlyChoropleth('svAdmin2Layer', map, layers, addLegendEntry);
}

function stampSandboxScoresOnLayer(layerId, layer) {
    if (!isSandboxViewOn() || !layer) return;
    const entry = getLayerScoreEntry(getActiveAdminResolution(), layerId);
    if (!entry?.byJoin) return;
    const applyProps = props => {
        if (!props) return;
        const key = pickJoinValue(props, entry.joinKeys || []);
        const score = entry.byJoin[key];
        if (Number.isFinite(score)) props[CUSTOM_COMPOSITE_FIELD] = score;
    };
    const raw = layer.layerData?.raw || layer._svPolygonGeoJson;
    raw?.features?.forEach(feature => applyProps(feature?.properties));
    const walk = leafletLayer => {
        if (!leafletLayer || typeof leafletLayer.eachLayer !== 'function') return;
        leafletLayer.eachLayer(child => {
            applyProps(child?.feature?.properties);
            if (typeof child?.eachLayer === 'function') walk(child);
        });
    };
    walk(layer);
    walk(layer._svChoroplethFillLayer);
    walk(layer._svAdminOutlineLayer);
}

function clearSandboxScoreFields(layers) {
    const clearLayer = layer => {
        clearCustomCompositeFromGeoJson(layer?.layerData?.raw);
        clearCustomCompositeFromGeoJson(layer?._svPolygonGeoJson);
        if (typeof layer?.eachLayer === 'function') {
            layer.eachLayer(child => {
                const props = child?.feature?.properties;
                if (props && CUSTOM_COMPOSITE_FIELD in props) {
                    delete props[CUSTOM_COMPOSITE_FIELD];
                }
            });
        }
    };
    Object.values(layers?.vector || {}).forEach(clearLayer);
    sourceGeoJsonCache.forEach(data => clearCustomCompositeFromGeoJson(data));
}

async function refreshSandboxLayer(layerId, map, layers, addLegendEntry) {
    const layer = layers.vector[layerId];
    stampSandboxScoresOnLayer(layerId, layer);
    await refreshSVLayerForDisplay(layerId, map, layers, addLegendEntry);
}

/**
 * Restyle one active SV layer for the current global display settings
 * (color-only, classification mode).
 */
async function refreshSVLayerForDisplay(layerId, map, layers, addLegendEntry) {
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    if (!config || !layer || !activeSVLayers.has(layerId)) return;
    stampSandboxScoresOnLayer(layerId, layer);

    const singleColorMode = isColorOnlyMode() && layerId !== DISPLACEMENT_LAYER_ID;
    if (singleColorMode) {
        applySVColorOnlyChoropleth(layerId, map, layers, addLegendEntry);
        const afterStartedAt = performance.now();
        updateSVHoverTooltips(layer, layerId, config);
        syncSVPermanentScoreLabels(map, layers);
        keepRoadLayerOnTop(layers);
        if (layerId === 'svClimateLayer' || config.renderMode === 'forest-fire-symbol') {
            svClimateColorPerf('refresh after color-only (tooltips/labels)', afterStartedAt);
        }
        if (window.currentInfoPanel) {
            window.currentInfoPanel.updateLayer(layerId, {
                selectedAttribute: getColorOnlyAttribute(layerId, config)
            });
        }
        return;
    }

    if (config.renderMode === 'service-symbol') {
        refreshSVServiceSymbolLayer(map, layers, addLegendEntry);
    } else if (config.renderMode === 'forest-fire-symbol') {
        refreshSVForestFireSymbolLayer(layerId, map, layers, addLegendEntry);
    } else if (config.renderMode === 'edge-fade-ring') {
        refreshSVEdgeFadeRingLayer(map, layers, addLegendEntry);
    } else if (config.renderMode === 'stripe-pattern' || config.renderMode === 'service-pattern') {
        refreshSVEconomicStripePattern(map, layers, addLegendEntry);
    } else if (config.renderMode === 'proportional-circles') {
        restoreSVDisplacementCirclesFromColorOnly(map, layers, layerId);
        refreshSVDisplacementLayerCircles(layerId, layers, config, map);
    } else if (layerId === 'svAdmin3Layer') {
        refreshSVPeaceCadastreChoropleth(map, layers, addLegendEntry);
    } else if (THEME_SUBINDICATOR_LAYER_IDS.includes(layerId)) {
        refreshSVThemeSubindicatorChoropleth(layerId, map, layers, addLegendEntry);
    } else {
        const chAttr = getEffectiveChoroplethAttribute(layerId, config);
        const fixedRamp = getColorRamp(config.fixedColorRamp);
        const opacitySlider = document.getElementById('svOpacity');
        const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
        if (fixedRamp) {
            const rawGeoJson = layer.layerData?.raw;
            const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
                if (layerId === 'svOverallTensionLayer' && chAttr !== CUSTOM_COMPOSITE_FIELD) {
                    pushOverallVulnerabilityLegend(
                        layerId,
                        config,
                        fixedRamp.colors,
                        addLegendEntry,
                        rawGeoJson,
                        opacity,
                        labels
                    );
                    return;
                }
                pushSVChoroplethLegendEntry(
                    layerId,
                    chAttr,
                    config,
                    layerName,
                    colorScheme,
                    description,
                    labels,
                    addLegendEntry
                );
            };
            if (layer.layerData) {
                layer.layerData._styleSignature = null;
            }
            updateVectorLayerStyle(layer, chAttr, fixedRamp, opacity, updateLegendForLayer, getSVFillStyleOptions(config));
            applySVPolygonOutlineStyle(layer, config, { map });
            reapplySelectedPolygonHighlight(layerId);
        }
    }

    updateSVHoverTooltips(layer, layerId, config);
    syncSVPermanentScoreLabels(map, layers);
    keepRoadLayerOnTop(layers);
    if (window.currentInfoPanel) {
        window.currentInfoPanel.updateLayer(layerId, {
            selectedAttribute: getEffectiveChoroplethAttribute(layerId, config)
        });
    }
}

async function refreshActiveSVLayersForDisplay(map, layers, addLegendEntry) {
    for (const layerId of Array.from(activeSVLayers)) {
        await refreshSVLayerForDisplay(layerId, map, layers, addLegendEntry);
    }
    syncMapDisplayLabels(map, layers);
    keepRoadLayerOnTop(layers);
}

async function rebuildActiveSVLayerStyles(map, layers, addLegendEntry) {
    svPatternCache.clear();
    await refreshActiveSVLayersForDisplay(map, layers, addLegendEntry);
}

function syncMapDisplayLabels(map, layers) {
    // Name labels replace the boxed admin badges so the two do not stack.
    if (isShowLabelsMode()) {
        setAdminLabelLayersEnabled(false, map, layers?.labels);
    }
    syncSVPermanentScoreLabels(map, layers);
    attachSVScoreLabelZoomSync(map, layers);
}

function bindSVHoverTooltipsOnLayer(target, layerId, config) {
    if (!target || typeof target.eachLayer !== 'function') return;
    if (svHoverTooltipsSuppressed()) return;
    target.eachLayer(featureLayer => {
        const props = featureLayer?.feature?.properties;
        if (!props || typeof featureLayer.bindTooltip !== 'function') return;
        const tooltipText = buildSVHoverTooltipText(props, layerId, config);
        featureLayer.unbindTooltip();
        featureLayer.bindTooltip(tooltipText, { permanent: false, direction: 'top' });
        featureLayer._svHoverTooltipText = tooltipText;
        featureLayer._svPermanentScoreLabel = false;
    });
}

const sourceGeoJsonCache = new Map();
let globalThemeSumsCache = { key: '', value: null };

async function getSourceLayerGeoJson(sourceLayerId, resolution, layers) {
    const loaded = layers.vector[sourceLayerId]?.layerData?.raw;
    if (loaded?.features?.length) return loaded;

    // Prefer resolution config URL (authoritative) over layerConfig.url, which can
    // lag if a layer was last loaded under a different file naming scheme.
    const url =
        SV_RESOLUTION_CONFIG[resolution]?.[sourceLayerId]?.url ||
        layerConfig[sourceLayerId]?.url;
    if (!url) return null;

    const cacheKey = `${resolution}:${sourceLayerId}:${url}`;
    if (sourceGeoJsonCache.has(cacheKey)) {
        return sourceGeoJsonCache.get(cacheKey);
    }

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(
            `Failed to fetch ${sourceLayerId} (${response.status}): ${decodeURIComponent(url)}`
        );
    }
    const data = await response.json();
    sourceGeoJsonCache.set(cacheKey, data);
    return data;
}

function createVectorLayerFromGeoJson(data, config = {}) {
    const cadastre = usesCadastrePolygonRendering(config);
    const vectorLayer = L.geoJSON(data, {
        ...(cadastre
            ? getCadastrePolygonGeoJsonOptions({ useCanvas: usesCadastreCanvasFill(config) })
            : {}),
        style: config.style || {
            color: '#0f766e',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.6
        }
    });
    vectorLayer.layerData = {
        raw: data,
        propertyFields: Object.keys(data.features?.[0]?.properties || {}),
        selectedProperty: config.svAttribute || CUSTOM_OVERALL_SCORE_FIELD,
        colorRamp: null
    };
    return vectorLayer;
}

async function showCustomOverallLayer(geojson, map, layers, addLegendEntry, removeLegendEntry, options = {}) {
    const layerId = CUSTOM_OVERALL_LAYER_ID;
    const config = layerConfig[layerId];
    if (!config || !geojson?.features?.length) return;

    const aoiMode = Boolean(options.preserveAoi || geojson?._customOverallMeta?.aoiMode);
    // National custom overall clears AOI so selection styles do not fight the new layer.
    // AOI custom index must keep the selection (and purple outlines).
    if (!aoiMode) {
        clearAnalysisSelection();
        setAnalysisSelectionActive(false);
        await forceAoiStyleRecovery();
    }

    const row = document.getElementById('svCustomOverallRow');
    if (row) row.hidden = false;
    const rowLabel = row?.querySelector('.sv-layer-toggle-text');
    if (rowLabel) {
        rowLabel.textContent = aoiMode ? 'AOI Custom Index' : 'Custom Overall Index';
    }

    // Remove any previous instance
    if (layers.vector[layerId]) {
        removeSubindicatorMapExtras(map, layers.vector[layerId]);
        removeCadastreChoroplethOutline(map, layers.vector[layerId]);
        clearPolygonSelection(layerId, layers);
        if (map.hasLayer(layers.vector[layerId])) map.removeLayer(layers.vector[layerId]);
        removeLegendEntry?.(layerId);
        delete layers.vector[layerId];
        activeSVLayers.delete(layerId);
    }

    const toggle = document.getElementById(layerId);
    if (toggle) {
        toggle.disabled = false;
        toggle.checked = true;
    }

    const overallToggle = document.getElementById(SV_OVERALL_LAYER_ID);
    svCustomOverallOfficialWasChecked = Boolean(overallToggle?.checked);
    applySVLayerExclusivity(layerId);
    if (overallToggle?.checked) {
        overallToggle.checked = false;
        overallToggle.dispatchEvent(new Event('change'));
    }

    layers.vector[layerId] = createVectorLayerFromGeoJson(geojson, config);
    addInfoPopupHandler(layers.vector[layerId], config.layerType || 'sv-custom-overall');
    attachPolygonSelectionHandlers(layerId, layers.vector[layerId], layers, config);
    layers.vector[layerId].addTo(map);
    keepRoadLayerOnTop(layers);
    activeSVLayers.add(layerId);
    currentSVLayer = layerId;

    if (aoiMode) {
        rematchAnalysisSelectionToLayer(layers.vector[layerId], layerId);
    }

    const legendName =
        options.legendName ||
        (aoiMode ? 'AOI Custom Index' : config.legendName || 'Custom Overall Index');
    const legendDescription = aoiMode
        ? 'Custom composite recalculated over the selected AOI only; other units are muted'
        : 'Experimental custom overall (selected themes / sub-indicators)';

    const opacitySlider = document.getElementById(config.opacityControl);
    const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
    const fixedRamp = getColorRamp(config.fixedColorRamp);
    if (fixedRamp) {
        const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
            addLegendEntry?.(layerId, {
                layerName: legendName,
                colorScheme,
                description: description || legendDescription,
                labels: getChoroplethLegendLabels(layerId, labels),
                scaleDirection: 'white-to-dark-blue'
            });
        };
        if (layers.vector[layerId].layerData) {
            layers.vector[layerId].layerData._styleSignature = null;
        }
        updateVectorLayerStyle(
            layers.vector[layerId],
            CUSTOM_OVERALL_SCORE_FIELD,
            fixedRamp,
            opacity,
            updateLegendForLayer,
            getSVFillStyleOptions(config)
        );
        applySVPolygonOutlineStyle(layers.vector[layerId], config, { map });
        reapplySelectedPolygonHighlight(layerId);
        if (aoiMode) {
            reapplyAnalysisSelectionStyles();
        }
    }
    updateSVHoverTooltips(layers.vector[layerId], layerId, config);
    syncMultiLayerMapPresentation(map, layers);

    const controlsContainer = document
        .querySelector('.social-vulnerability-btn')
        ?.nextElementSibling?.querySelector('.layer-controls');
    if (controlsContainer) controlsContainer.style.display = 'block';

    if (window.currentInfoPanel) {
        window.currentInfoPanel.addLayer(layerId, {
            id: layerId,
            name: legendName,
            type: 'sv-vector',
            selectedAttribute: CUSTOM_OVERALL_SCORE_FIELD,
            opacity,
            layer: layers.vector[layerId],
            featureCount: countSVLayerFeatures(layers.vector[layerId]),
            customOverallSelection: geojson?._customOverallMeta?.selection || null
        });
        if (!window.currentInfoPanel.isVisible) {
            window.currentInfoPanel.show();
        }
        window.currentInfoPanel.setActiveTab('layers');
    }
}

function hideCustomOverallVisibility(map, layers, removeLegendEntry, restoreOfficial = true) {
    const layerId = CUSTOM_OVERALL_LAYER_ID;
    const layer = layers.vector[layerId];
    if (layer) {
        removeSubindicatorMapExtras(map, layer);
        removeCadastreChoroplethOutline(map, layer);
        clearPolygonSelection(layerId, layers);
        if (map.hasLayer(layer)) map.removeLayer(layer);
        removeLegendEntry?.(layerId);
        delete layers.vector[layerId];
    }
    activeSVLayers.delete(layerId);
    if (currentSVLayer === layerId) {
        currentSVLayer = activeSVLayers.size ? Array.from(activeSVLayers).at(-1) : null;
    }
    if (window.currentInfoPanel) {
        window.currentInfoPanel.removeLayer(layerId);
    }
    syncMultiLayerMapPresentation(map, layers);

    const toggle = document.getElementById(layerId);
    if (toggle) {
        toggle.checked = false;
        toggle.disabled = false;
    }
    if (restoreOfficial && svCustomOverallOfficialWasChecked) {
        const overallToggle = document.getElementById(SV_OVERALL_LAYER_ID);
        if (overallToggle && !overallToggle.checked && !overallToggle.disabled) {
            overallToggle.checked = true;
            overallToggle.dispatchEvent(new Event('change'));
        }
    }
}

function hideCustomOverallLayer(map, layers, removeLegendEntry) {
    hideCustomOverallVisibility(map, layers, removeLegendEntry, false);
    const row = document.getElementById('svCustomOverallRow');
    if (row) row.hidden = true;
    const rowLabel = row?.querySelector('.sv-layer-toggle-text');
    if (rowLabel) rowLabel.textContent = 'Custom Overall Index';
    const toggle = document.getElementById(CUSTOM_OVERALL_LAYER_ID);
    if (toggle) {
        toggle.checked = false;
        toggle.disabled = true;
    }
    svCustomOverallOfficialWasChecked = false;
}


const ESCALATION_TIME_SLIDER_CONTROL = 'escalationTimeSlider';
const ESCALATION_STATUS_COLORS = {
    open: '#2ecc71',
    full: '#bdc3c7',
    other: '#95a5a6',
    potential: '#95a5a6'
};
const ESCALATION_POPUP_FIELDS = [
    { key: 'structure_type', label: 'Structure type' },
    { key: 'capacity', label: 'Capacity' },
    { key: 'male', label: 'Male' },
    { key: 'female', label: 'Female' },
    { key: 'focal', label: 'Focal' }
];
const ESCALATION_SNAPSHOTS = [
    { id: 'snapshot_09_03_26', label: '09/03/26', url: 'data/CS_DATA_09_03_26_full.geojson' },
    { id: 'snapshot_10_03_26', label: '10/03/26', url: 'data/CS_DATA_10_03_26_full.geojson' },
    {
        id: 'snapshot_24_08_26',
        label: '24/08/26',
        url: 'data/Lebanon_IDP_All_Cadasters - 24 August 2026.geojson',
        forceStatus: 'potential',
        titleKeys: ['Cadaster Name', 'Cadaster Zone'],
        popupFields: [
            { key: 'IDPs Outside Shelters', label: 'IDPs Outside Shelters' },
            { key: 'Families Outside Shelters', label: 'Families Outside Shelters' }
        ]
    },
    { id: 'snapshot_03_09_26', label: '03/09/26', url: 'data/IDPs_Inside_CS_03_09_26.geojson' }
];
const ESCALATION_DEFAULT_SNAPSHOT_INDEX = ESCALATION_SNAPSHOTS.length - 1;
const ESCALATION_SNAPSHOT_URLS = Object.fromEntries(
    ESCALATION_SNAPSHOTS.map(snapshot => [snapshot.id, snapshot.url])
);
let escalationLoadToken = 0;

// Unified polygon outline style for Social Vulnerability polygon layers.
const SV_OUTLINE_COLOR = '#374151';
const SV_OUTLINE_WEIGHT = 0.5;
const SV_OUTLINE_OPACITY = 1;
const SV_OUTLINE_CADASTRE_COLOR = '#6b7280';
const SV_OUTLINE_CADASTRE_WEIGHT = 0.3;
const SV_OUTLINE_CADASTRE_OPACITY = 0.7;
const SV_OUTLINE_PEACE_CADASTRE_COLOR = '#4b5563';
const SV_OUTLINE_PEACE_CADASTRE_WEIGHT = 0.45;
const SV_OUTLINE_PEACE_CADASTRE_OPACITY = 0.9;

const SV_SERVICE_DISABLE_CLUSTERING_AT_ZOOM = 13;
/** With more than two themes at cadastre, keep clusters until the user is closer. */
const SV_CLUSTER_BREAK_ZOOM_SIMPLIFIED = 15;
const SV_FOREST_FIRE_GRID_CELL_PX_SIMPLIFIED = 96;

function svHoverTooltipsSuppressed() {
    return activeSVLayers.size > 1;
}

function cadastreMapIsSimplified() {
    return getActiveAdminResolution() === 'cadastre' && activeSVLayers.size > 2;
}

function getSVClusterBreakZoom() {
    return cadastreMapIsSimplified()
        ? SV_CLUSTER_BREAK_ZOOM_SIMPLIFIED
        : SV_SERVICE_DISABLE_CLUSTERING_AT_ZOOM;
}

function getForestFireGridCellPx() {
    return cadastreMapIsSimplified()
        ? SV_FOREST_FIRE_GRID_CELL_PX_SIMPLIFIED
        : SV_FOREST_FIRE_GRID_CELL_PX;
}
const SV_SERVICE_CADASTRE_OUTLINE_MAX_ZOOM = 12;
/** Icon layers (Climate, Service) skip cadastre polygon chrome until this zoom. */
const SV_ICON_CADASTRE_POLYGON_MIN_ZOOM = 11;
const SV_SERVICE_MARKER_SIZE_DEFAULT = 22;
const SV_SERVICE_MARKER_SIZE_AGGREGATE = 32;
const SV_SERVICE_MARKER_SIZE_UNCLUSTERED_CADASTRE = 26;
const SV_SANDBOX_SINGLE_COLOR_RAMP_ID = 'whiteToDarkRed';
const SV_SANDBOX_SERVICE_SYMBOL_COLORS = ['#fecaca', '#f87171', '#991b1b'];
const FOREST_FIRE_CLASS_COUNT = 3;
const FOREST_FIRE_ICON_URLS = [
    'assets/forest-fire-low.svg',
    'assets/forest-fire-medium.svg',
    'assets/forest-fire-high.svg'
];
const SERVICE_SYMBOL_ICON_URLS = [
    'assets/service-symbol-low.svg',
    'assets/service-symbol-medium.svg',
    'assets/service-symbol-high.svg'
];
function getClassIconUrls(config) {
    if (Array.isArray(config?.classIcons) && config.classIcons.length) {
        return config.classIcons;
    }
    if (Array.isArray(config?.forestFireIcons) && config.forestFireIcons.length) {
        return config.forestFireIcons;
    }
    return FOREST_FIRE_ICON_URLS;
}

function getServiceSymbolIconUrls(config) {
    if (Array.isArray(config?.classIcons) && config.classIcons.length) {
        return config.classIcons;
    }
    return SERVICE_SYMBOL_ICON_URLS;
}
const FOREST_FIRE_MARKER_SIZE_DEFAULT = 28;
const FOREST_FIRE_MARKER_SIZE_AGGREGATE = 42;
const FOREST_FIRE_MARKER_SIZE_UNCLUSTERED_CADASTRE = 36;
/** Service (!), Climate (tree), Gender (diamond): center when alone; side-by-side when several are on. */
const ICON_PAIR_LAYER_IDS = ['svAdmin4Layer', 'svClimateLayer', 'svGenderLayer'];
const ICON_PAIR_SIDE_LNG_FRAC = 0.12;
/** Slightly wider geographic step when all three share a unit. */
const ICON_PAIR_SIDE_LNG_FRAC_TRIPLE = 0.15;
/** Zoom where paired icons reach full base size. */
const ICON_SIZE_ZOOM_FULL = 11;
/** Zoom at/below which paired icons use the minimum scale. */
const ICON_SIZE_ZOOM_MIN = 7;
const ICON_SIZE_ZOOM_SCALE_MIN = 0.42;
/** Extra shrink when 2 or 3 icon layers share a unit (index = active count). */
const ICON_MULTI_COUNT_SCALE = [1, 1, 0.82, 0.68];
const ICON_PAIR_MIN_CENTER_GAP_FRAC = 0.92;
/** Pane above markers so AOI/info clicks hit polygons, not icons/clusters. */
const SV_HIT_PANE_NAME = 'svHitPane';
const SV_HIT_PANE_Z_INDEX = 625;
/** Visible cadastre/admin outlines sit above fills, below markers (overlayPane = 400, markerPane = 600). */
const SV_OUTLINE_PANE_NAME = 'svOutlinePane';
const SV_OUTLINE_PANE_Z_INDEX = 450;
/** Displacement cluster icons sit below Climate / Service / Gender markers (markerPane = 600). */
const SV_DISPLACEMENT_CLUSTER_PANE_NAME = 'svDisplacementClusterPane';
const SV_DISPLACEMENT_CLUSTER_PANE_Z_INDEX = 550;
/** Keep theme icons above other markers that share markerPane. */
const SV_ICON_MARKER_Z_INDEX_OFFSET = 1200;
let svCustomOverallOfficialWasChecked = false;

function usesServiceMarkerClustering(resolution = getActiveAdminResolution()) {
    return resolution === 'cadastre';
}

function usesForestFireMarkerClustering(resolution = getActiveAdminResolution()) {
    return resolution === 'cadastre';
}

function ensureSVHitPane(map) {
    if (!map?.createPane || typeof map.getPane !== 'function') return null;
    if (!map.getPane(SV_HIT_PANE_NAME)) {
        const pane = map.createPane(SV_HIT_PANE_NAME);
        pane.style.zIndex = String(SV_HIT_PANE_Z_INDEX);
    }
    return SV_HIT_PANE_NAME;
}

function ensureSVOutlinePane(map) {
    if (!map?.createPane || typeof map.getPane !== 'function') return null;
    if (!map.getPane(SV_OUTLINE_PANE_NAME)) {
        const pane = map.createPane(SV_OUTLINE_PANE_NAME);
        pane.style.zIndex = String(SV_OUTLINE_PANE_Z_INDEX);
        pane.style.pointerEvents = 'none';
    }
    return SV_OUTLINE_PANE_NAME;
}

function usesCadastrePolygonRendering(config = null) {
    if (config?.thinBoundaries) return true;
    return Boolean(config?.type === 'sv-vector' && getActiveAdminResolution() === 'cadastre');
}

function usesCadastreCanvasFill(config = null) {
    if (!usesCadastrePolygonRendering(config)) return false;
    const mode = config?.renderMode;
    return mode !== 'stripe-pattern' && mode !== 'service-pattern';
}

function getCadastreCanvasRenderer() {
    if (typeof L?.canvas !== 'function') return null;
    if (!getCadastreCanvasRenderer._shared) {
        getCadastreCanvasRenderer._shared = L.canvas({ padding: 0.5 });
    }
    return getCadastreCanvasRenderer._shared;
}

function getCadastrePolygonGeoJsonOptions({ interactive, pane, useCanvas = true } = {}) {
    const options = { smoothFactor: 0 };
    if (interactive === false) options.interactive = false;
    if (pane) options.pane = pane;
    if (useCanvas) {
        const renderer = getCadastreCanvasRenderer();
        if (renderer) options.renderer = renderer;
    }
    return options;
}

function getSVFillStyleOptions(config, extra = {}) {
    const cadastre = usesCadastrePolygonRendering(config);
    return {
        skipTooltips: extra.skipTooltips !== false,
        hideOutline: extra.hideOutline === true && !cadastre,
        sealFillGaps: extra.sealFillGaps !== false && cadastre
    };
}

function getCadastreVisualOutlineLayer(layer) {
    if (!layer) return null;
    return layer._svVisualOutlineLayer
        || layer._svAdminOutlineLayer?._svVisualOutlineLayer
        || null;
}

function cadastreGrayOutlinesShouldShow(map, _layer, _config) {
    return Boolean(map);
}

function updateCadastreOutlineVisibility(map, layer, config) {
    const outline = getCadastreVisualOutlineLayer(layer);
    if (!map || !outline) return;
    const shouldShow = cadastreGrayOutlinesShouldShow(map, layer, config);
    const isShown = map.hasLayer(outline);
    if (shouldShow && !isShown) outline.addTo(map);
    else if (!shouldShow && isShown) map.removeLayer(outline);
}

function attachCadastreOutlineZoomSync(map, layer, config) {
    if (!map || !layer) return;
    detachCadastreOutlineZoomSync(map, layer);
    const handler = () => updateCadastreOutlineVisibility(map, layer, config);
    layer._svCadastreChoroplethOutlineZoomHandler = handler;
    map.on('zoomend', handler);
    updateCadastreOutlineVisibility(map, layer, config);
}

function detachCadastreOutlineZoomSync(map, layer) {
    if (!map || !layer?._svCadastreChoroplethOutlineZoomHandler) return;
    map.off('zoomend', layer._svCadastreChoroplethOutlineZoomHandler);
    layer._svCadastreChoroplethOutlineZoomHandler = null;
}

function ensureCadastreChoroplethOutline(layer, map, config) {
    if (!layer || !usesCadastrePolygonRendering(config)) return null;
    const existing = getCadastreVisualOutlineLayer(layer);
    if (existing) {
        attachCadastreOutlineZoomSync(map, layer, config);
        return existing;
    }
    const data = getSVPolygonSourceData(layer) || layer.layerData?.raw;
    if (!data?.features?.length) return null;

    const outlinePane = ensureSVOutlinePane(map);
    const visualLayer = L.geoJSON(data, {
        smoothFactor: 0,
        interactive: false,
        ...(outlinePane ? { pane: outlinePane } : {}),
        style: () => buildSVVisualOutlineStyle({ thinBoundaries: true })
    });
    layer._svVisualOutlineLayer = visualLayer;
    attachCadastreOutlineZoomSync(map, layer, config);
    return visualLayer;
}

function removeCadastreChoroplethOutline(map, layer) {
    if (!layer) return;
    detachCadastreOutlineZoomSync(map, layer);
    if (layer._svAdminOutlineLayer) {
        detachCadastreOutlineZoomSync(map, layer._svAdminOutlineLayer);
    }
    const outline = layer._svVisualOutlineLayer;
    if (map && outline && map.hasLayer(outline)) map.removeLayer(outline);
}

function ensureSVDisplacementClusterPane(map) {
    if (!map?.createPane || typeof map.getPane !== 'function') return null;
    if (!map.getPane(SV_DISPLACEMENT_CLUSTER_PANE_NAME)) {
        const pane = map.createPane(SV_DISPLACEMENT_CLUSTER_PANE_NAME);
        pane.style.zIndex = String(SV_DISPLACEMENT_CLUSTER_PANE_Z_INDEX);
    }
    return SV_DISPLACEMENT_CLUSTER_PANE_NAME;
}

/** Click target only — no visible stroke, so borders cannot draw over icons. */
function buildSVHitPolygonStyle() {
    return {
        color: '#111827',
        weight: 0,
        opacity: 0,
        fill: true,
        fillColor: '#111827',
        fillOpacity: 0.01
    };
}

function buildSVVisualOutlineStyle({ thinBoundaries = false } = {}) {
    return {
        color: thinBoundaries ? SV_OUTLINE_CADASTRE_COLOR : SV_OUTLINE_COLOR,
        weight: thinBoundaries ? SV_OUTLINE_CADASTRE_WEIGHT : SV_OUTLINE_WEIGHT,
        opacity: thinBoundaries ? SV_OUTLINE_CADASTRE_OPACITY : SV_OUTLINE_OPACITY,
        fill: false,
        fillOpacity: 0
    };
}

function createSVHitPolygonLayer(geoJsonData, { map = null, thinBoundaries = false } = {}) {
    const hitPane = ensureSVHitPane(map);
    const outlinePane = ensureSVOutlinePane(map);
    const cadastreOpts = thinBoundaries
        ? getCadastrePolygonGeoJsonOptions({ useCanvas: false })
        : {};
    const hitLayer = L.geoJSON(geoJsonData, {
        ...cadastreOpts,
        ...(hitPane ? { pane: hitPane } : {}),
        interactive: true,
        style: () => buildSVHitPolygonStyle()
    });
    const visualLayer = L.geoJSON(geoJsonData, {
        ...(thinBoundaries ? { smoothFactor: 0 } : {}),
        ...(outlinePane ? { pane: outlinePane } : {}),
        interactive: false,
        style: () => buildSVVisualOutlineStyle({ thinBoundaries })
    });
    hitLayer._svVisualOutlineLayer = visualLayer;
    hitLayer._svKeepOutlinesWhenZoomedOut = true;
    hitLayer.on('add', () => {
        const hostMap = hitLayer._map;
        if (!hostMap) return;
        ensureSVOutlinePane(hostMap);
        updateCadastreOutlineVisibility(hostMap, hitLayer, { thinBoundaries });
    });
    hitLayer.on('remove', () => {
        const hostMap = visualLayer?._map;
        if (hostMap && visualLayer && hostMap.hasLayer(visualLayer)) {
            hostMap.removeLayer(visualLayer);
        }
    });
    return hitLayer;
}

function applySVHitPolygonStyle(outlineLayer, { thinBoundaries = false } = {}) {
    if (!outlineLayer?.eachLayer) return;
    const hitStyle = buildSVHitPolygonStyle();
    outlineLayer.eachLayer(featureLayer => {
        if (typeof featureLayer.setStyle === 'function') {
            featureLayer.setStyle(hitStyle);
        }
        if (featureLayer?.options) {
            featureLayer.options.interactive = true;
        }
    });
    const visualLayer = outlineLayer._svVisualOutlineLayer;
    if (visualLayer?.eachLayer) {
        const visualStyle = buildSVVisualOutlineStyle({ thinBoundaries });
        visualLayer.eachLayer(featureLayer => {
            if (typeof featureLayer.setStyle === 'function') {
                featureLayer.setStyle(visualStyle);
            }
            if (featureLayer?.options) {
                featureLayer.options.interactive = false;
            }
        });
    }
}

function getSVPolygonInteractionLayer(loadedLayer) {
    if (!loadedLayer) return null;
    if (isColorOnlyMode() && loadedLayer._svChoroplethFillLayer) {
        return loadedLayer._svChoroplethFillLayer;
    }
    return (
        loadedLayer._svAdminOutlineLayer ||
        loadedLayer._svHitPolygonLayer ||
        loadedLayer._svChoroplethFillLayer ||
        loadedLayer
    );
}

function layerDefersCadastrePolygons(config) {
    return usesCadastrePolygonRendering(config)
        && (config?.renderMode === 'forest-fire-symbol' || config?.renderMode === 'service-symbol');
}

function cadastreIconPolygonsShouldShow(map, config) {
    if (!layerDefersCadastrePolygons(config)) return true;
    // Climate/Gender cadastre icons use grid clusters + interactive markers.
    // Building SVG hit/visual copies of 400k-vertex polygons is the 10–15s stall.
    if (config?.renderMode === 'forest-fire-symbol') return false;
    if (isColorOnlyMode()) return false;
    return Boolean(map && typeof map.getZoom === 'function' && map.getZoom() >= SV_ICON_CADASTRE_POLYGON_MIN_ZOOM);
}

function bindSVIconPolygonInteractions(outline, config, layerId, layers) {
    if (!outline || outline._svIconPolygonInteractionsBound) return;
    outline._svIconPolygonInteractionsBound = true;
    addInfoPopupHandler(outline, config?.layerType || 'sv-default');
    if (layerId && layers) {
        attachPolygonSelectionHandlers(layerId, outline, layers, config);
    }
}

function ensureSVIconPolygonChrome(layer, map, config, layerId, layers) {
    if (!layer) return null;
    if (layer._svAdminOutlineLayer) {
        bindSVIconPolygonInteractions(layer._svAdminOutlineLayer, config, layerId, layers);
        return layer._svAdminOutlineLayer;
    }
    const data = getSVPolygonSourceData(layer);
    if (!data?.features?.length) return null;
    const outline = createSVHitPolygonLayer(data, {
        map,
        thinBoundaries: usesCadastrePolygonRendering(config)
    });
    layer._svAdminOutlineLayer = outline;
    layer._svCadastreOutlineLayer = outline;
    bindSVIconPolygonInteractions(outline, config, layerId, layers);
    return outline;
}

function syncSVIconCadastrePolygons(map, layer, config, layerId, layers) {
    if (!map || !layer || !layerDefersCadastrePolygons(config)) return;
    if (cadastreIconPolygonsShouldShow(map, config)) {
        const outline = ensureSVIconPolygonChrome(layer, map, config, layerId, layers);
        if (outline && !map.hasLayer(outline)) outline.addTo(map);
        applySVHitPolygonStyle(outline, { thinBoundaries: true });
        return;
    }
    if (layer._svAdminOutlineLayer && map.hasLayer(layer._svAdminOutlineLayer)) {
        map.removeLayer(layer._svAdminOutlineLayer);
    }
}

function attachSVIconCadastrePolygonZoomSync(map, layer, config, layerId, layers) {
    if (!map || !layer || !layerDefersCadastrePolygons(config)) return;
    detachSVIconCadastrePolygonZoomSync(map, layer);
    const handler = () => syncSVIconCadastrePolygons(map, layer, config, layerId, layers);
    layer._svIconCadastrePolygonZoomHandler = handler;
    map.on('zoomend', handler);
}

function detachSVIconCadastrePolygonZoomSync(map, layer) {
    if (!map || !layer?._svIconCadastrePolygonZoomHandler) return;
    map.off('zoomend', layer._svIconCadastrePolygonZoomHandler);
    layer._svIconCadastrePolygonZoomHandler = null;
}

/**
 * Setup all layer controls and their event listeners
 * @param {Object} map - Leaflet map instance
 * @param {Object} layers - Object to store all layers
 * @param {Object} colorScales - Color scales for raster layers
 * @param {Function} addLegendEntry - Function to add a legend entry
 * @param {Function} removeLegendEntry - Function to remove a legend entry
 * @param {Function} updateLegend - Legacy function to update legend (single layer)
 * @param {Function} hideLegend - Function to clear legend
 * @param {Object} infoPanel - Info panel instance
 */
export function setupLayerControls(map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend, infoPanel = null) {
    window.currentInfoPanel = infoPanel;
    window.addLegendEntry = addLegendEntry;
    window.removeLegendEntry = removeLegendEntry;
    window.addEventListener('lb-theme-change', () => {
        Object.keys(layerConfig).forEach(layerId => {
            const config = layerConfig[layerId];
            if (config?.renderMode !== 'stripe-pattern') return;
            svPatternCache.delete(layerId);
            const entry = layers?.vector?.[layerId];
            const leafletLayer = entry?.leafletLayer;
            if (!leafletLayer || !map.hasLayer(leafletLayer)) return;
            const opacity = typeof entry.opacity === 'number'
                ? entry.opacity
                : (leafletLayer.options?.fillOpacity ?? 0.7);
            applySVStripePatternStyle(layerId, leafletLayer, config, opacity, map, addLegendEntry);
        });
        Object.keys(layerConfig).forEach(layerId => {
            const config = layerConfig[layerId];
            if (config?.renderMode !== 'forest-fire-symbol') return;
            const leafletLayer = layers?.vector?.[layerId]?.leafletLayer;
            if (!leafletLayer || !map.hasLayer(leafletLayer)) return;
            updateSVForestFireMarkerIconSizes(map, leafletLayer, layers);
            if (leafletLayer._svUsesForestFireGrid) {
                syncSVForestFireCadastreIcons(map, leafletLayer, layers);
            }
            leafletLayer._svForestFireClusterLayer?.refreshClusters?.();
        });
    });
    // Initialize layer handlers
    Object.keys(layerConfig).forEach(layerId => {
        const config = layerConfig[layerId];
        
        // Skip composite SV layers (radio toggles); stressor choropleth layers use setupLayerToggle.
        if (config.type === 'sv-vector' && !config.stressorLayer) {
            return;
        }
        
        setupLayerToggle(layerId, map, layers, colorScales, addLegendEntry, removeLegendEntry);
        
        // Setup opacity control if configured
        if (config.opacityControl && config.opacityDisplay) {
            setupOpacityControl(config.opacityControl, config.opacityDisplay, layerId, layers, addLegendEntry, updateLegend);
        }
        
        // Setup vector layer attribute and color controls
        if (config.type === 'vector' && config.attributeSelector && (config.colorRampSelector || config.fixedColorRamp)) {
            setupVectorControls(layerId, map, layers, config, addLegendEntry, updateLegend);
        }

        if (config.type === 'point' && config.colorRampSelector) {
            setupPointControls(layerId, map, layers, config, addLegendEntry, updateLegend);
        }

        // Special setup for Escalation layer
        if (layerId === 'escalationLayer') {
            setupEscalationControls(map, layers, config);
            
            // Auto-load Escalation layer if its checkbox is checked on startup
            const escCheckbox = document.getElementById('escalationLayer');
            if (escCheckbox && escCheckbox.checked) {
                escCheckbox.dispatchEvent(new Event('change'));
            }
        }

        if (layerId === 'roadStatusLayer') {
            setupRoadStatusControls(map, layers, config);
            const roadCheckbox = document.getElementById('roadStatusLayer');
            if (roadCheckbox && roadCheckbox.checked) {
                roadCheckbox.dispatchEvent(new Event('change'));
            }
        }
        if (layerId === 'ttfHotspotsLayer') {
            const ttfCheckbox = document.getElementById('ttfHotspotsLayer');
            if (ttfCheckbox && ttfCheckbox.checked) {
                ttfCheckbox.dispatchEvent(new Event('change'));
            }
        }
        if (layerId === 'populationLayer') {
            setupPopulationLayerToggle(layerId, map, layers, colorScales, addLegendEntry, removeLegendEntry);
        }
    });
    
    // Setup Social Vulnerability radio button controls
    setupSVRadioControls(map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend);
    
    // Setup point layer property selector
    setupPointLayerSelector(layers);
    
    // Auto-load Admin Level 1 Social-Vulnerability on startup
    autoLoadSVAdmin1(map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend);
}

function isDropdownSectionOpen(buttonSelector) {
    const btn = document.querySelector(buttonSelector);
    if (!btn) return false;
    const panel = btn.nextElementSibling;
    return Boolean(
        btn.classList.contains('active') &&
        panel &&
        panel.classList.contains('dropdown-container') &&
        panel.style.display === 'block'
    );
}

function syncSVSubindicatorPanelsVisibility() {
    const compositeOpen = isDropdownSectionOpen('.social-vulnerability-btn');
    const stressorsOpen = isDropdownSectionOpen('.stressors-section-btn');

    document.querySelectorAll('[data-subindicator-layer]').forEach(wrap => {
        const layerId = wrap.dataset.subindicatorLayer;
        const layerOn = Boolean(document.getElementById(layerId)?.checked);
        const isStressorPanel = wrap.classList.contains('sv-stressor-subindicators-wrap');
        const sectionOpen = isStressorPanel ? stressorsOpen : compositeOpen;
        const peaceApplicable =
            layerId !== 'svAdmin3Layer' ||
            (supportsPeaceSubindicators(layerConfig.svAdmin3Layer) &&
                getPeaceSubindicatorOptions().length > 0);
        const economicApplicable =
            layerId !== 'svAdmin2Layer' || getEconomicSubindicatorOptions().length > 0;
        const serviceApplicable =
            layerId !== 'svAdmin4Layer' || supportsServiceSubindicators();
        const displacementApplicable =
            layerId !== 'svAdmin1Layer' || getDisplacementSubindicatorOptions().length > 0;
        const themeApplicable =
            !THEME_SUBINDICATOR_LAYER_IDS.includes(layerId) || supportsThemeSubindicators(layerId);
        wrap.hidden =
            !sectionOpen ||
            !layerOn ||
            !peaceApplicable ||
            !economicApplicable ||
            !serviceApplicable ||
            !displacementApplicable ||
            !themeApplicable;
        if (!wrap.hidden) {
            renderSVSubindicatorPanel(layerId);
        }
    });
}

window.syncSVSubindicatorPanelsVisibility = syncSVSubindicatorPanelsVisibility;

/**
 * Setup Social Vulnerability radio button controls
 */
function setupSVRadioControls(map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend) {
    const svToggles = document.querySelectorAll('input[name="svLayer"]');
    setupSVResolutionSelector(map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend);
    setupSVServicePriorityToggle(layers);
    syncSVServicePriorityControl();

    svToggles.forEach(toggle => {
        toggle.addEventListener('change', async function(event) {
            if (blockCompositeSandboxNavigation()) {
                this.checked = !this.checked;
                return;
            }
            if (event.isTrusted) {
                revealActiveLayersFromWelcome();
            }
            const layerId = this.id;
            const config = layerConfig[layerId];

            if (!config?.url || !config?.svAttribute) {
                this.checked = false;
                syncSVServicePriorityControl();
                return;
            }

            if (this.checked) {
                // Color mode stays on the layer it was turned on for. Choosing a
                // different layer drops color mode so that layer loads in its
                // default style (circles, stripes, symbols, glow, or fill).
                // Displacement stays in its circle form and does not enter color mode.
                const leaveColorForNewLayer =
                    layerId !== DISPLACEMENT_LAYER_ID &&
                    event.isTrusted &&
                    isColorOnlyMode() &&
                    getIsolatedLayerId() !== layerId;
                applySVLayerExclusivity(layerId);
                currentSVLayer = layerId;
                if (isColorOnlyMode() && !leaveColorForNewLayer && layerId !== DISPLACEMENT_LAYER_ID) {
                    setIsolatedLayerId(layerId);
                }
                if (leaveColorForNewLayer) {
                    await setColorOnlyMode(false);
                }
                const loadVersion = svResolutionVersion;
                await loadSVLayer(layerId, map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend, loadVersion);
                if (loadVersion !== svResolutionVersion || !this.checked) {
                    syncSVServicePriorityControl();
                    return;
                }
                activeSVLayers.add(layerId);
                currentSVLayer = layerId;
                if (isColorOnlyMode() && layerId !== DISPLACEMENT_LAYER_ID) {
                    setIsolatedLayerId(layerId);
                }
            } else {
                if (layers.vector[layerId]) {
                    removeSubindicatorMapExtras(map, layers.vector[layerId]);
                    if (config?.renderMode === 'proportional-circles') {
                        detachSVDisplacementZoom(map, layers.vector[layerId]);
                    }
                    if (config?.renderMode === 'stripe-pattern' || config?.renderMode === 'service-pattern') {
                        detachSVPatternZoom(map, layers.vector[layerId]);
                        const patternCache = svPatternCache.get(layerId);
                        disposeSocioStripePatterns(patternCache);
                        svPatternCache.delete(layerId);
                    }
                    removeSVAuxiliaryLayers(map, layers.vector[layerId]);
                    clearPolygonSelection(layerId, layers);
                    map.removeLayer(layers.vector[layerId]);
                    removeLegendEntry(layerId);
                    delete layers.vector[layerId];
                }
                if (window.currentInfoPanel) {
                    window.currentInfoPanel.removeLayer(layerId);
                }
                activeSVLayers.delete(layerId);
                if (currentSVLayer === layerId) {
                    currentSVLayer = activeSVLayers.size ? Array.from(activeSVLayers).at(-1) : null;
                }
                if (isColorOnlyMode()) {
                    const isolated = getIsolatedLayerId();
                    const userLeftColorLayer =
                        event.isTrusted && (layerId === isolated || !currentSVLayer);
                    if (userLeftColorLayer) {
                        await setColorOnlyMode(false);
                    } else {
                        setIsolatedLayerId(currentSVLayer);
                    }
                }
                if (ICON_PAIR_LAYER_IDS.includes(layerId)) {
                    syncIconPairMarkerPositions(map, layers);
                }
            }

            const controlsContainer = document.querySelector('.social-vulnerability-btn').nextElementSibling.querySelector('.layer-controls');
            if (controlsContainer) {
                controlsContainer.style.display = activeSVLayers.size > 0 ? 'block' : 'none';
            }

            syncSVServicePriorityControl();
            if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                window.syncSVSubindicatorPanelsVisibility();
            }
            syncMultiLayerMapPresentation(map, layers);
            void syncCompositeSandboxPanel(currentSVLayer, getActiveAdminResolution());
        });
    });

    configureSVSubindicators({
        isLayerActive: layerId => activeSVLayers.has(layerId),
        onChange: layerId => {
            if (usesCustomComposite(layerId)) return;
            void refreshSVLayerForDisplay(layerId, map, layers, addLegendEntry);
            if (layerId === 'populationLayer') {
                refreshPopulationChoropleth(map, layers, addLegendEntry);
            }
        }
    });
    renderSVSubindicatorPanels();
    
    // Setup Social-Vulnerability opacity control
    setupSVOpacityControl(map, layers, addLegendEntry, updateLegend);
    
    // Setup Social-Vulnerability color ramp selector
    setupSVColorRampSelector(map, layers, addLegendEntry, updateLegend);

    [
        'svAdmin3Layer',
        'svAdmin1Layer',
        'svAdmin2Layer',
        'svAdmin4Layer',
        ...THEME_SUBINDICATOR_LAYER_IDS
    ].forEach(layerId => {
        const cb = document.getElementById(layerId);
        if (!cb) return;
        cb.addEventListener('change', () => {
            if (cb.checked) {
                renderSVSubindicatorPanel(layerId);
            }
            if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                window.syncSVSubindicatorPanelsVisibility();
            }
            syncSVPermanentScoreLabels(map, layers);
        });
    });

    initCompositeWeightSandbox({
        map,
        layers,
        getActiveResolution: getActiveAdminResolution,
        getCurrentCompositeLayerId: () => currentSVLayer,
        isLayerActive: layerId => activeSVLayers.has(layerId),
        getLayerGeoJson: layerId => {
            const layer = layers.vector[layerId];
            return layer?.layerData?.raw || layer?._svPolygonGeoJson || null;
        },
        getSourceLayerGeoJson: (sourceLayerId, resolution) =>
            getSourceLayerGeoJson(sourceLayerId, resolution, layers),
        refreshSandboxLayer: layerId => refreshSandboxLayer(layerId, map, layers, addLegendEntry),
        refreshSandboxLayers: async layerIds => {
            for (const layerId of layerIds || []) {
                if (!activeSVLayers.has(layerId)) continue;
                await refreshSandboxLayer(layerId, map, layers, addLegendEntry);
            }
        },
        clearSandboxScoreFields: () => clearSandboxScoreFields(layers)
    });
    void syncCompositeSandboxPanel(currentSVLayer, getActiveAdminResolution());

    if (CUSTOM_OVERALL_BUILDER_ENABLED) {
        initCustomOverallBuilder({
            map,
            layers,
            getActiveResolution: getActiveAdminResolution,
            isWeightSandboxLocked: () => blockCustomOverallForSandbox(),
            getSourceLayerGeoJson: (sourceLayerId, resolution) =>
                getSourceLayerGeoJson(sourceLayerId, resolution, layers),
            getOverallGeoJson: resolution =>
                getSourceLayerGeoJson(SV_OVERALL_LAYER_ID, resolution, layers),
            showCustomOverallLayer: (geojson, options) =>
                showCustomOverallLayer(geojson, map, layers, addLegendEntry, removeLegendEntry, options),
            hideCustomOverallVisibility: () =>
                hideCustomOverallVisibility(map, layers, removeLegendEntry),
            hideCustomOverallLayer: () =>
                hideCustomOverallLayer(map, layers, removeLegendEntry)
        });
    }

    initMapDisplayControls({
        refreshActiveLayersForDisplay: () => refreshActiveSVLayersForDisplay(map, layers, addLegendEntry),
        rebuildActiveLayerStyles: () => rebuildActiveSVLayerStyles(map, layers, addLegendEntry),
        syncLabels: () => syncMapDisplayLabels(map, layers),
        enforceColorOnlySingleLayer: () => enforceColorOnlySingleLayer(map, layers, removeLegendEntry),
        isolateSvLayer: layerId => isolateSvLayer(layerId, map, layers, removeLegendEntry),
        getCurrentSvLayerId: () => currentSVLayer
    });

    // AOI (area of interest) — core analysis feature; providers keep it sandbox-free.
    configureAoiProviders({
        getMap: () => map,
        getLayers: () => layers,
        getActiveInfoLayers: () => window.currentInfoPanel?.activeLayers?.values?.() ?? [],
        getScoreAttribute: infoLayer => {
            if (!infoLayer) return null;
            if (['escalationLayer', 'roadStatusLayer', 'ttfHotspotsLayer', 'pilotZonesLayer', 'yellowLineLayer', INTERVENTION_MAPPING_LAYER_ID].includes(infoLayer.id)) {
                return null;
            }
            return (
                infoLayer.selectedAttribute ||
                layerConfig[infoLayer.id]?.svAttribute ||
                null
            );
        },
        getLeafletLayer: infoLayer => {
            const leafletLayer = infoLayer?.layer;
            if (!leafletLayer) return null;
            return (
                leafletLayer._svAdminOutlineLayer ||
                leafletLayer._svHitPolygonLayer ||
                leafletLayer._svChoroplethFillLayer ||
                leafletLayer
            );
        },
        getColorSpec: (infoLayer, leafletLayer) => {
            const root = infoLayer?.layer;
            return (
                root?.layerData?.colorSpec ||
                root?._svChoroplethFillLayer?.layerData?.colorSpec ||
                root?._svAdminOutlineLayer?.layerData?.colorSpec ||
                leafletLayer?.layerData?.colorSpec ||
                null
            );
        },
        getPillarBreakdown: properties => getSVPillarBreakdown(properties, layers),
        getGlobalThemeSums: () => getGlobalSVThemeSums(layers),
        getThemeGeoJson: layerId => getSourceLayerGeoJson(layerId, getActiveAdminResolution(), layers),
        isOverallLayer: layerId =>
            layerId === SV_OVERALL_LAYER_ID || layerId === CUSTOM_OVERALL_LAYER_ID,
        getActiveResolution: () => getActiveAdminResolution()
    });
    configureInfoPopupEnrichment(async properties => {
        const [themes, activeScores] = await Promise.all([
            getSVThemeScoresForFeature(properties, layers),
            buildActiveLayerPopupScores(properties, layers)
        ]);
        return {
            themes: themes?.themes || [],
            arabicName: themes?.arabicName || getArabicNameFromProperties(properties),
            activeScores,
            activeLayerIds: Array.from(activeSVLayers)
        };
    });
    configureAoiSpotlight({
        restyleActiveLayers: async () => {
            for (const layerId of Array.from(activeSVLayers)) {
                const layer = layers.vector[layerId];
                if (layer?.layerData) {
                    layer.layerData._styleSignature = null;
                }
                await refreshSVLayerForDisplay(layerId, map, layers, addLegendEntry);
            }
        }
    });
}

function getDefaultServicePriorityOnly(resolution = getActiveAdminResolution()) {
    return false;
}

function syncSVServicePriorityToggleState(resolution = getActiveAdminResolution()) {
    const toggle = document.getElementById(SV_SERVICE_PRIORITY_TOGGLE_ID);
    const priorityOn = getDefaultServicePriorityOnly(resolution);
    if (toggle) {
        toggle.classList.toggle('active', priorityOn);
        toggle.setAttribute('aria-pressed', priorityOn ? 'true' : 'false');
    }
    return priorityOn;
}

function isSVServicePriorityOnlyEnabled() {
    const toggle = document.getElementById(SV_SERVICE_PRIORITY_TOGGLE_ID);
    if (!toggle) return getDefaultServicePriorityOnly();
    return toggle.classList.contains('active');
}

function syncSVServicePriorityControl() {
    const serviceCb = document.getElementById('svAdmin4Layer');
    const wrap = document.getElementById('svServicePriorityWrap');

    const visible = Boolean(serviceCb && serviceCb.checked && !serviceCb.disabled);
    if (wrap) {
        wrap.hidden = !visible;
    }
}

function setupSVServicePriorityToggle(layers) {
    const toggle = document.getElementById(SV_SERVICE_PRIORITY_TOGGLE_ID);
    if (!toggle || toggle.dataset.initialized === 'true') return;

    toggle.dataset.initialized = 'true';
    syncSVServicePriorityToggleState();

    toggle.addEventListener('click', () => {
        const wrap = document.getElementById('svServicePriorityWrap');
        if (!wrap || wrap.hidden) return;
        const active = toggle.classList.toggle('active');
        toggle.setAttribute('aria-pressed', active ? 'true' : 'false');

        const serviceLayer = layers?.vector?.svAdmin4Layer;
        if (serviceLayer?._isSVServiceSymbolLayer) {
            applySVServicePriorityFilter(serviceLayer, active);
        }
    });
}

function revealActiveLayersFromWelcome() {
    window.currentInfoPanel?.revealActiveLayersFromWelcome?.();
}

function setupSVResolutionSelector(map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend) {
    const buttons = Array.from(document.querySelectorAll(SV_ADMIN_RESOLUTION_BUTTON_SELECTOR));
    const activeButton = buttons.find(button => button.classList.contains('active'));
    const resolution = activeButton?.dataset?.resolution || DEFAULT_SV_ADMIN_RESOLUTION;

    applySVResolution(
        resolution,
        map,
        layers,
        colorScales,
        addLegendEntry,
        removeLegendEntry,
        updateLegend,
        hideLegend,
        buttons
    );

    buttons.forEach(button => {
        button.addEventListener('click', async () => {
            revealActiveLayersFromWelcome();
            const selectedResolution = button.dataset?.resolution || DEFAULT_SV_ADMIN_RESOLUTION;
            await applySVResolution(
                selectedResolution,
                map,
                layers,
                colorScales,
                addLegendEntry,
                removeLegendEntry,
                updateLegend,
                hideLegend,
                buttons
            );
        });
    });
}

async function applySVResolution(resolution, map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend, resolutionButtons = null) {
    if (isSandboxComputing() || blockCompositeSandboxNavigation()) {
        return;
    }
    const resolutionForSandbox = SV_RESOLUTION_CONFIG[resolution] ? resolution : DEFAULT_SV_ADMIN_RESOLUTION;
    setSandboxResolution(resolutionForSandbox);
    await clearCustomOverallOnResolutionChange();
    sourceGeoJsonCache.clear();
    globalThemeSumsCache = { key: '', value: null };
    const requestVersion = ++svResolutionVersion;
    window.currentInfoPanel?.updateAnalysisAreaSelection?.();
    const selectedResolution = SV_RESOLUTION_CONFIG[resolution] ? resolution : DEFAULT_SV_ADMIN_RESOLUTION;
    const resolutionConfig = SV_RESOLUTION_CONFIG[selectedResolution];
    const buttons = resolutionButtons || Array.from(document.querySelectorAll(SV_ADMIN_RESOLUTION_BUTTON_SELECTOR));
    const previouslySelectedLayerIds = Array.from(document.querySelectorAll('input[name="svLayer"]:checked')).map(input => input.id);

    buttons.forEach(button => {
        const isActive = button.dataset?.resolution === selectedResolution;
        button.classList.toggle('active', isActive);
    });

    for (const layerId of SV_LAYER_IDS) {
        const currentLayer = layers.vector[layerId];
        if (currentLayer) {
            const currentConfig = layerConfig[layerId];
            if (currentConfig?.renderMode === 'proportional-circles') {
                detachSVDisplacementZoom(map, currentLayer);
            }
            if (currentConfig?.renderMode === 'stripe-pattern' || currentConfig?.renderMode === 'service-pattern') {
                detachSVPatternZoom(map, currentLayer);
                const patternCache = svPatternCache.get(layerId);
                disposeSocioStripePatterns(patternCache);
                svPatternCache.delete(layerId);
            }
            removeSubindicatorMapExtras(map, currentLayer);
            removeSVAuxiliaryLayers(map, currentLayer);
            clearPolygonSelection(layerId, layers);
            map.removeLayer(currentLayer);
            removeLegendEntry(layerId);
            delete layers.vector[layerId];
        }
        if (window.currentInfoPanel) {
            window.currentInfoPanel.removeLayer(layerId);
        }
        activeSVLayers.delete(layerId);
        const toggle = document.getElementById(layerId);
        if (toggle) {
            toggle.checked = false;
        }
    }

    currentSVLayer = null;
    svPillarLookupCache.clear();
    svPillarLookupInflight.clear();

    SV_LAYER_IDS.forEach(layerId => {
        const config = layerConfig[layerId];
        const base = SV_BASE_LAYER_CONFIG[layerId];
        const resolutionLayer = resolutionConfig[layerId];
        if (!config || !base || !resolutionLayer) return;

        config.url = resolutionLayer.url;
        config.svAttribute = resolutionLayer.svAttribute;
        config.fixedColorRamp = base.fixedColorRamp;
        config.legendName = base.legendName;
        if (resolutionLayer.legendName != null && resolutionLayer.legendName !== '') {
            config.legendName = resolutionLayer.legendName;
        }
        config.renderMode = base.renderMode === 'choropleth' ? undefined : base.renderMode;
        config.patternColor = base.patternColor;
        config.edgeFadeColors = base.edgeFadeColors;
        config.forestFireIcons = base.forestFireIcons;
        config.classIcons = base.classIcons;
        config.serviceSymbolColors = base.serviceSymbolColors;
        config.minRadius = base.minRadius;
        config.maxRadius = base.maxRadius;
        config.markerColor = base.markerColor;
        config.thinBoundaries = Boolean(resolutionLayer.thinBoundaries);
        if (layerId === 'svAdmin1Layer') {
            applyDisplacementCircleRadiusBounds(config, selectedResolution);
        }

        const toggle = document.getElementById(layerId);
        if (!toggle) return;
        if (layerId === CUSTOM_OVERALL_LAYER_ID) {
            toggle.disabled = !resolutionLayer.available || !isCustomOverallActive();
        } else {
            toggle.disabled = !resolutionLayer.available;
        }
    });

    syncSVServicePriorityToggleState(selectedResolution);
    syncSVServicePriorityControl();

    const controlsContainer = document.querySelector('.social-vulnerability-btn')?.nextElementSibling?.querySelector('.layer-controls');
    if (controlsContainer) {
        controlsContainer.style.display = 'none';
    }

    const selectedLayersStillAvailable = previouslySelectedLayerIds.filter(layerId => resolutionConfig[layerId]?.available);
    let layersToRestore = reconcileSVLayerSelection(selectedLayersStillAvailable);

    if (isColorOnlyMode()) {
        const keepDisplacement = layersToRestore.includes(DISPLACEMENT_LAYER_ID);
        const isolated = getIsolatedLayerId();
        if (isolated && layersToRestore.includes(isolated)) {
            layersToRestore = [isolated];
        } else if (layersToRestore.length > 0) {
            const fallback = layersToRestore.filter(id => id !== DISPLACEMENT_LAYER_ID).at(-1) || layersToRestore.at(-1);
            layersToRestore = [fallback];
            if (fallback !== DISPLACEMENT_LAYER_ID) {
                setIsolatedLayerId(fallback);
            }
        } else {
            await setColorOnlyMode(false);
        }
        if (keepDisplacement && !layersToRestore.includes(DISPLACEMENT_LAYER_ID)) {
            layersToRestore.push(DISPLACEMENT_LAYER_ID);
        }
    }

    for (const layerId of layersToRestore) {
        if (requestVersion !== svResolutionVersion) {
            return;
        }
        const toggle = document.getElementById(layerId);
        if (!toggle || toggle.disabled) continue;
        toggle.checked = true;
        toggle.dispatchEvent(new Event('change'));
        await waitUntil(
            () => requestVersion !== svResolutionVersion || Boolean(layers.vector[layerId]) || !toggle.checked,
            20000
        );
        if (requestVersion !== svResolutionVersion) {
            return;
        }
    }

    if (isColorOnlyMode() && requestVersion === svResolutionVersion) {
        await refreshActiveSVLayersForDisplay(map, layers, addLegendEntry);
    }

    syncSVServicePriorityControl();
    populateDisplacementSubindicatorSelect();
    populateEconomicSubindicatorSelect(selectedResolution);
    populateServiceSubindicatorSelect(selectedResolution);
    populateThemeSubindicatorPanels();
    renderSVSubindicatorPanels();
    if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
        window.syncSVSubindicatorPanelsVisibility();
    }
    if (activeSVLayers.has('svAdmin2Layer')) {
        await refreshSVLayerForDisplay('svAdmin2Layer', map, layers, window.addLegendEntry);
    }
    if (activeSVLayers.has('svAdmin4Layer')) {
        await refreshSVLayerForDisplay('svAdmin4Layer', map, layers, window.addLegendEntry);
    }
    syncMapDisplayLabels(map, layers);
    await applyPopulationResolution(
        selectedResolution,
        map,
        layers,
        colorScales,
        addLegendEntry,
        removeLegendEntry
    );
    void syncCompositeSandboxPanel(currentSVLayer, selectedResolution);
}

async function applyPopulationResolution(resolution, map, layers, colorScales, addLegendEntry, removeLegendEntry) {
    const config = layerConfig.populationLayer;
    if (!config) return;

    const resolutionLayer = POP_RESOLUTION_CONFIG[resolution] || POP_RESOLUTION_CONFIG.cadastre;
    config.url = resolutionLayer.url;
    config.thinBoundaries = Boolean(resolutionLayer.thinBoundaries);

    const toggle = document.getElementById('populationLayer');
    const wasActive = Boolean(toggle?.checked);

    if (layers.vector.populationLayer) {
        removeSubindicatorMapExtras(map, layers.vector.populationLayer);
        clearPolygonSelection('populationLayer', layers);
        map.removeLayer(layers.vector.populationLayer);
        delete layers.vector.populationLayer;
        removeLegendEntry('populationLayer');
        if (window.currentInfoPanel) {
            window.currentInfoPanel.removeLayer('populationLayer');
        }
    }

    renderSVSubindicatorPanel('populationLayer');
    if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
        window.syncSVSubindicatorPanelsVisibility();
    }

    if (wasActive) {
        await loadPopulationLayer(map, layers, colorScales, addLegendEntry);
    }
}

async function loadPopulationLayer(map, layers, colorScales, addLegendEntry) {
    const layerId = 'populationLayer';
    const config = layerConfig[layerId];
    if (!config) return;

    const toggle = document.getElementById(layerId);
    if (!toggle?.checked) return;

    try {
        if (!layers.vector[layerId]) {
            const loadedLayer = await loadVectorLayer(config.url, {
                style: config.style,
                geoJsonOptions: usesCadastrePolygonRendering(config)
                    ? getCadastrePolygonGeoJsonOptions({ useCanvas: usesCadastreCanvasFill(config) })
                    : undefined
            });
            layers.vector[layerId] = loadedLayer;
            addInfoPopupHandler(loadedLayer, config.layerType || 'population');
            attachPolygonSelectionHandlers(layerId, loadedLayer, layers, config);
        }

        if (!toggle.checked) return;

        if (map.hasLayer(layers.vector[layerId])) {
            map.removeLayer(layers.vector[layerId]);
        }
        layers.vector[layerId].addTo(map);
        keepRoadLayerOnTop(layers);

        refreshPopulationChoropleth(map, layers, addLegendEntry);

        if (window.currentInfoPanel) {
            const layer = layers.vector[layerId];
            let featureCount = 0;
            layer?.eachLayer?.(() => {
                featureCount += 1;
            });
            window.currentInfoPanel.addLayer(layerId, {
                id: layerId,
                name: getLayerDisplayName(layerId, config),
                type: 'sv-vector',
                selectedAttribute: getEffectiveChoroplethAttribute(layerId, config),
                opacity: 0.65,
                layer,
                featureCount
            });
        }
    } catch (error) {
        console.error(`Error loading population layer:`, error);
        if (toggle) toggle.checked = false;
    }
}

function setupPopulationLayerToggle(layerId, map, layers, colorScales, addLegendEntry, removeLegendEntry) {
    const checkbox = document.getElementById(layerId);
    if (!checkbox || checkbox._populationToggleAttached) return;
    checkbox._populationToggleAttached = true;

    checkbox.addEventListener('change', async function(event) {
        if (event.isTrusted) {
            revealActiveLayersFromWelcome();
        }
        if (this.checked) {
            try {
                await loadPopulationLayer(map, layers, colorScales, addLegendEntry);
            } catch (error) {
                console.error(`Error loading layer ${layerId}:`, error);
                this.checked = false;
            }
        } else {
            const config = layerConfig[layerId];
            if (layers.vector[layerId]) {
                removeSubindicatorMapExtras(map, layers.vector[layerId]);
                clearPolygonSelection(layerId, layers);
                map.removeLayer(layers.vector[layerId]);
                delete layers.vector[layerId];
                removeLegendEntry(layerId);
            }
            if (window.currentInfoPanel) {
                window.currentInfoPanel.removeLayer(layerId);
            }
        }

        if (this.checked) {
            renderSVSubindicatorPanel('populationLayer');
        }
        if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
            window.syncSVSubindicatorPanelsVisibility();
        }
    });
}

/**
 * Auto-load all checked Social Vulnerability layers on startup
 */
async function autoLoadSVAdmin1(map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend) {
    if (activeSVLayers.size > 0) {
        return;
    }

    const svLayerOrder = [
        'svOverallTensionLayer',
        'svAdmin1Layer',
        'svAdmin2Layer',
        'svAdmin3Layer',
        'svAdmin4Layer',
        'svClimateLayer',
        'svPoliticalLayer',
        'svGenderLayer'
    ];
    let preCheckedIds = svLayerOrder.filter(layerId => {
        const toggle = document.getElementById(layerId);
        return Boolean(toggle?.checked);
    });

    if (preCheckedIds.length === 0) {
        const overallToggle = document.getElementById(SV_OVERALL_LAYER_ID);
        if (overallToggle) {
            overallToggle.checked = true;
            preCheckedIds.push(SV_OVERALL_LAYER_ID);
        } else {
            return;
        }
    }

    preCheckedIds = reconcileSVLayerSelection(preCheckedIds);
    svLayerOrder.forEach(layerId => {
        const toggle = document.getElementById(layerId);
        if (toggle) {
            toggle.checked = preCheckedIds.includes(layerId);
        }
    });

    for (const layerId of preCheckedIds) {
        await loadSVLayer(layerId, map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend);
        activeSVLayers.add(layerId);
        currentSVLayer = layerId;
    }
    syncMultiLayerMapPresentation(map, layers);

    // Keep the visible selector aligned with the last loaded layer's fixed ramp
    const activeConfig = layerConfig[currentSVLayer];
    const colorRampSelector = document.getElementById('svColorRamp');
    if (activeConfig?.fixedColorRamp && colorRampSelector) {
        colorRampSelector.value = activeConfig.fixedColorRamp;
        colorRampSelector.dispatchEvent(new Event('change'));
    }

    const controlsContainer = document.querySelector('.social-vulnerability-btn').nextElementSibling.querySelector('.layer-controls');
    if (controlsContainer) {
        controlsContainer.style.display = 'block';
    }
}

function countSVLayerFeatures(layer) {
    if (layer?._svForestFireRecords?.length) {
        return layer._svForestFireRecords.length;
    }
    const polygonCount = layer?._svPolygonGeoJson?.features?.length;
    if (polygonCount) return polygonCount;
    const grouped = layer?._svDisplacementMarkerLayer
        || layer?._svSectarianMarkerLayer
        || layer?._svAdminOutlineLayer;
    if (typeof grouped?.eachLayer === 'function') {
        let count = 0;
        grouped.eachLayer(() => {
            count += 1;
        });
        return count;
    }
    if (typeof layer?.eachLayer === 'function') {
        let count = 0;
        layer.eachLayer(() => {
            count += 1;
        });
        return count;
    }
    const features = layer?.layerData?.raw?.features
        || layer?._svPolygonGeoJson?.features
        || layer?._geojson?.features;
    return Array.isArray(features) ? features.length : 0;
}

/**
 * Load a Social Vulnerability layer
 */
async function loadSVLayer(layerId, map, layers, colorScales, addLegendEntry, removeLegendEntry, updateLegend, hideLegend, expectedVersion = svResolutionVersion) {
    const config = layerConfig[layerId];
    if (!config) return;
    
    try {
        if (expectedVersion !== svResolutionVersion) return;
        if (!layers.vector[layerId]) {
            let loadedLayer = null;
            if (layerId === CUSTOM_OVERALL_LAYER_ID) {
                const customGeo = getCustomOverallGeoJson();
                if (!customGeo?.features?.length) {
                    const toggle = document.getElementById(layerId);
                    if (toggle) toggle.checked = false;
                    return;
                }
                loadedLayer = createVectorLayerFromGeoJson(customGeo, config);
            } else if (config.renderMode === 'proportional-circles') {
                loadedLayer = await loadSVCircleLayer(config, map);
            } else if (config.renderMode === 'service-symbol') {
                loadedLayer = await loadSVServiceSymbolLayer(config, map);
            } else if (config.renderMode === 'forest-fire-symbol') {
                loadedLayer = await loadSVForestFireSymbolLayer(layerId, config, map);
            } else if (config.renderMode === 'edge-fade-ring') {
                loadedLayer = await loadSVEdgeFadeRingLayer(config, map);
            } else if (config.renderMode === 'sectarian-glyph') {
                loadedLayer = await loadSVSectarianGlyphLayer(config, map);
            } else {
                loadedLayer = await loadVectorLayer(config.url, {
                    style: config.style,
                    geoJsonOptions: usesCadastrePolygonRendering(config)
                        ? getCadastrePolygonGeoJsonOptions({ useCanvas: usesCadastreCanvasFill(config) })
                        : undefined
                });
            }
            if (expectedVersion !== svResolutionVersion) return;
            layers.vector[layerId] = loadedLayer;
            stampSandboxScoresOnLayer(layerId, loadedLayer);
            const interactionLayer = getSVPolygonInteractionLayer(loadedLayer) || loadedLayer;
            addInfoPopupHandler(interactionLayer, config.layerType || 'sv-default');
            attachPolygonSelectionHandlers(layerId, interactionLayer, layers, config);
        }
        if (expectedVersion !== svResolutionVersion) return;
        const toggle = document.getElementById(layerId);
        if (toggle && !toggle.checked) return;
        activeSVLayers.add(layerId);
        currentSVLayer = layerId;
        if (isColorOnlyMode() && layerId !== DISPLACEMENT_LAYER_ID) {
            // Do not mount glow/circles/icons first — color mode uses a dedicated fill.
            if (map.hasLayer(layers.vector[layerId])) map.removeLayer(layers.vector[layerId]);
            const loaded = layers.vector[layerId];
            if (layerUsesAuxiliaryColorFill(loaded, config)) {
                if (!layerDefersCadastrePolygons(config)) {
                    ensureSVIconPolygonChrome(loaded, map, config, layerId, layers);
                    const outline = loaded._svAdminOutlineLayer;
                    if (outline && !map.hasLayer(outline)) outline.addTo(map);
                }
            } else {
                loaded.addTo(map);
            }
            keepRoadLayerOnTop(layers);
            if (config.renderMode === 'proportional-circles') {
                if (layerId === 'svAdmin1Layer') {
                    populateDisplacementSubindicatorSelect();
                }
            } else if (config.renderMode === 'service-symbol') {
                populateServiceSubindicatorSelect();
            } else if (config.renderMode === 'forest-fire-symbol' || config.renderMode === 'edge-fade-ring') {
                renderSVSubindicatorPanel(layerId);
            } else if (config.renderMode === 'stripe-pattern' || config.renderMode === 'service-pattern') {
                if (layerId === 'svAdmin2Layer') {
                    populateEconomicSubindicatorSelect();
                }
            }
            if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                window.syncSVSubindicatorPanelsVisibility();
            }
            refreshSVSubindicatorPanelAfterLoad(layerId);
            await refreshSVLayerForDisplay(layerId, map, layers, addLegendEntry);
        } else {
        if (map.hasLayer(layers.vector[layerId])) map.removeLayer(layers.vector[layerId]);
        
        layers.vector[layerId].addTo(map);
        if (config.renderMode === 'service-symbol') {
            applySVServicePriorityFilter(layers.vector[layerId], isSVServicePriorityOnlyEnabled());
            if (layers.vector[layerId]?._svAdminOutlineLayer) {
                layers.vector[layerId]._svAdminOutlineLayer.addTo(map);
            }
            attachSVIconCadastrePolygonZoomSync(map, layers.vector[layerId], config, layerId, layers);
            syncSVIconCadastrePolygons(map, layers.vector[layerId], config, layerId, layers);
            attachSVServiceMarkerZoomSync(map, layers.vector[layerId], layers);
            updateSVServiceMarkerIconSizes(map, layers.vector[layerId], layers);
        } else if (config.renderMode === 'forest-fire-symbol') {
            if (layers.vector[layerId]?._svAdminOutlineLayer) {
                layers.vector[layerId]._svAdminOutlineLayer.addTo(map);
            }
            if (!layers.vector[layerId]?._svUsesForestFireGrid) {
                attachSVIconCadastrePolygonZoomSync(map, layers.vector[layerId], config, layerId, layers);
                syncSVIconCadastrePolygons(map, layers.vector[layerId], config, layerId, layers);
            }
            attachSVForestFireMarkerZoomSync(map, layers.vector[layerId], layers);
            updateSVForestFireMarkerIconSizes(map, layers.vector[layerId], layers);
        } else if (config.renderMode === 'proportional-circles' && layers.vector[layerId]?._svAdminOutlineLayer) {
            layers.vector[layerId]._svAdminOutlineLayer.addTo(map);
        } else if (config.renderMode === 'edge-fade-ring' && layers.vector[layerId]?._svAdminOutlineLayer) {
            layers.vector[layerId]._svAdminOutlineLayer.addTo(map);
        } else if (config.renderMode === 'sectarian-glyph' && layers.vector[layerId]?._svAdminOutlineLayer) {
            layers.vector[layerId]._svAdminOutlineLayer.addTo(map);
        }
        keepRoadLayerOnTop(layers);
        
        const opacitySlider = document.getElementById(config.opacityControl);
        const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;

        if (config.renderMode === 'proportional-circles') {
            applySVLayerOpacity(layerId, layers, opacity);
            attachSVDisplacementZoomSync(map, layerId, layers, config);
            if (layerId === 'svAdmin1Layer') {
                populateDisplacementSubindicatorSelect();
                if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                    window.syncSVSubindicatorPanelsVisibility();
                }
            }
            refreshSVDisplacementLayerCircles(layerId, layers, config, map);
        } else if (config.renderMode === 'service-symbol') {
            populateServiceSubindicatorSelect();
            if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                window.syncSVSubindicatorPanelsVisibility();
            }
            applySVLayerOpacity(layerId, layers, opacity, map, addLegendEntry);
        } else if (config.renderMode === 'forest-fire-symbol') {
            renderSVSubindicatorPanel(layerId);
            if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                window.syncSVSubindicatorPanelsVisibility();
            }
            applySVLayerOpacity(layerId, layers, opacity, map, addLegendEntry);
        } else if (config.renderMode === 'edge-fade-ring') {
            renderSVSubindicatorPanel(layerId);
            if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                window.syncSVSubindicatorPanelsVisibility();
            }
            applySVLayerOpacity(layerId, layers, opacity, map, addLegendEntry);
        } else if (config.renderMode === 'stripe-pattern' || config.renderMode === 'service-pattern') {
            applySVLayerOpacity(layerId, layers, opacity, map, addLegendEntry);
            attachSVPatternZoomSync(map, layerId, layers, config, addLegendEntry);
            if (layerId === 'svAdmin2Layer') {
                populateEconomicSubindicatorSelect();
                if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                    window.syncSVSubindicatorPanelsVisibility();
                }
            }
        } else if (config.renderMode === 'sectarian-glyph') {
            applySVLayerOpacity(layerId, layers, opacity, map, addLegendEntry);
        } else {
            const colorRamp = getColorRamp(config.fixedColorRamp);
            if (colorRamp) {
                const chAttr = getEffectiveChoroplethAttribute(layerId, config);
                const rawGeoJson = layers.vector[layerId]?.layerData?.raw;
                const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
                    if (layerId === 'svOverallTensionLayer') {
                        pushOverallVulnerabilityLegend(
                            layerId,
                            config,
                            colorRamp.colors,
                            addLegendEntry,
                            rawGeoJson,
                            opacity,
                            labels
                        );
                        return;
                    }
                    pushSVChoroplethLegendEntry(
                        layerId,
                        chAttr,
                        config,
                        layerName,
                        colorScheme,
                        description,
                        labels,
                        addLegendEntry
                    );
                };
                updateVectorLayerStyle(
                    layers.vector[layerId],
                    chAttr,
                    colorRamp,
                    opacity,
                    updateLegendForLayer,
                    getSVFillStyleOptions(config)
                );
                applySVPolygonOutlineStyle(layers.vector[layerId], config, { map });
                reapplySelectedPolygonHighlight(layerId);
                if (layerId === 'svAdmin3Layer' && supportsPeaceSubindicators(config)) {
                    renderSVSubindicatorPanel('svAdmin3Layer');
                    if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                        window.syncSVSubindicatorPanelsVisibility();
                    }
                    refreshSVPeaceCadastreChoropleth(map, layers, addLegendEntry);
                } else if (isActiveThemeLayer(layerId)) {
                    renderSVSubindicatorPanel(layerId);
                    if (typeof window.syncSVSubindicatorPanelsVisibility === 'function') {
                        window.syncSVSubindicatorPanelsVisibility();
                    }
                    refreshSVThemeSubindicatorChoropleth(layerId, map, layers, addLegendEntry);
                }
            }
        }
        if (config.renderMode === 'sectarian-glyph' && layers.vector[layerId]?._svAdminOutlineLayer) {
            updateSVHoverTooltips(layers.vector[layerId]._svAdminOutlineLayer, layerId, config);
        } else if (config.renderMode === 'forest-fire-symbol' && layers.vector[layerId]?._svAdminOutlineLayer) {
            updateSVHoverTooltips(layers.vector[layerId]._svAdminOutlineLayer, layerId, config);
        } else if (config.renderMode === 'edge-fade-ring' && layers.vector[layerId]?._svAdminOutlineLayer) {
            updateSVHoverTooltips(layers.vector[layerId]._svAdminOutlineLayer, layerId, config);
        }
        updateSVHoverTooltips(layers.vector[layerId], layerId, config);
        refreshSVSubindicatorPanelAfterLoad(layerId);
        syncSVPermanentScoreLabels(map, layers);
        const interactionLayer = getSVPolygonInteractionLayer(layers.vector[layerId]) || layers.vector[layerId];
        rematchAnalysisSelectionToLayer(interactionLayer, layerId);
        }
        
    } catch (error) {
        console.error(`Error loading Social-Vulnerability layer ${layerId}:`, error);
        return;
    }
    if (window.currentInfoPanel && layers.vector[layerId]) {
        const loaded = layers.vector[layerId];
        const customMeta = layerId === CUSTOM_OVERALL_LAYER_ID
            ? loaded.layerData?.raw?._customOverallMeta
            : null;
        window.currentInfoPanel.addLayer(layerId, {
            id: layerId,
            name: customMeta?.aoiMode ? 'AOI Custom Index' : getLayerDisplayName(layerId, config),
            type: 'sv-vector',
            selectedAttribute: getEffectiveChoroplethAttribute(layerId, config),
            opacity: 0.6,
            layer: loaded,
            featureCount: countSVLayerFeatures(loaded),
            mlPredicted: Boolean(SV_RESOLUTION_CONFIG[getActiveAdminResolution()]?.[layerId]?.mlPredicted),
            customOverallSelection: customMeta?.selection || null
        });
    }
    if (ICON_PAIR_LAYER_IDS.includes(layerId)) {
        syncIconPairMarkerPositions(map, layers);
    }
    void syncCompositeSandboxPanel(layerId, getActiveAdminResolution());
}

function getSVCircleRadius(value, minValue, maxValue, minRadius, maxRadius) {
    if (!Number.isFinite(value)) return minRadius;
    if (!Number.isFinite(minValue) || !Number.isFinite(maxValue) || maxValue <= minValue) {
        return (minRadius + maxRadius) / 2;
    }
    const ratio = (value - minValue) / (maxValue - minValue);
    return minRadius + Math.max(0, Math.min(1, ratio)) * (maxRadius - minRadius);
}

const SV_DISPLACEMENT_FILL_OPACITY_MIN = 0.55;
const SV_DISPLACEMENT_FILL_OPACITY_MAX = 0.92;
const SV_DISPLACEMENT_OPACITY_ZOOM_MIN = 9;
const SV_DISPLACEMENT_OPACITY_ZOOM_MAX = 14;
const SV_DISPLACEMENT_MARKER_COLOR_LIGHT = '#fef08a';
const SV_DISPLACEMENT_MARKER_COLOR_DARK = '#c2410c';
const SV_DISPLACEMENT_LEGEND_RADIUS_LOW = 7;
const SV_DISPLACEMENT_LEGEND_RADIUS_MEDIUM = 8.5;
const SV_DISPLACEMENT_LEGEND_RADIUS_HIGH = 10;

function getSVDisplacementCircleFillOpacity(map) {
    if (!map || typeof map.getZoom !== 'function') {
        return SV_DISPLACEMENT_FILL_OPACITY_MIN;
    }
    const z = map.getZoom();
    const span = SV_DISPLACEMENT_OPACITY_ZOOM_MAX - SV_DISPLACEMENT_OPACITY_ZOOM_MIN;
    const t = span > 0 ? (z - SV_DISPLACEMENT_OPACITY_ZOOM_MIN) / span : 1;
    const u = Math.max(0, Math.min(1, t));
    return SV_DISPLACEMENT_FILL_OPACITY_MIN + (SV_DISPLACEMENT_FILL_OPACITY_MAX - SV_DISPLACEMENT_FILL_OPACITY_MIN) * u;
}

function isSVDisplacementClusteringActive(map) {
    if (!map || typeof map.getZoom !== 'function') {
        return true;
    }
    return map.getZoom() < getSVClusterBreakZoom();
}

function hexToRgb(hex) {
    if (typeof hex !== 'string') return null;
    const normalized = hex.trim().replace('#', '');
    if (normalized.length === 3) {
        const r = parseInt(normalized[0] + normalized[0], 16);
        const g = parseInt(normalized[1] + normalized[1], 16);
        const b = parseInt(normalized[2] + normalized[2], 16);
        return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? { r, g, b } : null;
    }
    if (normalized.length === 6) {
        const r = parseInt(normalized.slice(0, 2), 16);
        const g = parseInt(normalized.slice(2, 4), 16);
        const b = parseInt(normalized.slice(4, 6), 16);
        return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? { r, g, b } : null;
    }
    return null;
}

function lerpHexColor(colorA, colorB, t) {
    const a = hexToRgb(colorA);
    const b = hexToRgb(colorB);
    if (!a || !b) return colorB || colorA || '#f59e0b';
    const u = Math.max(0, Math.min(1, t));
    const r = Math.round(a.r + (b.r - a.r) * u);
    const g = Math.round(a.g + (b.g - a.g) * u);
    const bl = Math.round(a.b + (b.b - a.b) * u);
    return `#${[r, g, bl].map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
}

function getSVDisplacementColorFromRadius(radius, minRadius, maxRadius) {
    const minR = Math.min(minRadius, maxRadius);
    const maxR = Math.max(minRadius, maxRadius);
    if (!Number.isFinite(radius) || maxR <= minR) {
        return SV_DISPLACEMENT_MARKER_COLOR_LIGHT;
    }
    const t = Math.max(0, Math.min(1, (radius - minR) / (maxR - minR)));
    return lerpHexColor(SV_DISPLACEMENT_MARKER_COLOR_LIGHT, SV_DISPLACEMENT_MARKER_COLOR_DARK, t);
}

function getSVDisplacementMarkerStyle(value, minValue, maxValue, minRadius, maxRadius) {
    const radius = getSVCircleRadius(value, minValue, maxValue, minRadius, maxRadius);
    const fillColor = getSVDisplacementColorFromRadius(radius, minRadius, maxRadius);
    return { radius, fillColor };
}

function getDisplacementClusterFillColor(cluster, styleState) {
    if (cadastreMapIsSimplified()) return SV_DISPLACEMENT_MARKER_COLOR_DARK;
    if (!styleState) return SV_DISPLACEMENT_MARKER_COLOR_DARK;
    const children = cluster.getAllChildMarkers?.() || [];
    const { minValue, maxValue, minR, maxR, attr } = styleState;
    let peakT = 0;
    const span = Math.max(maxR, minR) - Math.min(maxR, minR);
    children.forEach(marker => {
        const props = marker?.feature?.properties;
        if (!props || isAcsCodeNoData(props)) return;
        const value = resolveDisplacementPropertyValue(props, attr);
        if (!Number.isFinite(value)) return;
        const radius = getSVCircleRadius(value, minValue, maxValue, minR, maxR);
        if (span > 0 && Number.isFinite(radius)) {
            const t = Math.max(0, Math.min(1, (radius - minR) / span));
            if (t > peakT) peakT = t;
        }
    });
    return lerpHexColor(SV_DISPLACEMENT_MARKER_COLOR_LIGHT, SV_DISPLACEMENT_MARKER_COLOR_DARK, peakT);
}

function getPolygonIconHome(feature) {
    const coords = feature?.geometry?.coordinates;
    if (!coords) return null;
    const bounds = { minLng: Infinity, maxLng: -Infinity, minLat: Infinity, maxLat: -Infinity };
    extendLngLatBounds(coords, bounds);
    if (!Number.isFinite(bounds.minLng) || bounds.minLng === Infinity) return null;
    return {
        lat: (bounds.minLat + bounds.maxLat) / 2,
        lng: (bounds.minLng + bounds.maxLng) / 2,
        latSpan: Math.max(0, bounds.maxLat - bounds.minLat),
        lngSpan: Math.max(0, bounds.maxLng - bounds.minLng)
    };
}

function extendLngLatBounds(coords, bounds) {
    if (!coords) return;
    if (typeof coords[0] === 'number') {
        const lng = coords[0];
        const lat = coords[1];
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
        if (lng < bounds.minLng) bounds.minLng = lng;
        if (lng > bounds.maxLng) bounds.maxLng = lng;
        if (lat < bounds.minLat) bounds.minLat = lat;
        if (lat > bounds.maxLat) bounds.maxLat = lat;
        return;
    }
    for (let i = 0; i < coords.length; i++) {
        extendLngLatBounds(coords[i], bounds);
    }
}

function featureToCenterPointFeature(feature) {
    const home = getPolygonIconHome(feature);
    if (!home) return null;
    return {
        type: 'Feature',
        properties: { ...(feature.properties || {}) },
        geometry: {
            type: 'Point',
            coordinates: [home.lng, home.lat]
        }
    };
}

function buildCenteredIconPointFeatures(sourceFeatures) {
    const pointFeatures = [];
    const homes = [];
    (sourceFeatures || []).forEach(feature => {
        const home = getPolygonIconHome(feature);
        if (!home) return;
        pointFeatures.push({
            type: 'Feature',
            properties: feature.properties || {},
            geometry: {
                type: 'Point',
                coordinates: [home.lng, home.lat]
            }
        });
        homes.push(home);
    });
    return { pointFeatures, homes };
}

function attachIconHomesToMarkers(markerLayer, homes) {
    if (!markerLayer || !homes?.length) return;
    let index = 0;
    markerLayer.eachLayer(marker => {
        if (homes[index]) {
            marker._svIconHome = homes[index];
        }
        index += 1;
    });
}

function isIconPairLayerShowingMarkers(layerId, layers) {
    if (!activeSVLayers.has(layerId)) return false;
    if (isColorOnlyMode()) return false;
    const layer = layers?.vector?.[layerId];
    if (!layer) return false;
    if (layerId === 'svAdmin4Layer') {
        return Boolean(layer._isSVServiceSymbolLayer);
    }
    if (layerId === 'svClimateLayer' || layerId === 'svGenderLayer') {
        return Boolean(layer._isSVForestFireSymbolLayer);
    }
    return false;
}

function getActiveIconPairLayerIds(layers) {
    return ICON_PAIR_LAYER_IDS.filter(id => isIconPairLayerShowingMarkers(id, layers));
}

function getIconPairMultiCount(layers) {
    if (!layers) return 1;
    return Math.max(1, getActiveIconPairLayerIds(layers).length);
}

/** Shrink icons when zoomed out and when several icon layers share a unit. */
function scalePairedIconSize(baseSize, map, layers = null) {
    let size = baseSize;
    if (map && typeof map.getZoom === 'function') {
        const z = map.getZoom();
        const span = Math.max(0.001, ICON_SIZE_ZOOM_FULL - ICON_SIZE_ZOOM_MIN);
        const t = Math.max(0, Math.min(1, (z - ICON_SIZE_ZOOM_MIN) / span));
        size *= ICON_SIZE_ZOOM_SCALE_MIN + (1 - ICON_SIZE_ZOOM_SCALE_MIN) * t;
    }
    const n = Math.min(3, getIconPairMultiCount(layers));
    size *= ICON_MULTI_COUNT_SCALE[n] ?? 1;
    return Math.max(10, Math.round(size));
}

function getPairedIconSpacingSizePx(map, layers) {
    const resolution = getActiveAdminResolution();
    return Math.max(
        getSVServiceMarkerSize(map, resolution, layers),
        getForestFireMarkerSize(map, resolution, layers)
    );
}

/**
 * Horizontal slot relative to the unit centroid.
 * 1 icon → 0; 2 → -1 / +1; 3 → -1 / 0 / +1 (Service, Climate, Gender order).
 */
function getIconPairSlot(layerId, layers) {
    const active = getActiveIconPairLayerIds(layers);
    const idx = active.indexOf(layerId);
    if (idx < 0) return 0;
    const n = active.length;
    if (n <= 1) return 0;
    const halfSpan = (n - 1) / 2;
    // Preserve the previous ±1 spacing when exactly two icon layers are on.
    const step = n === 2 ? 2 : 1;
    return (idx - halfSpan) * step;
}

function latLngForIconPairSlot(home, slot, activeCount = 1, map = null, layers = null) {
    if (!home || !Number.isFinite(home.lat) || !Number.isFinite(home.lng)) return null;
    const center = L.latLng(home.lat, home.lng);
    if (!slot) return center;

    const lngSpan = Number.isFinite(home.lngSpan) ? home.lngSpan : 0;
    const frac = activeCount >= 3 ? ICON_PAIR_SIDE_LNG_FRAC_TRIPLE : ICON_PAIR_SIDE_LNG_FRAC;
    let target = L.latLng(home.lat, home.lng + slot * lngSpan * frac);

    // Geographic offsets shrink in screen space when zoomed out; enforce a
    // minimum pixel gap so side-by-side icons do not stack.
    if (map && typeof map.latLngToLayerPoint === 'function' && typeof map.layerPointToLatLng === 'function') {
        const homePt = map.latLngToLayerPoint(center);
        const geoPt = map.latLngToLayerPoint(target);
        const minGap = getPairedIconSpacingSizePx(map, layers) * ICON_PAIR_MIN_CENTER_GAP_FRAC;
        // Pair uses slots ±1 (gap 2); triple uses ±1 / 0 (adjacent gap 1).
        const desiredDx = slot * minGap * (activeCount === 2 ? 0.5 : 1);
        if (Math.abs(desiredDx) > Math.abs(geoPt.x - homePt.x)) {
            target = map.layerPointToLatLng(L.point(homePt.x + desiredDx, homePt.y));
        }
    }
    return target;
}

/**
 * Service, Climate, and Gender icons share polygon centroids: centered when alone,
 * spread left-to-right when multiple are visible.
 */
function syncIconPairMarkerPositions(map, layers) {
    if (!layers?.vector) return;
    // Re-apply zoom / multi-layer sizes so newly toggled siblings shrink together.
    ICON_PAIR_LAYER_IDS.forEach(layerId => {
        const layer = layers.vector[layerId];
        if (!layer || !isIconPairLayerShowingMarkers(layerId, layers)) return;
        if (layer._isSVServiceSymbolLayer) {
            updateSVServiceMarkerIconSizes(map, layer, layers);
        } else if (layer._isSVForestFireSymbolLayer) {
            updateSVForestFireMarkerIconSizes(map, layer, layers);
            if (layer._svUsesForestFireGrid) {
                syncSVForestFireCadastreIcons(map, layer, layers);
            }
        }
    });
    const activeCount = getActiveIconPairLayerIds(layers).length;
    ICON_PAIR_LAYER_IDS.forEach(layerId => {
        const layer = layers.vector[layerId];
        if (!layer || !isIconPairLayerShowingMarkers(layerId, layers)) return;
        const slot = getIconPairSlot(layerId, layers);
        const markers = layer._svServiceAllMarkers || layer._svForestFireAllMarkers || [];
        if (layer._svUsesForestFireGrid && !svForestFireCadastreShowsIndividuals(map)) {
            return;
        }
        let moved = false;
        markers.forEach(marker => {
            const home = marker._svIconHome;
            const latlng = latLngForIconPairSlot(home, slot, activeCount, map, layers);
            if (!latlng || typeof marker.setLatLng !== 'function') return;
            const current = marker.getLatLng?.();
            if (
                current
                && Math.abs(current.lat - latlng.lat) < 1e-10
                && Math.abs(current.lng - latlng.lng) < 1e-10
            ) {
                return;
            }
            marker.setLatLng(latlng);
            moved = true;
            if (marker.feature?.geometry?.type === 'Point') {
                marker.feature.geometry.coordinates = [latlng.lng, latlng.lat];
            }
        });
        const cluster = layer._svServiceClusterLayer || layer._svForestFireClusterLayer;
        if (moved && cluster?.refreshClusters) {
            cluster.refreshClusters();
        }
    });
}

async function loadSVCircleLayer(config, map = null) {
    const response = await fetch(config.url);
    const data = await response.json();
    const sourceFeatures = data?.features || [];
    const pointFeatures = sourceFeatures
        .map(featureToCenterPointFeature)
        .filter(Boolean);

    const circleAttr = getEffectiveDisplacementCircleAttribute(config);
    applyDisplacementCircleRadiusBounds(config);
    const numericValues = pointFeatures
        .filter(feature => !isAcsCodeNoData(feature.properties))
        .map(feature => resolveDisplacementPropertyValue(feature.properties, circleAttr))
        .filter(value => Number.isFinite(value));
    const minValue = numericValues.length ? Math.min(...numericValues) : 0;
    const maxValue = numericValues.length ? Math.max(...numericValues) : 1;
    const minRadius = config.minRadius || 7;
    const maxRadius = config.maxRadius || 22;

    const clusterStyleState = {
        fillOpacity: SV_DISPLACEMENT_FILL_OPACITY_MIN,
        minR: minRadius,
        maxR: maxRadius,
        minValue,
        maxValue,
        attr: circleAttr
    };

    const markerLayer = L.geoJSON(
        { type: 'FeatureCollection', features: pointFeatures },
        {
            pointToLayer: (feature, latlng) => {
                const props = feature.properties || {};
                const isNoData = isAcsCodeNoData(props);
                const value = resolveDisplacementPropertyValue(props, circleAttr);
                const style = isNoData
                    ? { radius: minRadius, fillColor: ACS_CODE_NO_DATA_COLOR }
                    : getSVDisplacementMarkerStyle(value, minValue, maxValue, minRadius, maxRadius);
                return L.circleMarker(latlng, {
                    radius: style.radius,
                    fillColor: style.fillColor,
                    color: '#ffffff',
                    weight: 1,
                    fillOpacity: isNoData ? 0.65 : SV_DISPLACEMENT_FILL_OPACITY_MIN,
                    opacity: 1,
                    interactive: false,
                    keyboard: false
                });
            }
        }
    );

    const adminOutlineLayer = createSVHitPolygonLayer(data, {
        map,
        thinBoundaries: Boolean(config?.thinBoundaries) || getActiveAdminResolution() === 'cadastre'
    });

    const displacementClusterPane = ensureSVDisplacementClusterPane(map);
    const clusterLayer = typeof L.markerClusterGroup === 'function'
        ? L.markerClusterGroup({
            showCoverageOnHover: false,
            spiderfyOnMaxZoom: true,
            zoomToBoundsOnClick: true,
            disableClusteringAtZoom: getSVClusterBreakZoom(),
            maxClusterRadius: 52,
            ...(displacementClusterPane ? { clusterPane: displacementClusterPane } : {}),
            iconCreateFunction: cluster => createDisplacementClusterIcon(cluster, clusterStyleState)
        })
        : null;

    const finalLayer = clusterLayer || markerLayer;
    if (clusterLayer) {
        clusterLayer.addLayer(markerLayer);
        clusterLayer._svDisplacementClusterStyleState = clusterStyleState;
    }

    finalLayer._svDisplacementClusterStyleState = clusterStyleState;
    finalLayer.layerData = {
        raw: data,
        propertyFields: Object.keys(pointFeatures[0]?.properties || {}),
        selectedProperty: circleAttr,
        colorRamp: null
    };
    finalLayer._isSVProportionalLayer = true;
    finalLayer._svDisplacementMarkerLayer = markerLayer;
    finalLayer._svDisplacementClusterLayer = clusterLayer;
    finalLayer._svAdminOutlineLayer = adminOutlineLayer;
    finalLayer._svPolygonGeoJson = data;
    finalLayer._svCircleMeta = {
        minValue,
        maxValue,
        minRadius,
        maxRadius,
        svAttribute: circleAttr
    };
    return finalLayer;
}

async function loadSVServiceSymbolLayer(config, map = null) {
    const response = await fetch(config.url);
    const data = await response.json();
    const sourceFeatures = data?.features || [];
    const { pointFeatures, homes } = buildCenteredIconPointFeatures(sourceFeatures);

    const numericValues = pointFeatures
        .map(feature => Number(feature.properties?.[config.svAttribute]))
        .filter(value => Number.isFinite(value));
    const breaks = resolveClassificationBreaks(numericValues, SERVICE_SYMBOL_CLASS_COUNT, getClassificationMode());
    const symbolColors = config.serviceSymbolColors || ['#22c55e', '#f59e0b', '#dc2626'];
    const iconUrls = getServiceSymbolIconUrls(config);
    const resolution = getActiveAdminResolution();
    const markerSize = getSVServiceMarkerSize(map, resolution);

    const markerLayer = L.geoJSON({ type: 'FeatureCollection', features: pointFeatures }, {
        pointToLayer: (feature, latlng) => {
            const raw = Number(feature.properties?.[config.svAttribute]);
            const classIndex = getPatternClassIndex(raw, breaks);
            feature.properties = { ...(feature.properties || {}), __svServiceClassIndex: classIndex };
            return L.marker(latlng, {
                icon: buildSVServiceMarkerIcon(classIndex, markerSize, iconUrls),
                opacity: 1,
                interactive: false,
                keyboard: false,
                zIndexOffset: SV_ICON_MARKER_Z_INDEX_OFFSET
            });
        }
    });
    attachIconHomesToMarkers(markerLayer, homes);

    const clusterLayer = usesServiceMarkerClustering(resolution) && typeof L.markerClusterGroup === 'function'
        ? L.markerClusterGroup({
            showCoverageOnHover: false,
            spiderfyOnMaxZoom: true,
            zoomToBoundsOnClick: true,
            disableClusteringAtZoom: getSVClusterBreakZoom(),
            maxClusterRadius: 52,
            chunkedLoading: true,
            chunkInterval: 50,
            chunkDelay: 10,
            iconCreateFunction: cluster => createSVServiceClusterIcon(cluster, iconUrls)
        })
        : null;

    const allMarkers = [];
    markerLayer.eachLayer(marker => {
        allMarkers.push(marker);
    });

    const finalLayer = clusterLayer || markerLayer;
    if (clusterLayer) clusterLayer.addLayer(markerLayer);

    if (resolution !== 'cadastre') {
        const adminOutlineLayer = createSVHitPolygonLayer(data, {
            map,
            thinBoundaries: false
        });
        finalLayer._svAdminOutlineLayer = adminOutlineLayer;
        finalLayer._svCadastreOutlineLayer = adminOutlineLayer;
    }

    finalLayer.layerData = {
        raw: { type: 'FeatureCollection', features: pointFeatures },
        propertyFields: Object.keys(pointFeatures[0]?.properties || {}),
        selectedProperty: config.svAttribute,
        colorRamp: null
    };
    finalLayer._isSVServiceSymbolLayer = true;
    finalLayer._svServiceSymbolMeta = { breaks, symbolColors, iconUrls, svAttribute: config.svAttribute };
    finalLayer._svServiceMarkerLayer = markerLayer;
    finalLayer._svServiceClusterLayer = clusterLayer;
    finalLayer._svServiceAllMarkers = allMarkers;
    finalLayer._svServicePriorityOnly = getDefaultServicePriorityOnly();
    finalLayer._svPolygonGeoJson = data;
    return finalLayer;
}

const SV_FOREST_FIRE_GRID_CELL_PX = 52;

function svForestFireCadastreShowsIndividuals(map) {
    return Boolean(map && typeof map.getZoom === 'function' && map.getZoom() >= getSVClusterBreakZoom());
}

function stampSVForestFireLayer(finalLayer, {
    layerId,
    data,
    pointFeatures,
    attr,
    breaks,
    iconUrls,
    markerLayer = null,
    clusterLayer = null,
    allMarkers = [],
    records = null,
    usesGrid = false
}) {
    finalLayer.layerData = {
        raw: { type: 'FeatureCollection', features: pointFeatures },
        propertyFields: Object.keys(pointFeatures[0]?.properties || {}),
        selectedProperty: attr,
        colorRamp: null
    };
    finalLayer._isSVForestFireSymbolLayer = true;
    finalLayer._svForestFireLayerId = layerId;
    finalLayer._svForestFireMeta = { breaks, iconUrls, svAttribute: attr };
    finalLayer._svForestFireMarkerLayer = markerLayer;
    finalLayer._svForestFireClusterLayer = clusterLayer;
    finalLayer._svForestFireAllMarkers = allMarkers;
    finalLayer._svForestFireRecords = records;
    finalLayer._svUsesForestFireGrid = Boolean(usesGrid);
    finalLayer._svPolygonGeoJson = data;
    return finalLayer;
}

function rebuildSVForestFireGridLayer(layer, map, layers) {
    if (!layer._svForestFireGridLayer) {
        layer._svForestFireGridLayer = L.layerGroup();
    } else {
        layer._svForestFireGridLayer.clearLayers();
    }
    const records = layer._svForestFireRecords || [];
    const iconUrls = layer._svForestFireMeta?.iconUrls || FOREST_FIRE_ICON_URLS;
    const layerId = layer._svForestFireLayerId;
    const slot = getIconPairSlot(layerId, layers);
    const activeCount = getIconPairMultiCount(layers);
    const zoom = map.getZoom();
    const markerSize = getForestFireMarkerSize(map, 'cadastre', layers);
    const cells = new Map();
    records.forEach(rec => {
        const latlng = latLngForIconPairSlot(rec.home, slot, activeCount, map, layers)
            || L.latLng(rec.lat, rec.lng);
        const cellPx = getForestFireGridCellPx();
        const projected = map.project(latlng, zoom);
        const key = `${Math.floor(projected.x / cellPx)}_${Math.floor(projected.y / cellPx)}`;
        let cell = cells.get(key);
        if (!cell) {
            cell = { sumLat: 0, sumLng: 0, n: 0, classCounts: [0, 0, 0], records: [] };
            cells.set(key, cell);
        }
        cell.sumLat += latlng.lat;
        cell.sumLng += latlng.lng;
        cell.n += 1;
        if (rec.classIndex >= 0 && rec.classIndex < 3) cell.classCounts[rec.classIndex] += 1;
        cell.records.push(rec);
    });
    const config = layerConfig[layerId];
    cells.forEach(cell => {
        const lat = cell.sumLat / cell.n;
        const lng = cell.sumLng / cell.n;
        if (cell.n === 1) {
            const rec = cell.records[0];
            const marker = L.marker([lat, lng], {
                icon: buildForestFireMarkerIcon(rec.classIndex, markerSize, iconUrls),
                opacity: 1,
                interactive: true,
                keyboard: false,
                zIndexOffset: SV_ICON_MARKER_Z_INDEX_OFFSET
            });
            marker.feature = {
                type: 'Feature',
                properties: rec.properties,
                geometry: { type: 'Point', coordinates: [lng, lat] }
            };
            marker._svIconHome = rec.home;
            layer._svForestFireGridLayer.addLayer(marker);
        } else {
            const marker = L.marker([lat, lng], {
                icon: buildForestFireCountClusterIcon(cell.classCounts, cell.n, iconUrls),
                opacity: 1,
                interactive: true,
                keyboard: false,
                zIndexOffset: SV_ICON_MARKER_Z_INDEX_OFFSET
            });
            marker.on('click', () => {
                const nextZoom = Math.min(map.getMaxZoom(), map.getZoom() + 2);
                map.setView(marker.getLatLng(), nextZoom);
            });
            layer._svForestFireGridLayer.addLayer(marker);
        }
    });
    if (config) {
        bindSVHoverTooltipsOnLayer(layer._svForestFireGridLayer, layerId, config);
        addInfoPopupHandler(layer._svForestFireGridLayer, config.layerType || 'sv-default');
    }
}

function ensureSVForestFireIndividualMarkers(layer, map, layers) {
    if (layer._svForestFireAllMarkers?.length) return;
    const records = layer._svForestFireRecords || [];
    const iconUrls = layer._svForestFireMeta?.iconUrls || FOREST_FIRE_ICON_URLS;
    const markerSize = getForestFireMarkerSize(map, 'cadastre', layers);
    const markerLayer = L.layerGroup();
    const markers = [];
    records.forEach(rec => {
        const marker = L.marker([rec.lat, rec.lng], {
            icon: buildForestFireMarkerIcon(rec.classIndex, markerSize, iconUrls),
            opacity: 1,
            interactive: true,
            keyboard: false,
            zIndexOffset: SV_ICON_MARKER_Z_INDEX_OFFSET
        });
        marker.feature = {
            type: 'Feature',
            properties: rec.properties,
            geometry: { type: 'Point', coordinates: [rec.lng, rec.lat] }
        };
        marker._svIconHome = rec.home;
        markers.push(marker);
        markerLayer.addLayer(marker);
    });
    layer._svForestFireMarkerLayer = markerLayer;
    layer._svForestFireAllMarkers = markers;
    const layerId = layer._svForestFireLayerId;
    const config = layerConfig[layerId];
    if (config && layers) {
        addInfoPopupHandler(markerLayer, config.layerType || 'sv-default');
        attachPolygonSelectionHandlers(layerId, markerLayer, layers, config);
    }
}

function syncSVForestFireCadastreIcons(map, layer, layers = null) {
    if (!map || !layer?._svUsesForestFireGrid) return;
    if (isColorOnlyMode() || layer._svForestFireMarkersWanted === false) {
        if (map.hasLayer(layer)) map.removeLayer(layer);
        return;
    }
    if (!map.hasLayer(layer)) layer.addTo(map);
    if (svForestFireCadastreShowsIndividuals(map)) {
        if (layer._svForestFireGridLayer && layer.hasLayer(layer._svForestFireGridLayer)) {
            layer.removeLayer(layer._svForestFireGridLayer);
        }
        ensureSVForestFireIndividualMarkers(layer, map, layers);
        if (layer._svForestFireMarkerLayer && !layer.hasLayer(layer._svForestFireMarkerLayer)) {
            layer.addLayer(layer._svForestFireMarkerLayer);
        }
        return;
    }
    if (layer._svForestFireMarkerLayer && layer.hasLayer(layer._svForestFireMarkerLayer)) {
        layer.removeLayer(layer._svForestFireMarkerLayer);
    }
    const layerId = layer._svForestFireLayerId;
    const slotKey = `${map.getZoom()}|${getIconPairSlot(layerId, layers)}|${getIconPairMultiCount(layers)}|${cadastreMapIsSimplified() ? 'coarse' : 'detail'}`;
    if (layer._svForestFireGridKey !== slotKey || !layer._svForestFireGridLayer) {
        rebuildSVForestFireGridLayer(layer, map, layers);
        layer._svForestFireGridKey = slotKey;
    }
    if (layer._svForestFireGridLayer && !layer.hasLayer(layer._svForestFireGridLayer)) {
        layer.addLayer(layer._svForestFireGridLayer);
    }
}

async function loadSVForestFireSymbolLayer(layerId, config, map = null) {
    const response = await fetch(config.url);
    const data = await response.json();
    const sourceFeatures = data?.features || [];
    const attr = getEffectiveChoroplethAttribute(layerId, config) || config.svAttribute;
    const resolution = getActiveAdminResolution();
    const iconUrls = getClassIconUrls(config);

    const located = [];
    const numericValues = [];
    sourceFeatures.forEach(feature => {
        const home = getPolygonIconHome(feature);
        if (!home) return;
        const props = feature.properties || {};
        const raw = Number(props[attr]);
        if (Number.isFinite(raw)) numericValues.push(raw);
        located.push({ home, props, raw });
    });
    const breaks = resolveClassificationBreaks(numericValues, FOREST_FIRE_CLASS_COUNT, getClassificationMode());
    const records = [];
    const pointFeatures = [];
    const homes = [];
    located.forEach(({ home, props, raw }) => {
        const classIndex = Number.isFinite(raw) ? getPatternClassIndex(raw, breaks) : 0;
        const properties = { ...props, __svForestFireClassIndex: classIndex };
        records.push({ lat: home.lat, lng: home.lng, home, classIndex, properties });
        pointFeatures.push({
            type: 'Feature',
            properties,
            geometry: { type: 'Point', coordinates: [home.lng, home.lat] }
        });
        homes.push(home);
    });

    if (resolution === 'cadastre') {
        const finalLayer = L.layerGroup();
        return stampSVForestFireLayer(finalLayer, {
            layerId,
            data,
            pointFeatures,
            attr,
            breaks,
            iconUrls,
            records,
            usesGrid: true
        });
    }

    const markerSize = getForestFireMarkerSize(map, resolution);
    const markerLayer = L.geoJSON({ type: 'FeatureCollection', features: pointFeatures }, {
        pointToLayer: (feature, latlng) => {
            const classIndex = Number(feature.properties?.__svForestFireClassIndex) || 0;
            return L.marker(latlng, {
                icon: buildForestFireMarkerIcon(classIndex, markerSize, iconUrls),
                opacity: 1,
                interactive: false,
                keyboard: false,
                zIndexOffset: SV_ICON_MARKER_Z_INDEX_OFFSET
            });
        }
    });
    attachIconHomesToMarkers(markerLayer, homes);

    const allMarkers = [];
    markerLayer.eachLayer(marker => {
        allMarkers.push(marker);
    });

    const finalLayer = markerLayer;
    const adminOutlineLayer = createSVHitPolygonLayer(data, {
        map,
        thinBoundaries: false
    });
    finalLayer._svAdminOutlineLayer = adminOutlineLayer;
    finalLayer._svCadastreOutlineLayer = adminOutlineLayer;
    return stampSVForestFireLayer(finalLayer, {
        layerId,
        data,
        pointFeatures,
        attr,
        breaks,
        iconUrls,
        markerLayer,
        allMarkers
    });
}

/** Class colors for the inward edge glow (Low / Medium / High). */
const EDGE_FADE_CLASS_COUNT = 3;
const EDGE_FADE_DEFAULT_COLORS = ['#ffffff', '#93c5fd', '#1e3a8a'];
/** Soft glow passes — widest / faintest first, then tighter / stronger. */
const EDGE_FADE_GLOW_PASSES = [
    { widthPx: 12, alpha: 0.14 },
    { widthPx: 7.5, alpha: 0.26 },
    { widthPx: 4, alpha: 0.45 },
    { widthPx: 1.75, alpha: 0.8 }
];

function getEdgeFadeColors(config) {
    return config?.edgeFadeColors?.length
        ? config.edgeFadeColors
        : EDGE_FADE_DEFAULT_COLORS;
}

function latLngsFromRing(ring) {
    const open = [];
    if (!Array.isArray(ring)) return open;
    for (const pt of ring) {
        if (!Array.isArray(pt) || pt.length < 2) continue;
        const lng = Number(pt[0]);
        const lat = Number(pt[1]);
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
        open.push([lat, lng]);
    }
    if (open.length > 1) {
        const first = open[0];
        const last = open[open.length - 1];
        if (first[0] === last[0] && first[1] === last[1]) open.pop();
    }
    return open;
}

function geometryToGlowRingSets(geometry) {
    // Each item is an array of rings (outer + holes) as [lat, lng][] for one polygon part.
    const parts = [];
    if (!geometry) return parts;
    if (geometry.type === 'Polygon') {
        const rings = (geometry.coordinates || [])
            .map(latLngsFromRing)
            .filter(ring => ring.length >= 3);
        if (rings.length) parts.push(rings);
    } else if (geometry.type === 'MultiPolygon') {
        for (const poly of geometry.coordinates || []) {
            const rings = (poly || [])
                .map(latLngsFromRing)
                .filter(ring => ring.length >= 3);
            if (rings.length) parts.push(rings);
        }
    }
    return parts;
}

/**
 * Canvas overlay: GYR glow along each unit outline, clipped so it only shows inside.
 */
const SVEdgeFadeGlowLayer = L.Layer.extend({
    options: {
        opacityScale: 1,
        padding: 0
    },

    initialize(geojson, options) {
        L.setOptions(this, options);
        this._geojson = geojson;
        this._attr = options?.svAttribute || 'composite_score';
        this._breaks = options?.breaks || [];
        this._colors = options?.colors || EDGE_FADE_DEFAULT_COLORS;
        this._opacityScale = Number.isFinite(options?.opacityScale) ? options.opacityScale : 1;
        this._items = [];
        this._rebuildItems();
    },

    onAdd(map) {
        this._map = map;
        if (!this._canvas) {
            this._canvas = L.DomUtil.create('canvas', 'leaflet-zoom-animated sv-edge-fade-glow');
            this._canvas.style.pointerEvents = 'none';
            this._ctx = this._canvas.getContext('2d');
        }
        map.getPanes().overlayPane.appendChild(this._canvas);
        map.on('moveend zoomend viewreset resize', this._redraw, this);
        if (map.options.zoomAnimation && L.Browser.any3d) {
            map.on('zoomanim', this._animateZoom, this);
        }
        this._redraw();
    },

    onRemove(map) {
        map.off('moveend zoomend viewreset resize', this._redraw, this);
        if (this._animateZoom) map.off('zoomanim', this._animateZoom, this);
        if (this._canvas?.parentNode) {
            this._canvas.parentNode.removeChild(this._canvas);
        }
        this._map = null;
    },

    getEvents() {
        return {};
    },

    setClassification({ attr, breaks, colors, opacityScale } = {}) {
        if (attr) this._attr = attr;
        if (breaks) this._breaks = breaks;
        if (colors) this._colors = colors;
        if (Number.isFinite(opacityScale)) this._opacityScale = opacityScale;
        this._rebuildItems();
        this._redraw();
    },

    setOpacityScale(opacityScale) {
        this._opacityScale = Number.isFinite(opacityScale) ? opacityScale : 1;
        this._redraw();
    },

    _rebuildItems() {
        const features = this._geojson?.features || [];
        const colors = this._colors || EDGE_FADE_DEFAULT_COLORS;
        const attr = this._attr;
        const breaks = this._breaks || [];
        this._items = features
            .map(feature => {
                if (!feature?.geometry) return null;
                const raw = Number(feature.properties?.[attr]);
                const classIndex = Number.isFinite(raw) ? getPatternClassIndex(raw, breaks) : 0;
                const color = colors[classIndex] || colors[colors.length - 1] || '#dc2626';
                const parts = geometryToGlowRingSets(feature.geometry);
                if (!parts.length) return null;
                return { color, parts, properties: feature.properties || {} };
            })
            .filter(Boolean);
    },

    _animateZoom(e) {
        const map = this._map;
        if (!map || !this._canvas) return;
        const scale = map.getZoomScale(e.zoom);
        const offset = map._latLngBoundsToNewLayerBounds(map.getBounds(), e.zoom, e.center).min;
        L.DomUtil.setTransform(this._canvas, offset, scale);
    },

    _redraw() {
        const map = this._map;
        const canvas = this._canvas;
        const ctx = this._ctx;
        if (!map || !canvas || !ctx) return;

        const size = map.getSize();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.floor(size.x * dpr));
        canvas.height = Math.max(1, Math.floor(size.y * dpr));
        canvas.style.width = `${size.x}px`;
        canvas.style.height = `${size.y}px`;

        const topLeft = map.containerPointToLayerPoint([0, 0]);
        L.DomUtil.setPosition(canvas, topLeft);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, size.x, size.y);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        const zoom = map.getZoom();
        const widthScale = Math.max(0.7, Math.min(1.4, 1 + (zoom - 9) * 0.06));
        const opacityScale = Math.max(0.15, Math.min(1.25, this._opacityScale || 1));

        const projectRing = ring =>
            ring.map(([lat, lng]) => map.latLngToContainerPoint([lat, lng]));

        this._items.forEach(item => {
            item.parts.forEach(rings => {
                const projected = rings.map(projectRing).filter(r => r.length >= 3);
                if (!projected.length) return;

                ctx.save();
                ctx.beginPath();
                projected.forEach(ring => {
                    ctx.moveTo(ring[0].x, ring[0].y);
                    for (let i = 1; i < ring.length; i++) {
                        ctx.lineTo(ring[i].x, ring[i].y);
                    }
                    ctx.closePath();
                });
                // Clip to polygon interior (holes via even-odd) so glow cannot spill outside.
                ctx.clip('evenodd');

                ctx.strokeStyle = item.color;
                EDGE_FADE_GLOW_PASSES.forEach(pass => {
                    ctx.globalAlpha = pass.alpha * opacityScale;
                    ctx.lineWidth = pass.widthPx * widthScale;
                    ctx.beginPath();
                    projected.forEach(ring => {
                        ctx.moveTo(ring[0].x, ring[0].y);
                        for (let i = 1; i < ring.length; i++) {
                            ctx.lineTo(ring[i].x, ring[i].y);
                        }
                        ctx.closePath();
                    });
                    ctx.stroke();
                });
                ctx.restore();
            });
        });
    }
});

function createSVEdgeFadeGlowLayer(geojson, options = {}) {
    return new SVEdgeFadeGlowLayer(geojson, options);
}

async function loadSVEdgeFadeRingLayer(config, map = null) {
    const response = await fetch(config.url);
    const data = await response.json();
    const sourceFeatures = data?.features || [];
    const attr = config.svAttribute;
    const colors = getEdgeFadeColors(config);

    const numericValues = sourceFeatures
        .filter(feature => !isAcsCodeNoData(feature.properties))
        .map(feature => Number(feature.properties?.[attr]))
        .filter(value => Number.isFinite(value));
    const breaks = resolveClassificationBreaks(numericValues, EDGE_FADE_CLASS_COUNT, getClassificationMode());

    const opacitySlider = document.getElementById(config.opacityControl || 'svOpacity');
    const opacityFactor = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
    const opacityScale = Number.isFinite(opacityFactor)
        ? Math.max(0.15, Math.min(1.25, opacityFactor / 0.6))
        : 1;

    const glowLayer = createSVEdgeFadeGlowLayer(data, {
        svAttribute: attr,
        breaks,
        colors,
        opacityScale
    });

    const adminOutlineLayer = createSVHitPolygonLayer(data, {
        map,
        thinBoundaries: Boolean(config?.thinBoundaries)
    });

    glowLayer.layerData = {
        raw: data,
        propertyFields: Object.keys(sourceFeatures[0]?.properties || {}),
        selectedProperty: attr,
        colorRamp: null
    };
    glowLayer._isSVEdgeFadeRingLayer = true;
    glowLayer._svEdgeFadeRingLayer = glowLayer;
    glowLayer._svAdminOutlineLayer = adminOutlineLayer;
    glowLayer._svPolygonGeoJson = data;
    glowLayer._svEdgeFadeMeta = { breaks, colors, svAttribute: attr };
    glowLayer._svEdgeFadeColorOnly = false;
    return glowLayer;
}

function setSVEdgeFadeVisualsOnMap(map, layer, onMap) {
    if (!map || !layer) return;
    const glow = layer._svEdgeFadeRingLayer || layer;
    if (onMap) {
        if (!map.hasLayer(glow)) glow.addTo(map);
    } else if (map.hasLayer(glow)) {
        map.removeLayer(glow);
    }
}

function ensureSVEdgeFadeChoroplethLayer(layer, config) {
    return ensureSVPolygonChoroplethLayer(layer, config);
}

function setSVEdgeFadeChoroplethOnMap(map, layer, onMap) {
    setSVChoroplethFillOnMap(map, layer, onMap);
}

function pushEdgeFadeRingLegend(layerId, config, attr, breaks, colors, addLegendEntry) {
    const pushLegend = addLegendEntry || window.addLegendEntry;
    if (typeof pushLegend !== 'function') return;
    const terms = ['Low', 'Medium', 'High'];
    const rangeLabels =
        breaks.length >= EDGE_FADE_CLASS_COUNT + 1
            ? formatClassLegendRanges(breaks)
            : ['—', '—', '—'];
    pushLegend(layerId, {
        layerName: getChoroplethLegendTitle(layerId, attr, config) || config?.legendName || 'Political Vulnerability',
        type: 'edge-fade-ring',
        description:
            'Green / yellow / red glow along each unit boundary, visible only inside the polygon. Color-only mode uses the theme orange choropleth instead.',
        items: terms.map((term, idx) => ({
            label: `${term} (${rangeLabels[idx] || '—'})`,
            color: colors[idx] || EDGE_FADE_DEFAULT_COLORS[idx]
        }))
    });
}

function refreshSVEdgeFadeRingLayer(map, layers, addLegendEntry, options = {}) {
    const layerId = 'svPoliticalLayer';
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    if (!config || !layer || !layer._isSVEdgeFadeRingLayer || !activeSVLayers.has(layerId)) return;

    if (options.singleColorMode || isColorOnlyMode()) {
        applySVColorOnlyChoropleth(layerId, map, layers, addLegendEntry);
        return;
    }

    restoreSVEdgeFadeFromColorOnly(map, layers, layerId);

    const attr = getEffectiveChoroplethAttribute(layerId, config);
    const colors = getEdgeFadeColors(config);
    const sourceFeatures = layer._svPolygonGeoJson?.features || layer.layerData?.raw?.features || [];
    const numericValues = sourceFeatures
        .filter(feature => !isAcsCodeNoData(feature.properties))
        .map(feature => Number(feature.properties?.[attr]))
        .filter(value => Number.isFinite(value));
    const breaks = resolveClassificationBreaks(numericValues, EDGE_FADE_CLASS_COUNT, getClassificationMode());

    const opacitySlider = document.getElementById(config.opacityControl || 'svOpacity');
    const opacityFactor = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
    const opacityScale = Number.isFinite(opacityFactor)
        ? Math.max(0.15, Math.min(1.25, opacityFactor / 0.6))
        : 1;

    const glowLayer = layer._svEdgeFadeRingLayer || layer;
    // Keep glow source in sync with sandbox-mutated feature properties.
    if (layer.layerData?.raw) {
        glowLayer._geojson = layer.layerData.raw;
        layer._svPolygonGeoJson = layer.layerData.raw;
    }
    if (typeof glowLayer.setClassification === 'function') {
        glowLayer.setClassification({ attr, breaks, colors, opacityScale });
    }
    setSVEdgeFadeVisualsOnMap(map, layer, true);

    const outline = layer._svAdminOutlineLayer;
    if (outline && map && !map.hasLayer(outline)) {
        outline.addTo(map);
    }
    applySVHitPolygonStyle(outline, { thinBoundaries: Boolean(config?.thinBoundaries) });
    if (outline?.layerData) {
        outline.layerData.selectedProperty = attr;
        outline.layerData._styleSignature = null;
    }

    layer._svEdgeFadeMeta = { breaks, colors, svAttribute: attr };
    if (layer.layerData) {
        layer.layerData.selectedProperty = attr;
    }

    pushEdgeFadeRingLegend(layerId, config, attr, breaks, colors, addLegendEntry);
    updateSVHoverTooltips(outline || layer, layerId, config);
    reapplySelectedPolygonHighlight(layerId);
    if (window.currentInfoPanel) {
        window.currentInfoPanel.updateLayer(layerId, { selectedAttribute: attr });
    }
}

function refreshSVEdgeFadeSingleColorMode(map, layers, addLegendEntry) {
    applySVColorOnlyChoropleth('svPoliticalLayer', map, layers, addLegendEntry);
}

function restoreSVEdgeFadeFromColorOnly(map, layers, layerId) {
    const layer = layers.vector[layerId];
    if (!layer?._isSVEdgeFadeRingLayer) return;

    setSVChoroplethFillOnMap(map, layer, false);
    setSVEdgeFadeVisualsOnMap(map, layer, true);
    const outline = layer._svAdminOutlineLayer;
    if (outline && map && !map.hasLayer(outline)) {
        outline.addTo(map);
    }
    applySVHitPolygonStyle(outline, {
        thinBoundaries: Boolean(layerConfig[layerId]?.thinBoundaries)
    });
    layer._svEdgeFadeColorOnly = false;
    if (outline) outline._svKeepOutlinesWhenZoomedOut = true;
    layer._svKeepOutlinesWhenZoomedOut = true;
    if (outline && map) {
        attachCadastreOutlineZoomSync(map, outline, layerConfig[layerId]);
    }
}

const SECTARIAN_GLYPH_ICON_SIZE = [28, 28];
const SECTARIAN_GLYPH_ANCHOR = [14, 14];

function getSectarianGlyphClassIndex(properties, attr) {
    const raw = properties?.[attr];
    const n = typeof raw === 'number' ? raw : Number(raw);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(3, Math.floor(n)));
}

/**
 * Monochrome SVG "compass tick" glyphs: ring + 0–3 radial ticks (shape encodes dummy class).
 * Not a color ramp, stripes, or punctuation marks.
 */
function buildSectarianGlyphSvg(classIndex) {
    const cx = 14;
    const cy = 14;
    const r = 9;
    const tick = 7;
    const patterns = [
        { lines: [] },
        { lines: [[cx, cy, cx, cy - tick]] },
        { lines: [[cx, cy, cx - tick * 0.75, cy + tick * 0.65], [cx, cy, cx + tick * 0.75, cy + tick * 0.65]] },
        {
            lines: [
                [cx, cy, cx, cy - tick],
                [cx, cy, cx - tick * 0.75, cy + tick * 0.65],
                [cx, cy, cx + tick * 0.75, cy + tick * 0.65]
            ]
        }
    ];
    const spec = patterns[classIndex] || patterns[0];
    const lineEls = spec.lines
        .map(
            ([x1, y1, x2, y2]) =>
                `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#111827" stroke-width="2.1" stroke-linecap="round"/>`
        )
        .join('');
    return `<svg width="28" height="28" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${lineEls}<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#111827" stroke-width="1.6"/></svg>`;
}

async function loadSVSectarianGlyphLayer(config, map = null) {
    const response = await fetch(config.url);
    const data = await response.json();
    const sourceFeatures = data?.features || [];
    const attr = config.svAttribute || 'DUMMY_sectarian_class';
    const pointFeatures = sourceFeatures.map(featureToCenterPointFeature).filter(Boolean);

    const markerLayer = L.geoJSON(
        { type: 'FeatureCollection', features: pointFeatures },
        {
            pointToLayer: (feature, latlng) => {
                const cls = getSectarianGlyphClassIndex(feature.properties, attr);
                const svg = buildSectarianGlyphSvg(cls);
                return L.marker(latlng, {
                    icon: L.divIcon({
                        className: 'sv-sectarian-glyph-icon',
                        html: svg,
                        iconSize: SECTARIAN_GLYPH_ICON_SIZE,
                        iconAnchor: SECTARIAN_GLYPH_ANCHOR
                    }),
                    interactive: false,
                    keyboard: false
                });
            }
        }
    );

    const clusterLayer = typeof L.markerClusterGroup === 'function'
        ? L.markerClusterGroup({
            showCoverageOnHover: false,
            spiderfyOnMaxZoom: true,
            zoomToBoundsOnClick: true,
            disableClusteringAtZoom: getSVClusterBreakZoom(),
            maxClusterRadius: 52,
            iconCreateFunction: cluster => createSectarianClusterIcon(cluster, attr)
        })
        : null;

    const finalLayer = clusterLayer || markerLayer;
    if (clusterLayer) clusterLayer.addLayer(markerLayer);

    const isCadastre = Boolean(config?.thinBoundaries);
    const adminOutlineLayer = createSVHitPolygonLayer(data, {
        map,
        thinBoundaries: isCadastre
    });

    finalLayer.layerData = {
        raw: { type: 'FeatureCollection', features: pointFeatures },
        propertyFields: Object.keys(pointFeatures[0]?.properties || {}),
        selectedProperty: attr,
        colorRamp: null
    };
    finalLayer._isSVSectarianGlyphLayer = true;
    finalLayer._svSectarianMarkerLayer = markerLayer;
    finalLayer._svSectarianClusterLayer = clusterLayer;
    finalLayer._svAdminOutlineLayer = adminOutlineLayer;
    finalLayer._svSectarianGlyphAttr = attr;
    return finalLayer;
}

function getServiceSymbolIconUrl(classIndex, iconUrls = SERVICE_SYMBOL_ICON_URLS) {
    const urls = iconUrls?.length ? iconUrls : SERVICE_SYMBOL_ICON_URLS;
    const idx = Math.max(0, Math.min(urls.length - 1, Number(classIndex) || 0));
    return urls[idx] || urls[0];
}

function buildSVServiceMarkerIcon(classIndex, sizePx = SV_SERVICE_MARKER_SIZE_DEFAULT, iconUrls = SERVICE_SYMBOL_ICON_URLS) {
    const size = Math.max(12, Math.round(sizePx));
    const url = getServiceSymbolIconUrl(classIndex, iconUrls);
    return getCachedClassMarkerIcon('service', url, size, 'sv-service-symbol-wrapper',
        'filter:drop-shadow(0 1px 2px rgba(0,0,0,0.35));');
}

function getSVServiceMarkerSize(map, resolution = getActiveAdminResolution(), layers = null) {
    let base;
    if (resolution === 'district' || resolution === 'governorate') {
        base = SV_SERVICE_MARKER_SIZE_AGGREGATE;
    } else if (!map || typeof map.getZoom !== 'function') {
        base = SV_SERVICE_MARKER_SIZE_DEFAULT;
    } else if (map.getZoom() >= getSVClusterBreakZoom()) {
        base = SV_SERVICE_MARKER_SIZE_UNCLUSTERED_CADASTRE;
    } else {
        base = SV_SERVICE_MARKER_SIZE_DEFAULT;
    }
    return scalePairedIconSize(base, map, layers);
}

function updateSVServiceMarkerIconSizes(map, layer, layers = null) {
    if (!layer?._isSVServiceSymbolLayer) return;
    if (classIconMarkersAreClustered(map, usesServiceMarkerClustering())) return;
    const size = getSVServiceMarkerSize(map, getActiveAdminResolution(), layers);
    const iconUrls = layer._svServiceSymbolMeta?.iconUrls || SERVICE_SYMBOL_ICON_URLS;
    (layer._svServiceAllMarkers || []).forEach(marker => {
        const classIndex = Number(marker?.feature?.properties?.__svServiceClassIndex);
        if (typeof marker.setIcon !== 'function') return;
        const nextIcon = buildSVServiceMarkerIcon(classIndex, size, iconUrls);
        if (marker.options.icon === nextIcon) return;
        marker.setIcon(nextIcon);
    });
}

function attachSVServiceMarkerZoomSync(map, layer, layers = null) {
    if (!map || !layer?._isSVServiceSymbolLayer) return;
    detachSVServiceMarkerZoomSync(map, layer);
    const handler = () => {
        if (layers) syncIconPairMarkerPositions(map, layers);
        else updateSVServiceMarkerIconSizes(map, layer, layers);
    };
    layer._svServiceMarkerZoomHandler = handler;
    map.on('zoomend', handler);
}

function detachSVServiceMarkerZoomSync(map, layer) {
    if (!map || !layer?._svServiceMarkerZoomHandler) return;
    map.off('zoomend', layer._svServiceMarkerZoomHandler);
    layer._svServiceMarkerZoomHandler = null;
}

function refreshSVServiceSymbolLayer(map, layers, addLegendEntry, options = {}) {
    const layerId = 'svAdmin4Layer';
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    if (!config || !layer || !layer._isSVServiceSymbolLayer) return;

    if (options.singleColorMode) {
        refreshSVServiceSingleColorMode(map, layers, addLegendEntry);
        return;
    }

    setSVServiceChoroplethOnMap(map, layer, false);
    setSVServiceMarkersOnMap(map, layer, true);
    layer._svKeepOutlinesWhenZoomedOut = true;
    if (layer._svAdminOutlineLayer) layer._svAdminOutlineLayer._svKeepOutlinesWhenZoomedOut = true;
    if (layer._svAdminOutlineLayer && map && !map.hasLayer(layer._svAdminOutlineLayer)
        && !layerDefersCadastrePolygons(config)) {
        layer._svAdminOutlineLayer.addTo(map);
    }
    syncSVIconCadastrePolygons(map, layer, config, layerId, layers);
    if (layer._svAdminOutlineLayer) {
        applySVHitPolygonStyle(layer._svAdminOutlineLayer, {
            thinBoundaries: Boolean(config.thinBoundaries)
        });
    }

    const attr = getEffectiveServiceAttribute(config);
    const pointFeatures = layer.layerData?.raw?.features || [];
    const numericValues = pointFeatures
        .map(feature => Number(feature.properties?.[attr]))
        .filter(value => Number.isFinite(value));
    const breaks = resolveClassificationBreaks(numericValues, SERVICE_SYMBOL_CLASS_COUNT, getClassificationMode());
    const symbolColors = options.singleColorMode
        ? SV_SANDBOX_SERVICE_SYMBOL_COLORS
        : (config.serviceSymbolColors || ['#22c55e', '#f59e0b', '#dc2626']);
    const iconUrls = getServiceSymbolIconUrls(config);
    const allMarkers = layer._svServiceAllMarkers || [];

    allMarkers.forEach(marker => {
        if (!marker.feature?.properties) return;
        const raw = Number(marker.feature.properties[attr]);
        const classIndex = getPatternClassIndex(raw, breaks);
        marker.feature.properties.__svServiceClassIndex = classIndex;
    });

    updateSVServiceMarkerIconSizes(map, layer, layers);

    layer._svServiceSymbolMeta = { breaks, symbolColors, iconUrls, svAttribute: attr };
    if (layer.layerData) {
        layer.layerData.selectedProperty = attr;
    }

    const clusterLayer = layer._svServiceClusterLayer;
    if (clusterLayer?.refreshClusters) {
        clusterLayer.refreshClusters();
    }

    applySVServicePriorityFilter(layer, isSVServicePriorityOnlyEnabled());

    const pushLegend = addLegendEntry || window.addLegendEntry;
    if (typeof pushLegend === 'function') {
        const selected = getSelectedSubindicators(layerId);
        const layerTitleBase =
            selected.map(value => getServiceSubindicatorLegendTitle(value, config)).join(' · ') ||
            getServiceSubindicatorLegendTitle(attr, config);
        const layerTitle = options.singleColorMode
            ? `${layerTitleBase} (Color-only mode)`
            : layerTitleBase;
        const terms = ['Low', 'Medium', 'High'];
        const rangeLabels =
            breaks.length >= 4
                ? formatClassLegendRanges(breaks)
                : ['—', '—', '—'];
        pushLegend(layerId, {
            layerName: layerTitle,
            type: 'service-symbol',
            markerSymbol: '!',
            items: terms.map((term, idx) => ({
                label: `${term} (${rangeLabels[idx] || '—'})`,
                color: symbolColors[idx] || '#dc2626',
                iconUrl: getServiceSymbolIconUrl(idx, iconUrls)
            }))
        });
    }

    updateSVHoverTooltips(layer, layerId, config);
    if (window.currentInfoPanel) {
        const opacitySlider = document.getElementById(config.opacityControl);
        const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
        window.currentInfoPanel.updateLayer(layerId, { selectedAttribute: attr, opacity });
    }
    syncIconPairMarkerPositions(map, layers);
}

function applySVServicePriorityFilter(layer, priorityOnlyHigh = true) {
    if (!layer?._isSVServiceSymbolLayer) return;
    const markerLayer = layer._svServiceMarkerLayer;
    const clusterLayer = layer._svServiceClusterLayer;
    const allMarkers = layer._svServiceAllMarkers || [];
    if (!markerLayer || !allMarkers.length) return;

    const visibleMarkers = priorityOnlyHigh
        ? allMarkers.filter(marker => Number(marker?.feature?.properties?.__svServiceClassIndex) === SV_SERVICE_HIGH_PRIORITY_CLASS_INDEX)
        : allMarkers;

    markerLayer.clearLayers();
    visibleMarkers.forEach(marker => markerLayer.addLayer(marker));

    if (clusterLayer) {
        clusterLayer.clearLayers();
        clusterLayer.addLayer(markerLayer);
    }

    layer._svServicePriorityOnly = priorityOnlyHigh;
}

function createDisplacementClusterIcon(cluster, styleState) {
    const count = Math.max(1, cluster.getChildCount());
    const diameter = Math.max(28, Math.min(58, Math.round(24 + Math.sqrt(count) * 5.2)));
    const fillOpacity = styleState?.fillOpacity ?? SV_DISPLACEMENT_FILL_OPACITY_MIN;
    const bgColor = getDisplacementClusterFillColor(cluster, styleState);
    const bg = toRgbaColor(bgColor, fillOpacity);
    return L.divIcon({
        className: 'sv-displacement-cluster-wrapper',
        html: `
            <div style="width:${diameter}px;height:${diameter}px;border-radius:999px;background:${bg};border:2px solid rgba(255,255,255,0.95);box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>
        `,
        iconSize: [diameter, diameter],
        iconAnchor: [Math.round(diameter / 2), Math.round(diameter / 2)]
    });
}

function createSectarianClusterIcon(cluster, attr) {
    if (cadastreMapIsSimplified()) {
        const svg = buildSectarianGlyphSvg(0);
        return L.divIcon({
            className: 'sv-sectarian-cluster-wrapper',
            html: `<div style="width:36px;height:36px;border-radius:10px;background:rgba(248,250,252,0.98);border:1px solid #94a3b8;display:flex;align-items:center;justify-content:center;">${svg}</div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18]
        });
    }
    const children = cluster.getAllChildMarkers();
    const counts = [0, 0, 0, 0];
    children.forEach(marker => {
        const idx = getSectarianGlyphClassIndex(marker?.feature?.properties, attr);
        if (idx >= 0 && idx < 4) counts[idx] += 1;
    });
    let dominant = 0;
    for (let i = 1; i < 4; i++) {
        if (counts[i] > counts[dominant]) dominant = i;
    }
    const count = Math.max(1, cluster.getChildCount());
    const diameter = Math.max(38, Math.min(68, Math.round(30 + Math.sqrt(count) * 5.5)));
    const scale = Math.min(0.75, (diameter * 0.55) / 28);
    const svg = buildSectarianGlyphSvg(dominant);
    const countSize = Math.max(10, Math.min(14, Math.round(diameter * 0.2)));
    return L.divIcon({
        className: 'sv-sectarian-cluster-wrapper',
        html: `
            <div style="width:${diameter}px;min-height:${diameter}px;border-radius:14px;background:rgba(248,250,252,0.98);border:1px solid #94a3b8;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;padding:4px 6px 6px;">
                <div style="display:flex;align-items:center;justify-content:center;line-height:0;transform:scale(${scale});transform-origin:center;">${svg}</div>
                <div style="font-weight:700;font-size:${countSize}px;color:#0f172a;line-height:1;margin-top:1px;">${count}</div>
            </div>
        `,
        iconSize: [diameter, diameter],
        iconAnchor: [Math.round(diameter / 2), Math.round(diameter / 2)]
    });
}

function createSVServiceClusterIcon(cluster, iconUrls = SERVICE_SYMBOL_ICON_URLS) {
    if (cadastreMapIsSimplified()) {
        const url = getServiceSymbolIconUrl(1, iconUrls);
        return getCachedClassMarkerIcon(
            'service-cluster-simple',
            url,
            28,
            'sv-service-cluster-wrapper',
            'filter:drop-shadow(0 1px 2px rgba(0,0,0,0.35));'
        );
    }
    const children = cluster.getAllChildMarkers();
    const classCounts = [0, 0, 0];
    children.forEach(marker => {
        const idxRaw = marker?.feature?.properties?.__svServiceClassIndex;
        const idx = Number.isFinite(Number(idxRaw)) ? Number(idxRaw) : 0;
        if (idx >= 0 && idx < classCounts.length) classCounts[idx] += 1;
    });
    let dominantClass = 0;
    for (let i = 1; i < classCounts.length; i++) {
        if (classCounts[i] > classCounts[dominantClass]) dominantClass = i;
    }
    const count = Math.max(1, cluster.getChildCount());
    const diameter = Math.max(28, Math.min(58, Math.round(24 + Math.sqrt(count) * 5.2)));
    const iconSize = Math.round(diameter * 0.72);
    const url = getServiceSymbolIconUrl(dominantClass, iconUrls);
    const countSize = Math.max(10, Math.min(14, Math.round(diameter * 0.22)));
    return L.divIcon({
        className: 'sv-service-cluster-wrapper',
        html: `
            <div style="position:relative;width:${diameter}px;height:${diameter}px;display:flex;align-items:center;justify-content:center;">
                <img src="${url}" alt="" width="${iconSize}" height="${iconSize}" style="width:${iconSize}px;height:${iconSize}px;display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.35));">
                <span style="position:absolute;right:0;bottom:0;min-width:${countSize + 6}px;height:${countSize + 4}px;padding:0 4px;border-radius:999px;background:rgba(17,24,39,0.85);color:#fff;border:1px solid rgba(255,255,255,0.9);font-weight:700;font-size:${countSize}px;line-height:${countSize + 4}px;text-align:center;">${count}</span>
            </div>
        `,
        iconSize: [diameter, diameter],
        iconAnchor: [Math.round(diameter / 2), Math.round(diameter / 2)]
    });
}

function getClassIconDropShadowStyle(iconUrls, { cluster = false } = {}) {
    return cluster
        ? 'filter:drop-shadow(0 2px 4px rgba(0,0,0,0.35));'
        : 'filter:drop-shadow(0 1px 2px rgba(0,0,0,0.35));';
}

const classMarkerIconCache = new Map();

function getCachedClassMarkerIcon(kind, url, size, className, extraStyle) {
    const key = `${kind}|${url}|${size}|${className}|${extraStyle}`;
    let icon = classMarkerIconCache.get(key);
    if (icon) return icon;
    const anchor = Math.round(size / 2);
    icon = L.divIcon({
        className,
        html: `<img src="${url}" alt="" width="${size}" height="${size}" style="width:${size}px;height:${size}px;display:block;pointer-events:none;${extraStyle}">`,
        iconSize: [size, size],
        iconAnchor: [anchor, anchor]
    });
    classMarkerIconCache.set(key, icon);
    return icon;
}

function classIconMarkersAreClustered(map, usesClustering) {
    return Boolean(
        usesClustering
        && map
        && typeof map.getZoom === 'function'
        && map.getZoom() < getSVClusterBreakZoom()
    );
}

function getForestFireIconUrl(classIndex, iconUrls = FOREST_FIRE_ICON_URLS) {
    const urls = iconUrls?.length ? iconUrls : FOREST_FIRE_ICON_URLS;
    const idx = Math.max(0, Math.min(urls.length - 1, Number(classIndex) || 0));
    return urls[idx] || urls[0];
}

function climateHighGlowStyle(url) {
    if (!document.documentElement.classList.contains('theme-dark')) return '';
    if (!String(url || '').includes('forest-fire-high')) return '';
    return 'filter:drop-shadow(0 0 2px #ffffff) drop-shadow(0 0 6px rgba(255,255,255,0.72));';
}

function buildForestFireMarkerIcon(classIndex, sizePx = FOREST_FIRE_MARKER_SIZE_DEFAULT, iconUrls = FOREST_FIRE_ICON_URLS) {
    const size = Math.max(16, Math.round(sizePx));
    const url = getForestFireIconUrl(classIndex, iconUrls);
    return getCachedClassMarkerIcon('forest', url, size, 'sv-forest-fire-symbol-wrapper',
        climateHighGlowStyle(url) || getClassIconDropShadowStyle(iconUrls));
}

function getForestFireMarkerSize(map, resolution = getActiveAdminResolution(), layers = null) {
    let base;
    if (resolution === 'district' || resolution === 'governorate') {
        base = FOREST_FIRE_MARKER_SIZE_AGGREGATE;
    } else if (!map || typeof map.getZoom !== 'function') {
        base = FOREST_FIRE_MARKER_SIZE_DEFAULT;
    } else if (map.getZoom() >= getSVClusterBreakZoom()) {
        base = FOREST_FIRE_MARKER_SIZE_UNCLUSTERED_CADASTRE;
    } else {
        base = FOREST_FIRE_MARKER_SIZE_DEFAULT;
    }
    return scalePairedIconSize(base, map, layers);
}

function buildForestFireCountClusterIcon(classCounts, count, iconUrls = FOREST_FIRE_ICON_URLS) {
    const counts = classCounts || [0, 0, 0];
    let dominantClass = 0;
    for (let i = 1; i < counts.length; i++) {
        if (counts[i] > counts[dominantClass]) dominantClass = i;
    }
    const n = Math.max(1, count);
    const diameter = Math.max(34, Math.min(64, Math.round(28 + Math.sqrt(n) * 5.5)));
    const iconSize = Math.round(diameter * 0.72);
    const url = getForestFireIconUrl(dominantClass, iconUrls);
    const countSize = Math.max(10, Math.min(14, Math.round(diameter * 0.22)));
    const countBadge = cadastreMapIsSimplified()
        ? ''
        : `<span style="position:absolute;right:0;bottom:0;min-width:${countSize + 6}px;height:${countSize + 4}px;padding:0 4px;border-radius:999px;background:rgba(17,24,39,0.85);color:#fff;border:1px solid rgba(255,255,255,0.9);font-weight:700;font-size:${countSize}px;line-height:${countSize + 4}px;text-align:center;">${n}</span>`;
    return L.divIcon({
        className: 'sv-forest-fire-cluster-wrapper',
        html: `
            <div style="position:relative;width:${diameter}px;height:${diameter}px;display:flex;align-items:center;justify-content:center;">
                <img src="${url}" alt="" width="${iconSize}" height="${iconSize}" style="width:${iconSize}px;height:${iconSize}px;display:block;${climateHighGlowStyle(url) || getClassIconDropShadowStyle(iconUrls, { cluster: true })}">
                ${countBadge}
            </div>
        `,
        iconSize: [diameter, diameter],
        iconAnchor: [Math.round(diameter / 2), Math.round(diameter / 2)]
    });
}

function createForestFireClusterIcon(cluster, iconUrls = FOREST_FIRE_ICON_URLS) {
    if (cadastreMapIsSimplified()) {
        const url = getForestFireIconUrl(1, iconUrls);
        return getCachedClassMarkerIcon(
            'forest-cluster-simple',
            url,
            32,
            'sv-forest-fire-cluster-wrapper',
            getClassIconDropShadowStyle(iconUrls, { cluster: true })
        );
    }
    const children = cluster.getAllChildMarkers();
    const classCounts = [0, 0, 0];
    children.forEach(marker => {
        const idxRaw = marker?.feature?.properties?.__svForestFireClassIndex;
        const idx = Number.isFinite(Number(idxRaw)) ? Number(idxRaw) : 0;
        if (idx >= 0 && idx < classCounts.length) classCounts[idx] += 1;
    });
    return buildForestFireCountClusterIcon(classCounts, cluster.getChildCount(), iconUrls);
}

function updateSVForestFireMarkerIconSizes(map, layer, layers = null) {
    if (!layer?._isSVForestFireSymbolLayer) return;
    if (layer._svUsesForestFireGrid && !svForestFireCadastreShowsIndividuals(map)) return;
    if (classIconMarkersAreClustered(map, usesForestFireMarkerClustering()) && !layer._svUsesForestFireGrid) return;
    const size = getForestFireMarkerSize(map, getActiveAdminResolution(), layers);
    const iconUrls = layer._svForestFireMeta?.iconUrls || FOREST_FIRE_ICON_URLS;
    (layer._svForestFireAllMarkers || []).forEach(marker => {
        const classIndex = Number(marker?.feature?.properties?.__svForestFireClassIndex);
        if (typeof marker.setIcon !== 'function') return;
        const nextIcon = buildForestFireMarkerIcon(classIndex, size, iconUrls);
        if (marker.options.icon === nextIcon) return;
        marker.setIcon(nextIcon);
    });
}

function attachSVForestFireMarkerZoomSync(map, layer, layers = null) {
    if (!map || !layer?._isSVForestFireSymbolLayer) return;
    detachSVForestFireMarkerZoomSync(map, layer);
    const handler = () => {
        if (layer._svUsesForestFireGrid && !isColorOnlyMode()) {
            syncSVForestFireCadastreIcons(map, layer, layers);
        }
        if (layers) syncIconPairMarkerPositions(map, layers);
        else updateSVForestFireMarkerIconSizes(map, layer, layers);
    };
    layer._svForestFireMarkerZoomHandler = handler;
    map.on('zoomend', handler);
}

function detachSVForestFireMarkerZoomSync(map, layer) {
    if (!map || !layer?._svForestFireMarkerZoomHandler) return;
    map.off('zoomend', layer._svForestFireMarkerZoomHandler);
    layer._svForestFireMarkerZoomHandler = null;
}

function setSVForestFireMarkersOnMap(map, layer, onMap, layers = null) {
    if (!map || !layer) return;
    layer._svForestFireMarkersWanted = onMap;
    if (layer._svUsesForestFireGrid) {
        syncSVForestFireCadastreIcons(map, layer, layers);
        return;
    }
    const markerHost = layer._svForestFireClusterLayer || layer._svForestFireMarkerLayer || layer;
    if (onMap) {
        if (!map.hasLayer(markerHost)) markerHost.addTo(map);
    } else if (map.hasLayer(markerHost)) {
        map.removeLayer(markerHost);
    }
}

function refreshSVClassIconSingleColorMode(layerId, map, layers, addLegendEntry) {
    applySVColorOnlyChoropleth(layerId, map, layers, addLegendEntry);
}

function refreshSVForestFireSymbolLayer(layerId, map, layers, addLegendEntry, options = {}) {
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    if (!config || !layer || !layer._isSVForestFireSymbolLayer) return;

    if (options.singleColorMode) {
        refreshSVClassIconSingleColorMode(layerId, map, layers, addLegendEntry);
        return;
    }

    setSVServiceChoroplethOnMap(map, layer, false);
    setSVForestFireMarkersOnMap(map, layer, true, layers);
    layer._svKeepOutlinesWhenZoomedOut = true;
    if (layer._svAdminOutlineLayer) layer._svAdminOutlineLayer._svKeepOutlinesWhenZoomedOut = true;
    if (layer._svAdminOutlineLayer && map && !map.hasLayer(layer._svAdminOutlineLayer)
        && !layerDefersCadastrePolygons(config)) {
        layer._svAdminOutlineLayer.addTo(map);
    }
    syncSVIconCadastrePolygons(map, layer, config, layerId, layers);
    if (layer._svAdminOutlineLayer) {
        applySVHitPolygonStyle(layer._svAdminOutlineLayer, {
            thinBoundaries: Boolean(config.thinBoundaries)
        });
    }

    const attr = getEffectiveChoroplethAttribute(layerId, config) || config.svAttribute;
    const pointFeatures = layer.layerData?.raw?.features || [];
    const numericValues = pointFeatures
        .map(feature => Number(feature.properties?.[attr]))
        .filter(value => Number.isFinite(value));
    const breaks = resolveClassificationBreaks(numericValues, FOREST_FIRE_CLASS_COUNT, getClassificationMode());
    const iconUrls = getClassIconUrls(config);
    const allMarkers = layer._svForestFireAllMarkers || [];
    const records = layer._svForestFireRecords || [];

    records.forEach(rec => {
        const raw = Number(rec.properties?.[attr]);
        rec.classIndex = Number.isFinite(raw) ? getPatternClassIndex(raw, breaks) : 0;
        rec.properties.__svForestFireClassIndex = rec.classIndex;
    });
    if (records.length) {
        layer._svForestFireGridKey = null;
    }

    allMarkers.forEach(marker => {
        if (!marker.feature?.properties) return;
        const raw = Number(marker.feature.properties[attr]);
        const classIndex = Number.isFinite(raw) ? getPatternClassIndex(raw, breaks) : 0;
        marker.feature.properties.__svForestFireClassIndex = classIndex;
    });

    updateSVForestFireMarkerIconSizes(map, layer, layers);

    layer._svForestFireMeta = { breaks, iconUrls, svAttribute: attr };
    if (layer.layerData) {
        layer.layerData.selectedProperty = attr;
    }
    if (layer._svUsesForestFireGrid) {
        layer._svForestFireGridKey = null;
        syncSVForestFireCadastreIcons(map, layer, layers);
    }

    const clusterLayer = layer._svForestFireClusterLayer;
    if (clusterLayer?.refreshClusters) {
        clusterLayer.refreshClusters();
    }

    const pushLegend = addLegendEntry || window.addLegendEntry;
    if (typeof pushLegend === 'function') {
        const selected = getSelectedSubindicators(layerId);
        const layerTitle =
            selected.map(value => getThemeSubindicatorLegendTitle(layerId, value, config)).join(' · ') ||
            getThemeSubindicatorLegendTitle(layerId, attr, config);
        const terms = ['Low', 'Medium', 'High'];
        const rangeLabels =
            breaks.length >= 4
                ? formatClassLegendRanges(breaks)
                : ['—', '—', '—'];
        pushLegend(layerId, {
            layerName: layerTitle,
            type: 'forest-fire-symbol',
            items: terms.map((term, idx) => ({
                label: `${term} (${rangeLabels[idx] || '—'})`,
                iconUrl: getForestFireIconUrl(idx, iconUrls)
            }))
        });
    }

    updateSVHoverTooltips(layer._svAdminOutlineLayer || layer._svForestFireGridLayer || layer, layerId, config);
    if (window.currentInfoPanel) {
        const opacitySlider = document.getElementById(config.opacityControl);
        const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
        window.currentInfoPanel.updateLayer(layerId, { selectedAttribute: attr, opacity });
    }
    syncIconPairMarkerPositions(map, layers);
}

function toRgbaColor(color, alpha) {
    const a = Math.max(0, Math.min(1, alpha));
    if (typeof color !== 'string') return `rgba(17,24,39,${a})`;
    const hex = color.trim().replace('#', '');
    if (hex.length === 3) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return `rgba(${r},${g},${b},${a})`;
    } else if (hex.length === 6) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return `rgba(${r},${g},${b},${a})`;
    }
    return color;
}

function removeSVAuxiliaryLayers(map, layer) {
    if (!map || !layer) return;
    removeSubindicatorMapExtras(map, layer);
    detachSVServiceCadastreOutlineZoom(map, layer);
    detachSVServiceMarkerZoomSync(map, layer);
    detachSVForestFireMarkerZoomSync(map, layer);
    detachSVIconCadastrePolygonZoomSync(map, layer);
    destroySVChoroplethFill(map, layer);
    removeCadastreChoroplethOutline(map, layer);
    if (layer._svAdminOutlineLayer && map.hasLayer(layer._svAdminOutlineLayer)) map.removeLayer(layer._svAdminOutlineLayer);
    const visualOutline = layer._svAdminOutlineLayer?._svVisualOutlineLayer;
    if (visualOutline && map.hasLayer(visualOutline)) map.removeLayer(visualOutline);
    if (layer._svCadastreOutlineLayer && map.hasLayer(layer._svCadastreOutlineLayer)) map.removeLayer(layer._svCadastreOutlineLayer);
    if (layer._svScoreLabelHost && map.hasLayer(layer._svScoreLabelHost)) map.removeLayer(layer._svScoreLabelHost);
}

function updateSVServiceCadastreOutlineVisibility(map, layer) {
    if (!map || !layer?._svCadastreOutlineLayer) return;
    const shouldShow = map.getZoom() <= SV_SERVICE_CADASTRE_OUTLINE_MAX_ZOOM;
    const isShown = map.hasLayer(layer._svCadastreOutlineLayer);
    if (shouldShow && !isShown) layer._svCadastreOutlineLayer.addTo(map);
    else if (!shouldShow && isShown) map.removeLayer(layer._svCadastreOutlineLayer);
}

function attachSVServiceCadastreOutlineZoomSync(map, layer) {
    if (!map || !layer?._svCadastreOutlineLayer) return;
    if (layer._svCadastreOutlineZoomHandler) map.off('zoomend', layer._svCadastreOutlineZoomHandler);
    const handler = () => updateSVServiceCadastreOutlineVisibility(map, layer);
    layer._svCadastreOutlineZoomHandler = handler;
    map.on('zoomend', handler);
}

function detachSVServiceCadastreOutlineZoom(map, layer) {
    if (!map || !layer?._svCadastreOutlineZoomHandler) return;
    map.off('zoomend', layer._svCadastreOutlineZoomHandler);
    layer._svCadastreOutlineZoomHandler = null;
}

const SV_DISPLACEMENT_ZOOM_REF = 10;

/**
 * Pixel radius bounds by admin resolution.
 * Cadastre units are small, so 7–22 already reads well. District/governorate
 * polygons are much larger at typical zoom, so circles need a bigger base size
 * to stay visible relative to the unit (zoom scale alone is not enough).
 */
function getDisplacementCircleRadiusBounds(resolution = getActiveAdminResolution()) {
    if (resolution === 'governorate') {
        return { minRadius: 18, maxRadius: 52 };
    }
    if (resolution === 'district') {
        return { minRadius: 16, maxRadius: 46 };
    }
    return { minRadius: 7, maxRadius: 22 };
}

function applyDisplacementCircleRadiusBounds(config, resolution = getActiveAdminResolution()) {
    if (!config || config.renderMode !== 'proportional-circles') return;
    const bounds = getDisplacementCircleRadiusBounds(resolution);
    config.minRadius = bounds.minRadius;
    config.maxRadius = bounds.maxRadius;
}

function getSVDisplacementRadiusScale(map) {
    if (!map || typeof map.getZoom !== 'function') {
        return 1;
    }
    const z = map.getZoom();
    return Math.max(0.45, Math.min(2.25, Math.pow(2, (SV_DISPLACEMENT_ZOOM_REF - z) * 0.12)));
}

function attachSVDisplacementZoomSync(map, layerId, layers, config) {
    const layer = layers.vector[layerId];
    if (!map || !layer || !config || config.renderMode !== 'proportional-circles') {
        return;
    }

    if (layer._svZoomEndHandler) {
        map.off('zoomend', layer._svZoomEndHandler);
        layer._svZoomEndHandler = null;
    }

    const handler = () => {
        if (isColorOnlyMode()) return;
        refreshSVDisplacementCircles(layerId, layers, config, map);
    };
    layer._svZoomEndHandler = handler;
    map.on('zoomend', handler);
}

function refreshSVDisplacementCircles(layerId, layers, config, map) {
    const layer = layers.vector[layerId];
    if (!layer || !layer._isSVProportionalLayer || !layer._svCircleMeta) {
        return;
    }

    applyDisplacementCircleRadiusBounds(config);
    const attr = getEffectiveDisplacementCircleAttribute(config);
    recomputeSVDisplacementCircleMeta(
        layer,
        attr,
        config.minRadius || layer._svCircleMeta?.minRadius || 7,
        config.maxRadius || layer._svCircleMeta?.maxRadius || 22
    );
    const meta = layer._svCircleMeta;
    const scale = getSVDisplacementRadiusScale(map);
    const minR = (config.minRadius || meta.minRadius || 7) * scale;
    const maxR = (config.maxRadius || meta.maxRadius || 22) * scale;
    const fillOpacity = getSVDisplacementCircleFillOpacity(map);
    const clusterStyleState = layer._svDisplacementClusterStyleState;
    if (clusterStyleState) {
        Object.assign(clusterStyleState, {
            fillOpacity,
            minR,
            maxR,
            minValue: meta.minValue,
            maxValue: meta.maxValue,
            attr
        });
    }
    const clusterLayer = layer._svDisplacementClusterLayer;
    if (clusterLayer?.refreshClusters) {
        clusterLayer.refreshClusters();
    }

    const markerSub = layer._svDisplacementMarkerLayer || layer;
    markerSub.eachLayer(marker => {
        if (!marker.feature?.properties) return;
        const props = marker.feature.properties;
        const isNoData = isAcsCodeNoData(props);
        const value = resolveDisplacementPropertyValue(props, attr);
        const style = isNoData
            ? { radius: minR, fillColor: ACS_CODE_NO_DATA_COLOR }
            : getSVDisplacementMarkerStyle(value, meta.minValue, meta.maxValue, minR, maxR);
        if (typeof marker.setStyle === 'function') {
            marker.setStyle({
                radius: style.radius,
                fillColor: style.fillColor,
                fillOpacity: isNoData ? 0.65 : fillOpacity
            });
        }
    });

    if (window.addLegendEntry) {
        const meta = layer._svCircleMeta || {};
        const minValue = Number.isFinite(meta.minValue) ? meta.minValue : 0;
        const maxValue = Number.isFinite(meta.maxValue) ? meta.maxValue : 1;
        const span = Math.max(0, maxValue - minValue);
        const breaks = span > 0
            ? [minValue, minValue + span / 3, minValue + (2 * span) / 3, maxValue]
            : [minValue, minValue, minValue, maxValue];
        const rangeLabels = formatClassLegendRanges(breaks);
        const classTerms = THREE_CLASS_LEGEND_LABELS;
        const circleItems = [
            {
                label: `${classTerms[0]} (${rangeLabels[0] || '—'})`,
                radius: SV_DISPLACEMENT_LEGEND_RADIUS_LOW,
                color: SV_DISPLACEMENT_MARKER_COLOR_LIGHT,
                fillOpacity
            },
            {
                label: `${classTerms[1]} (${rangeLabels[1] || '—'})`,
                radius: SV_DISPLACEMENT_LEGEND_RADIUS_MEDIUM,
                color: lerpHexColor(
                    SV_DISPLACEMENT_MARKER_COLOR_LIGHT,
                    SV_DISPLACEMENT_MARKER_COLOR_DARK,
                    0.5
                ),
                fillOpacity
            },
            {
                label: `${classTerms[2]} (${rangeLabels[2] || '—'})`,
                radius: SV_DISPLACEMENT_LEGEND_RADIUS_HIGH,
                color: SV_DISPLACEMENT_MARKER_COLOR_DARK,
                fillOpacity
            }
        ];
        if (layerHasAcsCodeNoData(layer.layerData?.raw)) {
            circleItems.push({
                label: ACS_CODE_NO_DATA_LEGEND_LABEL,
                radius: SV_DISPLACEMENT_LEGEND_RADIUS_LOW,
                color: ACS_CODE_NO_DATA_COLOR,
                fillOpacity: 0.75
            });
        }
        const selected = getSelectedSubindicators('svAdmin1Layer');
        const layerTitle =
            selected
                .map(value => getDisplacementSubindicatorLegendTitle(value, config))
                .join(' · ') ||
            getDisplacementSubindicatorLegendTitle(
                getEffectiveDisplacementCircleAttribute(config),
                config
            );
        const overlayNote = buildSubindicatorLegendNote('svAdmin1Layer', value =>
            getDisplacementSubindicatorLegendTitle(value, config)
        );
        window.addLegendEntry(layerId, {
            layerName: layerTitle,
            type: 'proportional-circles',
            color: SV_DISPLACEMENT_MARKER_COLOR_DARK,
            fillOpacity,
            description: overlayNote,
            items: circleItems
        });
    }

    syncDisplacementSubindicatorExtras(map, 'svAdmin1Layer', layers, config);
    updateSVHoverTooltips(layer, layerId, config);
}

function detachSVDisplacementZoom(map, layer) {
    if (!map || !layer?._svZoomEndHandler) {
        return;
    }
    map.off('zoomend', layer._svZoomEndHandler);
    layer._svZoomEndHandler = null;
}

function attachSVPatternZoomSync(map, layerId, layers, config, addLegendEntry) {
    const layer = layers.vector[layerId];
    if (!map || !layer || !config || (config.renderMode !== 'stripe-pattern' && config.renderMode !== 'service-pattern')) {
        return;
    }

    if (layer._svPatternZoomHandler) {
        map.off('zoomend', layer._svPatternZoomHandler);
        layer._svPatternZoomHandler = null;
    }

    const handler = () => {
        if (isColorOnlyMode()) {
            refreshSVEconomicSingleColorMode(map, layers, addLegendEntry || window.addLegendEntry);
            updateSVHoverTooltips(layer, layerId, config);
            return;
        }
        const opacitySlider = document.getElementById(config.opacityControl);
        const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
        applySVStripePatternStyle(layerId, layer, config, opacity, map, addLegendEntry || window.addLegendEntry);
        updateSVHoverTooltips(layer, layerId, config);
    };
    layer._svPatternZoomHandler = handler;
    map.on('zoomend', handler);
}

function detachSVPatternZoom(map, layer) {
    if (!map || !layer?._svPatternZoomHandler) return;
    map.off('zoomend', layer._svPatternZoomHandler);
    layer._svPatternZoomHandler = null;
}

/**
 * Setup Social-Vulnerability opacity control
 */
function setupSVOpacityControl(map, layers, addLegendEntry, updateLegend) {
    const opacitySlider = document.getElementById('svOpacity'); 
    const opacityDisplay = document.getElementById('svOpacityValue');
    
    if (!opacitySlider || !opacityDisplay) return;
    
    opacitySlider.addEventListener('input', function() {
        const value = Math.round(this.value * 100);
        opacityDisplay.textContent = `${value}%`;

        const opacity = parseFloat(this.value);
        activeSVLayers.forEach(layerId => {
            applySVLayerOpacity(layerId, layers, opacity, map, addLegendEntry);
        });
        if (document.getElementById('populationLayer')?.checked) {
            refreshPopulationChoropleth(map, layers, addLegendEntry);
        }
    });
}

/**
 * Setup Social-Vulnerability color ramp selector
 */
function setupSVColorRampSelector(map, layers, addLegendEntry, updateLegend) {
    setupColorRampSelector('svColorRamp', 'svColorPreview', (colorRamp) => {
        activeSVLayers.forEach(layerId => {
            const config = layerConfig[layerId];
            if (!config || !layers.vector[layerId] || config.renderMode === 'proportional-circles' || config.renderMode === 'stripe-pattern' || config.renderMode === 'service-pattern' || config.renderMode === 'service-symbol' || config.renderMode === 'forest-fire-symbol' || config.renderMode === 'sectarian-glyph' || config.renderMode === 'edge-fade-ring') {
                return;
            }

            const opacitySlider = document.getElementById('svOpacity');
            const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.6;
            const fixedRamp = getColorRamp(config.fixedColorRamp);
            if (!fixedRamp) return;

            const chAttr = getEffectiveChoroplethAttribute(layerId, config);
            const rawGeoJson = layers.vector[layerId]?.layerData?.raw;
            const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
                if (layerId === 'svOverallTensionLayer') {
                    pushOverallVulnerabilityLegend(
                        layerId,
                        config,
                        fixedRamp.colors,
                        addLegendEntry,
                        rawGeoJson,
                        opacity,
                        labels
                    );
                    return;
                }
                pushSVChoroplethLegendEntry(
                    layerId,
                    chAttr,
                    config,
                    layerName,
                    colorScheme,
                    description,
                    labels,
                    addLegendEntry
                );
            };
            updateVectorLayerStyle(
                layers.vector[layerId],
                chAttr,
                fixedRamp,
                opacity,
                updateLegendForLayer,
                getSVFillStyleOptions(config)
            );
            applySVPolygonOutlineStyle(layers.vector[layerId], config, { map });
            updateSVHoverTooltips(layers.vector[layerId], layerId, config);
            reapplySelectedPolygonHighlight(layerId);
            if (isActiveThemeLayer(layerId)) {
                refreshSVThemeSubindicatorChoropleth(layerId, map, layers, addLegendEntry);
            }
            if (window.currentInfoPanel) {
                window.currentInfoPanel.updateLayer(layerId, {
                    colorRamp: fixedRamp.name || 'Unknown',
                    opacity: opacity
                });
            }
        });
    });
}

/** Number of intensity classes for socio-economic stripe/pattern fill (Low / Medium / High). */
const SOCIO_STRIPE_CLASS_COUNT = 3;
/** Service-symbol and sectarian-glyph layers keep 3 classes (matching their 3-color symbol scheme). */
const SERVICE_SYMBOL_CLASS_COUNT = 3;

function formatSocioIntensityValue(v) {
    if (!Number.isFinite(v)) return '—';
    const abs = Math.abs(v);
    if (abs >= 100) return v.toFixed(0);
    if (abs >= 10) return v.toFixed(1);
    return v.toFixed(2);
}

/** Sub-indicators whose stripe density runs opposite to value (high value = sparse stripes). */
const INVERTED_STRIPE_PATTERN_ATTRS = new Set(['Nighttime light radiance']);

function shouldInvertStripePatternIntensity(attr) {
    return INVERTED_STRIPE_PATTERN_ATTRS.has(attr);
}

function resolveStripePatternClassIndex(classIndex, stripeAttr) {
    if (!shouldInvertStripePatternIntensity(stripeAttr)) return classIndex;
    return (SOCIO_STRIPE_CLASS_COUNT - 1) - classIndex;
}

function getPatternClassIndex(value, breaks) {
    if (!Number.isFinite(value) || !breaks.length) return 0;
    return getValueClassIndex(value, breaks, breaks.length - 1) ?? 0;
}

/**
 * Build an inline SVG legend swatch that mirrors the map pattern for a class.
 */
function socioStripeSwatchBackground() {
    return document.documentElement.classList.contains('theme-dark') ? '#09111b' : '#eef2f7';
}

function socioStripeSwatchHtml(specIndex, patternColor) {
    const spec = getSocioStripeClassSpecs()[specIndex];
    if (!spec) return '';
    const c = spec.color || patternColor;
    const swatchBackground = socioStripeSwatchBackground();
    const w = 40;
    const h = 24;

    if (spec.type === 'dot') {
        const r = spec.dotRadius || 1.6;
        const spacing = Math.max(8, Math.round(spec.dotSpacing || 12));
        let circles = '';
        for (let y = spacing / 2; y < h + spacing; y += spacing) {
            for (let x = spacing / 2; x < w + spacing; x += spacing) {
                circles += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${c}"/>`;
            }
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;background:${swatchBackground};border-radius:3px;">${circles}</svg>`;
    }

    if (spec.type === 'crosshatch') {
        const stroke = spec.weight || 1.4;
        const spacing = Math.max(6, Math.round((spec.spaceWeight || 3.5) + stroke + 1));
        let lines = '';
        for (let i = -h; i < w + h; i += spacing) {
            lines += `<line x1="${i}" y1="0" x2="${i + h}" y2="${h}" stroke="${c}" stroke-width="${stroke}"/>`;
            lines += `<line x1="${i + h}" y1="0" x2="${i}" y2="${h}" stroke="${c}" stroke-width="${stroke}"/>`;
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;background:${swatchBackground};border-radius:3px;">${lines}</svg>`;
    }

    // Stripe: same geometry language as Leaflet StripePattern (constant stroke, spaceWeight gap, angle).
    const stroke = 1.4;
    const gap = Math.max(3, Math.round(spec.spaceWeight || 4));
    const angle = Number.isFinite(spec.angle) ? spec.angle : 45;
    const period = stroke + gap;
    let lines = '';
    for (let y = -h; y < h * 2; y += period) {
        lines += `<line x1="${-w}" y1="${y}" x2="${w * 2}" y2="${y}" stroke="${c}" stroke-width="${stroke}"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;background:${swatchBackground};border-radius:3px;">`
        + `<g transform="rotate(${angle} ${w / 2} ${h / 2})">${lines}</g></svg>`;
}

/**
 * Build a legend swatch CSS background that mirrors the map pattern for a class.
 * Fully URI-encodes the SVG so quotes are safe inside HTML style="..." attributes.
 */
function socioStripeSwatchInlineStyle(specIndex, patternColor) {
    const spec = getSocioStripeClassSpecs()[specIndex];
    if (!spec) return '';
    const c = spec.color || patternColor;

    let svg;
    let tile;

    if (spec.type === 'dot') {
        const r = spec.dotRadius || 1.6;
        tile = Math.max(8, Math.round(spec.dotSpacing || 12));
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}">`
            + `<circle cx="${tile / 2}" cy="${tile / 2}" r="${r}" fill="${c}"/>`
            + `</svg>`;
    } else if (spec.type === 'crosshatch') {
        const w = spec.weight || 1.4;
        tile = Math.max(10, Math.round((spec.spaceWeight || 3.5) + w + 2));
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}">`
            + `<line x1="0" y1="0" x2="${tile}" y2="${tile}" stroke="${c}" stroke-width="${w}"/>`
            + `<line x1="${tile}" y1="0" x2="0" y2="${tile}" stroke="${c}" stroke-width="${w}"/>`
            + `</svg>`;
    } else {
        // Match Leaflet StripePattern: fixed stroke weight, spacing from spaceWeight, rotated by angle.
        const stroke = 1.4;
        const gap = Math.max(3, Math.round(spec.spaceWeight || 4));
        tile = Math.max(10, Math.ceil(stroke + gap));
        const angle = Number.isFinite(spec.angle) ? spec.angle : 45;
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}">`
            + `<g transform="rotate(${angle} ${tile / 2} ${tile / 2})">`
            + `<line x1="-2" y1="${tile / 2}" x2="${tile + 2}" y2="${tile / 2}" stroke="${c}" stroke-width="${stroke}"/>`
            + `</g></svg>`;
    }

    // encodeURIComponent removes all raw quotes; wrap with single quotes for the HTML style attr.
    return `background-color:${socioStripeSwatchBackground()};background-image:url('data:image/svg+xml,${encodeURIComponent(svg)}');background-repeat:repeat;background-size:${tile}px ${tile}px;`;
}

function buildSocioStripeLegendItems(breaks, patternColor, invert = false) {
    const terms = ['Low', 'Medium', 'High'];
    const n = SOCIO_STRIPE_CLASS_COUNT;

    const makeItem = (label, idx) => {
        const specIdx = invert ? (n - 1 - idx) : idx;
        return {
            label,
            color: patternColor,
            swatchHtml: socioStripeSwatchHtml(specIdx, patternColor),
            swatchStyle: socioStripeSwatchInlineStyle(specIdx, patternColor)
        };
    };

    if (!breaks || breaks.length < n + 1) {
        return terms.map((label, idx) => makeItem(`${label} intensity`, idx));
    }
    const rangeLabels = formatClassLegendRanges(breaks);
    return rangeLabels.map((range, idx) =>
        makeItem(`${terms[idx] || 'Class'} (${range})`, idx)
    );
}

/**
 * Per-class stripe geometry (must match menu legend + CSS swatches in styles.css).
 * Leaflet StripePattern defaults to width/height 8px — far too small; we set explicit tile size
 * so stripe + gap fit inside the pattern and density differences are visible.
 */
const SOCIO_STRIPE_CLASS_SPECS = [
    { type: 'dot', dotRadius: 1.6, dotSpacing: 12, patternOpacity: 1.0, fillOpacity: 1.0, color: '#9ca3af' },
    { angle: 45,  weight: 1.6, spaceWeight: 4,   patternOpacity: 1.0, fillOpacity: 1.0, color: '#4b5563' },
    { type: 'crosshatch', angle: 45, weight: 1.4, spaceWeight: 3.5, patternOpacity: 1.0, fillOpacity: 1.0, color: '#111827' }
];

const SOCIO_STRIPE_CLASS_SPECS_DARK = [
    { type: 'dot', dotRadius: 1.6, dotSpacing: 12, patternOpacity: 1.0, fillOpacity: 1.0, color: '#d1d5db' },
    { angle: 45,  weight: 1.6, spaceWeight: 4,   patternOpacity: 1.0, fillOpacity: 1.0, color: '#f3f4f6' },
    { type: 'crosshatch', angle: 45, weight: 1.4, spaceWeight: 3.5, patternOpacity: 1.0, fillOpacity: 1.0, color: '#ffffff' }
];

function getSocioStripeClassSpecs() {
    return document.documentElement.classList.contains('theme-dark')
        ? SOCIO_STRIPE_CLASS_SPECS_DARK
        : SOCIO_STRIPE_CLASS_SPECS;
}

// Distinct pattern geometry for Service Stress (separate from socio-economic stripes).
const SERVICE_PATTERN_CLASS_SPECS = [
    { angle: 12, weight: 0.8, spaceWeight: 5 },
    { angle: 35, weight: 1.4, spaceWeight: 8 },
    { angle: 58, weight: 2.2, spaceWeight: 12 }
];

function getSVPatternZoomScale(map) {
    if (!map || typeof map.getZoom !== 'function') return 1;
    const zoom = map.getZoom();
    return Math.max(0.7, Math.min(2.6, Math.pow(2, (zoom - 10) * 0.2)));
}

function createSVGPattern(map, svgContent, width, height) {
    const svgNs = 'http://www.w3.org/2000/svg';
    const defs = map._renderer?._container?.querySelector('defs')
        || map.getPane('overlayPane')?.querySelector('svg defs');
    const patternId = 'sv-pat-' + (++createSVGPattern._counter);
    const patternEl = document.createElementNS(svgNs, 'pattern');
    patternEl.setAttribute('id', patternId);
    patternEl.setAttribute('patternUnits', 'userSpaceOnUse');
    patternEl.setAttribute('width', width);
    patternEl.setAttribute('height', height);
    patternEl.innerHTML = svgContent;

    let svgEl;
    if (defs) {
        svgEl = defs.closest('svg');
        defs.appendChild(patternEl);
    } else {
        svgEl = document.createElementNS(svgNs, 'svg');
        svgEl.setAttribute('width', '0');
        svgEl.setAttribute('height', '0');
        svgEl.style.position = 'absolute';
        const d = document.createElementNS(svgNs, 'defs');
        d.appendChild(patternEl);
        svgEl.appendChild(d);
        document.body.appendChild(svgEl);
    }

    return {
        patternId,
        addTo() { return this; },
        remove() { try { patternEl.remove(); if (svgEl && !defs) svgEl.remove(); } catch (_) {} }
    };
}
createSVGPattern._counter = 0;

function createStripePatterns(map, patternColor, opacity, specs = SOCIO_STRIPE_CLASS_SPECS) {
    const StripePatternCtor = L.StripePattern || L?.pattern?.StripePattern;
    const zoomScale = getSVPatternZoomScale(map);
    const constantStripeThickness = 1.4;

    return specs.map(spec => {
        if (spec.type === 'dot') {
            const r = spec.dotRadius || 1.6;
            const sp = Math.max(4, (spec.dotSpacing || 12) / zoomScale);
            const c = spec.color || patternColor;
            const svg = `<circle cx="${sp / 2}" cy="${sp / 2}" r="${r}" fill="${c}"/>`;
            const pat = createSVGPattern(map, svg, sp, sp);
            return pat;
        }

        if (spec.type === 'crosshatch') {
            const w = spec.weight || 1.4;
            const gap = Math.max(0.5, (spec.spaceWeight || 3.5) / zoomScale);
            const size = Math.max(8, Math.ceil(w + gap + 1));
            const c = spec.color || patternColor;
            const svg = `<line x1="0" y1="0" x2="${size}" y2="${size}" stroke="${c}" stroke-width="${w}"/>`
                + `<line x1="${size}" y1="0" x2="0" y2="${size}" stroke="${c}" stroke-width="${w}"/>`;
            const pat = createSVGPattern(map, svg, size, size);
            return pat;
        }

        const isHighDensityClass = spec.spaceWeight <= 0.5;
        const stripeThickness = constantStripeThickness;
        const minGap = isHighDensityClass ? 0.05 : 0.2;
        const gap = Math.max(minGap, spec.spaceWeight / zoomScale);
        const minPatternHeight = isHighDensityClass ? 3 : 8;
        const minPatternWidth = isHighDensityClass ? 6 : 20;
        const patternHeight = Math.max(minPatternHeight, Math.ceil(stripeThickness + gap + 1));
        const patternWidth = Math.max(minPatternWidth, Math.ceil(patternHeight * 2.2));

        const pattern = new StripePatternCtor({
            weight: stripeThickness,
            spaceWeight: gap,
            width: patternWidth,
            height: patternHeight,
            color: spec.color || patternColor,
            opacity: 1,
            angle: spec.angle
        });
        pattern.addTo(map);
        return pattern;
    });
}

function disposeSocioStripePatterns(cache) {
    if (!cache?.patterns?.length) return;
    cache.patterns.forEach(pattern => {
        try {
            if (pattern && typeof pattern.remove === 'function') {
                pattern.remove();
            }
        } catch (error) {
            // ignore
        }
    });
}

function applySVColorFallback(layerId, layer, config, opacity) {
    const fixedRamp = getColorRamp(config.fixedColorRamp);
    if (!fixedRamp) return;
    updateVectorLayerStyle(layer, config.svAttribute, fixedRamp, opacity, (layerName, colorScheme, description, labels) => {
        if (window.addLegendEntry) {
            window.addLegendEntry(layerId, {
                layerName: config.legendName || layerName,
                colorScheme,
                description,
                labels
            });
        }
    }, getSVFillStyleOptions(config));
    applySVPolygonOutlineStyle(layer, config);
}

function applySVStripePatternStyle(layerId, layer, config, opacity, map, addLegendEntry) {
    const hasStripe = Boolean(L.StripePattern || L?.pattern?.StripePattern);
    if (!hasStripe) {
        applySVColorFallback(layerId, layer, config, opacity);
        return;
    }

    const targetMap = map || window.map;
    if (!targetMap) return;

    const stripeAttr = getEffectiveStripeAttribute(layerId, config);
        const opacityKey = Math.round(opacity * 100) / 100;
    const zoomKey = Math.round(getSVPatternZoomScale(targetMap) * 1000) / 1000;
    const classMode = getClassificationMode();
    let cache = svPatternCache.get(layerId);
    const needsRebuild = !cache
        || cache.map !== targetMap
        || cache.opacity !== opacityKey
        || cache.zoomKey !== zoomKey
        || cache.attr !== stripeAttr
        || cache.classificationMode !== classMode
        || cache.theme !== (document.documentElement.classList.contains('theme-dark') ? 'dark' : 'light');

    if (needsRebuild) {
        if (cache) {
            disposeSocioStripePatterns(cache);
        }

        const values = [];
        layer.eachLayer(featureLayer => {
            const props = featureLayer?.feature?.properties;
            if (isAcsCodeNoData(props)) return;
            const raw = props?.[stripeAttr];
            const value = typeof raw === 'number' ? raw : Number(raw);
            if (Number.isFinite(value)) values.push(value);
        });

        const isServicePattern = config.renderMode === 'service-pattern';
        const classCount = isServicePattern ? SERVICE_SYMBOL_CLASS_COUNT : SOCIO_STRIPE_CLASS_COUNT;
        const breaks = resolveClassificationBreaks(values, classCount, classMode);
        const patternSpecs = isServicePattern ? SERVICE_PATTERN_CLASS_SPECS : getSocioStripeClassSpecs();
        const patterns = createStripePatterns(targetMap, config.patternColor || '#2b83ba', opacity, patternSpecs);
        cache = {
            map: targetMap,
            breaks,
            patterns,
            opacity: opacityKey,
            zoomKey,
            attr: stripeAttr,
            classificationMode: classMode,
            theme: document.documentElement.classList.contains('theme-dark') ? 'dark' : 'light'
        };
        svPatternCache.set(layerId, cache);
    }

    layer.eachLayer(featureLayer => {
        if (typeof featureLayer.setStyle !== 'function') return;
        const props = featureLayer?.feature?.properties;
        const isCadastre = Boolean(config?.thinBoundaries);
        const outlineStyle = {
            color: isCadastre ? SV_OUTLINE_CADASTRE_COLOR : SV_OUTLINE_COLOR,
            weight: isCadastre ? SV_OUTLINE_CADASTRE_WEIGHT : SV_OUTLINE_WEIGHT,
            opacity: isCadastre ? SV_OUTLINE_CADASTRE_OPACITY : SV_OUTLINE_OPACITY
        };
        if (isAcsCodeNoData(props)) {
            featureLayer.setStyle({
                ...outlineStyle,
                fillColor: ACS_CODE_NO_DATA_COLOR,
                fillOpacity: 1
            });
            return;
        }
        const raw = props?.[stripeAttr];
        const value = typeof raw === 'number' ? raw : Number(raw);
        const classIndex = resolveStripePatternClassIndex(
            getPatternClassIndex(value, cache.breaks),
            stripeAttr
        );
        const pattern = cache.patterns[classIndex] || cache.patterns[cache.patterns.length - 1];
        if (pattern?.patternId) {
            featureLayer.setStyle({
                ...outlineStyle,
                fillColor: `url(#${pattern.patternId})`,
                fillPattern: null,
                fillOpacity: 1,
                fill: true
            });
            const path = featureLayer._path || featureLayer.getElement?.();
            if (path) path.setAttribute('fill', `url(#${pattern.patternId})`);
        } else {
            featureLayer.setStyle({
                ...outlineStyle,
                fillColor: 'transparent',
                fillPattern: pattern,
                fillOpacity: 1
            });
        }
    });

    const pushLegend = addLegendEntry || window.addLegendEntry;
    if (typeof pushLegend === 'function') {
        const pc = config.patternColor || '#2b83ba';
        const isServicePattern = config.renderMode === 'service-pattern';
        const invertStripes = !isServicePattern && shouldInvertStripePatternIntensity(stripeAttr);
        const legendItems = buildSocioStripeLegendItems(cache.breaks, pc, invertStripes);
        if (layerHasAcsCodeNoData(layer.layerData?.raw)) {
            legendItems.push({
                label: ACS_CODE_NO_DATA_LEGEND_LABEL,
                swatchStyle: `background:${ACS_CODE_NO_DATA_COLOR};`
            });
        }
        const economicLegendTitle =
            layerId === 'svAdmin2Layer'
                ? getSelectedSubindicators('svAdmin2Layer')
                      .map(value => getEconomicSubindicatorLegendTitle(value, config))
                      .join(' · ') || getEconomicSubindicatorLegendTitle(stripeAttr, config)
                : 'Socioeconomic Vulnerability';
        const economicOverlayNote =
            layerId === 'svAdmin2Layer'
                ? buildSubindicatorLegendNote('svAdmin2Layer', value =>
                      getEconomicSubindicatorLegendTitle(value, config)
                  )
                : '';
        pushLegend(layerId, {
            layerName: isServicePattern
                ? 'Service & Infrastructure Vulnerability (pattern intensity)'
                : economicLegendTitle,
            type: isServicePattern ? 'service-pattern-intensity' : 'stripe-intensity',
            patternColor: pc,
            description: economicOverlayNote,
            items: legendItems
        });
    }

    if (layerId === 'svAdmin2Layer') {
        keepRoadLayerOnTop(window.mapLayers || { vector: { svAdmin2Layer: layer } });
    }
}

function applySVLayerOpacity(layerId, layers, opacity, map = null, addLegendEntry = null) {
    const config = layerConfig[layerId];
    const layer = layers.vector[layerId];
    if (!config || !layer) return;

    if (isColorOnlyMode()) {
        void refreshSVLayerForDisplay(layerId, map, layers, addLegendEntry);
        return;
    }

    if (config.renderMode === 'proportional-circles') {
        const markerSub = layer._svDisplacementMarkerLayer || layer;
        markerSub.eachLayer(marker => {
            if (typeof marker.setOpacity === 'function') marker.setOpacity(1);
        });
        updateSVHoverTooltips(layer, layerId, config);
        if (window.currentInfoPanel) {
            window.currentInfoPanel.updateLayer(layerId, { opacity });
        }
        return;
    }

    if (config.renderMode === 'service-symbol') {
        layer.eachLayer(marker => {
            if (typeof marker.setOpacity === 'function') marker.setOpacity(1);
        });
        refreshSVServiceSymbolLayer(map, layers, addLegendEntry);
        return;
    }

    if (config.renderMode === 'forest-fire-symbol') {
        refreshSVForestFireSymbolLayer(layerId, map, layers, addLegendEntry);
        return;
    }

    if (config.renderMode === 'edge-fade-ring') {
        refreshSVEdgeFadeRingLayer(map, layers, addLegendEntry);
        return;
    }

    if (config.renderMode === 'sectarian-glyph') {
        const outline = layer._svAdminOutlineLayer?._svVisualOutlineLayer || layer._svAdminOutlineLayer;
        const isCadastre = Boolean(config?.thinBoundaries);
        const outlineOpacityFactor = opacity;
        if (outline && typeof outline.eachLayer === 'function') {
            outline.eachLayer(featureLayer => {
                if (typeof featureLayer.setStyle !== 'function') return;
                featureLayer.setStyle({
                    color: isCadastre ? SV_OUTLINE_CADASTRE_COLOR : SV_OUTLINE_COLOR,
                    weight: isCadastre ? SV_OUTLINE_CADASTRE_WEIGHT : SV_OUTLINE_WEIGHT,
                    opacity: (isCadastre ? SV_OUTLINE_CADASTRE_OPACITY : SV_OUTLINE_OPACITY) * outlineOpacityFactor,
                    fill: false,
                    fillOpacity: 0
                });
            });
        }
        const markerSub = layer._svSectarianMarkerLayer || layer;
        markerSub.eachLayer(marker => {
            if (typeof marker.setOpacity === 'function') marker.setOpacity(opacity);
        });
        const pushLegend = addLegendEntry || window.addLegendEntry;
        if (typeof pushLegend === 'function') {
            const items = [0, 1, 2, 3].map(idx => ({
                label:
                    idx === 0
                        ? 'Class 0 — ring only (dummy placeholder)'
                        : `Class ${idx} — ring + ${idx} radial tick(s) (dummy placeholder)`,
                glyphSvg: buildSectarianGlyphSvg(idx)
            }));
            pushLegend(layerId, {
                layerName: config.legendName || 'Secterian Distribution (dummy data)',
                type: 'sectarian-dummy-glyph',
                description:
                    'Columns DUMMY_* in GeoJSON are synthetic. Each unit shows a monochrome “compass tick” glyph at its centroid (shape varies by class), plus a neutral boundary outline. Markers cluster when zoomed out (same as Service Stress).',
                items
            });
        }
        updateSVHoverTooltips(outline || layer, layerId, config);
        reapplySelectedPolygonHighlight(layerId);
        if (window.currentInfoPanel) {
            window.currentInfoPanel.updateLayer(layerId, { opacity });
        }
        return;
    }

    if (config.renderMode === 'stripe-pattern' || config.renderMode === 'service-pattern') {
        applySVStripePatternStyle(layerId, layer, config, opacity, map, addLegendEntry);
        updateSVHoverTooltips(layer, layerId, config);
        if (layerId === 'svAdmin2Layer' && map) {
            syncChoroplethSubindicatorOverlays(map, layerId, layers, config);
        }
        return;
    }

    if (!usesCadastrePolygonRendering(config)) {
        layer.setStyle({
            fillOpacity: opacity,
            opacity: opacity
        });
    }

    const fixedRamp = getColorRamp(config.fixedColorRamp);
    if (fixedRamp) {
        const chAttr = getEffectiveChoroplethAttribute(layerId, config);
        updateVectorLayerStyle(layer, chAttr, fixedRamp, opacity, (layerName, colorScheme, description, labels) => {
            pushSVChoroplethLegendEntry(
                layerId,
                chAttr,
                config,
                layerName,
                colorScheme,
                description,
                labels,
                window.addLegendEntry
            );
        }, getSVFillStyleOptions(config));
        applySVPolygonOutlineStyle(layer, config, { map });
    }
    updateSVHoverTooltips(layer, layerId, config);
    reapplySelectedPolygonHighlight(layerId);
    if (
        map &&
        (layerId === 'svAdmin3Layer' ||
            isActiveThemeLayer(layerId))
    ) {
        syncChoroplethSubindicatorOverlays(map, layerId, layers, config);
    }
    if (window.currentInfoPanel) {
        window.currentInfoPanel.updateLayer(layerId, {
            opacity
        });
    }
}

/**
 * Setup point layer color ramp controls
 */
function setupPointControls(layerId, map, layers, config, addLegendEntry, updateLegend) {
    // Setup color ramp selector
    setupColorRampSelector(config.colorRampSelector, config.colorRampPreview, () => {
        updatePointLayerFromControls(layerId, layers, addLegendEntry, updateLegend);
    });
    
    const attributeSelector = document.getElementById(config.attributeSelector);
    if (attributeSelector) {
        attributeSelector.addEventListener('change', () => {
            updatePointLayerFromControls(layerId, layers, addLegendEntry, updateLegend);
        });
    }
}

/**
 * Setup point layer property selector
 */
function setupPointLayerSelector(layers) {
    // Process all point layer selectors
    Object.keys(layerConfig).forEach(layerId => {
        const config = layerConfig[layerId];
        if (config.type === 'point' && config.selectorId) {
            const selector = document.getElementById(config.selectorId);
            if (!selector) return;
            
            selector.addEventListener('change', function() {
                if (!layers.point[layerId]) return;
                
                layers.point[layerId].eachLayer(layer => {
                    if (layer.feature) {
                        updateTooltip(layer.feature, layer, config.selectorId);
                    }
                });
            });
        }
    });
}

/**
 * Create styled markers for Escalation layer based on school status
 */
// Custom icons for schools (you can replace PNG files with your own)
const openSchoolIcon = L.icon({
    iconUrl: 'assets/school_open.png',
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -24],
    tooltipAnchor: [0, -24]
});

const fullSchoolIcon = L.icon({
    iconUrl: 'assets/school_full.png',
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -24],
    tooltipAnchor: [0, -24]
});

const defaultSchoolIcon = L.icon({
    iconUrl: 'assets/school_default.png',
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -24],
    tooltipAnchor: [0, -24]
});


function createEscalationMarker(feature, latlng) {
    const fillColor = getEscalationMarkerColor(feature.properties);
    return L.circleMarker(latlng, {
        radius: 6,
        fillColor,
        color: '#1f2937',
        weight: 1,
        opacity: 1,
        fillOpacity: 0.9
    });
}

// this is the old version of the escalation marker with PNGS

// function createEscalationMarker(feature, latlng) {
//     const status = (feature.properties?.status || '').toLowerCase();
    
//     const isOpen = status === 'open';
//     const isFull = status === 'full';
    
//     const icon = isOpen ? openSchoolIcon : (isFull ? fullSchoolIcon : defaultSchoolIcon);
    
//     return L.marker(latlng, { icon });
// }

function createEscalationClusterIcon(cluster) {
    const count = cluster.getChildCount();
    const children = cluster.getAllChildMarkers();
    const colorCounts = new Map();
    children.forEach(marker => {
        const color = getEscalationMarkerColor(marker?.feature?.properties || {});
        colorCounts.set(color, (colorCounts.get(color) || 0) + 1);
    });

    let dominantColor = ESCALATION_STATUS_COLORS.other;
    let dominantCount = -1;
    colorCounts.forEach((value, color) => {
        if (value > dominantCount) {
            dominantCount = value;
            dominantColor = color;
        }
    });

    return L.divIcon({
        html: `
            <div class="escalation-cluster-marker">
                
                <div class="escalation-cluster-count" style="background:${dominantColor};color:${getEscalationContrastColor(dominantColor)};">${count}</div>
            </div>
        `,
        className: 'escalation-cluster-wrapper',
        iconSize: [64, 64],
        iconAnchor: [32, 32]
    });
}

function escalationTooltip(feature, layer) {
    const popupHtml = buildEscalationPopupContent(
        feature.properties || {},
        getEscalationSnapshotByIndex(getEscalationSnapshotIndex())
    );
    layer.bindTooltip(popupHtml, {
        sticky: true,
        direction: 'top',
        opacity: 1,
        className: 'escalation-popup',
        permanent: false
    });
}

function getEscalationTooltipText(properties) {
    const changeType = properties?.changeType;
    if (changeType === 'status_changed') {
        return `Status: ${properties.status_old || 'Unknown'} -> ${properties.status_new || 'Unknown'}`;
    }
    if (changeType === 'added') {
        return `Added: ${properties.status_new || 'Unknown'}`;
    }
    if (changeType === 'removed') {
        return `Removed: ${properties.status_old || 'Unknown'}`;
    }
    return `Status: ${properties?.status ?? 'Unknown'}`;
}

function getEscalationMarkerColor(properties = {}) {
    const changeType = properties.changeType;
    if (changeType === 'status_changed') return '#f39c12';
    if (changeType === 'added') return '#2ecc71';
    if (changeType === 'removed') return '#e74c3c';

    const status = String(properties.status || '').trim().toLowerCase();
    if (status === 'open') return ESCALATION_STATUS_COLORS.open;
    if (status === 'full') return ESCALATION_STATUS_COLORS.full;
    if (status === 'potential') return ESCALATION_STATUS_COLORS.potential;
    return ESCALATION_STATUS_COLORS.other;
}

function getEscalationSnapshotByIndex(index) {
    const parsed = Number(index);
    const safe = Number.isFinite(parsed) ? parsed : ESCALATION_DEFAULT_SNAPSHOT_INDEX;
    const clamped = Math.min(Math.max(safe, 0), ESCALATION_SNAPSHOTS.length - 1);
    return ESCALATION_SNAPSHOTS[clamped];
}

function getEscalationSnapshotIndex() {
    const slider = document.getElementById(ESCALATION_TIME_SLIDER_CONTROL);
    if (!slider) return ESCALATION_DEFAULT_SNAPSHOT_INDEX;
    const parsed = Number.parseInt(slider.value, 10);
    if (!Number.isFinite(parsed)) return ESCALATION_DEFAULT_SNAPSHOT_INDEX;
    return Math.min(Math.max(parsed, 0), ESCALATION_SNAPSHOTS.length - 1);
}

function getEscalationTimeMode() {
    return getEscalationSnapshotByIndex(getEscalationSnapshotIndex()).id;
}

function syncEscalationTimeSliderUI() {
    const slider = document.getElementById(ESCALATION_TIME_SLIDER_CONTROL);
    const label = document.getElementById('escalationTimeLabel');
    const ticks = document.getElementById('escalationTimeTicks');
    const snapshot = getEscalationSnapshotByIndex(getEscalationSnapshotIndex());

    if (slider) {
        slider.min = '0';
        slider.max = String(ESCALATION_SNAPSHOTS.length - 1);
        slider.step = '1';
        slider.value = String(getEscalationSnapshotIndex());
    }
    if (label) {
        label.textContent = snapshot.label;
    }
    if (ticks) {
        if (ticks.childElementCount !== ESCALATION_SNAPSHOTS.length) {
            ticks.replaceChildren(
                ...ESCALATION_SNAPSHOTS.map(item => {
                    const tick = document.createElement('span');
                    tick.textContent = item.label;
                    return tick;
                })
            );
        }
        const selectedIndex = getEscalationSnapshotIndex();
        Array.from(ticks.children).forEach((tick, index) => {
            tick.classList.toggle('is-active', index === selectedIndex);
        });
    }
}

async function getEscalationSnapshotData(mode) {
    const snapshot = ESCALATION_SNAPSHOTS.find(item => item.id === mode);
    const sourceUrl = snapshot?.url || ESCALATION_SNAPSHOT_URLS[mode];
    if (!sourceUrl) return null;
    if (escalationDataCache.has(sourceUrl)) {
        return applyEscalationSnapshotDefaults(escalationDataCache.get(sourceUrl), snapshot);
    }
    const response = await fetch(encodeURI(sourceUrl));
    if (!response.ok) {
        throw new Error(`Failed to load collective shelter snapshot: ${sourceUrl}`);
    }
    let data;
    if (sourceUrl.toLowerCase().endsWith('.csv')) {
        const csvText = await response.text();
        data = parseEscalationStatusCsv(csvText);
    } else {
        data = await response.json();
    }
    escalationDataCache.set(sourceUrl, data);
    return applyEscalationSnapshotDefaults(data, snapshot);
}

function applyEscalationSnapshotDefaults(data, snapshot) {
    if (!data || !snapshot?.forceStatus) return data;
    return {
        ...data,
        features: (data.features || []).map(feature => ({
            ...feature,
            properties: {
                ...(feature.properties || {}),
                status: snapshot.forceStatus
            }
        }))
    };
}

function parseEscalationStatusCsv(csvText) {
    const lines = csvText
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

    if (lines.length < 2) {
        return { type: 'FeatureCollection', features: [] };
    }

    const header = lines[0].split(',').map(cell => cell.trim().toLowerCase());
    const latIndex = header.indexOf('lat');
    const lonIndex = header.indexOf('lon');
    const statusIndex = header.indexOf('status');

    if (latIndex === -1 || lonIndex === -1 || statusIndex === -1) {
        console.error('combined_cs_status.csv is missing required headers: lat, lon, status');
        return { type: 'FeatureCollection', features: [] };
    }

    const features = [];
    for (let i = 1; i < lines.length; i++) {
        const cells = lines[i].split(',').map(cell => cell.trim());
        const lat = Number(cells[latIndex]);
        const lon = Number(cells[lonIndex]);
        const status = cells[statusIndex];

        if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
            continue;
        }

        features.push({
            type: 'Feature',
            geometry: {
                type: 'Point',
                coordinates: [lon, lat]
            },
            properties: {
                lat,
                lon,
                status
            }
        });
    }

    return {
        type: 'FeatureCollection',
        name: 'combined_cs_status',
        features
    };
}

function getEscalationFeatureKey(feature) {
    const props = feature?.properties || {};
    const primary = props.globalid || props.old_global_id || props.P_Code;
    if (primary) return String(primary).trim().toLowerCase();

    const name = String(props.shelter_name || '').trim().toLowerCase();
    const district = String(props.district_name || '').trim().toLowerCase();
    const village = String(props.villages || '').trim().toLowerCase();
    const coordinates = feature?.geometry?.coordinates || [];
    return `${name}|${district}|${village}|${coordinates[0] || ''}|${coordinates[1] || ''}`;
}

function buildEscalationStatusDiff(oldSnapshot, newSnapshot) {
    const oldFeatures = oldSnapshot?.features || [];
    const newFeatures = newSnapshot?.features || [];
    const oldByKey = new Map(oldFeatures.map((feature) => [getEscalationFeatureKey(feature), feature]));
    const newByKey = new Map(newFeatures.map((feature) => [getEscalationFeatureKey(feature), feature]));

    const changedFeatures = [];

    newByKey.forEach((newFeature, key) => {
        const oldFeature = oldByKey.get(key);
        const newStatus = String(newFeature?.properties?.status || '').toLowerCase();

        if (!oldFeature) {
            changedFeatures.push({
                ...newFeature,
                properties: {
                    ...(newFeature.properties || {}),
                    changeType: 'added',
                    status_old: null,
                    status_new: newFeature?.properties?.status ?? null
                }
            });
            return;
        }

        const oldStatus = String(oldFeature?.properties?.status || '').toLowerCase();
        if (newStatus !== oldStatus) {
            changedFeatures.push({
                ...newFeature,
                properties: {
                    ...(newFeature.properties || {}),
                    changeType: 'status_changed',
                    status_old: oldFeature?.properties?.status ?? null,
                    status_new: newFeature?.properties?.status ?? null
                }
            });
        }
    });

    oldByKey.forEach((oldFeature, key) => {
        if (newByKey.has(key)) return;

        changedFeatures.push({
            ...oldFeature,
            properties: {
                ...(oldFeature.properties || {}),
                changeType: 'removed',
                status_old: oldFeature?.properties?.status ?? null,
                status_new: null
            }
        });
    });

    return {
        type: 'FeatureCollection',
        name: 'CS_DATA_09_03_26_to_10_03_26_status_diff',
        features: changedFeatures
    };
}

async function getEscalationDataForCurrentMode() {
    return getEscalationSnapshotData(getEscalationTimeMode());
}

function getEscalationLegendConfig(mode) {
    const snapshot = ESCALATION_SNAPSHOTS.find(item => item.id === mode)
        || getEscalationSnapshotByIndex(ESCALATION_DEFAULT_SNAPSHOT_INDEX);
    if (snapshot.forceStatus === 'potential') {
        return {
            layerName: `Collective Shelters Status (${snapshot.label})`,
            type: 'categorical',
            items: [
                { label: 'Potential', color: ESCALATION_STATUS_COLORS.potential }
            ]
        };
    }
    return {
        layerName: `Collective Shelters Status (${snapshot.label})`,
        type: 'categorical',
        items: [
            { label: 'Open', color: ESCALATION_STATUS_COLORS.open },
            { label: 'Full', color: ESCALATION_STATUS_COLORS.full },
            { label: 'Other', color: ESCALATION_STATUS_COLORS.other }
        ]
    };
}

async function loadEscalationLayer(map, layers, config, addLegendEntry) {
    const loadToken = ++escalationLoadToken;
    syncEscalationTimeSliderUI();
    const snapshot = getEscalationSnapshotByIndex(getEscalationSnapshotIndex());
    const escalationData = await getEscalationDataForCurrentMode();
    if (loadToken !== escalationLoadToken) return;

    const pointOptions = {
        pointToLayer: config.pointToLayer,
        tooltipFunction: config.tooltipFunction,
        clusterOptions: config.clusterOptions,
        data: escalationData
    };

    const pointLayer = await loadPointLayer(snapshot.url, pointOptions);
    if (loadToken !== escalationLoadToken) return;

    if (layers.point.escalationLayer) {
        map.removeLayer(layers.point.escalationLayer);
    }

    layers.point.escalationLayer = pointLayer;
    layers.point.escalationLayer.addTo(map);

    addLegendEntry('escalationLayer', getEscalationLegendConfig(snapshot.id));

    if (window.currentInfoPanel) {
        const rawFeatures = layers.point.escalationLayer?.layerData?.raw?.features;
        const featureCount = Array.isArray(rawFeatures) ? rawFeatures.length : 0;
        window.currentInfoPanel.updateLayer('escalationLayer', {
            layer: layers.point.escalationLayer,
            featureCount,
            selectedAttribute: 'status'
        });
    }
}

function formatEscalationPopupValue(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return Number.isInteger(value) ? value.toLocaleString() : String(value);
    }
    const asNumber = Number(value);
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(asNumber)) {
        return Number.isInteger(asNumber) ? asNumber.toLocaleString() : value.trim();
    }
    return String(value).replace(/_/g, ' ').trim();
}

/**
 * Build hover popup HTML for a collective shelter point.
 * @param {Object} properties - Feature properties
 * @returns {string} HTML string for popup
 */
function buildEscalationPopupContent(properties, snapshot) {
    const naValues = new Set([null, undefined, '', 'NA', 'N/A', 'na', 'n/a', 'null', 'NULL', 'NaN', 'None', 'none']);
    const isNA = (v) => naValues.has(v) || (typeof v === 'number' && Number.isNaN(v));
    const props = properties || {};
    const activeSnapshot = snapshot || getEscalationSnapshotByIndex(getEscalationSnapshotIndex());
    const rows = [];
    const popupFields = activeSnapshot.popupFields || [
        { key: 'status', label: 'Status' },
        ...ESCALATION_POPUP_FIELDS
    ];

    popupFields.forEach(({ key, label }) => {
        const value = props[key];
        if (isNA(value)) return;
        rows.push({ label, value: formatEscalationPopupValue(value) });
    });

    const titleKeys = activeSnapshot.titleKeys || ['shelter_name'];
    let name = '';
    for (const key of titleKeys) {
        if (isNA(props[key])) continue;
        name = String(props[key]).trim();
        if (name) break;
    }
    let html = '<div class="escalation-popup-content">';
    if (name) {
        html += `<div class="escalation-popup-title">${escapeHtml(name)}</div>`;
    }
    if (rows.length > 0) {
        html += '<ul>';
        rows.forEach(({ label, value }) => {
            html += `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</li>`;
        });
        html += '</ul>';
    } else {
        html += '<p>No data available.</p>';
    }
    html += '</div>';
    return html;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getEscalationContrastColor(background) {
    return background === ESCALATION_STATUS_COLORS.full ? '#1f2937' : '#ffffff';
}

/**
 * Setup Collective Shelter Status time slider.
 */
function setupEscalationControls(map, layers, config) {
    const timeSlider = document.getElementById(ESCALATION_TIME_SLIDER_CONTROL);
    syncEscalationTimeSliderUI();
    if (!timeSlider) return;

    let lastIndex = getEscalationSnapshotIndex();
    const onSliderChange = async () => {
        const nextIndex = getEscalationSnapshotIndex();
        syncEscalationTimeSliderUI();
        if (nextIndex === lastIndex) return;
        lastIndex = nextIndex;

        const escCheckbox = document.getElementById('escalationLayer');
        if (!escCheckbox?.checked) return;
        if (!window.addLegendEntry) return;

        await loadEscalationLayer(map, layers, config, window.addLegendEntry);
        if (window.currentInfoPanel && layers.point.escalationLayer?.layerData?.raw?.features) {
            window.currentInfoPanel.updateLayer('escalationLayer', {
                featureCount: layers.point.escalationLayer.layerData.raw.features.length
            });
        }
    };

    timeSlider.addEventListener('input', onSliderChange);
    timeSlider.addEventListener('change', onSliderChange);
}

const ROAD_STATUS_TIME_SLIDER_CONTROL = 'roadStatusTimeSlider';
const ROAD_STATUS_SNAPSHOTS = [
    { id: 'snapshot_01_03_26', label: '01/03/26', url: 'data/lbn_Roads Status_2026-03-18.geojson' },
    { id: 'snapshot_03_09_26', label: '03/09/26', url: 'data/Road Physical Accessibility_2026-09-03 (1).geojson' }
];
const ROAD_STATUS_DEFAULT_SNAPSHOT_INDEX = ROAD_STATUS_SNAPSHOTS.length - 1;
const roadStatusDataCache = new Map();
let roadStatusLoadToken = 0;

function getRoadStatusValue(properties = {}) {
    return properties['Current status']
        ?? properties['Current Status']
        ?? properties.currstatus_physical
        ?? '';
}

function getRoadStatusColor(statusValue) {
    const status = String(statusValue || '').trim().toLowerCase();
    if (status === 'not passable') return '#b30000';
    if (status === 'passable with restrictions/damaged') return '#f39c12';
    if (status === 'passable/undamaged') return '#35a140';
    return '#7f8c8d';
}

function getRoadStatusSnapshotByIndex(index) {
    const parsed = Number(index);
    const safe = Number.isFinite(parsed) ? parsed : ROAD_STATUS_DEFAULT_SNAPSHOT_INDEX;
    const clamped = Math.min(Math.max(safe, 0), ROAD_STATUS_SNAPSHOTS.length - 1);
    return ROAD_STATUS_SNAPSHOTS[clamped];
}

function getRoadStatusSnapshotIndex() {
    const slider = document.getElementById(ROAD_STATUS_TIME_SLIDER_CONTROL);
    if (!slider) return ROAD_STATUS_DEFAULT_SNAPSHOT_INDEX;
    const parsed = Number.parseInt(slider.value, 10);
    if (!Number.isFinite(parsed)) return ROAD_STATUS_DEFAULT_SNAPSHOT_INDEX;
    return Math.min(Math.max(parsed, 0), ROAD_STATUS_SNAPSHOTS.length - 1);
}

function syncRoadStatusTimeSliderUI() {
    const slider = document.getElementById(ROAD_STATUS_TIME_SLIDER_CONTROL);
    const label = document.getElementById('roadStatusTimeLabel');
    const ticks = document.getElementById('roadStatusTimeTicks');
    const snapshot = getRoadStatusSnapshotByIndex(getRoadStatusSnapshotIndex());

    if (slider) {
        slider.min = '0';
        slider.max = String(ROAD_STATUS_SNAPSHOTS.length - 1);
        slider.step = '1';
        slider.value = String(getRoadStatusSnapshotIndex());
    }
    if (label) {
        label.textContent = snapshot.label;
    }
    if (ticks) {
        if (ticks.childElementCount !== ROAD_STATUS_SNAPSHOTS.length) {
            ticks.replaceChildren(
                ...ROAD_STATUS_SNAPSHOTS.map(item => {
                    const tick = document.createElement('span');
                    tick.textContent = item.label;
                    return tick;
                })
            );
        }
        const selectedIndex = getRoadStatusSnapshotIndex();
        Array.from(ticks.children).forEach((tick, index) => {
            tick.classList.toggle('is-active', index === selectedIndex);
        });
    }
}

async function getRoadStatusSnapshotData(snapshot) {
    const sourceUrl = snapshot?.url;
    if (!sourceUrl) return null;
    if (roadStatusDataCache.has(sourceUrl)) {
        return roadStatusDataCache.get(sourceUrl);
    }
    const response = await fetch(encodeURI(sourceUrl));
    if (!response.ok) {
        throw new Error(`Failed to load road status snapshot: ${sourceUrl}`);
    }
    const data = await response.json();
    roadStatusDataCache.set(sourceUrl, data);
    return data;
}

function getRoadStatusLegendConfig(snapshot) {
    const active = snapshot || getRoadStatusSnapshotByIndex(getRoadStatusSnapshotIndex());
    return {
        layerName: `Road Access Status (${active.label})`,
        type: 'categorical',
        items: [
            { label: 'Not Passable', color: '#b30000' },
            { label: 'Passable with restrictions/Damaged', color: '#f39c12' },
            { label: 'Passable/Undamaged', color: '#35a140' }
        ]
    };
}

async function loadRoadStatusLayer(map, layers, config, addLegendEntry) {
    const loadToken = ++roadStatusLoadToken;
    syncRoadStatusTimeSliderUI();
    const snapshot = getRoadStatusSnapshotByIndex(getRoadStatusSnapshotIndex());
    const data = await getRoadStatusSnapshotData(snapshot);
    if (loadToken !== roadStatusLoadToken) return;

    const roadLayer = L.geoJSON(data, {
        style: config.style,
        onEachFeature: (feature, layer) => {
            const status = String(getRoadStatusValue(feature?.properties)).trim();
            if (!status) return;
            layer.bindTooltip(`Status: ${status}`, {
                permanent: false,
                direction: 'top'
            });
        }
    });
    roadLayer.layerData = {
        raw: data,
        propertyFields: data?.features?.[0]?.properties ? Object.keys(data.features[0].properties) : []
    };
    addInfoPopupHandler(roadLayer, config.layerType || 'road-status');
    attachPolygonSelectionHandlers('roadStatusLayer', roadLayer, layers, config);

    if (loadToken !== roadStatusLoadToken) return;

    if (layers.vector.roadStatusLayer) {
        clearPolygonSelection('roadStatusLayer', layers);
        map.removeLayer(layers.vector.roadStatusLayer);
    }

    layers.vector.roadStatusLayer = roadLayer;
    layers.vector.roadStatusLayer.addTo(map);
    addLegendEntry('roadStatusLayer', getRoadStatusLegendConfig(snapshot));
    keepRoadLayerOnTop(layers);

    if (window.currentInfoPanel) {
        const rawFeatures = roadLayer.layerData?.raw?.features;
        const featureCount = Array.isArray(rawFeatures) ? rawFeatures.length : 0;
        window.currentInfoPanel.updateLayer('roadStatusLayer', {
            layer: roadLayer,
            featureCount,
            selectedAttribute: null
        });
    }
}

function setupRoadStatusControls(map, layers, config) {
    const timeSlider = document.getElementById(ROAD_STATUS_TIME_SLIDER_CONTROL);
    syncRoadStatusTimeSliderUI();
    if (!timeSlider) return;

    let lastIndex = getRoadStatusSnapshotIndex();
    const onSliderChange = async () => {
        const nextIndex = getRoadStatusSnapshotIndex();
        syncRoadStatusTimeSliderUI();
        if (nextIndex === lastIndex) return;
        lastIndex = nextIndex;

        const roadCheckbox = document.getElementById('roadStatusLayer');
        if (!roadCheckbox?.checked) return;
        if (!window.addLegendEntry) return;

        await loadRoadStatusLayer(map, layers, config, window.addLegendEntry);
        if (window.currentInfoPanel && layers.vector.roadStatusLayer?.layerData?.raw?.features) {
            window.currentInfoPanel.updateLayer('roadStatusLayer', {
                featureCount: layers.vector.roadStatusLayer.layerData.raw.features.length
            });
        }
    };

    timeSlider.addEventListener('input', onSliderChange);
    timeSlider.addEventListener('change', onSliderChange);
}

function getTTFTensionColor(value) {
    const tension = String(value || '').trim().toLowerCase();
    if (tension === 'high') return '#d7301f';
    if (tension === 'moderate') return '#f98e2b';
    if (tension === 'low') return '#ffe04d';
    if (tension === 'no tension/no record' || tension === 'no tension') return '#d3d3d3';
    return '#d3d3d3';
}

function getTTFHotspotsLegendConfig() {
    return {
        layerName: 'TTF Hotspots (Q1 2026)',
        type: 'categorical',
        items: [
            { label: 'No Tension', color: '#d3d3d3' },
            { label: 'Low', color: '#ffe04d' },
            { label: 'Moderate', color: '#f98e2b' },
            { label: 'High', color: '#d7301f' }
        ]
    };
}

const PILOT_ZONE_GLOW_YELLOW = '#facc15';
const PILOT_ZONE_CORE_YELLOW = '#eab308';
const YELLOW_LINE_COLOR = '#eab308';

async function fetchGeoJson(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to load ${url} (${response.status})`);
    }
    return response.json();
}

async function loadPilotZonesLayer(url) {
    const data = await fetchGeoJson(url);
    const glowOuter = L.geoJSON(data, {
        interactive: false,
        style: {
            color: PILOT_ZONE_GLOW_YELLOW,
            weight: 16,
            opacity: 0.22,
            fill: false,
            lineJoin: 'round',
            lineCap: 'round'
        }
    });
    const glowMid = L.geoJSON(data, {
        interactive: false,
        style: {
            color: PILOT_ZONE_GLOW_YELLOW,
            weight: 8,
            opacity: 0.4,
            fill: false,
            lineJoin: 'round',
            lineCap: 'round'
        }
    });
    const fillLayer = L.geoJSON(data, {
        style: {
            color: PILOT_ZONE_CORE_YELLOW,
            weight: 2.5,
            opacity: 1,
            fillColor: PILOT_ZONE_GLOW_YELLOW,
            fillOpacity: 0.16,
            lineJoin: 'round'
        },
        onEachFeature: (feature, layer) => {
            const name = feature?.properties?.adm3_name;
            const ar = feature?.properties?.adm3_name1;
            if (name) {
                layer.bindTooltip(ar ? `${name} (${ar})` : name, { sticky: true });
            }
        }
    });
    const group = L.featureGroup([glowOuter, glowMid, fillLayer]);
    group.layerData = {
        raw: data,
        propertyFields: Object.keys(data.features?.[0]?.properties || {})
    };
    return group;
}

async function loadYellowLineLayer(url) {
    const data = await fetchGeoJson(url);
    const halo = L.geoJSON(data, {
        interactive: false,
        style: {
            color: PILOT_ZONE_GLOW_YELLOW,
            weight: 12,
            opacity: 0.35,
            fill: false,
            lineJoin: 'round',
            lineCap: 'round'
        }
    });
    const core = L.geoJSON(data, {
        style: {
            color: YELLOW_LINE_COLOR,
            weight: 5,
            opacity: 1,
            fill: false,
            lineJoin: 'round',
            lineCap: 'round'
        }
    });
    core.bindTooltip(
        'Areas affected by Israel’s continued presence and restricted access in southern Lebanon',
        { sticky: true }
    );
    const group = L.featureGroup([halo, core]);
    group.layerData = {
        raw: data,
        propertyFields: Object.keys(data.features?.[0]?.properties || {})
    };
    return group;
}

function getPilotZonesLegendConfig() {
    return {
        layerName: 'Pilot Zones',
        type: 'categorical',
        description: 'Yellow glowing outline of the three pilot cadastres, with a light yellow fill.',
        items: [
            { label: 'Pilot cadastre', color: PILOT_ZONE_CORE_YELLOW }
        ]
    };
}

function getYellowLineLegendConfig() {
    return {
        layerName: 'Areas affected by Israel’s continued presence and restricted access in southern Lebanon',
        type: 'line',
        color: YELLOW_LINE_COLOR,
        weight: 5,
        description: 'Thick yellow line marking areas affected by Israel’s continued presence and restricted access in southern Lebanon.'
    };
}
/**
 * Setup vector layer attribute controls
 */
function setupVectorControls(layerId, map, layers, config, addLegendEntry, updateLegend) {
    // Setup color ramp selector (if this layer exposes one in the UI)
    if (config.colorRampSelector && config.colorRampPreview) {
        setupColorRampSelector(config.colorRampSelector, config.colorRampPreview, () => {
            updateVectorLayerFromControls(layerId, layers, addLegendEntry, updateLegend);
        });
    }
    
    // Setup attribute selector change event
    const attributeSelector = document.getElementById(config.attributeSelector);
    if (attributeSelector) {
        attributeSelector.addEventListener('change', () => {
            updateVectorLayerFromControls(layerId, layers, addLegendEntry, updateLegend);
        });
    }
}

/**
 * Update vector layer based on selected attribute and color ramp
 */
function updateVectorLayerFromControls(layerId, layers, addLegendEntry, updateLegend) {
    const config = layerConfig[layerId];
    if (!config || !layers.vector[layerId]) return;
    
    // Get selected attribute
    const attributeSelector = document.getElementById(config.attributeSelector);
    if (!attributeSelector || !attributeSelector.value) return;
    
    const selectedRampId = config.fixedColorRamp || (() => {
        const colorRampSelector = document.getElementById(config.colorRampSelector);
        return colorRampSelector?.value || '';
    })();
    if (!selectedRampId) return;

    const colorRamp = getColorRamp(selectedRampId);
    if (!colorRamp) return;
    
    // Get opacity value
    const opacitySlider = document.getElementById(config.opacityControl);
    const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 0.5;
    
    const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
        addLegendEntry(layerId, { layerName, colorScheme, description, labels });
    };
    
    // Update the layer style
    updateVectorLayerStyle(
        layers.vector[layerId], 
        attributeSelector.value, 
        colorRamp, 
        opacity, 
        updateLegendForLayer,
        getSVFillStyleOptions(config, { skipTooltips: config.type === 'sv-vector' })
    );
    applySVPolygonOutlineStyle(layers.vector[layerId], config);
    reapplySelectedPolygonHighlight(layerId);
    if (window.currentInfoPanel) {
        window.currentInfoPanel.updateLayer(layerId, {
            selectedAttribute: attributeSelector.value,
            colorRamp: colorRamp.name || selectedRampId,
            opacity: opacity
        });
    }
}

function applySVPolygonOutlineStyle(vectorLayer, config = null, options = {}) {
    if (!vectorLayer || typeof vectorLayer.eachLayer !== 'function') return;
    const isCadastre = usesCadastrePolygonRendering(config);
    const map = options.map
        || vectorLayer._map
        || vectorLayer._svAdminOutlineLayer?._map
        || vectorLayer._svChoroplethFillLayer?._map
        || null;

    if (isCadastre && !options.hide && map) {
        ensureCadastreChoroplethOutline(vectorLayer, map, config);
    }

    const visual = vectorLayer._svVisualOutlineLayer;
    const target = visual || vectorLayer;
    if (options.hide) {
        // Cadastre gray borders stay on the dedicated outline layer at every zoom.
        if (isCadastre) return;
        target.eachLayer(featureLayer => {
            if (typeof featureLayer?.setStyle !== 'function') return;
            featureLayer.setStyle({ weight: 0, opacity: 0 });
        });
        return;
    }
    if (isCadastre && !visual) {
        return;
    }
    const isPeaceCadastre = isCadastre && config?.layerType === 'sv-admin3';
    target.eachLayer(featureLayer => {
        if (typeof featureLayer?.setStyle !== 'function') return;
        featureLayer.setStyle({
            weight: isPeaceCadastre
                ? SV_OUTLINE_PEACE_CADASTRE_WEIGHT
                : (isCadastre ? SV_OUTLINE_CADASTRE_WEIGHT : SV_OUTLINE_WEIGHT),
            color: isPeaceCadastre
                ? SV_OUTLINE_PEACE_CADASTRE_COLOR
                : (isCadastre ? SV_OUTLINE_CADASTRE_COLOR : SV_OUTLINE_COLOR),
            opacity: isPeaceCadastre
                ? SV_OUTLINE_PEACE_CADASTRE_OPACITY
                : (isCadastre ? SV_OUTLINE_CADASTRE_OPACITY : SV_OUTLINE_OPACITY)
        });
    });
    if (isCadastre && map) {
        attachCadastreOutlineZoomSync(map, vectorLayer, config);
    }
}

/**
 * Setup layer toggle functionality for a specific layer
 */
function setupLayerToggle(layerId, map, layers, colorScales, addLegendEntry, removeLegendEntry) {
    const checkbox = document.getElementById(layerId);
    if (!checkbox) return;
    
    const config = layerConfig[layerId];
    if (!config) return;
    
    checkbox.addEventListener('change', async function(event) {
        if (event.isTrusted) {
            revealActiveLayersFromWelcome();
        }
        if (this.checked) {
            if (layerId === 'vulnerabilityCadastreLayer') {
                document.querySelectorAll('input[name="svLayer"]:checked').forEach(cb => {
                    if (cb.disabled) return;
                    cb.checked = false;
                    cb.dispatchEvent(new Event('change'));
                });
            }
            try {
                await loadLayer(layerId, map, layers, colorScales, addLegendEntry);
                
                // If vector layer, populate attribute selector
                if (config.type === 'vector' && config.attributeSelector && layers.vector[layerId]) {
                    populateAttributeSelector(layers.vector[layerId], config.attributeSelector);
                    updateVectorLayerFromControls(layerId, layers, addLegendEntry, null);
                    
                    // Add this block to generate labels for admin boundaries
                    if (layerId === 'geojsonLayer' && layers.labels) {
                        // This is the admin level 1 layer
                        generateAdminLabels(layers.vector[layerId], 'adm1', layers.labels.adm1);
                    } else if (layerId === 'geojsonLayer2' && layers.labels) {
                        // This is the admin level 2 layer
                        generateAdminLabels(layers.vector[layerId], 'adm2', layers.labels.adm2);
                    }
                }
            } catch (error) {
                console.error(`Error loading layer ${layerId}:`, error);
                this.checked = false;
            }
        } else {
            removeLayer(layerId, map, layers, removeLegendEntry);
        }
    });
}

/**
 * Update point layer based on selected attribute and color ramp
 */
function updatePointLayerFromControls(layerId, layers, addLegendEntry, updateLegend) {
    const config = layerConfig[layerId];
    if (!config || !layers.point[layerId]) return;
    
    // Get selected attribute
    const attributeSelector = document.getElementById(config.attributeSelector);
    if (!attributeSelector || !attributeSelector.value) return;
    
    // Get selected color ramp
    const colorRampSelector = document.getElementById(config.colorRampSelector);
    if (!colorRampSelector || !colorRampSelector.value) return;
    
    const colorRamp = getColorRamp(colorRampSelector.value);
    if (!colorRamp) return;
    
    // Get opacity value
    const opacitySlider = document.getElementById(config.opacityControl);
    const opacity = opacitySlider ? parseFloat(opacitySlider.value) : 1;
    
    const updateLegendForLayer = (layerName, colorScheme, description, labels) => {
        addLegendEntry(layerId, { layerName, colorScheme, description, labels });
    };
    
    // Update the point layer style
    updatePointLayerStyle(
        layers.point[layerId], 
        attributeSelector.value, 
        colorRamp, 
        opacity, 
        updateLegendForLayer
    );
}

/**
 * Load a layer by ID
 */
async function loadLayer(layerId, map, layers, colorScales, addLegendEntry) {
    const config = layerConfig[layerId];
    
    switch (config.type) {
        case 'vector':
            if (layerId === 'roadStatusLayer') {
                await loadRoadStatusLayer(map, layers, config, addLegendEntry);
                keepRoadLayerOnTop(layers);
                break;
            }
            if (layerId === 'pilotZonesLayer') {
                if (!layers.vector[layerId]) {
                    layers.vector[layerId] = await loadPilotZonesLayer(config.url);
                }
                layers.vector[layerId].addTo(map);
                addLegendEntry(layerId, getPilotZonesLegendConfig());
                keepRoadLayerOnTop(layers);
                break;
            }
            if (layerId === 'yellowLineLayer') {
                if (!layers.vector[layerId]) {
                    layers.vector[layerId] = await loadYellowLineLayer(config.url);
                }
                layers.vector[layerId].addTo(map);
                addLegendEntry(layerId, getYellowLineLegendConfig());
                keepRoadLayerOnTop(layers);
                break;
            }
            if (!layers.vector[layerId]) {
                layers.vector[layerId] = await loadVectorLayer(config.url, { style: config.style });
                
                // Add info popup handler for all vector layers
                addInfoPopupHandler(layers.vector[layerId], config.layerType || 'default');
                attachPolygonSelectionHandlers(layerId, layers.vector[layerId], layers, config);
            }
            layers.vector[layerId].addTo(map);
            reapplySelectedPolygonHighlight(layerId);
            if (layerId === 'roadStatusLayer') {
                addLegendEntry(layerId, getRoadStatusLegendConfig());
            }
            if (layerId === 'ttfHotspotsLayer') {
                addLegendEntry(layerId, getTTFHotspotsLegendConfig());
            }
            keepRoadLayerOnTop(layers);
            break;
            
        case 'point':
            if (layerId === 'escalationLayer') {
                await loadEscalationLayer(map, layers, config, addLegendEntry);
                keepRoadLayerOnTop(layers);
                break;
            }
            if (layerId === INTERVENTION_MAPPING_LAYER_ID) {
                await loadInterventionMappingLayer(map, layers, addLegendEntry);
                keepRoadLayerOnTop(layers);
                break;
            }

            if (!layers.point[layerId]) {
                const pointOptions = { 
                    selectorId: config.selectorId,
                    attributeSelector: config.attributeSelector,
                    colorRampSelector: config.colorRampSelector
                };
                
                if (config.pointToLayer) {
                    pointOptions.pointToLayer = config.pointToLayer;
                }
                if (config.tooltipFunction) {
                    pointOptions.tooltipFunction = config.tooltipFunction;
                }
                if (config.clusterOptions) {
                    pointOptions.clusterOptions = config.clusterOptions;
                }
                
                layers.point[layerId] = await loadPointLayer(config.url, pointOptions);
            }
            layers.point[layerId].addTo(map);
            keepRoadLayerOnTop(layers);
            break;
            
        case 'raster':
            // Verify color scale exists
            const selectedColorScale = colorScales[config.colorScale];
            if (!selectedColorScale) {
                throw new Error(`Color scale '${config.colorScale}' not found for layer ${layerId}`);
            }
            
            if (!layers.tiff[layerId]) {
                await loadTiff(config.url, layerId, layers.tiff, map, selectedColorScale);
                console.log(`Raster Layer ${layerId} loaded:`, {
                    url: config.url,
                    bounds: layers.tiff[layerId] ? layers.tiff[layerId].getBounds() : 'N/A'
                });
            } else {
                layers.tiff[layerId].addTo(map);
            }
            
            // Add legend entry for raster layers
            addLegendEntry(layerId, {
                layerName: config.legendTitle,
                colorScheme: selectedColorScale.colors,
                description: config.legendDescription,
                labels: config.legendLabels
            });
            keepRoadLayerOnTop(layers);
            break;
    }
    if (window.currentInfoPanel) {
        const layerInfo = {
            id: layerId,
            name: getLayerDisplayName(layerId, config),
            type: config.type,
            opacity: getLayerOpacity(layerId, config),
            layer: layers.vector[layerId] || layers.point[layerId] || layers.tiff[layerId]
        };
        
        if (config.type === 'vector' || config.type === 'point') {
            if (layerInfo.layer?.layerData?.raw?.features) {
                layerInfo.featureCount = layerInfo.layer.layerData.raw.features.length;
            } else {
                let featureCount = 0;
                layerInfo.layer.eachLayer(() => featureCount++);
                layerInfo.featureCount = featureCount;
            }
        }
        
        window.currentInfoPanel.addLayer(layerId, layerInfo);
    }
}


/**
 * Remove a layer by ID
 */
function removeLayer(layerId, map, layers, removeLegendEntry) {
    const config = layerConfig[layerId];
    
    switch (config.type) {
        case 'vector':
            if (layers.vector[layerId]) {
                clearPolygonSelection(layerId, layers);
                map.removeLayer(layers.vector[layerId]);
                removeLegendEntry(layerId);
            }
            break;
            
        case 'point':
            if (layers.point[layerId]) {
                map.removeLayer(layers.point[layerId]);
                removeLegendEntry(layerId);
                if (layerId === INTERVENTION_MAPPING_LAYER_ID) {
                    delete layers.point[layerId];
                }
            }
            break;
            
        case 'raster':
            if (layers.tiff[layerId]) {
                map.removeLayer(layers.tiff[layerId]);
                const statsContainer = document.getElementById('stats-container');
                if (statsContainer) {
                    statsContainer.style.display = 'none';
                }
                removeLegendEntry(layerId);
            }
            break;
    }
    if (window.currentInfoPanel) {
        window.currentInfoPanel.removeLayer(layerId);
    }
}

/**
 * Setup opacity control for a layer
 */
function setupOpacityControl(sliderId, displayId, layerId, layers, addLegendEntry, updateLegend) {
    const slider = document.getElementById(sliderId);
    const display = document.getElementById(displayId);
    if (!slider || !display) return;
    
    slider.addEventListener('input', function() {
        // Update display
        const value = Math.round(this.value * 100);
        display.textContent = `${value}%`;
        
        // Update layer opacity
        const config = layerConfig[layerId];
        if (!config) return;
        
        updateLayerOpacity(config.type, layerId, layers, this.value, addLegendEntry, updateLegend);
    });
}

/**
 * Update a layer's opacity based on type
 */
function updateLayerOpacity(layerType, layerId, layers, opacity, addLegendEntry, updateLegend) {
    switch (layerType) {
        case 'raster':
            if (layers.tiff[layerId]) {
                layers.tiff[layerId].setOpacity(opacity);
            }
            break;
            
        case 'vector':
            if (!layers.vector[layerId]) return;
            const config = layerConfig[layerId];
            const attributeSelector = config?.attributeSelector
                ? document.getElementById(config.attributeSelector)
                : null;
            const hasSelectedAttribute = Boolean(attributeSelector?.value);
            
            // Apply basic opacity
            layers.vector[layerId].setStyle({ 
                fillOpacity: (config?.thinBoundaries && !hasSelectedAttribute) ? 0 : opacity,
                fillColor: (config?.thinBoundaries && !hasSelectedAttribute) ? 'transparent' : undefined,
                opacity: opacity 
            });
            
            // Update color-based styling if configured
            if (config.attributeSelector && config.colorRampSelector) {
                const colorRampSelector = document.getElementById(config.colorRampSelector);
                
                if (attributeSelector && attributeSelector.value && 
                    colorRampSelector && colorRampSelector.value) {
                    updateVectorLayerFromControls(layerId, layers, addLegendEntry, updateLegend);
                }
            }
            break;
            
        case 'point':
            if (layers.point[layerId]) {
                if (typeof layers.point[layerId].setStyle === 'function') {
                    layers.point[layerId].setStyle({
                        fillOpacity: opacity,
                        opacity: opacity
                    });
                } else if (typeof layers.point[layerId].eachLayer === 'function') {
                    layers.point[layerId].eachLayer((childLayer) => {
                        if (typeof childLayer.setStyle !== 'function') return;
                        childLayer.setStyle({
                            fillOpacity: opacity,
                            opacity: opacity
                        });
                    });
                }
                
                // Update color-based styling if configured
                const config = layerConfig[layerId];
                if (config.attributeSelector && config.colorRampSelector) {
                    updatePointLayerFromControls(layerId, layers, addLegendEntry, updateLegend);
                }
            }
            break;
    }
}
/**
 * Get display name for a layer
 */
function getLayerDisplayName(layerId, config) {
    if (config?.legendName && config?.type === 'sv-vector' && !config?.stressorLayer) {
        return config.legendName;
    }
    const nameMap = {
        'geojsonLayer': 'Statistics: Municipality',
        'geojsonLayer2': 'Statistics: mohafaza',
        'geojsonLayer3': 'Statistics: Cadastre',
        'svOverallTensionLayer': 'Overall Vulnerability Index',
        'svCustomOverallLayer': 'Custom Overall Index',
        'svAdmin1Layer': 'Displacement Pressure',
        'svAdmin2Layer': 'Socioeconomic Vulnerability',
        'svAdmin3Layer': 'Tensions and Conflict Risk',
        'svAdmin4Layer': 'Service & Infrastructure Vulnerability',
        'svClimateLayer': 'Climate Risk',
        'svPoliticalLayer': 'Political Vulnerability',
        'svGenderLayer': 'Gender Based Vulnerabilities',
        'streetNetworkLayer': 'Street Network',
        'roadStatusLayer': 'Road Access Status',
        'ttfHotspotsLayer': 'TTF Hotspots (Q1 2026)',
        'populationLayer': 'Population',
        'pilotZonesLayer': 'Pilot Zones',
        'yellowLineLayer': 'Areas affected by Israel’s continued presence and restricted access in southern Lebanon',
        'vulnerabilityCadastreLayer': 'Vulnerability: Cadastre',
        'pointLayer': 'Household Survey Statistics',
        'pointLayer2': 'Cities',
        'escalationLayer': 'Collective Shelters',
        'interventionMappingLayer': 'UNDP Intervention Mapping',
        'tiffLayer1': 'Cell Tower Density',
        'tiffLayer2': 'Population Density',
        'tiffLayer3': 'Social Vulnerability',
        'tiffLayer4': 'Relative Wealth',
        'tiffLayer5': 'Nightlight Intensity',
        'tiffLayer6': 'NDVI',
        'tiffLayer7': 'Conflicts',
        'tiffLayer8': 'Temperature'
    };
    
    return nameMap[layerId] || layerId;
}

/**
 * Get opacity value for a layer
 */
function getLayerOpacity(layerId, config) {
    if (config.opacityControl) {
        const slider = document.getElementById(config.opacityControl);
        return slider ? parseFloat(slider.value) : 1;
    }
    return 1;
}

function attachPolygonSelectionHandlers(layerId, vectorLayer, layers, config) {
    if (!vectorLayer || typeof vectorLayer.eachLayer !== 'function') return;

    vectorLayer.eachLayer(featureLayer => {
        if (featureLayer._selectionHandlerAttached) {
            return;
        }

        featureLayer.on('click', async () => {
            await handlePolygonSelection(layerId, vectorLayer, featureLayer, layers, config);
        });
        featureLayer._selectionHandlerAttached = true;
    });
}

async function handlePolygonSelection(layerId, vectorLayer, selectedLayer, layers, config) {
    if (isAnalysisSelectionActive()) {
        hideInfoPopup();
        const props = selectedLayer.feature?.properties || null;
        toggleAnalysisSelectionFeature(selectedLayer, props, layerId);
        window.currentInfoPanel?.updateAnalysisAreaSelection?.();
        return;
    }

    const previousSelection = selectedPolygonByLayer.get(layerId);
    const previousSelected = previousSelection?.featureLayer;

    if (previousSelected && previousSelected !== selectedLayer) {
        restoreSelectedStyle(previousSelection);
    }

    if (previousSelected === selectedLayer) {
        restoreSelectedStyle(previousSelection);
        selectedPolygonByLayer.delete(layerId);
        updateSelectedPolygonInfoPanel(layerId, null, config);
        await clearSiblingLayerSelections(layerId);
        hideInfoPopup();
        return;
    }

    const baseStyle = captureFeatureStyle(selectedLayer);
    applySelectedStyle(selectedLayer);
    keepRoadLayerOnTop(layers);
    selectedPolygonByLayer.set(layerId, { featureLayer: selectedLayer, baseStyle });
    const properties = selectedLayer.feature?.properties || null;
    await updateSelectedPolygonInfoPanel(layerId, properties, config, layers);
    await syncActiveLayerSelectionsFromProperties(layerId, properties, layers);
}

async function syncActiveLayerSelectionsFromProperties(clickedLayerId, properties, layers) {
    if (!properties) return;
    for (const layerId of Array.from(activeSVLayers)) {
        if (layerId === clickedLayerId) continue;
        const siblingConfig = layerConfig[layerId];
        if (!siblingConfig) continue;
        const lookup = await getSVLayerLookup(layerId, layers);
        const matched = matchLookupProps(lookup, properties);
        await updateSelectedPolygonInfoPanel(layerId, matched, siblingConfig, layers);
    }
}

async function clearSiblingLayerSelections(clickedLayerId) {
    for (const layerId of Array.from(activeSVLayers)) {
        if (layerId === clickedLayerId) continue;
        await updateSelectedPolygonInfoPanel(layerId, null, layerConfig[layerId]);
    }
}

function bringLayerPartsToFront(parts) {
    (parts || []).forEach(part => {
        if (part && typeof part.bringToFront === 'function') {
            part.bringToFront();
        }
    });
}

function keepSocioEconomicLayerOnTop(layers) {
    const layerId = 'svAdmin2Layer';
    if (!activeSVLayers.has(layerId)) return;
    const layer = layers?.vector?.[layerId];
    if (!layer) return;

    // Stripe fill and any socio sub-indicator overlays sit above other theme layers.
    bringLayerPartsToFront([layer, ...(layer._svSubindicatorOverlays || [])]);
}

function keepDisplacementLayerAboveSocio(layers) {
    const layerId = 'svAdmin1Layer';
    if (!activeSVLayers.has(layerId)) return;
    const layer = layers?.vector?.[layerId];
    if (!layer || layer._svDisplacementColorOnly) return;

    bringLayerPartsToFront([
        layer._svDisplacementMarkerLayer,
        ...(layer._svDisplacementExtraGroups || []),
        layer._svDisplacementClusterLayer,
        layer
    ]);
}

function keepIconSymbolLayersOnTop(layers) {
    ICON_PAIR_LAYER_IDS.forEach(layerId => {
        if (!activeSVLayers.has(layerId)) return;
        const layer = layers?.vector?.[layerId];
        if (!layer) return;
        bringLayerPartsToFront([
            layer._svServiceMarkerLayer,
            layer._svServiceClusterLayer,
            layer._svForestFireMarkerLayer,
            layer._svForestFireClusterLayer,
            layer
        ]);
    });
}

function keepRoadLayerOnTop(layers) {
    // Overlay stack: color fills → Socioeconomic → Displacement → theme icons.
    // Stressor lines stay above overlay fills; icons remain in markerPane above them.
    keepSocioEconomicLayerOnTop(layers);
    keepDisplacementLayerAboveSocio(layers);
    keepIconSymbolLayersOnTop(layers);

    const roadLayer = layers?.vector?.roadStatusLayer;
    if (roadLayer && typeof roadLayer.bringToFront === 'function') {
        roadLayer.bringToFront();
    }
    const ttfLayer = layers?.vector?.ttfHotspotsLayer;
    if (ttfLayer && typeof ttfLayer.bringToFront === 'function') {
        ttfLayer.bringToFront();
    }
    const pilotLayer = layers?.vector?.pilotZonesLayer;
    if (pilotLayer && typeof pilotLayer.bringToFront === 'function') {
        pilotLayer.bringToFront();
    }
    const yellowLine = layers?.vector?.yellowLineLayer;
    if (yellowLine && typeof yellowLine.bringToFront === 'function') {
        yellowLine.bringToFront();
    }
}

function applySelectedStyle(featureLayer) {
    if (typeof featureLayer?.setStyle !== 'function') return;

    featureLayer.setStyle({
        color: '#f59e0b',
        weight: 3,
        opacity: 1
    });

    // Ensure the selected polygon border is drawn above adjacent boundaries.
    if (typeof featureLayer.bringToFront === 'function') {
        featureLayer.bringToFront();
    }
}

function captureFeatureStyle(featureLayer) {
    const options = featureLayer?.options || {};
    const styleKeys = [
        'color',
        'weight',
        'opacity',
        'fillColor',
        'fillOpacity',
        'dashArray',
        'fill'
    ];
    const baseStyle = {};

    styleKeys.forEach(key => {
        if (options[key] !== undefined) {
            baseStyle[key] = options[key];
        }
    });

    return baseStyle;
}

function restoreSelectedStyle(selectionState) {
    const featureLayer = selectionState?.featureLayer;
    const baseStyle = selectionState?.baseStyle;
    if (!featureLayer || typeof featureLayer.setStyle !== 'function' || !baseStyle) return;

    featureLayer.setStyle(baseStyle);
}

function refreshSelectedBaseStyle(layerId) {
    const selectionState = selectedPolygonByLayer.get(layerId);
    const featureLayer = selectionState?.featureLayer;
    if (!featureLayer) return;

    selectionState.baseStyle = captureFeatureStyle(featureLayer);
    selectedPolygonByLayer.set(layerId, selectionState);
}

function resetSelectedStyle(vectorLayer, featureLayer) {
    if (typeof vectorLayer?.resetStyle === 'function') {
        vectorLayer.resetStyle(featureLayer);
    }
}

function reapplySelectedPolygonHighlight(layerId) {
    refreshSelectedBaseStyle(layerId);

    const selectedLayer = selectedPolygonByLayer.get(layerId)?.featureLayer;
    if (selectedLayer) {
        applySelectedStyle(selectedLayer);
    }
    reapplyAnalysisSelectionStyles();
}

function clearPolygonSelection(layerId, layers) {
    const selectionState = selectedPolygonByLayer.get(layerId);
    if (!selectionState) return;

    restoreSelectedStyle(selectionState);
    selectedPolygonByLayer.delete(layerId);
    updateSelectedPolygonInfoPanel(layerId, null, null);
    hideInfoPopup();
}

/** Drop the orange click highlight when AOI selection or the lasso starts. */
export function clearClickedPolygonHighlights() {
    Array.from(selectedPolygonByLayer.keys()).forEach(layerId => {
        clearPolygonSelection(layerId, null);
    });
}

function getSelectedFeatureName(properties) {
    if (!properties) return 'Selected polygon';

    // Prefer English admin names for the active resolution; Arabic adm*_name1 is fallback only.
    const resolution = getActiveAdminResolution();
    const byResolution = {
        cadastre: [
            'adm3_name', 'ADM3_NAME', 'ADM3_Name', 'adm3_name1',
            'adm2_name', 'ADM2_NAME', 'adm1_name', 'ADM1_NAME'
        ],
        district: [
            'adm2_name', 'ADM2_NAME', 'ADM2_Name', 'adm2_name1',
            'adm1_name', 'ADM1_NAME', 'adm3_name', 'ADM3_NAME'
        ],
        governorate: [
            'adm1_name', 'ADM1_NAME', 'ADM1_Name', 'adm1_name1',
            'adm2_name', 'ADM2_NAME', 'adm3_name', 'ADM3_NAME'
        ]
    };
    const nameFields = [
        ...(byResolution[resolution] || byResolution.district),
        'Districts',
        'NAME_2',
        'District',
        'Cercle/District',
        'NAME_3',
        'NAME_1',
        'name',
        'Name',
        'NAME'
    ];
    for (const field of nameFields) {
        const value = properties[field];
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            return String(value).trim();
        }
    }
    return 'Selected polygon';
}

function getSVHoverAdminLabel(resolution = getActiveAdminResolution()) {
    if (resolution === 'governorate') return 'Governorate name';
    if (resolution === 'cadastre') return 'Cadastre name';
    return 'District name';
}

function getSVHoverFeatureName(props, layerId, config) {
    return {
        label: getSVHoverAdminLabel(),
        name: getSelectedFeatureName(props) || 'Selected polygon'
    };
}

function resolveSVLayerContext(layer, layerId, config) {
    if (layerId && config) {
        return { layerId, config };
    }
    const vectorLayers = window.mapLayers?.vector;
    if (vectorLayers && layer) {
        for (const [id, storedLayer] of Object.entries(vectorLayers)) {
            if (
                storedLayer === layer ||
                storedLayer?._svAdminOutlineLayer === layer ||
                storedLayer?._svCadastreOutlineLayer === layer
            ) {
                return { layerId: id, config: layerConfig[id] };
            }
        }
    }
    return { layerId: layerId || null, config: config || null };
}

function formatSVHoverScoreValue(value) {
    if (value === undefined || value === null || value === '') return '—';
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
    }
    const num = Number(value);
    if (Number.isFinite(num)) {
        return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
    }
    return String(value);
}

function getStoredSVClassBreaks(layerId, config) {
    const vector = window.mapLayers?.vector?.[layerId];
    const mode = config?.renderMode;
    if (vector && !isColorOnlyMode()) {
        if (mode === 'stripe-pattern' || mode === 'service-pattern') {
            const patternBreaks = svPatternCache.get(layerId)?.breaks;
            if (patternBreaks?.length >= 2) return patternBreaks;
        }
        if (mode === 'edge-fade-ring' && vector._svEdgeFadeMeta?.breaks?.length >= 2) {
            return vector._svEdgeFadeMeta.breaks;
        }
        if (mode === 'service-symbol' && vector._svServiceSymbolMeta?.breaks?.length >= 2) {
            return vector._svServiceSymbolMeta.breaks;
        }
        if (mode === 'forest-fire-symbol' && vector._svForestFireMeta?.breaks?.length >= 2) {
            return vector._svForestFireMeta.breaks;
        }
    }
    const spec =
        vector?.layerData?.colorSpec ||
        vector?._svChoroplethFillLayer?.layerData?.colorSpec ||
        vector?._svAdminOutlineLayer?.layerData?.colorSpec;
    if (spec?.mode === 'continuous' && spec.breaks?.length >= 2) {
        return spec.breaks;
    }
    return null;
}

/** Class word for a hovered score, using the same breaks as the drawn layer. */
function getSVHoverClassLabel(numericValue, layerId, config) {
    const breaks = getStoredSVClassBreaks(layerId, config);
    if (!breaks) return null;
    const classCount = Math.max(1, breaks.length - 1);
    const labels = classCount <= 3
        ? ['Low', 'Medium', 'High'].slice(0, classCount)
        : getQualitativeClassLabels(classCount);
    let classIndex = getValueClassIndex(numericValue, breaks, labels.length);
    if (classIndex === null) return null;
    if (
        !isColorOnlyMode() &&
        (config?.renderMode === 'stripe-pattern' || config?.renderMode === 'service-pattern')
    ) {
        const attr = getEffectiveStripeAttribute(layerId, config);
        classIndex = resolveStripePatternClassIndex(classIndex, attr);
    }
    return labels[Math.max(0, Math.min(labels.length - 1, classIndex))] || null;
}

function formatSVHoverScoreLine(value, layerId, config) {
    const formatted = formatSVHoverScoreValue(value);
    const numeric = typeof value === 'number' ? value : Number(value);
    const classLabel = Number.isFinite(numeric)
        ? getSVHoverClassLabel(numeric, layerId, config)
        : null;
    return classLabel ? `${classLabel} (${formatted})` : formatted;
}

function buildSVHoverTooltipText(props, layerId, config) {
    const { label, name } = getSVHoverFeatureName(props, layerId, config);
    const lines = [`${label}: ${name}`];

    if (!layerId || !config) {
        return lines.join('<br>');
    }

    if (isAcsCodeNoData(props)) {
        lines.push('No data');
        return lines.join('<br>');
    }

    const attributeName = getSelectionAttributeFromConfig(config, layerId);
    if (
        attributeName &&
        props[attributeName] !== undefined &&
        props[attributeName] !== null &&
        props[attributeName] !== ''
    ) {
        lines.push(formatSVHoverScoreLine(props[attributeName], layerId, config));
    }

    return lines.join('<br>');
}

/** Permanent map label: place name only. */
function buildSVPermanentScoreLabelText(props) {
    if (!props) return '';
    const name = getSelectedFeatureName(props);
    if (!name || name === 'Selected polygon') return '';
    return name;
}

const CADASTRE_LABEL_FONT = '600 7px Calibri, "Segoe UI", sans-serif';
const CADASTRE_LABEL_FONT_SIZE = 7;
let svLabelMeasureContext = null;

function measureLabelTextWidth(text, font) {
    if (!svLabelMeasureContext) {
        svLabelMeasureContext = document.createElement('canvas').getContext('2d');
    }
    if (!svLabelMeasureContext) return String(text || '').length * 5.5;
    svLabelMeasureContext.font = font;
    return svLabelMeasureContext.measureText(String(text || '')).width;
}

function screenBoxFitsLabel(boxWidth, boxHeight, text, font, fontSize) {
    if (!(boxWidth > 0) || !(boxHeight > 0) || !text) return false;
    const textWidth = measureLabelTextWidth(text, font);
    const textHeight = fontSize * 1.2;
    return boxWidth >= textWidth + 4 && boxHeight >= textHeight + 2;
}

function latLngBoxSizePx(map, south, west, north, east) {
    if (!map || typeof map.latLngToContainerPoint !== 'function') return null;
    const sw = map.latLngToContainerPoint([south, west]);
    const ne = map.latLngToContainerPoint([north, east]);
    return {
        width: Math.abs(ne.x - sw.x),
        height: Math.abs(ne.y - sw.y)
    };
}

function cadastreFeatureFitsLabel(featureLayer, map, text) {
    if (!featureLayer || !map || !text) return false;
    let bounds = null;
    try {
        bounds = typeof featureLayer.getBounds === 'function' ? featureLayer.getBounds() : null;
    } catch (error) {
        return false;
    }
    if (!bounds || typeof bounds.isValid !== 'function' || !bounds.isValid()) return false;
    const view = typeof map.getBounds === 'function' ? map.getBounds() : null;
    if (view && typeof bounds.intersects === 'function' && !bounds.intersects(view)) return false;
    const box = latLngBoxSizePx(
        map,
        bounds.getSouth(),
        bounds.getWest(),
        bounds.getNorth(),
        bounds.getEast()
    );
    if (!box) return false;
    return screenBoxFitsLabel(box.width, box.height, text, CADASTRE_LABEL_FONT, CADASTRE_LABEL_FONT_SIZE);
}

function clearSVHoverTooltipsOnTarget(target) {
    if (!target || typeof target.eachLayer !== 'function') return;
    target.eachLayer(featureLayer => {
        if (!featureLayer || featureLayer._svPermanentScoreLabel) return;
        if (typeof featureLayer.unbindTooltip !== 'function') return;
        featureLayer.unbindTooltip();
        featureLayer._svHoverTooltipText = null;
    });
    if (typeof target._closeHoverTooltip === 'function') {
        target._closeHoverTooltip();
    }
}

function clearLayerHoverTooltips(layer) {
    if (!layer) return;
    [
        layer,
        layer._svAdminOutlineLayer,
        layer._svChoroplethFillLayer,
        layer._svForestFireGridLayer,
        layer._svForestFireMarkerLayer,
        layer._svDisplacementMarkerLayer,
        layer._svServiceMarkerLayer,
        layer._svSectarianMarkerLayer
    ].forEach(clearSVHoverTooltipsOnTarget);
}

function retuneSVClusterGroup(cluster, map) {
    if (!cluster?.options || !map) return;
    cluster.options.disableClusteringAtZoom = getSVClusterBreakZoom();
    const onMap = map.hasLayer(cluster);
    if (onMap) map.removeLayer(cluster);
    if (typeof cluster.refreshClusters === 'function') cluster.refreshClusters();
    if (onMap) cluster.addTo(map);
}

let cadastreSimplifiedApplied = false;

function syncMultiLayerMapPresentation(map, layers) {
    if (!map || !layers?.vector) return;
    const hideTips = svHoverTooltipsSuppressed();
    activeSVLayers.forEach(layerId => {
        const layer = layers.vector[layerId];
        const config = layerConfig[layerId];
        if (!layer || !config) return;
        if (hideTips) clearLayerHoverTooltips(layer);
        else updateSVHoverTooltips(layer, layerId, config);
    });
    const simplified = cadastreMapIsSimplified();
    const changed = simplified !== cadastreSimplifiedApplied;
    cadastreSimplifiedApplied = simplified;
    if (!simplified && !changed) return;
    activeSVLayers.forEach(layerId => {
        const layer = layers.vector[layerId];
        if (!layer) return;
        [
            layer._svServiceClusterLayer,
            layer._svSectarianClusterLayer,
            layer._svForestFireClusterLayer,
            layer._svDisplacementClusterLayer
        ].forEach(cluster => retuneSVClusterGroup(cluster, map));
        if (layer._svUsesForestFireGrid) {
            layer._svForestFireGridKey = null;
            syncSVForestFireCadastreIcons(map, layer, layers);
        }
    });
}

function updateSVHoverTooltips(layer, layerId, config) {
    if (!layer) return;
    if (svHoverTooltipsSuppressed()) {
        clearLayerHoverTooltips(layer);
        return;
    }

    const context = resolveSVLayerContext(layer, layerId, config);
    layerId = context.layerId;
    config = context.config;

    let target =
        layer._svDisplacementMarkerLayer ||
        layer._svSectarianMarkerLayer ||
        (layer._isSVEdgeFadeRingLayer ? layer._svAdminOutlineLayer : null) ||
        (layer._isSVForestFireSymbolLayer
            ? (layer._svAdminOutlineLayer
                || layer._svChoroplethFillLayer
                || layer._svForestFireGridLayer
                || layer._svForestFireMarkerLayer)
            : null) ||
        layer;

    if (isColorOnlyMode()) {
        target = layer._svAdminOutlineLayer || layer._svChoroplethFillLayer || layer;
    }

    if (target?._svIsCanvasChoropleth) return;
    if (!target || typeof target.eachLayer !== 'function') return;

    target.eachLayer(featureLayer => {
        const props = featureLayer?.feature?.properties;
        if (!props || typeof featureLayer.bindTooltip !== 'function') return;

        const tooltipText = buildSVHoverTooltipText(props, layerId, config);
        if (featureLayer._svHoverTooltipText === tooltipText && !featureLayer._svPermanentScoreLabel) {
            return;
        }
        featureLayer.unbindTooltip();
        featureLayer.bindTooltip(tooltipText, {
            permanent: false,
            direction: 'top'
        });
        featureLayer._svHoverTooltipText = tooltipText;
        featureLayer._svPermanentScoreLabel = false;
    });
}

function getSVScoreLabelTarget(layer, layerId, config) {
    if (!layer || !config) return null;
    if (isColorOnlyMode()) {
        return layer._svAdminOutlineLayer || layer._svChoroplethFillLayer || layer;
    }
    if (config.renderMode === 'service-symbol') {
        return ensureSVScoreLabelHost(layer);
    }
    if (config.renderMode === 'forest-fire-symbol') {
        return layer._svAdminOutlineLayer
            || (isColorOnlyMode() ? layer._svChoroplethFillLayer : null)
            || layer._svForestFireMarkerLayer
            || ensureSVScoreLabelHost(layer);
    }
    if (config.renderMode === 'edge-fade-ring') {
        return layer._svAdminOutlineLayer || ensureSVScoreLabelHost(layer);
    }
    if (config.renderMode === 'proportional-circles') {
        return layer._svAdminOutlineLayer || null;
    }
    if (config.renderMode === 'sectarian-glyph') {
        return layer._svAdminOutlineLayer || layer;
    }
    return layer;
}

function ensureSVScoreLabelHost(layer) {
    const data = layer._svPolygonGeoJson || layer.layerData?.raw;
    if (!data?.features?.length) return null;
    if (!layer._svScoreLabelHost) {
        layer._svScoreLabelHost = L.geoJSON(data, {
            style: {
                fill: false,
                fillOpacity: 0,
                opacity: 0,
                weight: 0,
                stroke: false
            },
            interactive: false
        });
    }
    return layer._svScoreLabelHost;
}

function clearAllFeatureTooltips(layer) {
    if (!layer || typeof layer.eachLayer !== 'function') return;
    layer.eachLayer(featureLayer => {
        if (typeof featureLayer.closeTooltip === 'function') {
            featureLayer.closeTooltip();
        }
        if (typeof featureLayer.unbindTooltip === 'function') {
            featureLayer.unbindTooltip();
        }
        featureLayer._svPermanentScoreLabel = false;
        featureLayer._svHoverTooltipText = null;
    });
}

function shouldShowPermanentScoreLabels() {
    return isShowLabelsMode();
}

function getSVLabelRelatedLayers(layer) {
    if (!layer) return [];
    return [
        layer,
        layer._svAdminOutlineLayer,
        layer._svChoroplethFillLayer,
        layer._svDisplacementMarkerLayer,
        layer._svSectarianMarkerLayer,
        layer._svForestFireGridLayer,
        layer._svForestFireMarkerLayer,
        layer._svScoreLabelHost
    ].filter(Boolean);
}

function syncSVPermanentScoreLabels(map, layers) {
    // Strip every score/hover tooltip on SV layers so boxed leftovers cannot linger.
    Object.keys(layerConfig).forEach(id => {
        const config = layerConfig[id];
        const layer = layers?.vector?.[id];
        if (!layer || config?.type !== 'sv-vector') return;
        getSVLabelRelatedLayers(layer).forEach(clearAllFeatureTooltips);
        if (layer._svScoreLabelHost && map?.hasLayer(layer._svScoreLabelHost)) {
            map.removeLayer(layer._svScoreLabelHost);
        }
    });

    if (map?.getPanes?.()?.tooltipPane) {
        map.getPanes().tooltipPane
            .querySelectorAll('.sv-score-label-tooltip')
            .forEach(node => node.remove());
    }

    if (!isShowLabelsMode() || !currentSVLayer) {
        activeSVLayers.forEach(id => {
            const config = layerConfig[id];
            const layer = layers?.vector?.[id];
            if (layer && config) updateSVHoverTooltips(layer, id, config);
            if (layer?._svChoroplethFillLayer?._svIsCanvasChoropleth) {
                layer._svChoroplethFillLayer.redraw();
            }
        });
        return;
    }

    const layerId = currentSVLayer;
    const config = layerConfig[layerId];
    const layer = layers?.vector?.[layerId];
    if (!config || !layer || !activeSVLayers.has(layerId)) return;

    const labelTarget = getSVScoreLabelTarget(layer, layerId, config);
    const showPermanent = shouldShowPermanentScoreLabels(map);

    // Restore hover tooltips on all active layers, skipping the permanent label host.
    activeSVLayers.forEach(id => {
        const cfg = layerConfig[id];
        const lyr = layers?.vector?.[id];
        if (!lyr || !cfg) return;

        if (id === layerId && showPermanent && labelTarget) {
            if (lyr._svDisplacementMarkerLayer && lyr._svDisplacementMarkerLayer !== labelTarget) {
                bindSVHoverTooltipsOnLayer(lyr._svDisplacementMarkerLayer, id, cfg);
            } else if (lyr._svSectarianMarkerLayer && lyr._svSectarianMarkerLayer !== labelTarget) {
                bindSVHoverTooltipsOnLayer(lyr._svSectarianMarkerLayer, id, cfg);
            } else if (lyr !== labelTarget && lyr._svChoroplethFillLayer !== labelTarget) {
                // e.g. service markers while labels sit on polygon host
                if (lyr._isSVServiceSymbolLayer) {
                    bindSVHoverTooltipsOnLayer(lyr._svServiceMarkerLayer || lyr, id, cfg);
                } else if (lyr._isSVForestFireSymbolLayer && lyr._svAdminOutlineLayer !== labelTarget) {
                    bindSVHoverTooltipsOnLayer(lyr._svAdminOutlineLayer || lyr, id, cfg);
                }
            }
            return;
        }

        updateSVHoverTooltips(lyr, id, cfg);
    });

    if (labelTarget?._svIsCanvasChoropleth) {
        if (typeof labelTarget.redraw === 'function') labelTarget.redraw();
        return;
    }

    if (!labelTarget || typeof labelTarget.eachLayer !== 'function') {
        updateSVHoverTooltips(layer, layerId, config);
        return;
    }

    if (map && labelTarget === layer._svScoreLabelHost && !map.hasLayer(labelTarget)) {
        labelTarget.addTo(map);
    }

    const isCadastre = getActiveAdminResolution() === 'cadastre';
    clearAllFeatureTooltips(labelTarget);

    labelTarget.eachLayer(featureLayer => {
        const props = featureLayer?.feature?.properties;
        if (!props || typeof featureLayer.bindTooltip !== 'function') return;

        const labelText = buildSVPermanentScoreLabelText(props, layerId, config);
        const fits = !isCadastre || cadastreFeatureFitsLabel(featureLayer, map, labelText);
        if (showPermanent && labelText && fits) {
            const className = [
                'sv-score-label-tooltip',
                isCadastre ? 'sv-score-label-cadastre' : ''
            ]
                .filter(Boolean)
                .join(' ');
            featureLayer.bindTooltip(labelText, {
                permanent: true,
                direction: 'center',
                className,
                opacity: 1,
                interactive: false
            });
            featureLayer._svPermanentScoreLabel = true;
            featureLayer._svHoverTooltipText = labelText;
        } else {
            const tooltipText = buildSVHoverTooltipText(props, layerId, config);
            featureLayer.bindTooltip(tooltipText, {
                permanent: false,
                direction: 'top'
            });
            featureLayer._svPermanentScoreLabel = false;
            featureLayer._svHoverTooltipText = tooltipText;
        }
    });
}

function attachSVScoreLabelZoomSync(map, layers) {
    if (!map) return;
    if (map._svScoreLabelZoomHandler) {
        map.off('zoomend', map._svScoreLabelZoomHandler);
        map.off('moveend', map._svScoreLabelZoomHandler);
        map._svScoreLabelZoomHandler = null;
    }
    if (!isShowLabelsMode()) return;

    const handler = () => {
        if (getActiveAdminResolution() !== 'cadastre') return;
        syncSVPermanentScoreLabels(map, layers);
    };
    map._svScoreLabelZoomHandler = handler;
    map.on('moveend', handler);
}

async function updateSelectedPolygonInfoPanel(
    layerId,
    properties,
    config,
    layers = null
) {
    if (!window.currentInfoPanel) return;

    if (!properties) {
        window.currentInfoPanel.updateLayer(layerId, { selectedFeature: null });
        return;
    }

    const selectedFeature = {
        name: getSelectedFeatureName(properties)
    };

    const attributeName = getSelectionAttributeFromConfig(config, layerId);
    if (attributeName && properties[attributeName] !== undefined && properties[attributeName] !== null) {
        selectedFeature.attribute = getSelectionAttributeLabel(layerId, config, attributeName);
        selectedFeature.value = properties[attributeName];
    }

    window.currentInfoPanel.updateLayer(layerId, { selectedFeature });
}

function getSelectionAttributeFromConfig(config, layerId = null) {
    if (!config) return null;

    if (
        layerId === 'svAdmin2Layer' ||
        layerId === 'svAdmin3Layer' ||
        layerId === 'svClimateLayer' ||
        layerId === 'svPoliticalLayer' ||
        layerId === 'svGenderLayer'
    ) {
        return getEffectiveChoroplethAttribute(layerId, config);
    }

    if (layerId === 'svAdmin1Layer') {
        return getEffectiveDisplacementCircleAttribute(config);
    }

    if (layerId === 'svAdmin4Layer') {
        return getEffectiveServiceAttribute(config);
    }

    if (config.svAttribute) {
        return config.svAttribute;
    }

    if (config.attributeSelector) {
        const selector = document.getElementById(config.attributeSelector);
        if (selector && selector.value) {
            return selector.value;
        }
    }

    return null;
}

function getSelectionAttributeLabel(layerId, config, attributeName) {
    if (!config) return attributeName;

    if (attributeName === CUSTOM_COMPOSITE_FIELD) {
        return `${getLayerDisplayName(layerId, config)} (experimental weighted)`;
    }

    if (layerId === 'svAdmin2Layer') {
        const opt = getEconomicSubindicatorOptions().find(o => o.value === attributeName);
        if (opt) return opt.label;
    }
    if (layerId === 'svAdmin3Layer') {
        const opt = getPeaceSubindicatorOptions().find(o => o.value === attributeName);
        if (opt) return opt.label;
    }
    if (layerId === 'svAdmin4Layer') {
        return getServiceSubindicatorLegendTitle(attributeName, config);
    }
    if (layerId === 'svAdmin1Layer') {
        const opt = getDisplacementSubindicatorOptions().find(o => o.value === attributeName);
        if (opt) return opt.label;
        if (attributeName === DISPLACEMENT_RATIO_FIELD) return 'Displacement Ratio';
        if (attributeName === DISPLACEMENT_SCORE_FIELD) return 'Displacement Pressure Score';
    }
    if (layerId === 'populationLayer') {
        const opt = getPopulationSubindicatorOptions().find(o => o.value === attributeName);
        if (opt) return opt.label;
        if (attributeName === POPULATION_SCORE_FIELD) {
            return 'All Populations';
        }
    }
    if (THEME_SUBINDICATOR_LAYER_IDS.includes(layerId)) {
        const opt = getThemeSubindicatorOptions(layerId).find(o => o.value === attributeName);
        if (opt) return opt.label;
    }

    // For composite index layers, use the active layer name instead of raw field names.
    if (config.type === 'sv-vector' && config.svAttribute && !config.stressorLayer) {
        if (attributeName === config.svAttribute || attributeName === 'composite_score') {
            return getLayerDisplayName(layerId, config);
        }
        return `${getLayerDisplayName(layerId, config)} (score)`;
    }

    return attributeName;
}

function normalizeLookupToken(value) {
    if (value === undefined || value === null) return '';
    const normalized = String(value).trim().toLowerCase();
    if (!normalized || normalized === 'null' || normalized === 'undefined') return '';
    return normalized;
}

function getFeatureLookupKey(properties) {
    if (!properties) return null;

    const candidateFields = [
        'adm3_name', 'ADM3_NAME',
        'adm2_name', 'ADM2_NAME',
        'adm1_name', 'ADM1_NAME',
        'NAME_3', 'NAME_2', 'NAME_1', 'name', 'Name'
    ];
    for (const field of candidateFields) {
        const normalized = normalizeLookupToken(properties[field]);
        if (normalized) return normalized;
    }

    return null;
}

/** Stable + fallback keys so cadastre units match across theme layers (pcodes, not just names). */
function collectFeatureLookupKeys(properties) {
    if (!properties) return [];
    const keys = [];
    const seen = new Set();
    const add = raw => {
        const key = normalizeLookupToken(raw);
        if (!key || seen.has(key)) return;
        seen.add(key);
        keys.push(key);
    };

    add(getFeatureSelectionKey(properties));

    const acs = properties.ACS_CODE ?? properties['ACS Code'] ?? properties.acs_code;
    if (acs !== undefined && acs !== null && String(acs).trim() !== '' && String(acs).trim() !== '0') {
        add(`acs:${String(acs).trim()}`);
    }

    const pcode = properties.adm3_pcode ?? properties.ADM3_INT ?? properties.ADM3_PCODE;
    if (pcode !== undefined && pcode !== null && String(pcode).trim() !== '' && String(pcode).trim() !== '0') {
        add(`pcode:${String(pcode).trim()}`);
    }

    const adm3 = normalizeLookupToken(
        properties.adm3_name ?? properties.ADM3_NAME ?? properties.ADM3_Name
    );
    const adm2 = normalizeLookupToken(
        properties.adm2_name ?? properties.ADM2_NAME ?? properties.ADM2_Name
    );
    const adm1 = normalizeLookupToken(
        properties.adm1_name ?? properties.ADM1_NAME ?? properties.ADM1_Name
    );
    if (adm3 && adm2) add(`adm3:${adm2}|${adm3}`);
    if (adm3) add(`name3:${adm3}`);
    if (adm2) add(`name2:${adm2}`);
    if (adm1) add(`name1:${adm1}`);
    add(getFeatureLookupKey(properties));
    return keys;
}

function matchLookupProps(lookup, properties) {
    if (!lookup || !properties) return null;
    for (const key of collectFeatureLookupKeys(properties)) {
        if (lookup.has(key)) return lookup.get(key);
    }
    return null;
}

function assignLookupProps(lookup, key, props) {
    if (!key || !props) return;
    const existing = lookup.get(key);
    if (!existing || Object.keys(props).length > Object.keys(existing).length) {
        lookup.set(key, props);
    }
}

function getSVLayerLookupCacheKey(layerId) {
    const resolution = getActiveAdminResolution();
    const url =
        SV_RESOLUTION_CONFIG[resolution]?.[layerId]?.url ||
        layerConfig[layerId]?.url ||
        '';
    return `${layerId}::${resolution}::${url}`;
}

async function getSVLayerLookup(layerId, layers) {
    const cacheKey = getSVLayerLookupCacheKey(layerId);
    if (svPillarLookupCache.has(cacheKey)) {
        return svPillarLookupCache.get(cacheKey);
    }
    if (svPillarLookupInflight.has(cacheKey)) {
        return svPillarLookupInflight.get(cacheKey);
    }

    const promise = buildSVLayerLookup(layerId, layers);
    svPillarLookupInflight.set(cacheKey, promise);
    try {
        const lookup = await promise;
        svPillarLookupCache.set(cacheKey, lookup);
        return lookup;
    } finally {
        svPillarLookupInflight.delete(cacheKey);
    }
}

async function buildSVLayerLookup(layerId, layers) {
    const resolution = getActiveAdminResolution();
    const resolutionLayer = SV_RESOLUTION_CONFIG[resolution]?.[layerId];
    const config = layerConfig[layerId];
    const url = resolutionLayer?.url || config?.url || null;

    let sourceFeatures = [];
    const loadedLayer = layers?.vector?.[layerId];
    const polygonData = getSVPolygonSourceData(loadedLayer);
    if (polygonData?.features?.length) {
        sourceFeatures = polygonData.features;
    } else if (loadedLayer?.layerData?.raw?.features?.length) {
        sourceFeatures = loadedLayer.layerData.raw.features;
    } else if (url) {
        try {
            const response = await fetch(url);
            const data = await response.json();
            sourceFeatures = data?.features || [];
        } catch (error) {
            console.error(`Failed to fetch layer data for ${layerId}:`, error);
            sourceFeatures = [];
        }
    }

    const lookup = new Map();
    sourceFeatures.forEach(feature => {
        const props = feature?.properties || {};
        collectFeatureLookupKeys(props).forEach(key => assignLookupProps(lookup, key, props));
    });
    return lookup;
}

function getArabicNameFromProperties(properties) {
    if (!properties) return null;
    for (const field of ARABIC_NAME_FIELDS) {
        const value = properties[field];
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            return String(value).trim();
        }
    }
    return null;
}

async function getSVThemeScoresForFeature(properties, layers) {
    if (!properties || !collectFeatureLookupKeys(properties).length) {
        return {
            themes: [],
            arabicName: getArabicNameFromProperties(properties)
        };
    }

    const resolution = getActiveAdminResolution();
    const themes = [];
    let arabicName = getArabicNameFromProperties(properties);

    for (const theme of SV_THEME_SCORE_DEFINITIONS) {
        const resolutionLayer = SV_RESOLUTION_CONFIG[resolution]?.[theme.layerId];
        if (!resolutionLayer?.available || !resolutionLayer?.url) {
            continue;
        }

        const lookup = await getSVLayerLookup(theme.layerId, layers);
        const matchedProps = matchLookupProps(lookup, properties);
        if (!matchedProps) continue;

        if (!arabicName) {
            arabicName = getArabicNameFromProperties(matchedProps);
        }

        const pillarConfig = layerConfig[theme.layerId];
        const attributeKey =
            resolutionLayer.svAttribute ||
            pillarConfig?.svAttribute ||
            'composite_score';
        let rawValue = matchedProps[attributeKey];
        if (
            (rawValue === undefined || rawValue === null || rawValue === '') &&
            pillarConfig?.renderMode === 'proportional-circles'
        ) {
            rawValue = resolveDisplacementPropertyValue(matchedProps, attributeKey);
        }
        const value = typeof rawValue === 'number' ? rawValue : Number(rawValue);
        if (!Number.isFinite(value)) continue;

        themes.push({
            layerId: theme.layerId,
            label: theme.label,
            color: theme.color,
            value,
            attribute: attributeKey
        });
    }

    return { themes, arabicName };
}

function getActiveLayerPopupScoreAttribute(layerId, config) {
    if (!config) return null;
    if (config.renderMode === 'proportional-circles') {
        return getEffectiveDisplacementCircleAttribute(config);
    }
    if (layerId === 'svAdmin2Layer') {
        return getEffectiveEconomicAttribute(config);
    }
    if (layerId === 'svAdmin4Layer') {
        return getEffectiveServiceAttribute(config);
    }
    return getEffectiveChoroplethAttribute(layerId, config);
}

function getActiveLayerPopupScoreColor(layerId) {
    const theme = SV_THEME_SCORE_DEFINITIONS.find(entry => entry.layerId === layerId);
    if (theme?.color) return theme.color;
    if (layerId === SV_OVERALL_LAYER_ID || layerId === CUSTOM_OVERALL_LAYER_ID) {
        return '#1d4ed8';
    }
    return '#64748b';
}

function getActiveLayerPopupScoreLabel(layerId, config, attributeKey) {
    if (layerId === SV_OVERALL_LAYER_ID || layerId === CUSTOM_OVERALL_LAYER_ID) {
        return config?.legendName || 'Overall Vulnerability Index';
    }
    if (layerId === 'svAdmin1Layer') {
        return getDisplacementSubindicatorLegendTitle(attributeKey, config);
    }
    if (layerId === 'svAdmin2Layer') {
        return getEconomicSubindicatorLegendTitle(attributeKey, config);
    }
    if (layerId === 'svAdmin4Layer') {
        return getServiceSubindicatorLegendTitle(attributeKey, config);
    }
    if (THEME_SUBINDICATOR_LAYER_IDS.includes(layerId)) {
        return getThemeSubindicatorLegendTitle(layerId, attributeKey, config);
    }
    if (layerId === 'svAdmin3Layer') {
        return getPeaceCadastreChoroplethLegendTitle(layerId, attributeKey, config);
    }
    return config?.legendName || getLayerDisplayName(layerId, config);
}

async function buildActiveLayerPopupScores(properties, layers) {
    if (!properties || !activeSVLayers.size || !collectFeatureLookupKeys(properties).length) {
        return [];
    }

    const scores = [];
    for (const layerId of Array.from(activeSVLayers)) {
        const config = layerConfig[layerId];
        if (!config) continue;

        const lookup = await getSVLayerLookup(layerId, layers);
        const matchedProps = matchLookupProps(lookup, properties);
        if (!matchedProps || isAcsCodeNoData(matchedProps)) continue;

        const attributeKey = getActiveLayerPopupScoreAttribute(layerId, config);
        if (!attributeKey) continue;

        let rawValue = matchedProps[attributeKey];
        if (
            config.renderMode === 'proportional-circles' &&
            (rawValue === undefined || rawValue === null || rawValue === '')
        ) {
            rawValue = resolveDisplacementPropertyValue(matchedProps, attributeKey);
        }
        const value = typeof rawValue === 'number' ? rawValue : Number(rawValue);
        if (!Number.isFinite(value)) continue;

        scores.push({
            layerId,
            label: getActiveLayerPopupScoreLabel(layerId, config, attributeKey),
            color: getActiveLayerPopupScoreColor(layerId),
            value,
            attribute: attributeKey
        });
    }
    return scores;
}

function readMatchedThemeScore(matchedProps, pillarConfig, attributeKey) {
    let rawValue = matchedProps?.[attributeKey];
    if (
        (rawValue === undefined || rawValue === null || rawValue === '') &&
        pillarConfig?.renderMode === 'proportional-circles'
    ) {
        rawValue = resolveDisplacementPropertyValue(matchedProps, attributeKey);
    }
    const value = typeof rawValue === 'number' ? rawValue : Number(rawValue);
    return Number.isFinite(value) ? value : 0;
}

async function collectThemeScoreSpecs(layers) {
    const resolution = getActiveAdminResolution();
    const specs = [];
    for (const theme of SV_THEME_SCORE_DEFINITIONS) {
        const resolutionLayer = SV_RESOLUTION_CONFIG[resolution]?.[theme.layerId];
        if (!resolutionLayer?.available || !resolutionLayer?.url) continue;
        const lookup = await getSVLayerLookup(theme.layerId, layers);
        const pillarConfig = layerConfig[theme.layerId];
        specs.push({
            theme,
            lookup,
            pillarConfig,
            attributeKey:
                resolutionLayer.svAttribute ||
                pillarConfig?.svAttribute ||
                theme.attribute ||
                'composite_score'
        });
    }
    return specs;
}

function pillarsForProperties(properties, specs) {
    if (!properties || !specs.length || !collectFeatureLookupKeys(properties).length) return null;
    return specs.map(spec => ({
        label: spec.theme.label,
        color: spec.theme.color,
        layerId: spec.theme.layerId,
        value: readMatchedThemeScore(
            matchLookupProps(spec.lookup, properties),
            spec.pillarConfig,
            spec.attributeKey
        )
    }));
}

/**
 * Spider-chart sums for every admin unit at the current resolution,
 * as if the whole map were selected.
 */
async function getGlobalSVThemeSums(layers) {
    const resolution = getActiveAdminResolution();
    if (globalThemeSumsCache.key === resolution && globalThemeSumsCache.value) {
        return globalThemeSumsCache.value;
    }

    const overall = await getSourceLayerGeoJson(SV_OVERALL_LAYER_ID, resolution, layers);
    const features = overall?.features || [];
    const specs = await collectThemeScoreSpecs(layers);
    const themeSets = [];
    features.forEach(feature => {
        const properties = feature?.properties;
        if (!properties || isAcsCodeNoData(properties)) return;
        const pillars = pillarsForProperties(properties, specs);
        if (pillars?.length) themeSets.push(pillars);
    });

    const themeSums = sumPillars(themeSets);
    const value = { themeSums, unitCount: themeSums.unitCount || 0 };
    globalThemeSumsCache = { key: resolution, value };
    return value;
}

async function getSVPillarBreakdown(properties, layers) {
    if (!properties || !collectFeatureLookupKeys(properties).length) return null;

    const pillars = pillarsForProperties(properties, await collectThemeScoreSpecs(layers));
    if (!pillars?.length) return null;

    const total = pillars.reduce((sum, item) => sum + Math.max(0, item.value), 0);
    if (total <= 0) {
        return null;
    }

    return pillars.map(item => ({
        ...item,
        proportion: item.value > 0 ? item.value / total : 0
    }));
}