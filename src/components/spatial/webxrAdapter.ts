/**
 * Modular W3C WebXR Block-Up Stubbing Layer (SpatialRuntimeAdapter).
 *
 * Keeps desktop WebGL rendering decoupled from headset capabilities while reserving
 * clean lifecycle, stage reference-space, anchor/hit-test, pointer-ray, and diegetic
 * panel hooks for future immersive-vr / immersive-ar runtimes.
 */

export type SpatialRuntimeMode = 'desktop-webgl' | 'immersive-vr-stub' | 'immersive-ar-stub';

export interface XRSessionSupportProbe {
  webxrApiPresent: boolean;
  immersiveVrSupported: boolean;
  immersiveArSupported: boolean;
  activeMode: SpatialRuntimeMode;
  statusLabel: string;
}

export interface XRSessionLifecycleStub {
  probeSupport: () => Promise<XRSessionSupportProbe>;
  requestSessionStub: (mode: 'immersive-vr' | 'immersive-ar') => Promise<{
    started: false;
    reason: string;
  }>;
  endSessionStub: () => void;
}

export interface StageReferenceSpaceStub {
  referenceSpaceType: 'local-floor';
  stageBoundsMeters: { width: number; depth: number; eyeHeight: number };
}

export interface SpatialAnchorHitStub {
  anchorCount: number;
  supportsHitTest: boolean;
  registerLogicalAnchor: (id: string, position: [number, number, number]) => void;
}

export interface SpatialPointerRayStub {
  inputSource: 'desktop-mouse-ray' | 'xr-tracked-pointer';
  rayOrigin: [number, number, number];
  rayDirection: [number, number, number];
}

export interface SpatialUIPanelStub {
  mode: 'projected-dom-overlay' | 'xr-world-panel';
  preferredDistanceMeters: number;
}

export interface SpatialRuntimeAdapter {
  lifecycle: XRSessionLifecycleStub;
  stage: StageReferenceSpaceStub;
  anchors: SpatialAnchorHitStub;
  pointerRay: SpatialPointerRayStub;
  uiPanel: SpatialUIPanelStub;
}

type MinimalXRSystem = {
  isSessionSupported?: (mode: string) => Promise<boolean>;
};

export function createSpatialRuntimeAdapter(): SpatialRuntimeAdapter {
  const registeredAnchors = new Map<string, [number, number, number]>();

  const lifecycle: XRSessionLifecycleStub = {
    async probeSupport(): Promise<XRSessionSupportProbe> {
      const xr =
        typeof navigator !== 'undefined'
          ? (navigator as unknown as { xr?: MinimalXRSystem }).xr
          : undefined;
      if (!xr || typeof xr.isSessionSupported !== 'function') {
        return {
          webxrApiPresent: false,
          immersiveVrSupported: false,
          immersiveArSupported: false,
          activeMode: 'desktop-webgl',
          statusLabel: 'Desktop 3D · WebXR Stub Ready',
        };
      }

      let vr = false;
      let ar = false;
      try {
        vr = await xr.isSessionSupported('immersive-vr');
      } catch {
        vr = false;
      }
      try {
        ar = await xr.isSessionSupported('immersive-ar');
      } catch {
        ar = false;
      }

      return {
        webxrApiPresent: true,
        immersiveVrSupported: vr,
        immersiveArSupported: ar,
        activeMode: 'desktop-webgl',
        statusLabel:
          vr || ar
            ? 'Desktop 3D · WebXR Device Detected (Stub Ready)'
            : 'Desktop 3D · WebXR Stub Ready',
      };
    },

    async requestSessionStub(mode) {
      return {
        started: false,
        reason: `WebXR ${mode} session adapter is block-up stubbed for headset parity; running calibrated desktop 3D stage.`,
      };
    },

    endSessionStub() {
      // No-op in desktop stub mode
    },
  };

  const stage: StageReferenceSpaceStub = {
    referenceSpaceType: 'local-floor',
    stageBoundsMeters: { width: 14.0, depth: 8.5, eyeHeight: 1.6 },
  };

  const anchors: SpatialAnchorHitStub = {
    get anchorCount() {
      return registeredAnchors.size;
    },
    supportsHitTest: false,
    registerLogicalAnchor(id, position) {
      registeredAnchors.set(id, position);
    },
  };

  const pointerRay: SpatialPointerRayStub = {
    inputSource: 'desktop-mouse-ray',
    rayOrigin: [0, 5.4, 13.4],
    rayDirection: [0, -0.35, -0.94],
  };

  const uiPanel: SpatialUIPanelStub = {
    mode: 'projected-dom-overlay',
    preferredDistanceMeters: 2.2,
  };

  return {
    lifecycle,
    stage,
    anchors,
    pointerRay,
    uiPanel,
  };
}

