// =============================================================================
// car-model.js — Sculpted Team-Specific Procedural 3D F1 Cars, Crisp Decals,
//                Exact Tire UVs, LOD, Ghost & Showroom
// =============================================================================

import { CONSTANTS } from './config.js';
import { createDriverModel } from './driver-model.js';

const THREE = window.THREE;

export const CarModel = (() => {
  let shared = null;
  const teamPaintMatCache = new Map();

  function buildCarbonTextures() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#12161e';
    ctx.fillRect(0, 0, 64, 64);

    const bc = document.createElement('canvas');
    bc.width = 64; bc.height = 64;
    const bctx = bc.getContext('2d');
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 64, 64);

    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        const even = ((x + y) / 8) % 2 === 0;
        ctx.fillStyle = even ? '#1e2430' : '#0b0e14';
        ctx.fillRect(x, y, 4, 4); ctx.fillRect(x + 4, y + 4, 4, 4);
        bctx.fillStyle = even ? '#c8c8c8' : '#383838';
        bctx.fillRect(x, y, 4, 4); bctx.fillRect(x + 4, y + 4, 4, 4);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8); tex.encoding = THREE.sRGBEncoding;

    const bump = new THREE.CanvasTexture(bc);
    bump.wrapS = THREE.RepeatWrapping; bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(8, 8);
    return { tex, bump };
  }

  // Clean painted body texture (NO text/numbers so curved UVs never smear letters)
  function getTeamPaintMaterial(teamCfg) {
    if (teamPaintMatCache.has(teamCfg.id)) return teamPaintMatCache.get(teamCfg.id);

    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const pat = (teamCfg.modelSpec && teamCfg.modelSpec.liveryPattern) || 'stripe';
    const base = teamCfg.color;
    const acc = teamCfg.accent;

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);

    if (pat === 'gradient') {
      const gr = ctx.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, base);
      gr.addColorStop(0.62, base);
      gr.addColorStop(1, acc);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 256, 256);
    } else if (pat === 'split') {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 256, 156);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 156, 256, 100);
      ctx.fillStyle = acc;
      ctx.fillRect(0, 148, 256, 12);
    } else if (pat === 'chevron') {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = acc;
      ctx.fillRect(0, 102, 256, 18);
      ctx.fillStyle = '#0c1220';
      ctx.fillRect(0, 214, 256, 42);
    } else if (pat === 'blocks') {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = acc;
      ctx.fillRect(0, 44, 256, 22);
      ctx.fillStyle = '#0b0f17';
      ctx.fillRect(0, 204, 256, 52);
    } else {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = acc;
      ctx.fillRect(0, 114, 256, 16);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 212, 256, 44);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex, roughness: 0.22, metalness: 0.42,
      clearcoat: 0.94, clearcoatRoughness: 0.10, envMapIntensity: 1.35
    });
    teamPaintMatCache.set(teamCfg.id, mat);
    return mat;
  }

  function makeNoseNumberMat(teamCfg, carNum) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    ctx.beginPath();
    ctx.arc(64, 64, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = teamCfg.accent;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(carNum), 64, 67);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return new THREE.MeshBasicMaterial({
      map: tex, transparent: true,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
  }

  function makeSideDecalMat(teamCfg, carNum) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 96);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('#' + carNum, 10, 50);

    ctx.fillStyle = teamCfg.accent === '#14171d' ? '#ffffff' : teamCfg.accent;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText((teamCfg.shortName || 'GP') + ' · ' + (teamCfg.sponsorText || teamCfg.name).split(' ')[0].toUpperCase(), 246, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return new THREE.MeshBasicMaterial({
      map: tex, transparent: true,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
  }

  function makeRearWingDecalMat(teamCfg) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = teamCfg.accent === '#14171d' ? '#ffffff' : '#f8fafc';
    ctx.font = '900 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((teamCfg.sponsorText || teamCfg.name).toUpperCase(), 128, 33);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return new THREE.MeshBasicMaterial({
      map: tex, transparent: true,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
  }

  // Wheel texture aligned accurately to 11-point LatheGeometry UV bands:
  // v = 0.0..0.20 (y=205..256) & v = 0.80..1.00 (y=0..51) -> Sidewalls
  // v = 0.20..0.30 (y=179..205) & v = 0.70..0.80 (y=51..77) -> Shoulders (plain dark rubber)
  // v = 0.30..0.70 (y=77..179) -> Contact patch tread (slick or grooved rain)
  function makeWheelTex(compoundName, colorHex, isGrooved = false) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#15181f';
    ctx.fillRect(0, 0, 512, 256);

    // Sidewall compound ring & lettering
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 22, 512, 12);
    ctx.fillRect(0, 222, 512, 12);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('APEX ZERO · ' + compoundName, 128, 17);
    ctx.fillText('APEX ZERO · ' + compoundName, 384, 17);
    ctx.fillText('APEX ZERO · ' + compoundName, 128, 248);
    ctx.fillText('APEX ZERO · ' + compoundName, 384, 248);

    // Tread zone ONLY (y = 77..179)
    ctx.fillStyle = '#1b1f27';
    ctx.fillRect(0, 77, 512, 102);
    if (isGrooved) {
      ctx.strokeStyle = '#07090d';
      ctx.lineWidth = 5;
      for (let x = 0; x < 512; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 79);
        ctx.lineTo(x + 18, 128);
        ctx.lineTo(x, 177);
        ctx.stroke();
      }
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 124, 512, 8);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(0, 96, 512, 64);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function initShared() {
    if (shared) return shared;
    const carb = buildCarbonTextures();

    // 11-vertex Lathe profile so UV bands (0.2/0.1/0.4/0.1/0.2) map cleanly to sidewalls, shoulders, and tread
    const makeTireGeo = (radius, width) => {
      const hw = width * 0.5, rIn = 0.215, rMid = (rIn + radius * 0.90) * 0.5, rOut = radius;
      const pts = [
        new THREE.Vector2(rIn, -hw * 0.82),         // 0: v=0.0 (inner bead)
        new THREE.Vector2(rMid, -hw * 0.94),        // 1: v=0.1 (mid sidewall)
        new THREE.Vector2(rOut * 0.92, -hw * 0.98), // 2: v=0.2 (outer sidewall)
        new THREE.Vector2(rOut * 0.985, -hw * 0.86),// 3: v=0.3 (shoulder edge)
        new THREE.Vector2(rOut, -hw * 0.52),        // 4: v=0.4 (tread)
        new THREE.Vector2(rOut, 0),                 // 5: v=0.5 (tread center)
        new THREE.Vector2(rOut, hw * 0.52),         // 6: v=0.6 (tread)
        new THREE.Vector2(rOut * 0.985, hw * 0.86), // 7: v=0.7 (shoulder edge)
        new THREE.Vector2(rOut * 0.92, hw * 0.98),  // 8: v=0.8 (outer sidewall)
        new THREE.Vector2(rMid, hw * 0.94),         // 9: v=0.9 (mid sidewall)
        new THREE.Vector2(rIn, hw * 0.82)           // 10: v=1.0 (inner bead)
      ];
      const g = new THREE.LatheGeometry(pts, 32);
      g.rotateX(Math.PI * 0.5);
      return g;
    };

    const haloL = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.14, 0.71, -0.26),
        new THREE.Vector3(0.52, 0.92, -0.22),
        new THREE.Vector3(0.90, 0.95, 0)
      ]), 20, 0.017, 10, false
    );
    const haloR = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.14, 0.71, 0.26),
        new THREE.Vector3(0.52, 0.92, 0.22),
        new THREE.Vector3(0.90, 0.95, 0)
      ]), 20, 0.017, 10, false
    );
    const haloPylon = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.90, 0.95, 0),
        new THREE.Vector3(1.00, 0.77, 0),
        new THREE.Vector3(1.07, 0.55, 0)
      ]), 12, 0.015, 10, false
    );

    // Sculpted Rear Wing Endplate shape (swept ground-effect aero profile)
    const rwEndShape = new THREE.Shape();
    rwEndShape.moveTo(-0.24, -0.22);
    rwEndShape.lineTo(0.20, -0.18);
    rwEndShape.quadraticCurveTo(0.26, 0.05, 0.22, 0.22);
    rwEndShape.lineTo(-0.22, 0.24);
    rwEndShape.quadraticCurveTo(-0.26, 0.02, -0.24, -0.22);
    const rwEndGeo = new THREE.ExtrudeGeometry(rwEndShape, { depth: 0.032, bevelEnabled: false });
    rwEndGeo.translate(0, 0, -0.016);

    // Sculpted Front Wing Endplate shape
    const fwEndShape = new THREE.Shape();
    fwEndShape.moveTo(-0.26, -0.13);
    fwEndShape.lineTo(0.28, -0.13);
    fwEndShape.quadraticCurveTo(0.22, 0.14, -0.16, 0.16);
    fwEndShape.lineTo(-0.28, 0.08);
    fwEndShape.closePath();
    const fwEndGeo = new THREE.ExtrudeGeometry(fwEndShape, { depth: 0.028, bevelEnabled: false });
    fwEndGeo.translate(0, 0, -0.014);

    // Sculpted Wheel Brow Deflector over front inner tires
    const browGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.09, 12, 1, true, -0.6, 1.35);
    browGeo.rotateX(Math.PI * 0.5);

    const carbonMat = new THREE.MeshPhysicalMaterial({
      map: carb.tex, bumpMap: carb.bump, bumpScale: 0.008,
      roughness: 0.36, metalness: 0.25, clearcoat: 0.65, clearcoatRoughness: 0.22, envMapIntensity: 1.1
    });
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0x7a8391, metalness: 0.80, roughness: 0.24, envMapIntensity: 1.25
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.32, metalness: 0.82, envMapIntensity: 1.2 });
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.38, metalness: 0.55, envMapIntensity: 1.1 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x171b24, roughness: 0.92, metalness: 0.05 });

    shared = {
      carbonMat, haloMat, rimMat, coverMat, gloveMat, padMat,
      tireFGeo: makeTireGeo(CONSTANTS.WHEEL_RADIUS_F, 0.30),
      tireRGeo: makeTireGeo(CONSTANTS.WHEEL_RADIUS, 0.41),
      rimFGeo: new THREE.CylinderGeometry(0.215, 0.215, 0.24, 24),
      rimRGeo: new THREE.CylinderGeometry(0.215, 0.215, 0.32, 24),
      coverFGeo: new THREE.CylinderGeometry(0.195, 0.195, 0.25, 22),
      coverRGeo: new THREE.CylinderGeometry(0.195, 0.195, 0.33, 22),
      spokeGeo: new THREE.BoxGeometry(0.36, 0.022, 0.26),
      discGeo: new THREE.CylinderGeometry(0.16, 0.16, 0.045, 18),
      wishboneRodGeo: new THREE.CylinderGeometry(0.013, 0.013, 0.64, 8),
      pushrodGeo: new THREE.CylinderGeometry(0.011, 0.011, 0.70, 8),
      haloL, haloR, haloPylon, rwEndGeo, fwEndGeo, browGeo,
      tireMats: {
        SOFT:   new THREE.MeshStandardMaterial({ map: makeWheelTex('SOFT', '#e10600'), roughness: 0.72 }),
        MEDIUM: new THREE.MeshStandardMaterial({ map: makeWheelTex('MEDIUM', '#f5c518'), roughness: 0.72 }),
        HARD:   new THREE.MeshStandardMaterial({ map: makeWheelTex('HARD', '#f1f5f9'), roughness: 0.72 }),
        INTER:  new THREE.MeshStandardMaterial({ map: makeWheelTex('INTER', '#22c55e', true), roughness: 0.65 }),
        WET:    new THREE.MeshStandardMaterial({ map: makeWheelTex('WET', '#0ea5e9', true), roughness: 0.62 })
      }
    };
    shared.rimFGeo.rotateX(Math.PI * 0.5);
    shared.rimRGeo.rotateX(Math.PI * 0.5);
    shared.coverFGeo.rotateX(Math.PI * 0.5);
    shared.coverRGeo.rotateX(Math.PI * 0.5);
    shared.discGeo.rotateX(Math.PI * 0.5);
    shared.wishboneRodGeo.rotateX(Math.PI * 0.5);
    shared.pushrodGeo.rotateX(Math.PI * 0.5);
    return shared;
  }

  function createCar(teamCfg, driverCfg, isPlayer, shadows) {
    const s = initShared();
    const spec = teamCfg.modelSpec || {};
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    const detailGroup = new THREE.Group(); // Toggled off at distance > 55m for 20-car 60 FPS LOD
    chassis.add(detailGroup);
    root.add(chassis);

    const paintMat = getTeamPaintMaterial(teamCfg);
    const accentMat = new THREE.MeshPhysicalMaterial({
      color: teamCfg.accent, roughness: 0.26, metalness: 0.42,
      clearcoat: 0.88, clearcoatRoughness: 0.14, envMapIntensity: 1.25
    });
    const suitMat = new THREE.MeshStandardMaterial({ color: teamCfg.color, roughness: 0.78, metalness: 0.08 });

    // 1. Sculpted Venturi Floor + Floor-Edge Wing + Side Fences + Diffuser
    const floor = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.04, 1.92), s.carbonMat);
    floor.position.set(-0.20, 0.082, 0);
    const floorFront = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 1.38), s.carbonMat);
    floorFront.position.set(1.05, 0.082, 0);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 1.18), s.carbonMat);
    diffuser.position.set(-2.32, 0.145, 0); diffuser.rotation.z = -0.24;
    chassis.add(floor, floorFront, diffuser);

    for (const side of [-1, 1]) {
      const edgeWing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.028, 0.10), accentMat);
      edgeWing.position.set(-0.62, 0.105, side * 0.96);
      const barge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.04), s.carbonMat);
      barge.position.set(0.62, 0.20, side * 0.73);
      barge.rotation.y = side * 0.24;
      detailGroup.add(edgeWing, barge);
    }

    // 2. Contoured Monocoque Survival Cell & Headrest
    for (const side of [-1, 1]) {
      const rimSide = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 1.18, 12), paintMat);
      rimSide.rotation.z = Math.PI * 0.5;
      rimSide.scale.set(0.85, 1.0, 0.62);
      rimSide.position.set(0.42, 0.45, side * 0.27);
      const carbonLip = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.028, 0.06), s.carbonMat);
      carbonLip.position.set(0.44, 0.57, side * 0.26);
      const padSide = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.045), s.padMat);
      padSide.position.set(0.18, 0.74, side * 0.215);
      chassis.add(rimSide, carbonLip, padSide);
    }
    const cockpitBelly = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 1.32, 14), paintMat);
    cockpitBelly.rotation.z = Math.PI * 0.5;
    cockpitBelly.scale.set(0.55, 1.0, 1.04);
    cockpitBelly.position.set(0.36, 0.26, 0);
    chassis.add(cockpitBelly);

    // 3. Sculpted Team-Specific Nose (short / long / thumb) + Upright Number Decal
    const noseLen = spec.noseStyle === 'short' ? 1.18 : 1.38;
    const noseMain = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.24, noseLen, 20), paintMat);
    noseMain.rotation.z = -Math.PI * 0.5 + 0.15;
    noseMain.scale.set(0.60, 1.0, 1.04);
    noseMain.position.set(1.48, 0.43, 0);

    const tipLen = spec.noseStyle === 'short' ? 0.68 : 0.84;
    const noseTip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.105, tipLen, 20), paintMat);
    noseTip.rotation.z = -Math.PI * 0.5 + 0.14;
    noseTip.scale.set(0.56, 1.0, 1.06);
    noseTip.position.set(spec.noseStyle === 'short' ? 2.34 : 2.51, 0.265, 0);

    const noseCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), paintMat);
    noseCap.scale.set(spec.noseStyle === 'thumb' ? 2.2 : 1.6, 0.62, spec.noseStyle === 'thumb' ? 0.74 : 1.02);
    noseCap.position.set(spec.noseStyle === 'short' ? 2.68 : 2.91, 0.21, 0);
    chassis.add(noseMain, noseTip, noseCap);

    // Crisp Upright Nose Racing Number Decal
    const noseBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), makeNoseNumberMat(teamCfg, driverCfg.number));
    noseBadge.rotation.order = 'YXZ';
    noseBadge.rotation.y = -Math.PI * 0.5;
    noseBadge.rotation.x = -Math.PI * 0.5 + 0.15;
    noseBadge.position.set(1.52, 0.56, 0);
    detailGroup.add(noseBadge);

    // 4. Sculpted Team-Specific Front Wing (swept / spoon / highDf) + Curved Endplates
    const fwSpan = spec.wingStyle === 'highDf' ? 2.02 : 1.96;
    const fwMain = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.028, fwSpan), s.carbonMat);
    fwMain.position.set(2.66, 0.13, 0);
    chassis.add(fwMain);

    const fwFlap1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.024, fwSpan - 0.04), paintMat);
    fwFlap1.position.set(2.50, 0.185, 0);
    fwFlap1.rotation.z = spec.wingStyle === 'highDf' ? 0.26 : 0.17;
    const fwFlap2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, fwSpan - 0.08), accentMat);
    fwFlap2.position.set(2.38, 0.245, 0);
    fwFlap2.rotation.z = spec.wingStyle === 'highDf' ? 0.35 : 0.26;
    const fwEndL = new THREE.Mesh(s.fwEndGeo, paintMat);
    fwEndL.position.set(2.57, 0.23, -fwSpan * 0.5);
    if (spec.wingStyle === 'swept') fwEndL.rotation.y = 0.09;
    const fwEndR = new THREE.Mesh(s.fwEndGeo, paintMat);
    fwEndR.position.set(2.57, 0.23, fwSpan * 0.5);
    if (spec.wingStyle === 'swept') fwEndR.rotation.y = -0.09;
    detailGroup.add(fwFlap1, fwFlap2, fwEndL, fwEndR);

    // 5. Contoured Ground-Effect Sidepods (undercut / wide / downwash) + Mirrors
    for (const side of [-1, 1]) {
      const spScaleZ = spec.sidepodStyle === 'wide' ? 1.32 : (spec.sidepodStyle === 'undercut' ? 1.04 : 1.18);
      const spPosZ = spec.sidepodStyle === 'wide' ? 0.58 : (spec.sidepodStyle === 'undercut' ? 0.50 : 0.54);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 1.96, 18), paintMat);
      sp.rotation.z = Math.PI * 0.5 + (spec.sidepodStyle === 'downwash' ? 0.10 : 0.03);
      sp.scale.set(0.62, 1.0, spScaleZ);
      sp.position.set(-0.68, spec.sidepodStyle === 'undercut' ? 0.39 : 0.35, side * spPosZ);
      const inlet = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.19, 0.38), s.carbonMat);
      inlet.position.set(0.28, 0.42, side * spPosZ);
      const inletLip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.42), accentMat);
      inletLip.position.set(0.30, 0.515, side * spPosZ);
      chassis.add(sp, inlet);
      detailGroup.add(inletLip);

      // External aerodynamic mirror housing (for T-cam/Chase/TV views)
      if (!isPlayer) {
        const extMir = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.16), paintMat);
        extMir.position.set(0.72, 0.72, side * 0.48);
        detailGroup.add(extMir);
      }
    }

    // 6. Tapered Coke-Bottle Engine Cover, Airbox, T-Cam & Crisp Sharkfin Decals
    const engCover = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.32, 2.08, 18), paintMat);
    engCover.rotation.z = Math.PI * 0.5 + 0.09;
    engCover.scale.set(1.04, 1.0, spec.engineCover === 'slim' ? 0.54 : 0.68);
    engCover.position.set(-1.04, 0.55, 0);

    const airW = spec.airbox === 'wide' ? 0.32 : (spec.airbox === 'triangular' ? 0.22 : 0.26);
    const airbox = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.56, 12), paintMat);
    airbox.rotation.z = Math.PI * 0.5;
    airbox.scale.set(0.88, 1.0, airW / 0.26);
    airbox.position.set(-0.22, 0.85, 0);
    const airInlet = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, airW * 0.70), s.carbonMat);
    airInlet.position.set(0.04, 0.86, 0);

    // Overhead TV T-Cam Winglet Pod
    const tcamStem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.04), s.carbonMat);
    tcamStem.position.set(-0.22, 0.99, 0);
    const tcamBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.34), s.carbonMat);
    tcamBar.position.set(-0.22, 1.05, 0);

    const finH = spec.engineCover === 'sharkfin' ? 0.36 : 0.25;
    const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(1.14, finH, 0.032), accentMat);
    sharkFin.position.set(-1.26, 0.82, 0);
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.34), s.padMat);
    headrest.position.set(0.01, 0.72, 0);
    chassis.add(engCover, airbox, airInlet, sharkFin, headrest);
    detailGroup.add(tcamStem, tcamBar);

    // Crisp Upright Left & Right Sponsor + Number Decals on Sharkfin
    const sideDecalMat = makeSideDecalMat(teamCfg, driverCfg.number);
    const finDecalR = new THREE.Mesh(new THREE.PlaneGeometry(0.96, finH * 0.86), sideDecalMat);
    finDecalR.position.set(-1.24, 0.82, 0.019);
    const finDecalL = new THREE.Mesh(new THREE.PlaneGeometry(0.96, finH * 0.86), sideDecalMat);
    finDecalL.rotation.y = Math.PI;
    finDecalL.position.set(-1.24, 0.82, -0.019);
    detailGroup.add(finDecalR, finDecalL);

    if (spec.engineCover === 'cannon') {
      for (const side of [-1, 1]) {
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 1.35, 12), paintMat);
        cannon.rotation.z = Math.PI * 0.5;
        cannon.position.set(-1.25, 0.65, side * 0.22);
        detailGroup.add(cannon);
      }
    }

    // 7. Streamlined Titanium Halo (unobstructed cockpit view!)
    chassis.add(
      new THREE.Mesh(s.haloL, s.haloMat),
      new THREE.Mesh(s.haloR, s.haloMat),
      new THREE.Mesh(s.haloPylon, s.haloMat)
    );
    // Twin slim outer halo fairings + front crown cap (zero flat slab blocking driver eyes!)
    for (const side of [-1, 1]) {
      const sideFair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.045), accentMat);
      sideFair.position.set(0.52, 0.92, side * 0.23);
      sideFair.rotation.y = side * -0.35;
      detailGroup.add(sideFair);
    }
    const crownCap = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.022, 0.065), s.carbonMat);
    crownCap.position.set(0.90, 0.96, 0);
    detailGroup.add(crownCap);

    // 8. Sculpted Rear Wing + Swan-Neck Pillar + Animated DRS Flap + Crisp Sponsor Decal + Rain Light
    const rwPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.045), s.carbonMat);
    rwPost.position.set(-2.34, 0.64, 0);
    const rwMain = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, spec.wingStyle === 'spoon' ? 0.96 : 1.06), s.carbonMat);
    rwMain.position.set(-2.38, spec.wingStyle === 'spoon' ? 0.85 : 0.88, 0);
    rwMain.rotation.z = spec.wingStyle === 'highDf' ? 0.22 : 0.14;

    const drsPivot = new THREE.Group();
    drsPivot.position.set(-2.50, 0.94, 0);
    const drsFlap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 1.02), accentMat);
    drsFlap.position.set(0.06, 0.04, 0); drsFlap.rotation.z = 0.42;

    const rwTextPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.17), makeRearWingDecalMat(teamCfg));
    rwTextPlane.rotation.order = 'YXZ';
    rwTextPlane.rotation.y = -Math.PI * 0.5;
    rwTextPlane.rotation.x = -0.38;
    rwTextPlane.position.set(0.045, 0.056, 0);
    drsPivot.add(drsFlap, rwTextPlane);

    const rwEndL = new THREE.Mesh(s.rwEndGeo, paintMat);
    rwEndL.position.set(-2.40, 0.78, -0.53);
    const rwEndR = new THREE.Mesh(s.rwEndGeo, paintMat);
    rwEndR.position.set(-2.40, 0.78, 0.53);
    const beamWing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.96), s.carbonMat);
    beamWing.position.set(-2.45, 0.44, 0);
    const rainLightMat = new THREE.MeshBasicMaterial({ color: 0xff1111 });
    const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.07), rainLightMat);
    rainLight.position.set(-2.62, 0.28, 0);
    chassis.add(rwPost, rwMain, drsPivot, rwEndL, rwEndR, rainLight);
    detailGroup.add(beamWing);

    // 9. 4 Wheels with Aero Wheel Covers, Wheel Brow Winglets & Suspension Wishbones
    const wheelPositions = [
      { x: CONSTANTS.LF,  z: -CONSTANTS.WHEEL_Z_FRONT, front: true,  side: -1, r: CONSTANTS.WHEEL_RADIUS_F },
      { x: CONSTANTS.LF,  z:  CONSTANTS.WHEEL_Z_FRONT, front: true,  side:  1, r: CONSTANTS.WHEEL_RADIUS_F },
      { x: -CONSTANTS.LR, z: -CONSTANTS.WHEEL_Z_REAR,  front: false, side: -1, r: CONSTANTS.WHEEL_RADIUS },
      { x: -CONSTANTS.LR, z:  CONSTANTS.WHEEL_Z_REAR,  front: false, side:  1, r: CONSTANTS.WHEEL_RADIUS }
    ];
    const wheels = [];
    const brakeMats = [];
    const wishbones = [];

    for (const wp of wheelPositions) {
      const mount = new THREE.Group();
      mount.position.set(wp.x, wp.r, wp.z);
      root.add(mount);

      const spinGroup = new THREE.Group();
      mount.add(spinGroup);

      const tireMesh = new THREE.Mesh(wp.front ? s.tireFGeo : s.tireRGeo, s.tireMats.SOFT);
      const rimMesh = new THREE.Mesh(wp.front ? s.rimFGeo : s.rimRGeo, s.rimMat);
      const coverMesh = new THREE.Mesh(wp.front ? s.coverFGeo : s.coverRGeo, s.coverMat);
      const sp1 = new THREE.Mesh(s.spokeGeo, accentMat);
      const sp2 = new THREE.Mesh(s.spokeGeo, accentMat); sp2.rotation.z = Math.PI * 0.5;
      spinGroup.add(tireMesh, rimMesh, coverMesh, sp1, sp2);

      const brakeMat = new THREE.MeshStandardMaterial({ color: 0x3f434a, emissive: 0x000000, roughness: 0.4, metalness: 0.7 });
      const disc = new THREE.Mesh(s.discGeo, brakeMat);
      disc.position.z = -wp.side * 0.11;
      mount.add(disc);
      brakeMats.push(brakeMat);

      if (wp.front) {
        const brow = new THREE.Mesh(s.browGeo, s.carbonMat);
        brow.position.set(0.02, 0.05, -wp.side * 0.17);
        mount.add(brow);
      }

      const armUpF = new THREE.Mesh(s.wishboneRodGeo, s.carbonMat);
      armUpF.position.set(wp.x + 0.08, 0.41, wp.side * 0.50); armUpF.rotation.y = wp.side * -0.18;
      const armUpR = new THREE.Mesh(s.wishboneRodGeo, s.carbonMat);
      armUpR.position.set(wp.x - 0.10, 0.41, wp.side * 0.50); armUpR.rotation.y = wp.side * 0.18;
      const armLow = new THREE.Mesh(s.wishboneRodGeo, s.carbonMat);
      armLow.position.set(wp.x, 0.23, wp.side * 0.50);
      const pushrod = new THREE.Mesh(s.pushrodGeo, s.carbonMat);
      pushrod.position.set(wp.x - 0.06, 0.34, wp.side * 0.48);
      pushrod.rotation.x = wp.side * 0.30;
      detailGroup.add(armUpF, armUpR, armLow, pushrod);
      wishbones.push({ armUpF, armUpR, armLow, pushrod, side: wp.side });

      wheels.push({ mount, spinGroup, tireMesh, front: wp.front, side: wp.side, radius: wp.r });
    }

    // 10. Player Cockpit Wheel, LCD & Side Mirrors
    let cockpitShell = null;
    let steerWheelPivot = null, swTiltGroup = null;
    let lcdCanvas = null, lcdCtx = null, lcdTex = null;
    let mirrorMeshL = null, mirrorMeshR = null;
    let lastLcdUpdate = 0;

    if (isPlayer) {
      cockpitShell = new THREE.Group();
      chassis.add(cockpitShell);

      swTiltGroup = new THREE.Group();
      swTiltGroup.position.set(0.65, 0.67, 0);
      swTiltGroup.rotation.z = 25 * Math.PI / 180;
      cockpitShell.add(swTiltGroup);

      steerWheelPivot = new THREE.Group();
      swTiltGroup.add(steerWheelPivot);

      const swBody = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.15, 0.28), s.carbonMat);
      const swTopBridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.025, 0.26), s.carbonMat);
      swTopBridge.position.set(-0.002, 0.068, 0);
      steerWheelPivot.add(swBody, swTopBridge);

      for (const side of [-1, 1]) {
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.115, 12), s.gloveMat);
        grip.position.set(-0.012, -0.005, side * 0.125);
        steerWheelPivot.add(grip);
      }
      const btnSpecs = [
        { y: 0.032, z: -0.088, col: 0x00d26a },
        { y: 0.004, z: -0.088, col: 0x38bdf8 },
        { y: 0.032, z:  0.088, col: 0xf5c518 },
        { y: 0.004, z:  0.088, col: 0xe10600 }
      ];
      for (const bs of btnSpecs) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 8), new THREE.MeshBasicMaterial({ color: bs.col }));
        b.rotation.z = Math.PI * 0.5;
        b.position.set(-0.018, bs.y, bs.z);
        steerWheelPivot.add(b);
      }
      for (let d = -1; d <= 1; d++) {
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), new THREE.MeshStandardMaterial({ color: d === 0 ? 0xf5c518 : (d < 0 ? 0xef4444 : 0x38bdf8), roughness: 0.35 }));
        dial.rotation.z = Math.PI * 0.5;
        dial.position.set(-0.018, -0.045, d * 0.042);
        steerWheelPivot.add(dial);
      }

      lcdCanvas = document.createElement('canvas');
      lcdCanvas.width = 256; lcdCanvas.height = 128;
      lcdCtx = lcdCanvas.getContext('2d');
      lcdTex = new THREE.CanvasTexture(lcdCanvas);
      lcdTex.encoding = THREE.sRGBEncoding;
      const lcdPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.074), new THREE.MeshBasicMaterial({ map: lcdTex }));
      lcdPlane.rotation.y = -Math.PI * 0.5;
      lcdPlane.position.set(-0.016, 0.020, 0);
      steerWheelPivot.add(lcdPlane);

      for (const side of [-1, 1]) {
        const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.16), s.carbonMat);
        stalk.position.set(0.71, 0.70, side * 0.39);
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.088, 0.178), s.padMat);
        pod.position.set(0.73, 0.74, side * 0.48);
        pod.rotation.y = side * -0.18;
        cockpitShell.add(stalk, pod);

        const mGeo = new THREE.PlaneGeometry(0.156, 0.072, 6, 3);
        const mPos = mGeo.attributes.position;
        for (let i = 0; i < mPos.count; i++) {
          const ux = mPos.getX(i) / 0.078, uy = mPos.getY(i) / 0.036;
          mPos.setZ(i, Math.max(0, 1 - (ux * ux + uy * uy) * 0.5) * 0.006);
        }
        mGeo.computeVertexNormals();
        const mMesh = new THREE.Mesh(mGeo, new THREE.MeshBasicMaterial({ color: 0x0b1220 }));
        mMesh.position.set(0.695, 0.74, side * 0.48);
        mMesh.rotation.y = -Math.PI * 0.5 + side * -0.18;
        cockpitShell.add(mMesh);
        if (side === -1) mirrorMeshL = mMesh; else mirrorMeshR = mMesh;
      }
    }

    const driverModel = createDriverModel(driverCfg, teamCfg, suitMat, s.gloveMat, steerWheelPivot, swTiltGroup, isPlayer);
    chassis.add(driverModel.externalGroup);
    if (driverModel.cockpitGroup && cockpitShell) cockpitShell.add(driverModel.cockpitGroup);

    if (shadows) {
      chassis.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      for (const w of wheels) w.spinGroup.traverse(o => { if (o.isMesh) o.castShadow = true; });
    }

    function setCockpitView(isCockpit) {
      driverModel.setCockpitView(isCockpit);
      if (cockpitShell) cockpitShell.visible = isCockpit;
    }

    function updateVisuals(car, dt, camPos = null) {
      root.position.set(car.x, car.zHeight, car.y);
      root.rotation.y = -car.heading;

      if (!isPlayer && camPos) {
        const distSq = (car.x - camPos.x) * (car.x - camPos.x) + (car.y - camPos.z) * (car.y - camPos.z);
        detailGroup.visible = distSq < 55 * 55;
      } else {
        detailGroup.visible = true;
      }

      chassis.rotation.z = car.pitch;
      chassis.rotation.x = car.roll;
      chassis.position.y = car.rideOffset;

      drsPivot.rotation.z = car.drsActive ? -0.45 : 0;
      rainLightMat.color.setHex((car.pitLimiter || car.brake > 0.35) && (Math.floor(performance.now() / 180) % 2 === 0) ? 0xff3333 : 0x550000);

      const brakeGlow = Math.min(1, car.brake * (car.speed / 42));
      for (let i = 0; i < wheels.length; i++) {
        const w = wheels[i];
        if (w.front) w.mount.rotation.y = -car.steerAngle;
        w.spinGroup.rotation.z -= (car.vx * dt) / w.radius;
        const wc = car.wheelContacts && car.wheelContacts[i];
        if (wc) {
          w.mount.position.y = (wc.h - car.zHeight) + w.radius;
        } else {
          w.mount.position.y = w.radius;
        }
        const compoundMat = s.tireMats[car.tire.compound] || s.tireMats.SOFT;
        if (w.tireMesh.material !== compoundMat) w.tireMesh.material = compoundMat;
        brakeMats[i].emissive.setRGB(brakeGlow * 1.15, brakeGlow * 0.25, 0.0);
      }

      if (detailGroup.visible) {
        for (const wb of wishbones) {
          wb.armUpF.rotation.x = car.roll * 0.7;
          wb.armUpR.rotation.x = car.roll * 0.7;
          wb.armLow.rotation.x = car.roll * 0.7;
        }
      }

      driverModel.updateExternalHead(car, dt);

      if (steerWheelPivot && cockpitShell && cockpitShell.visible) {
        steerWheelPivot.rotation.x = car.steerInput * 2.1;
        driverModel.updateIK();
      }
    }

    function updateWheelLCD(car, session, force = false) {
      if (!lcdCtx) return;
      const now = performance.now();
      if (!force && now - lastLcdUpdate < 33) return;
      lastLcdUpdate = now;

      lcdCtx.fillStyle = '#080c13';
      lcdCtx.fillRect(0, 0, 256, 128);
      const rpmRatio = Math.max(0, Math.min(1, (car.rpm - 5500) / 9200));
      const leds = Math.round(rpmRatio * 15);
      for (let i = 0; i < 15; i++) {
        lcdCtx.fillStyle = i < leds ? (i < 5 ? '#22c55e' : i < 10 ? '#ef4444' : '#38bdf8') : '#1e293b';
        lcdCtx.fillRect(8 + i * 16, 6, 13, 10);
      }
      lcdCtx.fillStyle = '#facc15';
      lcdCtx.font = '900 54px sans-serif';
      lcdCtx.textAlign = 'center';
      lcdCtx.fillText(car.gear === 0 ? 'N' : String(car.gear), 128, 76);

      lcdCtx.fillStyle = '#f8fafc';
      lcdCtx.font = 'bold 26px sans-serif';
      lcdCtx.textAlign = 'left';
      lcdCtx.fillText(String(Math.round(car.speed * 3.6)), 10, 60);
      lcdCtx.font = '11px sans-serif';
      lcdCtx.fillStyle = '#94a3b8';
      lcdCtx.fillText('KM/H', 10, 76);

      lcdCtx.textAlign = 'right';
      lcdCtx.fillStyle = '#e2e8f0';
      lcdCtx.font = 'bold 15px sans-serif';
      lcdCtx.fillText('L' + car.lap + '/' + session.totalLaps, 246, 46);
      const d = car.liveDelta;
      lcdCtx.fillStyle = d == null ? '#94a3b8' : (d <= 0 ? '#00d26a' : '#ef4444');
      lcdCtx.fillText(d == null ? 'Δ --' : ((d <= 0 ? '' : '+') + d.toFixed(2)), 246, 70);

      lcdCtx.fillStyle = car.drsActive ? '#00d26a' : (car.drsAvailable ? '#0ea5e9' : '#1e293b');
      lcdCtx.fillRect(10, 96, 236, 24);
      lcdCtx.fillStyle = (car.drsActive || car.drsAvailable) ? '#04141e' : '#64748b';
      lcdCtx.font = '900 15px sans-serif';
      lcdCtx.textAlign = 'center';
      lcdCtx.fillText(car.drsActive ? 'DRS OPEN' : (car.drsAvailable ? 'DRS READY' : (car.pitLimiter ? 'PIT LIM 80' : 'DRS CLOSED')), 128, 113);
      lcdTex.needsUpdate = true;
    }

    return { root, chassis, mirrorMeshL, mirrorMeshR, setCockpitView, updateVisuals, updateWheelLCD };
  }

  function createShowroomCar(teamCfg, driverCfg) {
    return createCar(teamCfg, driverCfg, false, false).root;
  }

  function createGhostCar() {
    const g = new THREE.Group();
    const gMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34, wireframe: false });
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 1.5), gMat);
    body.position.set(0, 0.34, 0);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.42), gMat);
    nose.position.set(2.3, 0.25, 0);
    const fw = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 1.98), gMat);
    fw.position.set(2.58, 0.15, 0);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 1.04), gMat);
    rw.position.set(-2.38, 0.85, 0);
    g.add(body, nose, fw, rw);
    g.visible = false;
    return g;
  }

  return { createCar, createShowroomCar, createGhostCar };
})();
