/**
 * Indicator definitions for Active Layers (from scripts/Indicators_Inside_Tool.xlsx).
 * Keys are SV layer ids; each entry lists Indicator + Definition for that theme.
 * Regenerate: python scripts/build_indicator_definitions.py
 */

/** @typedef {
 *   code: string,
 *   indicator: string,
 *   definition: string,
 *   typeQuestion: string,
 *   themeName: string,
 *   themeNumber: number|null
 * } IndicatorDefinition */

/** @type {Record<string, IndicatorDefinition[]>} */
export const INDICATOR_DEFINITIONS_BY_LAYER = {
  "svPoliticalLayer": [
    {
      "code": "PV1",
      "indicator": "Abstantion municipal elections turnout",
      "definition": "Turnout in last municipal elections minus national average [(x2-x1/x1)*100], in percentage points. Large negative gaps mean disengagement or boycott. Surplus indicates relatively better engagement. For ex, if Beirut's turnout is 50% vs a national turnout of 25%, this means Beirut is 100% more engaged in elections that the rest of the country.",
      "typeQuestion": "Do people bother to vote for local councils here?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV3",
      "indicator": "Municipal council entrenchment",
      "definition": "% of uncontested municipal elections",
      "typeQuestion": "How many municipal councils won uncontested?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV6",
      "indicator": "Distrust in Parliament",
      "definition": "To what extent do you feel that the Lebanese Parliament reflects your concerns in how it responds to the country’s most pressing needs? :: Poor Job + Very Poor Job",
      "typeQuestion": "Do people trust the parliament in representing their immediate concerns?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV7",
      "indicator": "Lack of faith in politics",
      "definition": "Proxy: Generally speaking, how interested would you say you are in politics? Would you say that you are not at all interested in politics, a little interested, interested, or very interested? Not at all interested",
      "typeQuestion": "Do people have faith that elections will bring about actual change?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV8",
      "indicator": "Lack in trust in LAF",
      "definition": "How confident are you that the Lebanese Armed Forces are able to protect Lebanon against external threats, attacks, or invasion? Not very confident, Not confident at all",
      "typeQuestion": "Do people trust that the LAF is able to protect Lebanese citizens?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV10",
      "indicator": "Lack of faith in elections",
      "definition": "% of people who report being unlikely or very unlikely to vote in the next elections",
      "typeQuestion": "Do people trust the fairness of elections?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV11",
      "indicator": "Distrust in the court system",
      "definition": "% of respondents who dont believe that perpetrators of crime will be held accountable by the justice system/courts",
      "typeQuestion": "% of respondents who dont believe that perpetrators of crime will be held accountable by the justic system/courts",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV15",
      "indicator": "Distrust in security forces",
      "definition": "% of people who report that they would resort to security forces (ISF, LAF, municipal police) if they were involved in a dispute",
      "typeQuestion": "Would people resort to security forces for settling conflict/disputes?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "T17",
      "indicator": "Demographic Shock Factor",
      "definition": "To what extent is internal displacement leading to demographic tension?",
      "typeQuestion": "To what extent is internal displacement leading to demographic tension?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV16",
      "indicator": "Number of state Citizen Incidents",
      "definition": "How often do state-citizen tensions break out into incidents of confrontation?",
      "typeQuestion": "How often do state-citizen tensions break out into incidents of confrontation?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV17",
      "indicator": "Distrust in ISF",
      "definition": "How much % of the population exhibits negative attitudes towards ISF?",
      "typeQuestion": "How much % of the population exhibits negative attitudes towards ISF?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV18",
      "indicator": "Distrust in LAF",
      "definition": "How much % of the population exhibits negative attitudes towards LAF?",
      "typeQuestion": "How much % of the population exhibits negative attitudes towards LAF?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    },
    {
      "code": "PV19",
      "indicator": "Distrust in municipal authorities",
      "definition": "How much % of the population exhibits negative attitudes towards municipal authorities?",
      "typeQuestion": "How much % of the population exhibits negative attitudes towards municipal authorities?",
      "themeName": "Political Vulnerability",
      "themeNumber": 7
    }
  ],
  "svGenderLayer": [
    {
      "code": "G1",
      "indicator": "Reported incidents of gender-based violence",
      "definition": "Number of reported GBV incidents per 1,000 women and girls, combining police, GBV IMS and NGO case data where available.",
      "typeQuestion": "How often GBV cases come into the formal system.",
      "themeName": "Gender Based Vulnerabilities",
      "themeNumber": 8
    },
    {
      "code": "G2",
      "indicator": "Service access difficulty (female)",
      "definition": "Share of women and girls who report being unable to access health, legal, psychosocial or protection services when needed, due to safety, cost, discrimination or lack of information.",
      "typeQuestion": "How many women/girls needed services but couldn’t get them.",
      "themeName": "Gender Based Vulnerabilities",
      "themeNumber": 8
    },
    {
      "code": "T10",
      "indicator": "lack of safety at night (female)",
      "definition": "% of population reporting feeling \"unsafe\" or \"very unsafe\" in their neighborhoods during the night",
      "typeQuestion": "Do people feel safe to be in their neighborhoods at night?",
      "themeName": "Gender Based Vulnerabilities",
      "themeNumber": 8
    },
    {
      "code": "T5",
      "indicator": "Fear of movement or travel (female)",
      "definition": "Share of households who worry about travelling to key destinations within Lebanon safely",
      "typeQuestion": "How safe people feel travelling within Lebanon",
      "themeName": "Gender Based Vulnerabilities",
      "themeNumber": 8
    },
    {
      "code": "G4",
      "indicator": "Reports of harassment or violence",
      "definition": "indicator: tell me if you have experienced verbal or physical harassment:: answer choices (experienced personally or witnessed personally or know of a family member who experienced)",
      "typeQuestion": "What proportion of females report physical or verbal harassment?",
      "themeName": "Gender Based Vulnerabilities",
      "themeNumber": 8
    },
    {
      "code": "PV11",
      "indicator": "Distrust in the court system (female)",
      "definition": "% of respondents who dont believe that perpetrators of crime will be held accountable by the justice system/courts",
      "typeQuestion": "% of respondents who dont believe that perpetrators of crime will be held accountable by the justic system/courts",
      "themeName": "Gender Based Vulnerabilities",
      "themeNumber": 8
    },
    {
      "code": "L2",
      "indicator": "Unemployment rate (female)",
      "definition": "Unemployed persons aged 15–64 divided by total 15–64 population.",
      "typeQuestion": "How many working age adults are unemployed.",
      "themeName": "Gender Based Vulnerabilities",
      "themeNumber": 8
    }
  ],
  "svAdmin1Layer": [
    {
      "code": "D1",
      "indicator": "Displacement Ratio",
      "definition": "Any person displaced in Lebanon",
      "typeQuestion": "Number of displaced per capita",
      "themeName": "Displacement Pressure",
      "themeNumber": 1
    }
  ],
  "svAdmin3Layer": [
    {
      "code": "T2",
      "indicator": "Inter-sectarian and inter-communal conflict incidents",
      "definition": "Annual rate of UNDPTMS incidents tagged as “intersectarian” or “intercommunal” per 1000 residents",
      "typeQuestion": "How often tensions between communities/sects break into incidents.",
      "themeName": "Tensions and Conflict Risk",
      "themeNumber": 2
    },
    {
      "code": "T3-1",
      "indicator": "Number of violent incidents",
      "definition": "Number of incidents/events involving battles, explosions, violence against civilians, armed clashes, and airstrikes. These will include the \"Geopolitical Armed clashes typology\" and \"Safety and Security typology without state operations\"",
      "typeQuestion": "Incidence shelling, armed clashes, political violence, or crime",
      "themeName": "Tensions and Conflict Risk",
      "themeNumber": 2
    },
    {
      "code": "T3-2",
      "indicator": "Number of crime incidents",
      "definition": "Number of incidents/events involving battles, explosions, violence against civilians, armed clashes, and airstrikes. These will include the \"Geopolitical Armed clashes typology\" and \"Safety and Security typology without state operations\"",
      "typeQuestion": "Incidence shelling, armed clashes, political violence, or crime",
      "themeName": "Tensions and Conflict Risk",
      "themeNumber": 2
    },
    {
      "code": "T4",
      "indicator": "Number of fatalities in tension incidents",
      "definition": "fatalities per 1000 residents in the last 12 months: these include victims of internal violence from crime and armed clashes/war OR % of incidents that resulted in at least one fatality",
      "typeQuestion": "How many fatalities resulted from incidents of crime, violence, and conflict?",
      "themeName": "Tensions and Conflict Risk",
      "themeNumber": 2
    },
    {
      "code": "T5",
      "indicator": "Fear of traveling within Lebanon safely",
      "definition": "Share of households who worry about travelling to key destinations within Lebanon safely",
      "typeQuestion": "How safe people feel travelling within Lebanon",
      "themeName": "Tensions and Conflict Risk",
      "themeNumber": 2
    },
    {
      "code": "T10",
      "indicator": "Feeling lack of safety during the night",
      "definition": "% of population reporting feeling \"unsafe\" or \"very unsafe\" in their neighborhoods during the night",
      "typeQuestion": "Do people feel safe to be in their neighborhoods at night?",
      "themeName": "Tensions and Conflict Risk",
      "themeNumber": 2
    }
  ],
  "svAdmin2Layer": [
    {
      "code": "L7",
      "indicator": "Nighttime light radiance",
      "definition": "Nightlight Intensity Values as captured by satellites",
      "typeQuestion": "Nightlight Intensity Values as captured by satellites",
      "themeName": "Socioeconomic Vulnerability",
      "themeNumber": 3
    },
    {
      "code": "L15",
      "indicator": "Household Deprivation Score",
      "definition": "Household Deprivation Score derived from the IPC WFP exercise. Affordability of consumption basket as compared to the household income.",
      "typeQuestion": "Household Deprivation Score derived from the IPC WFP exercise. Affordability of consumption basket as compared to the household income.",
      "themeName": "Socioeconomic Vulnerability",
      "themeNumber": 3
    },
    {
      "code": "L100",
      "indicator": "Total decline in Employees since Feb 26",
      "definition": "Total decline in the number of employees between February 2026 and October 2026 as reported by the business (male + female). Difference between indicators A6 and A6b of the MSME survey.",
      "typeQuestion": "Total decline in the number of employees between February 2026 and October 2026 as reported by the business (male + female). Difference between indicators A6 and A6b of the MSME survey.",
      "themeName": "Socioeconomic Vulnerability",
      "themeNumber": 3
    },
    {
      "code": "L14",
      "indicator": "Poverty Level",
      "definition": "Percentage of population within a locality who are registered in the government national povery targeting",
      "typeQuestion": "Amman Score - Poverty Level",
      "themeName": "Socioeconomic Vulnerability",
      "themeNumber": 3
    }
  ],
  "svAdmin4Layer": [
    {
      "code": "T1",
      "indicator": "Service-related incidents",
      "definition": "Annual rate of protest/riot events around services and economics/labor mentioning electricity, generators, fuel, garbage, water, bread or wages, inflation, depositors, banks, rent law, taxes, solid waste, normalised by population. These are incidents where residents confront, obstruct or attack state/security/service providers in their area (e.g. LAF, ISF, municipal police, municipal staff, EDL/water establishment agents, UNRWA or humanitarian field teams), including both nonviolent confrontations (roadblocks, office sit-ins, threats) and violent incidents, per 1000 residents.",
      "typeQuestion": "How often people block roads, demonstrate, or riot about basic services, economic conditions, policies, decisions, etc...",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S5",
      "indicator": "Perceptions on quality of services: Water",
      "definition": "Respondents ranking water services \"Poor\" \"Very Poor\" or \"No Access\"",
      "typeQuestion": "Rate the quality of the following services in the area where you live: Water",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S11",
      "indicator": "Perceptions on quality of services: Electricity",
      "definition": "% of population reporting the quality of electrcitiy services as poor or very poor, or no access",
      "typeQuestion": "How negatively are electricity services rated?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S12",
      "indicator": "Perceptions on quality of services: Waste Removal",
      "definition": "% of respondents rating waste removal services in their area as \"poor\" \"very poor\" or \"no access\"",
      "typeQuestion": "Are solid waste services in your area reliable?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S10",
      "indicator": "Worry about access to healthcare services",
      "definition": "% of population reporting worrying about access to healthcare for themselves or their family",
      "typeQuestion": "Do people worry about accessing healthcare?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S4",
      "indicator": "Worry about access to safe drinking water",
      "definition": "% of population reporting worrying about access to safe drinking water sometimes, often, all the time",
      "typeQuestion": "Where do people worry about accessing safe drinking water the most?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S8",
      "indicator": "Water availability and accessibility",
      "definition": "% of respondents reporting \"insufficient quantity, good quality\" or \"insufficient quantity, bad quality\" in their household",
      "typeQuestion": "Does the household receive good quality and quantity of water?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S9",
      "indicator": "Services as a tension driver",
      "definition": "Share of population who report that services in their area lead to tension: \"Competition for at least one of these services driving tensions: 'Yes'\"",
      "typeQuestion": "Is competition for services and utilities between groups and individuals a source of tension in your area?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S13",
      "indicator": "Solid waste pressure (kg)",
      "definition": "Additional kg per day generated in a particular locality",
      "typeQuestion": "How much additional waste is being generated within a certain locality? (adjustable to caza or cadaster)",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S15",
      "indicator": "Quality of education",
      "definition": "% of respondents rating the quality of education services as poor or very poor",
      "typeQuestion": "How is the quality of education services perceived among the population?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S18",
      "indicator": "Quality of healthcare services",
      "definition": "% of respondents rating the quality of healthcare services as poor or very poor",
      "typeQuestion": "How is the quality of healthcare services perceived among the population?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S19",
      "indicator": "Incidents around electricity",
      "definition": "number of tension incidents around electricity services and provision",
      "typeQuestion": "How often do tensions around electricity manifest in incidents?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S20",
      "indicator": "Incidents around generator",
      "definition": "number of tension incidents around private generator services and provision",
      "typeQuestion": "How often do tensions around private generators manifest in incidents?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S21",
      "indicator": "Incidents around health",
      "definition": "number of tension incidents around private health services and provision",
      "typeQuestion": "How often do tensions around health manifest in incidents?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S22",
      "indicator": "Incidents around education",
      "definition": "number of tension incidents around education services and provision",
      "typeQuestion": "How often do tensions around education manifest in incidents?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    },
    {
      "code": "S23",
      "indicator": "Incidents around civil defence",
      "definition": "number of tension incidents around civil defense services",
      "typeQuestion": "How often do tensions around civil defense manifest in incidents?",
      "themeName": "Service & Infrastructure Vulnerability",
      "themeNumber": 4
    }
  ],
  "svClimateLayer": [
    {
      "code": "E2",
      "indicator": "Forest fire risk",
      "definition": "% change in number of forest fires per district",
      "typeQuestion": "% change in number of forest fires per district",
      "themeName": "Climate Risk",
      "themeNumber": 6
    },
    {
      "code": "E3",
      "indicator": "Annual Dry Spell Length",
      "definition": "Numbers of consecutive dry days per year",
      "typeQuestion": "Numbers of consecutive dry days per year",
      "themeName": "Climate Risk",
      "themeNumber": 6
    },
    {
      "code": "E4",
      "indicator": "Consecutive Dry Days",
      "definition": "Consecutive dry days (CDD) is a climate index defined as the maximum number of continuous days in a specific period where precipitation is below a defined threshold, usually less than 1 mm per day",
      "typeQuestion": "How many consecutive days without precipitation",
      "themeName": "Climate Risk",
      "themeNumber": 6
    },
    {
      "code": "E5",
      "indicator": "Consecutive Wet Days",
      "definition": "Consecutive wet days refer to an unbroken sequence of days where each day records a measurable amount of precipitation meeting or exceeding a specific threshold, typically 1 millimeter",
      "typeQuestion": "How many consecutive days without precipitation",
      "themeName": "Climate Risk",
      "themeNumber": 6
    },
    {
      "code": "E6",
      "indicator": "Days with at least 10 mm rainfall",
      "definition": "A day with at least 10mm of rainfall is officially classified in meteorology as a day of moderate-to-heavy precipitation or a heavy precipitation day",
      "typeQuestion": "Days with at least 10mm rainfall",
      "themeName": "Climate Risk",
      "themeNumber": 6
    },
    {
      "code": "E7",
      "indicator": "Days with at least 20 mm rainfall",
      "definition": "In climatology, the phrase \"days with at least 20mm rainfall\" refers to a standard climate index known as R20mm, which measures the frequency of very heavy precipitation days",
      "typeQuestion": "Days with at least 20mm rainfall",
      "themeName": "Climate Risk",
      "themeNumber": 6
    },
    {
      "code": "E8",
      "indicator": "Very Hot Days (Tmax > 35°C)",
      "definition": "Days with temperatures above 35 °C are commonly classified in climatology and meteorology as extreme summer days or days contributing to extreme heat and heat stress indices",
      "typeQuestion": "Days with temperatures above 35 °C",
      "themeName": "Climate Risk",
      "themeNumber": 6
    },
    {
      "code": "E9",
      "indicator": "Hot days (Tmax > 30°C)",
      "definition": "Days with temperatures above 30 °C are commonly classified in climatology and meteorology as extreme summer days or days contributing to extreme heat and heat stress indices",
      "typeQuestion": "Days with temperatures above 30 °C",
      "themeName": "Climate Risk",
      "themeNumber": 6
    }
  ]
};

export const LAYER_THEME_NAMES = {
  "svAdmin1Layer": "Displacement Pressure",
  "svAdmin3Layer": "Tensions and Conflict Risk",
  "svAdmin2Layer": "Socioeconomic Vulnerability",
  "svAdmin4Layer": "Service & Infrastructure Vulnerability",
  "svClimateLayer": "Climate Risk",
  "svPoliticalLayer": "Political Vulnerability",
  "svGenderLayer": "Gender Based Vulnerabilities"
};

export function getIndicatorDefinitionsForLayer(layerId) {
    return INDICATOR_DEFINITIONS_BY_LAYER[layerId] || [];
}
