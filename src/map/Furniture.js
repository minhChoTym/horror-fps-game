import * as THREE from 'three';

// Procedural furniture, props and decorative lamps built from primitive solids.
// One Furniture instance owns a small shared material palette (cheap on the GPU)
// and adds detailed pieces into the mansion group, registering solid footprints
// with the collision system so the player can't walk through them. Lamp glass is
// emissive (not a real dynamic light) so the mansion can be richly lit without
// blowing the GTX-1650 light budget; some lamps flicker via emissiveIntensity.
export default class Furniture {
  constructor(group, collision) {
    this.group = group;
    this.collision = collision;
    this.flickerLamps = []; // { mesh, base, next, state }

    const M = (color, opts = {}) => new THREE.MeshStandardMaterial({
      color, roughness: opts.rough ?? 0.85, metalness: opts.metal ?? 0.0,
      emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 1,
    });
    this.mat = {
      woodDark: M(0x241a10),
      woodMid: M(0x4a3320),
      woodLight: M(0x6b4a2c),
      fabric: M(0x39404e),
      fabricDark: M(0x2a2030),
      rugRed: M(0x5a2330, { rough: 1 }),
      metal: M(0x70727a, { rough: 0.4, metal: 0.6 }),
      white: M(0xb8b2a4, { rough: 0.6 }),
      paper: M(0x8a7d63),
      frame: M(0x3a2c1a),
      canvas: M(0x6a6256, { rough: 1 }),
      glassWarm: M(0x2a2418, { emissive: 0xffd9a0, ei: 1.4 }),
      plant: M(0x2f4a2a, { rough: 1 }),
      pot: M(0x6b4632, { rough: 1 }),
    };
  }

  // ---- low-level helpers -------------------------------------------------
  // A rotatable local frame placed at (x,z); children are added in local space.
  _piece(x, z, rot = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    this.group.add(g);
    return g;
  }

