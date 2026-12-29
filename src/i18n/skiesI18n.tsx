import React, { createContext, useContext, useEffect, useState } from 'react';
import { getLocale as getKitLocale, setLocale as setKitLocale } from '../kit/veklom-ecosystem-kit';

export type SkiesLocale = 'en-CA' | 'fr-CA';

export interface SkiesDictionary {
  brandName: string;
  tagline: string;
  nav: {
    overview: string;
    overviewBreadcrumb: string;
    virtualdb: string;
    virtualdbBreadcrumb: string;
    privateCloud: string;
    privateCloudBreadcrumb: string;
    spatial: string;
    spatialBreadcrumb: string;
    deploy: string;
    deployBreadcrumb: string;
    settings: string;
    settingsBreadcrumb: string;
    devSectionTitle: string;
    apiCatalog: string;
    apiCatalogBreadcrumb: string;
    wslCli: string;
    wslCliBreadcrumb: string;
    docsLegal: string;
    docsLegalBreadcrumb: string;
    internalSectionTitle: string;
  };
  header: {
    switchToFrench: string;
    switchToEnglish: string;
    vaultAuth: string;
    vaultActive: string;
    vaultLock: string;
    emergencyRecovery: string;
    toggleLight: string;
    toggleDark: string;
  };
  sidebarFooter: {
    residencyBoundary: string;
    airGap: string;
    hybridBlinded: string;
    routeLabel: string;
  };
  overview: {
    badge: string;
    heroTitle: string;
    heroSubtitle: string;
    ctaTryProxy: string;
    ctaOpenVault: string;
    ctaOpen3d: string;
    ctaApiDocs: string;
    liveHealthTitle: string;
    statusChecking: string;
    statusOnline: string;
    statusDegraded: string;
    statusOffline: string;
    backendLatency: string;
    activeAiEngine: string;
    rateHeadroom: string;
    hostRuntime: string;
    refreshHealth: string;
    tryItTitle: string;
    tryItSubtitle: string;
    sampleQuebeckerBtn: string;
    sampleFinanceBtn: string;
    inputLabel: string;
    zoneLabel: string;
    zoneCanada: string;
    zoneUsBlocked: string;
    runMaskBtn: string;
    testBlockBtn: string;
    shredSessionBtn: string;
    runShowcaseBtn: string;
    runningBtn: string;
    maskedOutputTitle: string;
    residencyVerdictTitle: string;
    showcaseTitle: string;
    showcaseDesc: string;
    diskParityPass: string;
    diskParityFail: string;
    aesGcmPass: string;
    pillarsTitle: string;
    pillarsSubtitle: string;
    cards: {
      proxyTitle: string;
      proxyDesc: string;
      proxyAction: string;
      dbTitle: string;
      dbDesc: string;
      dbAction: string;
      spatialTitle: string;
      spatialDesc: string;
      spatialAction: string;
      settingsTitle: string;
      settingsDesc: string;
      settingsAction: string;
    };
    ecosystemTitle: string;
    ecosystemSubtitle: string;
    kineticDesc: string;
    raftslabDesc: string;
    openLiveSite: string;
    honestScopeTitle: string;
    honestScopeBody: string;
  };
  spatialModeledBadge: string;
}