export interface WebXrStubContractRow {
  id: string;
  desktopBehavior: string;
  iwerEmulatorMode: string;
  futureXrTarget: string;
  w3cPrimitive: string;
}

export const WEBXR_STUB_CONTRACTS: WebXrStubContractRow[] = [
  {
    id: 'XRSessionLifecycleStub',
    desktopBehavior: 'Probes navigator.xr; locks OrbitControls; hides XR CTA when unsupported so no dead button appears.',
    iwerEmulatorMode: 'Emulates Quest-class stereo session inside desktop Chrome/Edge via @iwer/devui.',
    futureXrTarget: "Calls requestSession('immersive-ar') (with 'immersive-vr' fallback); sets targetFrameRate & foveationLevel.",
    w3cPrimitive: 'navigator.xr.isSessionSupported(), renderer.xr.setSession()',
  },
  {
    id: 'StageReferenceSpaceStub',
    desktopBehavior: 'Maps Three-Zone stage origin (0, 0, 0) to calibrated desktop orbital console pivot.',
    iwerEmulatorMode: 'Replays recorded 6DoF head and 25-joint hand trajectories via SessionPlayer.',
    futureXrTarget: "Requests 'local' / XRBoundedReferenceSpace and scales switchboard stage via getOffsetReferenceSpace().",
    w3cPrimitive: 'XRReferenceSpace, XRBoundedReferenceSpace, XRRigidTransform',
  },
  {
    id: 'SpatialAnchorHitStub',
    desktopBehavior: 'Fixes Three-Zone stage flush to y = 0 architectural datum grid.',
    iwerEmulatorMode: 'Tests virtual tabletop placement inside emulated loft scene.',
    futureXrTarget: 'Fires XRRay hit-tests to anchor Switchboard stage onto physical conference desks (XRAnchor).',
    w3cPrimitive: 'XRHitTestSource, XRAnchor, XRRay',
  },
  {
    id: 'SpatialPointerRayStub',
    desktopBehavior: 'Normalizes mouse/touch coordinates into PointerRay intersecting HitRegistry proxies.',
    iwerEmulatorMode: 'Injects emulated trigger & pinch gestures via IWER capture/playback.',
    futureXrTarget: 'Binds XRInputSource (targetRaySpace), transient pinch-click slots, and PhoneCompanion controller.',
    w3cPrimitive: 'XRInputSource, SelectEvent.stopGlobalPropagation(), HitRegistry',
  },
  {
    id: 'SpatialUIPanelStub',
    desktopBehavior: 'Renders projected 3D hover cards, anchored inspector drawers, and desktop HTML Command Bar.',
    iwerEmulatorMode: 'Validates sRGB panel contrast alignment across simulator and device output.',
    futureXrTarget: 'Docks Command Bar into movable world-space @pmndrs/uikit panels with Shadow DOM accessibility mirror.',
    w3cPrimitive: '@pmndrs/uikit (three/tsl), AdditiveDisplaySimulation',
  },
];

