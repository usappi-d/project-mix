// editor-3d/js/engine/shading.js
(function (E3D) {
  'use strict';

  const { Events, State } = E3D;

  let scene = null;
  let renderer = null;
  let helperRoot = null;
  let gridHelper = null;
  let axesGroup = null;
  let studioLights = null;

  const textureCache = new Map();
  const materialCache = new Map();

  function loadTextureFromAsset(assetId) {
    if (!assetId) return null;
    if (textureCache.has(assetId)) return textureCache.get(assetId);
    const asset = E3D.Persistence && E3D.Persistence.getAssetById(assetId);
    if (!asset || !asset.dataUrl || typeof window.THREE === 'undefined') return null;
    const loader = new window.THREE.TextureLoader();
    const tex = loader.load(asset.dataUrl, () => {
      Events.emit('viewport:renderOnce');
    });
    tex.colorSpace = window.THREE.SRGBColorSpace || undefined;
    textureCache.set(assetId, tex);
    return tex;
  }

  function buildHelpers() {
    const T = window.THREE;
    if (!helperRoot) return;
    helperRoot.clear();

    // Blender Z-Up Floor Grid on XY Plane
    gridHelper = new T.GridHelper(40, 40, 0x4a4a4a, 0x303030);
    gridHelper.rotation.x = Math.PI / 2;
    helperRoot.add(gridHelper);

    // X (Red) & Y (Green) Axes on Floor + Z (Blue) vertical
    axesGroup = new T.Group();
    const makeLine = (p1, p2, col) => {
      const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(...p1), new T.Vector3(...p2)]);
      return new T.Line(geo, new T.LineBasicMaterial({ color: col }));
    };
    axesGroup.add(
      makeLine([-20, 0, 0.002], [20, 0, 0.002], 0xd94c4c),
      makeLine([0, -20, 0.002], [0, 20, 0.002], 0x5ca642),
      makeLine([0, 0, -20], [0, 0, 20], 0x4180d6)
    );
    helperRoot.add(axesGroup);

    // Studio Lighting (used in Solid / Material Preview)
    studioLights = new T.Group();
    const hemi = new T.HemisphereLight(0xeef4ff, 0x262626, 0.85);
    const key = new T.DirectionalLight(0xffffff, 1.15);
    key.position.set(6, -5, 8);
    const rim = new T.DirectionalLight(0x88b4ff, 0.45);
    rim.position.set(-6, 6, 4);
    studioLights.add(hemi, key, rim);
    scene.add(studioLights);
  }

  function createThreeMaterial(obj, shadingMode, xray, xrayAlpha, faceOrientation) {
    const T = window.THREE;
    const matRec = State.getMaterial(obj.materialId);

    if (faceOrientation) {
      // Front = Blue, Back = Red
      return [
        new T.MeshBasicMaterial({ color: 0x2959b8, side: T.FrontSide }),
        new T.MeshBasicMaterial({ color: 0xb82929, side: T.BackSide })
      ];
    }

    if (shadingMode === 'wireframe') {
      return new T.MeshBasicMaterial({
        color: 0xd0d0d0,
        wireframe: true,
        transparent: xray,
        opacity: xray ? xrayAlpha : 1.0
      });
    }

    if (shadingMode === 'solid') {
      return new T.MeshStandardMaterial({
        color: new T.Color(obj.displayColor || '#b8b8b8'),
        roughness: 0.58,
        metalness: 0.08,
        transparent: xray,
        opacity: xray ? xrayAlpha : 1.0,
        flatShading: !obj.shadeSmooth,
        side: T.DoubleSide
      });
    }

    // Material Preview or Rendered (Principled BSDF mapping)
    const mapTex = loadTextureFromAsset(matRec.mapAssetId);
    const normTex = loadTextureFromAsset(matRec.normalAssetId);
    const physMat = new T.MeshPhysicalMaterial({
      color: new T.Color(matRec.baseColor || '#cccccc'),
      metalness: matRec.metallic,
      roughness: matRec.roughness,
      ior: matRec.ior || 1.45,
      transmission: matRec.transmission || 0,
      clearcoat: matRec.coatWeight || 0,
      clearcoatRoughness: matRec.coatRoughness || 0.03,
      sheen: matRec.sheenWeight || 0,
      emissive: new T.Color(matRec.emissionColor || '#000000'),
      emissiveIntensity: matRec.emissionStrength || 0,
      map: mapTex || null,
      normalMap: normTex || null,
      wireframe: Boolean(matRec.wireframe),
      transparent: xray || matRec.alpha < 1.0,
      opacity: xray ? Math.min(xrayAlpha, matRec.alpha) : matRec.alpha,
      flatShading: !obj.shadeSmooth,
      side: matRec.doubleSided ? T.DoubleSide : T.FrontSide
    });
    return physMat;
  }

  function applyColorManagement() {
    if (!renderer || typeof window.THREE === 'undefined') return;
    const T = window.THREE;
    const r = State.get().render;
    const vt = r.viewTransform;
    if (vt === 'AgX' || vt === 'Filmic') {
      renderer.toneMapping = T.ACESFilmicToneMapping;
    } else if (vt === 'Khronos PBR Neutral') {
      renderer.toneMapping = T.ReinhardToneMapping;
    } else {
      renderer.toneMapping = T.NoToneMapping;
    }
    renderer.toneMappingExposure = Math.pow(2, r.exposure || 0);
  }

  const Shading = {
    init(sc, rnd, hRoot) {
      scene = sc;
      renderer = rnd;
      helperRoot = hRoot;
      buildHelpers();
      Events.on('material:changed', () => Shading.applySceneShading());
      Events.on('world:changed', () => Shading.applySceneShading());
      Events.on('render:changed', () => Shading.applySceneShading());
      Shading.applySceneShading();
    },

    invalidateTextures() {
      textureCache.clear();
      materialCache.clear();
    },

    applySceneShading() {
      if (!scene || !E3D.Viewport3D) return;
      const T = window.THREE;
      const s = State.get();
      const vp = s.viewport;

      // World background
      if (vp.shading === 'rendered' || vp.shading === 'material') {
        scene.background = new T.Color(s.world.bgColor || '#2c2c2c');
      } else {
        scene.background = new T.Color('#272727');
      }

      if (gridHelper) gridHelper.visible = vp.overlays && vp.showGrid;
      if (axesGroup) axesGroup.visible = vp.overlays && vp.showAxes;
      if (studioLights) {
        studioLights.visible = vp.shading === 'solid' || vp.shading === 'material';
      }

      applyColorManagement();

      const objMap = E3D.Viewport3D.getObjectMap();
      for (const [id, threeObj] of objMap.entries()) {
        const obj = s.objects[id];
        if (!obj) continue;

        if (obj.type === 'mesh') {
          threeObj.traverse((child) => {
            if (child.isMesh && !child.userData.isOverlay) {
              const newMat = createThreeMaterial(obj, vp.shading, vp.xray, vp.xrayAlpha, vp.faceOrientation);
              if (Array.isArray(newMat)) {
                child.material = newMat[0];
              } else {
                child.material = newMat;
              }
              child.castShadow = vp.shading === 'rendered';
              child.receiveShadow = vp.shading === 'rendered';
            }
            if (child.userData.isWireOverlay) {
              child.visible = vp.overlays && (vp.showWireframe || s.mode === 'edit');
            }
          });
        } else if (obj.type === 'light') {
          const light = threeObj.getObjectByProperty('isLight', true);
          if (light) {
            light.visible = vp.shading === 'rendered' || vp.shading === 'material';
          }
        }
      }
      Shading.updateSelectionVisuals();
    },

    updateSelectionVisuals() {
      if (!E3D.Viewport3D) return;
      const s = State.get();
      const objMap = E3D.Viewport3D.getObjectMap();
      for (const [id, threeObj] of objMap.entries()) {
        const isActive = id === s.activeId;
        const isSelected = s.selectedIds.includes(id);
        threeObj.traverse((child) => {
          if (child.userData.isOutlineBox) {
            child.visible = s.viewport.overlays && isSelected;
            if (child.material) {
              child.material.color.setHex(isActive ? 0xffb833 : 0xe87d0d);
            }
          }
          if (child.userData.isOriginDot) {
            child.visible = s.viewport.overlays && s.viewport.showOrigins && isSelected;
          }
        });
      }
    }
  };

  E3D.Shading = Shading;
})(window.Editor3D);