  _box(parent, x, y, z, sx, sy, sz, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  _cyl(parent, x, y, z, rTop, rBot, h, mat, seg = 10) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  // Register a footprint collider, accounting for 90°-step rotations.
  _collide(x, z, sx, sz, rot = 0) {
    const swap = Math.abs(Math.sin(rot)) > 0.5;
    this.collision.addRect(x, z, swap ? sz : sx, swap ? sx : sz);
  }

  // ---- furniture ---------------------------------------------------------
  table(x, z, rot = 0, w = 2.2, d = 1.2) {
    const g = this._piece(x, z, rot);
    const h = 0.9;
    this._box(g, 0, h, 0, w, 0.1, d, this.mat.woodMid);
    const lx = w / 2 - 0.12;
    const lz = d / 2 - 0.12;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this._cyl(g, sx * lx, h / 2, sz * lz, 0.06, 0.06, h, this.mat.woodDark, 6);
      }
    }
    this._collide(x, z, w * 0.9, d * 0.9, rot);
    return g;
  }

  chair(x, z, rot = 0) {
    const g = this._piece(x, z, rot);
    const s = 0.5;
    this._box(g, 0, 0.46, 0, s, 0.08, s, this.mat.woodMid);
    this._box(g, 0, 0.78, -s / 2 + 0.05, s, 0.6, 0.07, this.mat.woodMid);
    const o = s / 2 - 0.06;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this._cyl(g, sx * o, 0.23, sz * o, 0.035, 0.035, 0.46, this.mat.woodDark, 6);
      }
    }
    this._collide(x, z, s, s, rot);
    return g;
  }

  sofa(x, z, rot = 0, w = 2.6) {
    const g = this._piece(x, z, rot);
    const d = 1.0;
    this._box(g, 0, 0.3, 0, w, 0.4, d, this.mat.fabric);
    this._box(g, 0, 0.7, -d / 2 + 0.12, w, 0.7, 0.24, this.mat.fabric);
    for (const sx of [-1, 1]) {
      this._box(g, sx * (w / 2 - 0.12), 0.62, 0, 0.24, 0.5, d, this.mat.fabric);
    }
    // Seat cushions.
    const n = Math.max(2, Math.round(w / 1.1));
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + 0.4 + i * ((w - 0.8) / (n - 1 || 1));
      this._box(g, cx, 0.54, 0.05, (w - 0.8) / n - 0.05, 0.16, d - 0.3, this.mat.fabricDark);
    }
    this._collide(x, z, w, d, rot);
    return g;
  }

  coffeeTable(x, z, rot = 0) {
    const g = this._piece(x, z, rot);
    this._box(g, 0, 0.4, 0, 1.4, 0.08, 0.8, this.mat.woodDark);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this._box(g, sx * 0.6, 0.2, sz * 0.32, 0.08, 0.4, 0.08, this.mat.woodDark);
      }
    }
    this._collide(x, z, 1.4, 0.8, rot);
    return g;
  }

  cabinet(x, z, rot = 0, w = 1.6, h = 1.1) {
    const g = this._piece(x, z, rot);
    const d = 0.5;
    this._box(g, 0, h / 2, 0, w, h, d, this.mat.woodDark);
    // Door split + handles.
    this._box(g, 0, h / 2, d / 2 + 0.005, 0.03, h - 0.1, 0.02, this.mat.woodLight);
    for (const sx of [-1, 1]) {
      this._cyl(g, sx * 0.12, h / 2, d / 2 + 0.03, 0.02, 0.02, 0.12, this.mat.metal, 6)
        .rotation.x = Math.PI / 2;
    }
    this._collide(x, z, w, d, rot);
    return g;
  }

  wardrobe(x, z, rot = 0) {
    const g = this._piece(x, z, rot);
    const w = 1.4;
    const h = 2.4;
    const d = 0.6;
    this._box(g, 0, h / 2, 0, w, h, d, this.mat.woodDark);
    this._box(g, 0, h / 2, d / 2 + 0.005, 0.04, h - 0.16, 0.02, this.mat.woodLight);
    for (const sx of [-1, 1]) {
      this._cyl(g, sx * 0.1, h / 2, d / 2 + 0.03, 0.02, 0.02, 0.18, this.mat.metal, 6)
        .rotation.x = Math.PI / 2;
    }
    this._collide(x, z, w, d, rot);
    return g;
  }

  dresser(x, z, rot = 0) {
    const g = this._piece(x, z, rot);
    const w = 1.3;
    const h = 0.9;
    const d = 0.5;
    this._box(g, 0, h / 2, 0, w, h, d, this.mat.woodMid);
    for (let i = 0; i < 3; i++) {
      const dy = 0.2 + i * 0.27;
      this._box(g, 0, dy, d / 2 + 0.01, w - 0.16, 0.2, 0.03, this.mat.woodDark);
      this._cyl(g, 0, dy, d / 2 + 0.04, 0.02, 0.02, 0.16, this.mat.metal, 6)
        .rotation.z = Math.PI / 2;
    }
    this._collide(x, z, w, d, rot);
    return g;
  }

  bedsideTable(x, z, rot = 0) {
    const g = this._piece(x, z, rot);
    this._box(g, 0, 0.5, 0, 0.5, 0.06, 0.5, this.mat.woodMid);
    this._box(g, 0, 0.28, 0, 0.42, 0.4, 0.42, this.mat.woodDark);
    this._collide(x, z, 0.5, 0.5, rot);
    return g;
  }

  bed(x, z, rot = 0) {
    const g = this._piece(x, z, rot);
    const w = 1.6;
    const l = 2.2;
    this._box(g, 0, 0.25, 0, w, 0.3, l, this.mat.woodDark); // frame
    this._box(g, 0, 0.45, 0.05, w - 0.1, 0.2, l - 0.2, this.mat.fabric); // mattress
    this._box(g, 0, 0.95, -l / 2 + 0.05, w, 0.9, 0.12, this.mat.woodMid); // headboard
    this._box(g, 0, 0.58, -l / 2 + 0.45, w - 0.5, 0.14, 0.5, this.mat.white); // pillow
    this._box(g, 0, 0.5, 0.35, w - 0.1, 0.06, l - 1.0, this.mat.fabricDark); // blanket
    this._collide(x, z, w, l, rot);
    return g;
  }

  shelf(x, z, rot = 0, h = 2.2) {
    const g = this._piece(x, z, rot);
    const w = 1.6;
    const d = 0.4;
    for (const sx of [-1, 1]) {
      this._box(g, sx * (w / 2), h / 2, 0, 0.08, h, d, this.mat.woodDark);
    }
    this._box(g, 0, h - 0.04, 0, w, 0.08, d, this.mat.woodDark); // top
    this._box(g, 0, 0.04, 0, w, 0.08, d, this.mat.woodDark); // bottom
    const levels = 4;
    for (let i = 1; i < levels; i++) {
      const sy = (h / levels) * i;
      this._box(g, 0, sy, 0, w - 0.16, 0.05, d, this.mat.woodMid);
      // A row of books on most shelves.
      if (Math.random() < 0.8) this._books(g, 0, sy + 0.18, 0, w - 0.4);
    }
    this._collide(x, z, w, d, rot);
    return g;
  }

  _books(parent, x, y, z, span) {
    let cx = -span / 2;
    while (cx < span / 2 - 0.05) {
      const bw = 0.05 + Math.random() * 0.05;
      const bh = 0.22 + Math.random() * 0.1;
      const col = new THREE.Color().setHSL(Math.random() * 0.12 + 0.05, 0.4, 0.25 + Math.random() * 0.15);
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.26),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }));
      m.position.set(x + cx + bw / 2, y - 0.22 + bh / 2, z);
      m.castShadow = true;
      parent.add(m);
      cx += bw + 0.005;
    }
  }

  counter(x, z, rot = 0, len = 6) {
    const g = this._piece(x, z, rot);
    const d = 0.9;
    this._box(g, 0, 0.45, 0, d, 0.9, len, this.mat.woodDark); // body (runs along Z)
    this._box(g, 0, 0.92, 0, d + 0.06, 0.06, len + 0.06, this.mat.white); // worktop
    this._collide(x, z, d, len, rot);
    return g;
  }

  appliance(x, z, rot = 0) {
    const g = this._piece(x, z, rot);
    this._box(g, 0, 0.6, 0, 0.8, 1.2, 0.8, this.mat.metal);
    this._box(g, 0, 0.6, 0.41, 0.5, 0.7, 0.03, this.mat.woodDark); // door
    this._collide(x, z, 0.8, 0.8, rot);
    return g;
  }

  // ---- decorations (no collision) ---------------------------------------
  rug(x, z, w = 3.5, d = 2.5) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.mat.rugRed);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.02, z);
    m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  // Painting hung on a wall. `face` is the outward normal direction the picture
  // points toward (e.g. {x:1,z:0}).
  painting(x, y, z, face, w = 1.0, h = 1.3) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(face.x, face.z);
    this.group.add(g);
    this._box(g, 0, 0, 0, w + 0.1, h + 0.1, 0.06, this.mat.frame);
    this._box(g, 0, 0, 0.04, w, h, 0.02, this.mat.canvas);
    return g;
  }

  vase(x, z, surfaceY = 0) {
    const g = this._piece(x, z);
    this._cyl(g, 0, surfaceY + 0.16, 0, 0.1, 0.07, 0.32, this.mat.white, 10);
    this._cyl(g, 0, surfaceY + 0.32, 0, 0.05, 0.1, 0.06, this.mat.white, 10);
    return g;
  }

  plant(x, z, rot = 0) {
    const g = this._piece(x, z, rot);
    this._cyl(g, 0, 0.2, 0, 0.22, 0.16, 0.4, this.mat.pot, 10);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = this._box(g, Math.cos(a) * 0.12, 0.7, Math.sin(a) * 0.12, 0.06, 0.7, 0.18, this.mat.plant);
      leaf.rotation.set((Math.random() - 0.5) * 0.6, a, (Math.random() - 0.5) * 0.6);
    }
    this._collide(x, z, 0.44, 0.44, rot);
    return g;
  }

  plates(x, y, z) {
    const g = this._piece(x, z);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      this._cyl(g, Math.cos(a) * 0.5, y, Math.sin(a) * 0.3, 0.16, 0.16, 0.03, this.mat.white, 12);
    }
    return g;
  }

  // ---- lamps (emissive; some flicker) -----------------------------------
  _registerFlicker(mesh, base) {
    this.flickerLamps.push({ mesh, base, next: Math.random() * 2, state: 1 });
  }

  wallLamp(x, y, z, face, flicker = true) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(face.x, face.z);
    this.group.add(g);
    this._box(g, 0, 0, 0.05, 0.1, 0.3, 0.1, this.mat.metal); // bracket
    const glass = this._box(g, 0, 0.12, 0.16, 0.22, 0.34, 0.18, this.mat.glassWarm);
    glass.material = this.mat.glassWarm.clone();
    glass.material.emissiveIntensity = 1.4;
    if (flicker) this._registerFlicker(glass, 1.4);
    return g;
  }

  floorLamp(x, z) {
    const g = this._piece(x, z);
    this._cyl(g, 0, 0.05, 0, 0.18, 0.18, 0.1, this.mat.metal, 10); // base
    this._cyl(g, 0, 0.85, 0, 0.03, 0.03, 1.6, this.mat.metal, 6); // pole
    const shade = this._cyl(g, 0, 1.7, 0, 0.24, 0.3, 0.34, this.mat.glassWarm.clone(), 12);
    shade.material.emissiveIntensity = 1.2;
    this._collide(x, z, 0.4, 0.4);
    return g;
  }

  deskLamp(x, y, z, rot = 0) {
    const g = this._piece(x, z, rot);
    this._cyl(g, 0, y + 0.03, 0, 0.12, 0.12, 0.06, this.mat.metal, 10);
    this._cyl(g, 0, y + 0.25, 0, 0.02, 0.02, 0.4, this.mat.metal, 6);
    const head = this._cyl(g, 0.08, y + 0.46, 0, 0.06, 0.12, 0.18, this.mat.glassWarm.clone(), 10);
    head.rotation.z = 0.7;
    head.material.emissiveIntensity = 1.3;
    return g;
  }

  // Flicker the registered lamp glasses (cheap emissive-only flicker).
  update(dt) {
    for (const l of this.flickerLamps) {
      l.next -= dt;
      if (l.next <= 0) {
        l.state = Math.random() < 0.75 ? 1 : 0.15;
        l.next = 0.05 + Math.random() * (l.state === 1 ? 2.2 : 0.18);
      }
      const jitter = 0.9 + Math.random() * 0.1;
      l.mesh.material.emissiveIntensity = l.base * l.state * jitter;
    }
  }
}