const EN_CA: SkiesDictionary = {
  brandName: 'VEKLOM Skies',
  tagline: 'Private Data & Cloud AI Boundary',
  nav: {
    overview: 'Product Overview',
    overviewBreadcrumb: 'VEKLOM Skies — Private Data & Sovereign Cloud Boundary',
    virtualdb: 'DB Sandbox',
    virtualdbBreadcrumb: 'Zero-Copy Read-Only Database Sandbox',
    privateCloud: 'Privacy & Residency',
    privateCloudBreadcrumb: 'Law 25 PII Masking & Cloud Guardrails',
    spatial: '3D Workspace',
    spatialBreadcrumb: 'Interactive 3D Infrastructure Topology',
    deploy: 'Host & Isolation',
    deployBreadcrumb: 'Live Host Capabilities & Isolation Gates',
    settings: 'Settings & AI Models',
    settingsBreadcrumb: 'Local Ollama, BYOK Providers, Webhooks & Ghost TTL',
    devSectionTitle: 'Developers & Trust',
    apiCatalog: 'API & WebMCP',
    apiCatalogBreadcrumb: 'OpenAPI 3.1 Catalog, llms.txt & MCP',
    wslCli: 'CLI & Terminal',
    wslCliBreadcrumb: 'Skies Command-Line Tools (skies / veklom)',
    docsLegal: 'Docs, Trust & Legal',
    docsLegalBreadcrumb: 'Live Verification, Licensing, Privacy & Limits',
    internalSectionTitle: 'Internal R&D Tools',
  },
  header: {
    switchToFrench: 'FR-CA',
    switchToEnglish: 'EN-CA',
    vaultAuth: 'Unlock Vault',
    vaultActive: 'Vault Unlocked',
    vaultLock: 'Lock Vault',
    emergencyRecovery: 'Recovery Gate',
    toggleLight: 'Switch to light theme',
    toggleDark: 'Switch to dark theme',
  },
  sidebarFooter: {
    residencyBoundary: 'Data Boundary',
    airGap: 'PRIVATE ONLY',
    hybridBlinded: 'MASKED HYBRID',
    routeLabel: 'Canada Primary · TLS 1.3',
  },
  overview: {
    badge: 'Live Canadian Privacy & Sandbox Gateway · veklom.com',
    heroTitle: 'Use Cloud & Local AI Without Exposing Sensitive Records',
    heroSubtitle:
      'Skies by Veklom sits between your private Canadian records and external AI models. It masks RAMQ, SIN, and contact identifiers before inference, enforces Quebec Law 25 zone rules, and tests database changes inside a zero-disk-write RAM sandbox.',
    ctaTryProxy: 'Test Privacy Masking Live',
    ctaOpenVault: 'Open DB Sandbox',
    ctaOpen3d: 'Open 3D Topology',
    ctaApiDocs: 'API & Verification Docs',
    liveHealthTitle: 'Live Server Verification',
    statusChecking: 'Checking live API...',
    statusOnline: 'Live Backend Connected',
    statusDegraded: 'Degraded Response',
    statusOffline: 'Backend Unreachable',
    backendLatency: 'Measured Backend',
    activeAiEngine: 'Active AI Engine',
    rateHeadroom: 'Rate Limit Headroom',
    hostRuntime: 'Host Platform',
    refreshHealth: 'Refresh Status',
    tryItTitle: 'Live Customer Try-It (Real Backend Requests — Zero Mocks)',
    tryItSubtitle:
      'Send a sample record directly to our live Node/Express gateway to verify PII masking, fail-closed U.S. zone blocking, and copy-on-write sandbox disk parity.',
    sampleQuebeckerBtn: 'Load Quebec RAMQ / NAS Sample',
    sampleFinanceBtn: 'Load Ontario Invoice Sample',
    inputLabel: 'Payload to Inspect Before Cloud AI',
    zoneLabel: 'Target Execution Zone',
    zoneCanada: 'ca-central-1 (Montreal / Quebec — Permitted)',
    zoneUsBlocked: 'us-east-1 (Virginia — Fail-Closed 403)',
    runMaskBtn: 'Mask PII & Validate Zone',
    testBlockBtn: 'Verify Fail-Closed U.S. Block (HTTP 403)',
    shredSessionBtn: 'Cryptographically Shred Session',
    runShowcaseBtn: 'Run Full Sandbox & Disk-Parity Proof',
    runningBtn: 'Running live request...',
    maskedOutputTitle: 'Masked Payload Safe for External AI',
    residencyVerdictTitle: 'Residency & Policy Enforcement Result',
    showcaseTitle: 'End-to-End Sandbox & Vault Execution Proof',
    showcaseDesc:
      'Executes POST /v1/showcase/addon/run on the server to verify AES-256-GCM vault status and read-only SQLite baseline integrity.',
    diskParityPass: 'Baseline SQLite SHA-256 bit-identical (0 B disk mutation)',
    diskParityFail: 'Baseline checksum changed',
    aesGcmPass: 'AES-256-GCM Vault sealing active',
    pillarsTitle: 'What You Can Use Today',
    pillarsSubtitle: 'Every workspace module below connects to a working endpoint on this deployment.',
    cards: {
      proxyTitle: 'PII Masking & Law 25 Gate',
      proxyDesc:
        'Automatically redact RAMQ, SIN/NAS, phone numbers, and emails into session-scoped tokens, with instant session shredding.',
      proxyAction: 'Open Privacy Controls',
      dbTitle: 'Read-Only Database Sandbox',
      dbDesc:
        'Let agents or analysts run SQL SELECT, INSERT, and UPDATE experiments in volatile memory while your baseline file stays untouched.',
      dbAction: 'Open DB Sandbox',
      spatialTitle: 'Interactive 3D Workspace',
      spatialDesc:
        'Inspect private vault, boundary gate, and cloud connectors spatially, and test modeled routing profiles alongside live API status.',
      spatialAction: 'Open 3D Topology',
      settingsTitle: 'Local Ollama, BYOK & Webhooks',
      settingsDesc:
        'Keep inference completely offline via local Ollama models, attach your own API keys, or configure 48h ephemeral session cleanup.',
      settingsAction: 'Open Model Settings',
    },
    ecosystemTitle: 'Live VEKLOM Suite',
    ecosystemSubtitle: 'Independent specialist applications running live across the VEKLOM platform.',
    kineticDesc:
      '60 Hz Three.js physics IDE with bidirectional AST code patching, URDF/MuJoCo robotics interchange, and deterministic safety checks.',
    raftslabDesc:
      'Real-time SQLite-backed visual system canvas, WebMCP architecture workbench, and deterministic governance simulator.',
    openLiveSite: 'Open Live App',
    honestScopeTitle: 'Transparent Scope Notice',
    honestScopeBody:
      'On this host deployment, PII tokenization, SQLite copy-on-write sandboxing, AES-256-GCM vault locking, Law 25 residency validation, and Ollama discovery run live. Bare-metal Linux /dev/kvm hypervisors and hardware FIDO2 AAL3 keys require a dedicated Linux host node.',
  },
  spatialModeledBadge: 'Modeled Switchboard Estimate (Non-Hardware)',
};

