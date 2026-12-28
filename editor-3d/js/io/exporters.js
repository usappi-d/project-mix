// editor-3d/js/io/exporters.js
(function (E3D) {
  'use strict';

  const { Events, State, Utils, I18n } = E3D;

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function importMeshGeometry(name, geo) {
    const pos = geo.attributes.position;
    if (!pos) return null;
    const vertices = [];
    for (let i = 0; i < pos.count; i += 1) {
      vertices.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
    }
    const faces = [];
    if (geo.index) {
      const idx = geo.index;
      for (let i = 0; i < idx.count; i += 3) {
        faces.push([idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]);
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        faces.push([i, i + 1, i + 2]);
      }
    }
    const s = State.get();
    const obj = State.createObjectRecord({
      name: State.uniqueName(name || 'ImportedMesh'),
      type: 'mesh',
      data: { meshData: { vertices, faces, uvs: [], selectedVerts: [], selectedEdges: [], selectedFaces: [] } }
    });
    s.objects[obj.id] = obj;
    s.objectOrder.push(obj.id);
    State.setSelection([obj.id], obj.id);
    return obj;
  }

  function buildExportGroup() {
    const T = window.THREE;
    const grp = new T.Group();
    const objMap = E3D.Viewport3D ? E3D.Viewport3D.getObjectMap() : new Map();
    const s = State.get();
    for (const id of s.objectOrder) {
      const rec = s.objects[id];
      const threeObj = objMap.get(id);
      if (!rec || !rec.visible || !threeObj) continue;
      if (rec.type === 'mesh') {
        const mesh = threeObj.isMesh ? threeObj : threeObj.getObjectByProperty('isMesh', true);
        if (mesh) {
          const clone = mesh.clone();
          clone.position.set(rec.location[0], rec.location[1], rec.location[2]);
          clone.rotation.set(
            Utils.degToRad(rec.rotation[0]),
            Utils.degToRad(rec.rotation[1]),
            Utils.degToRad(rec.rotation[2])
          );
          clone.scale.set(rec.scale[0], rec.scale[1], rec.scale[2]);
          grp.add(clone);
        }
      }
    }
    return grp;
  }

  const Exporters = {
    exportFormat(fmt) {
      if (typeof window.THREE === 'undefined') {
        alert('Three.js is required for 3D export.');
        return;
      }
      const T = window.THREE;
      const grp = buildExportGroup();
      const baseName = (State.get().projectName || 'scene').replace(/\.pm3d$/i, '');

      if (fmt === 'gltf' || fmt === 'glb') {
        if (!T.GLTFExporter) { alert('GLTFExporter unavailable.'); return; }
        const exporter = new T.GLTFExporter();
        const binary = fmt === 'glb';
        exporter.parse(grp, (result) => {
          if (result instanceof ArrayBuffer) {
            triggerDownload(new Blob([result], { type: 'model/gltf-binary' }), `${baseName}.glb`);
          } else {
            triggerDownload(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }), `${baseName}.gltf`);
          }
        }, (err) => console.error(err), { binary });
      } else if (fmt === 'obj') {
        if (!T.OBJExporter) { alert('OBJExporter unavailable.'); return; }
        const text = new T.OBJExporter().parse(grp);
        triggerDownload(new Blob([text], { type: 'text/plain' }), `${baseName}.obj`);
      } else if (fmt === 'stl') {
        if (!T.STLExporter) { alert('STLExporter unavailable.'); return; }
        const text = new T.STLExporter().parse(grp);
        triggerDownload(new Blob([text], { type: 'text/plain' }), `${baseName}.stl`);
      } else if (fmt === 'ply') {
        if (!T.PLYExporter) { alert('PLYExporter unavailable.'); return; }
        new T.PLYExporter().parse(grp, (text) => {
          triggerDownload(new Blob([text], { type: 'text/plain' }), `${baseName}.ply`);
        });
      }
    },

    importFile(file) {
      if (!file || typeof window.THREE === 'undefined') return;
      const T = window.THREE;
      const ext = file.name.split('.').pop().toLowerCase();
      const base = file.name.replace(/\.[^.]+$/, '');

      if (ext === 'pm3d' || ext === 'json') {
        if (E3D.Persistence) E3D.Persistence.loadProjectFile(file);
        return;
      }

      const reader = new FileReader();
      if (ext === 'glb' || ext === 'gltf') {
        reader.onload = () => {
          if (!T.GLTFLoader) return;
          new T.GLTFLoader().parse(reader.result, '', (gltf) => {
            State.pushUndo(`Import ${file.name}`);
            gltf.scene.traverse((child) => {
              if (child.isMesh && child.geometry) importMeshGeometry(child.name || base, child.geometry);
            });
            Events.emit('scene:changed');
          });
        };
        if (ext === 'glb') reader.readAsArrayBuffer(file);
        else reader.readAsText(file);
      } else if (ext === 'obj') {
        reader.onload = () => {
          if (!T.OBJLoader) return;
          const group = new T.OBJLoader().parse(String(reader.result));
          State.pushUndo(`Import ${file.name}`);
          group.traverse((child) => {
            if (child.isMesh && child.geometry) importMeshGeometry(child.name || base, child.geometry);
          });
          Events.emit('scene:changed');
        };
        reader.readAsText(file);
      } else if (ext === 'stl') {
        reader.onload = () => {
          if (!T.STLLoader) return;
          const geo = new T.STLLoader().parse(reader.result);
          State.pushUndo(`Import ${file.name}`);
          importMeshGeometry(base, geo);
          Events.emit('scene:changed');
        };
        reader.readAsArrayBuffer(file);
      } else if (ext === 'ply') {
        reader.onload = () => {
          if (!T.PLYLoader) return;
          const geo = new T.PLYLoader().parse(reader.result);
          State.pushUndo(`Import ${file.name}`);
          importMeshGeometry(base, geo);
          Events.emit('scene:changed');
        };
        reader.readAsArrayBuffer(file);
      }
    },

    openImportDialog() {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.glb,.gltf,.obj,.stl,.ply,.pm3d';
      inp.onchange = () => {
        if (inp.files && inp.files[0]) Exporters.importFile(inp.files[0]);
      };
      inp.click();
    },

    renderStillImage() {
      if (!E3D.Viewport3D || !E3D.UI) return;
      const dataUrl = E3D.Viewport3D.captureImageDataUrl();
      const isJa = I18n.getLang() === 'ja';
      const s = State.get();
      const body = `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div class="e3d-label-muted">Engine: ${s.render.engine.toUpperCase()} | Transform: ${s.render.viewTransform} | ${s.render.resolutionX}x${s.render.resolutionY}</div>
          <div style="background:#141414;border:1px solid var(--e3d-border);display:flex;justify-content:center;padding:4px;">
            <img src="${dataUrl}" alt="Render Result" style="max-width:100%;max-height:340px;object-fit:contain;">
          </div>
        </div>`;
      E3D.UI.openModal(
        isJa ? 'レンダリング結果 (Render Result)' : 'Render Result',
        body,
        [
          {
            label: isJa ? 'Assetsへ登録' : 'Send to projectAssets',
            primary: true,
            action: () => {
              if (E3D.Persistence) {
                E3D.Persistence.registerImageAsset(`Render_${Date.now()}.png`, dataUrl, { kind: 'render' });
              }
              E3D.UI.closeModal();
            }
          },
          {
            label: isJa ? 'PNG保存' : 'Save PNG',
            action: () => {
              const a = document.createElement('a');
              a.href = dataUrl;
              a.download = `render_${Date.now()}.png`;
              a.click();
            }
          },
          { label: I18n.t('common.close'), action: () => E3D.UI.closeModal() }
        ]
      );
    }
  };

  E3D.Exporters = Exporters;
})(window.Editor3D);