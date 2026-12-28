// editor-3d/js/engine/shading.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils } = E3D;

  let scene = null;
  let renderer = null;
  let helperRoot = null;
  let gridHelper = null;
  let axesGroup = null;
  let studioLights = null;
  let studioHemi = null;
  let renderedAmbient = null;
  let axesTempHidden = false;

  const textureCache = new Map();

  function kelvinToRGB(kelvin) {
    const temp = Utils.clamp(kelvin || 5500, 1000, 12000) / 100;
    let r, g, b;
    if (temp <= 66) {
      r = 255;
      g = 99.4708025861 * Math.log(temp) - 161.1195681661;
      b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
    } else {
      r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
      g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
      b = 255;
    }
    return [
      Utils.clamp(r / 255, 0, 1),
      Utils.clamp(g / 255, 0, 1),
      Utils.clamp(b / 255, 0, 1)
    ];
  }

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

    gridHelper = new T.GridHelper(100, 50, 0x4a4a4a, 0x303030);
    gridHelper.rotation.x = Math.PI / 2;
    gridHelper.raycast = () => {};
    helperRoot.add(gridHelper);

    axesGroup = new T.Group();
    const makeLine = (p1, p2, col) => {
      const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(...p1), new T.Vector3(...p2)]);
      const line = new T.Line(geo, new T.LineBasicMaterial({ color: col }));
      line.raycast = () => {};
      return line;
    };
    axesGroup.add(
      makeLine([-50, 0, 0.002], [50, 0, 0.002], 0xd94c4c),
      makeLine([0, -50, 0.002], [0, 50, 0.002], 0x5ca642),
      makeLine([0, 0, -50], [0, 0, 50], 0x4180d6)
    );
    helperRoot.add(axesGroup);

    studioLights = new T.Group();
    const ambient = new T.AmbientLight(0xffffff, 0.35);
    studioHemi = new T.HemisphereLight(0xf4f7ff, 0x62666e, 1.0);
    const key = new T.DirectionalLight(0xffffff, 0.82);
    key.position.set(6, -5, 8);
    const fill = new T.DirectionalLight(0xdbe4f0, 0.48);
    fill.position.set(-6, -4, 3);
    const rim = new T.DirectionalLight(0x9ec0f5, 0.32);
    rim.position.set(-4, 7, 5);
    studioLights.add(ambient, studioHemi, key, fill, rim);
    scene.add(studioLights);

    renderedAmbient = new T.HemisphereLight(0xf0f4ff, 0x4b4e54, 0.52);
    scene.add(renderedAmbient);
  }

  function createThreeMaterial(obj, shadingMode, xray, xrayAlpha, faceOrientation) {
    const T = window.THREE;
    const matRec = State.getMaterial(obj.materialId);

    if (faceOrientation) {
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
        roughness: 0.65,
        metalness: 0.05,
        transparent: xray,
        opacity: xray ? xrayAlpha : 1.0,
        flatShading: !obj.shadeSmooth,
        side: T.DoubleSide
      });
    }

    const mapTex = loadTextureFromAsset(matRec.mapAssetId);
    const normTex = loadTextureFromAsset(matRec.normalAssetId);
    const isThinWall = Boolean(matRec.thinWall);
    const effectiveAlpha = isThinWall ? Math.min(matRec.alpha, 0.85) : matRec.alpha;
    return new T.MeshPhysicalMaterial({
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
      transparent: xray || effectiveAlpha < 1.0,
      opacity: xray ? Math.min(xrayAlpha, effectiveAlpha) : effectiveAlpha,
      flatShading: !obj.shadeSmooth,
      side: (matRec.doubleSided || isThinWall) ? T.DoubleSide : T.FrontSide
    });
  }

  function applyColorManagement() {
    if (!renderer || typeof window.THREE === 'undefined') return;
    const T = window.THREE;
    const r = State.get().render;
    const vt = r.viewTransform;
    if (vt === 'AgX' || vt === 'Filmic' || vt === 'ACES 2.0' || vt === 'ACES 1.3') {
      renderer.toneMapping = T.ACESFilmicToneMapping;
    } else if (vt === 'Khronos PBR Neutral') {
      renderer.toneMapping = T.ReinhardToneMapping;
    } else {
      renderer.toneMapping = T.NoToneMapping;
    }
    const wsBoost = r.workingSpace === 'ACEScg' ? 1.08 : 1.0;
    renderer.toneMappingExposure = Math.pow(2, r.exposure || 0) * wsBoost;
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
    },

    setAxesTempHidden(hidden) {
      axesTempHidden = Boolean(hidden);
      if (axesGroup) {
        const vp = State.get().viewport;
        axesGroup.visible = !axesTempHidden && vp.overlays && vp.showAxes;
      }
    },

    applySceneShading() {
      if (!scene || !E3D.Viewport3D) return;
      const T = window.THREE;
      const s = State.get();
      const vp = s.viewport;

      const rawHex = (s.world && s.world.bgColor) || '#2c2c2c';
      const str = Utils.clamp(s.world && s.world.bgStrength !== undefined ? s.world.bgStrength : 1.0, 0, 10);
      const worldCol = new T.Color(rawHex);
      const isDefaultWorld = rawHex.toLowerCase() === '#2c2c2c' && Math.abs(str - 1.0) < 0.001;

      if (isDefaultWorld) {
        scene.background = new T.Color('#272727');
      } else {
        scene.background = worldCol.clone().multiplyScalar(Math.min(str, 2.5));
      }

      if (studioHemi) {
        studioHemi.color.copy(isDefaultWorld ? new T.Color(0xf4f7ff) : worldCol.clone().lerp(new T.Color(0xffffff), 0.55));
        studioHemi.intensity = isDefaultWorld ? 1.0 : Utils.clamp(str, 0.25, 3.0);
      }
      if (renderedAmbient) {
        renderedAmbient.color.copy(isDefaultWorld ? new T.Color(0xf0f4ff) : worldCol);
        renderedAmbient.intensity = 0.52 * Utils.clamp(str, 0.05, 3.0);
      }

      if (gridHelper) gridHelper.visible = vp.overlays && vp.showGrid;
      if (axesGroup) axesGroup.visible = !axesTempHidden && vp.overlays && vp.showAxes;
      if (studioLights) studioLights.visible = vp.shading === 'solid' || vp.shading === 'material';
      if (renderedAmbient) renderedAmbient.visible = vp.shading === 'rendered';

      applyColorManagement();

      const objMap = E3D.Viewport3D.getObjectMap();
      for (const [id, threeObj] of objMap.entries()) {
        const obj = s.objects[id];
        if (!obj) continue;

        if (obj.type === 'mesh') {
          threeObj.traverse((child) => {
            if (child.isMesh && !child.userData.isOverlay) {
              const newMat = createThreeMaterial(obj, vp.shading, vp.xray, vp.xrayAlpha, vp.faceOrientation);
              child.material = Array.isArray(newMat) ? newMat[0] : newMat;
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
            const d = obj.data || {};
            light.visible = vp.shading === 'rendered' || vp.shading === 'material';
            if (d.useTemp) {
              const [tr, tg, tb] = kelvinToRGB(d.temperature || 5500);
              light.color.setRGB(tr, tg, tb);
            } else {
              light.color.set(d.color || '#ffffff');
            }
            light.intensity = ((d.power || 1000) / 380) * Math.pow(2, d.exposure || 0);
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