const FR_CA: SkiesDictionary = {
  brandName: 'VEKLOM Skies',
  tagline: 'Frontière privée infonuagique et IA',
  nav: {
    overview: 'Aperçu du produit',
    overviewBreadcrumb: 'VEKLOM Skies — Frontière de confidentialité et infonuagique souveraine',
    virtualdb: 'Bac à sable BD',
    virtualdbBreadcrumb: 'Bac à sable SQL sans écriture sur disque',
    privateCloud: 'Confidentialité et Loi 25',
    privateCloudBreadcrumb: 'Masquage des renseignements personnels (Loi 25) et garde-fous',
    spatial: 'Espace 3D',
    spatialBreadcrumb: 'Topologie interactive de l’infrastructure 3D',
    deploy: 'Hôte et isolation',
    deployBreadcrumb: 'Capacités réelles de l’hôte et portes d’isolation',
    settings: 'Paramètres et modèles IA',
    settingsBreadcrumb: 'Ollama local, clés BYOK, webhooks et expiration 48 h',
    devSectionTitle: 'Développeurs et confiance',
    apiCatalog: 'API et WebMCP',
    apiCatalogBreadcrumb: 'Catalogue OpenAPI 3.1, llms.txt et MCP',
    wslCli: 'CLI et terminal',
    wslCliBreadcrumb: 'Outils en ligne de commande Skies (skies / veklom)',
    docsLegal: 'Docs, confiance et légal',
    docsLegalBreadcrumb: 'Vérification en direct, licences, vie privée et limites',
    internalSectionTitle: 'Outils internes R&D',
  },
  header: {
    switchToFrench: 'FR-CA',
    switchToEnglish: 'EN-CA',
    vaultAuth: 'Déverrouiller le coffre',
    vaultActive: 'Coffre déverrouillé',
    vaultLock: 'Verrouiller le coffre',
    emergencyRecovery: 'Récupération d’urgence',
    toggleLight: 'Passer au thème clair',
    toggleDark: 'Passer au thème sombre',
  },
  sidebarFooter: {
    residencyBoundary: 'Frontière des données',
    airGap: 'PRIVÉ SEULEMENT',
    hybridBlinded: 'HYBRIDE MASQUÉ',
    routeLabel: 'Canada principal · TLS 1.3',
  },
  overview: {
    badge: 'Passerelle canadienne de confidentialité en direct · veklom.com',
    heroTitle: 'Utilisez l’IA infonuagique et locale sans exposer vos données privées',
    heroSubtitle:
      'Skies by Veklom agit comme pare-feu entre vos dossiers canadiens et les modèles d’IA externes. Il masque les numéros RAMQ, NAS et courriels avant l’inférence, applique la résidence Loi 25 du Québec et exécute les tests SQL en mémoire vive sans toucher au disque.',
    ctaTryProxy: 'Tester le masquage en direct',
    ctaOpenVault: 'Ouvrir le bac à sable BD',
    ctaOpen3d: 'Ouvrir la topologie 3D',
    ctaApiDocs: 'Documentation API et preuves',
    liveHealthTitle: 'Vérification serveur en direct',
    statusChecking: 'Vérification de l’API...',
    statusOnline: 'Serveur connecté en direct',
    statusDegraded: 'Réponse dégradée',
    statusOffline: 'Serveur hors ligne',
    backendLatency: 'Latence serveur mesurée',
    activeAiEngine: 'Moteur IA actif',
    rateHeadroom: 'Marge de requêtes',
    hostRuntime: 'Plateforme hôte',
    refreshHealth: 'Actualiser',
    tryItTitle: 'Banc d’essai client en direct (Appels serveur réels — Zéro simulation)',
    tryItSubtitle:
      'Envoyez un exemple de dossier directement vers notre passerelle Express pour vérifier le masquage des renseignements personnels, le blocage strict hors Canada et l’intégrité SHA-256 du bac à sable.',
    sampleQuebeckerBtn: 'Charger exemple RAMQ / NAS (Québec)',
    sampleFinanceBtn: 'Charger exemple facture (Ontario)',
    inputLabel: 'Contenu à filtrer avant l’envoi vers l’IA infonuagique',
    zoneLabel: 'Zone d’exécution ciblée',
    zoneCanada: 'ca-central-1 (Montréal / Québec — Autorisé)',
    zoneUsBlocked: 'us-east-1 (Virginie — Blocage strict 403)',
    runMaskBtn: 'Masquer les PII et valider la zone',
    testBlockBtn: 'Tester le blocage hors Canada (HTTP 403)',
    shredSessionBtn: 'Détruire la session cryptographiquement',
    runShowcaseBtn: 'Exécuter la preuve complète coffre + BD',
    runningBtn: 'Exécution en direct...',
    maskedOutputTitle: 'Charge masquée sécuritaire pour l’IA externe',
    residencyVerdictTitle: 'Verdict de résidence des données et politique',
    showcaseTitle: 'Preuve complète d’exécution du coffre et du bac à sable',
    showcaseDesc:
      'Appelle POST /v1/showcase/addon/run sur le serveur pour confirmer le chiffrement AES-256-GCM et l’empreinte SHA-256 intacte de la base SQLite.',
    diskParityPass: 'Empreinte SHA-256 SQLite identique (0 octet écrit sur disque)',
    diskParityFail: 'Empreinte modifiée',
    aesGcmPass: 'Scellement du coffre AES-256-GCM actif',
    pillarsTitle: 'Fonctionnalités accessibles dès maintenant',
    pillarsSubtitle: 'Chaque module ci-dessous est relié à un point de terminaison actif sur ce déploiement.',
    cards: {
      proxyTitle: 'Masquage des renseignements personnels (Loi 25)',
      proxyDesc:
        'Remplace automatiquement les numéros RAMQ, NAS, téléphones et courriels par des jetons de session révocables sur demande.',
      proxyAction: 'Ouvrir les contrôles Loi 25',
      dbTitle: 'Bac à sable SQL sans écriture disque',
      dbDesc:
        'Permettez aux agents ou analystes de tester des requêtes SELECT, INSERT et UPDATE en mémoire vive sans altérer les données d’origine.',
      dbAction: 'Ouvrir le bac à sable BD',
      spatialTitle: 'Espace de travail 3D interactif',
      spatialDesc:
        'Visualisez le coffre privé, la porte d’isolation et les connecteurs infonuagiques en 3D avec profils de routage modélisés.',
      spatialAction: 'Ouvrir l’espace 3D',
      settingsTitle: 'Ollama local, BYOK et webhooks',
      settingsDesc:
        'Exécutez l’inférence hors ligne avec Ollama local, branchez vos propres clés API ou activez la purge automatique après 48 h.',
      settingsAction: 'Ouvrir les paramètres',
    },
    ecosystemTitle: 'Suite VEKLOM en direct',
    ecosystemSubtitle: 'Applications spécialisées actives en parallèle sur la plateforme VEKLOM.',
    kineticDesc:
      'EDI physique 3D à 60 Hz avec mise à jour bidirectionnelle de l’arbre syntaxique (AST), export URDF/MuJoCo et contrôles déterministes.',
    raftslabDesc:
      'Canevas visuel d’architecture relié à SQLite en temps réel, établi WebMCP et simulateur de gouvernance déterministe.',
    openLiveSite: 'Ouvrir l’application',
    honestScopeTitle: 'Portée transparente du déploiement',
    honestScopeBody:
      'Sur ce serveur, le masquage des PII, le bac à sable SQLite en mémoire, le coffre AES-256-GCM, la validation Loi 25 et la détection Ollama fonctionnent en direct. L’hyperviseur Linux /dev/kvm et les clés matérielles FIDO2 AAL3 nécessitent un nœud Linux dédié.',
  },
  spatialModeledBadge: 'Estimation modélisée du tableau (Hors matériel)',
};

const TRANSLATIONS: Record<SkiesLocale, SkiesDictionary> = {
  'en-CA': EN_CA,
  'fr-CA': FR_CA,
};

interface SkiesI18nContextValue {
  locale: SkiesLocale;
  setLocale: (next: SkiesLocale) => void;
  t: SkiesDictionary;
}

const SkiesI18nContext = createContext<SkiesI18nContextValue>({
  locale: 'en-CA',
  setLocale: () => {},
  t: EN_CA,
});

function detectInitialLocale(): SkiesLocale {
  if (typeof window === 'undefined') return 'en-CA';
  try {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get('lang');
    if (paramLang === 'fr-CA' || paramLang === 'fr') return 'fr-CA';
    if (paramLang === 'en-CA' || paramLang === 'en') return 'en-CA';
    const kitLoc = getKitLocale();
    if (kitLoc === 'fr-CA' || kitLoc === 'en-CA') {
      const storedVeklom = window.localStorage.getItem('veklom_locale');
      if (storedVeklom === 'fr-CA' || storedVeklom === 'en-CA') return storedVeklom;
    }
    const stored = window.localStorage.getItem('skies_locale');
    if (stored === 'fr-CA' || stored === 'en-CA') return stored;
    if (navigator.language?.toLowerCase().startsWith('fr')) return 'fr-CA';
  } catch {
    // ignore storage access issues
  }
  return 'en-CA';
}

export function SkiesI18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<SkiesLocale>(detectInitialLocale);

  const setLocale = (next: SkiesLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem('skies_locale', next);
    } catch {
      // ignore storage quota errors
    }
    if (getKitLocale() !== next) {
      setKitLocale(next);
    }
  };

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const onLangChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ locale?: SkiesLocale }>).detail;
      const next = detail?.locale ?? getKitLocale();
      if (next === 'en-CA' || next === 'fr-CA') {
        setLocaleState(next);
        try {
          window.localStorage.setItem('skies_locale', next);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('veklom:langchange', onLangChange);
    return () => window.removeEventListener('veklom:langchange', onLangChange);
  }, []);

  return (
    <SkiesI18nContext.Provider value={{ locale, setLocale, t: TRANSLATIONS[locale] }}>
      {children}
    </SkiesI18nContext.Provider>
  );
}

export function useSkiesI18n() {
  return useContext(SkiesI18nContext);
}
