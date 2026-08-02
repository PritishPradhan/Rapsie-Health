/* =============================================================================
 * human3d.js — interactive 3D body map for the Health app.
 *
 * Raw WebGL1, no dependencies, no build step. Exposes window.Human3D.create()
 * which returns null (never throws) when WebGL is unavailable so the caller can
 * keep using the flat SVG figures.
 *
 * The figure is generated, not authored: every ring of every limb comes out of
 * the anthropometry tables below (ANSUR II landmark heights + breadths, Drillis
 * & Contini segment ratios, Bell et al. joint centres). Male and female differ
 * by those numbers — hip breadth, waist, thorax, neck, costal angle, lordosis,
 * limb diameters, stance angles — never by a scale factor. See §3 of the spec:
 * the hip does nearly all of the work, the shoulders almost none.
 *
 * Coordinates: +Y up with 0 at the sole and 1.0 at the vertex (everything is a
 * fraction of stature H), +X the subject's left, +Z anterior.
 * ========================================================================== */

(function (global) {
  "use strict";

  var TAU = Math.PI * 2;
  var D2R = Math.PI / 180;

  /* ===========================================================================
   * 1. Linear algebra. Column-major, glMatrix layout, only what we use.
   * ========================================================================= */

  function m4() {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  function m4mul(o, a, b) {
    var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    var a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    var a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    var a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    for (var i = 0; i < 4; i++) {
      var b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
      o[i * 4]     = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      o[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      o[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      o[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
    return o;
  }

  function m4perspective(o, fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    o[0] = f / aspect; o[1] = 0; o[2] = 0; o[3] = 0;
    o[4] = 0; o[5] = f; o[6] = 0; o[7] = 0;
    o[8] = 0; o[9] = 0; o[10] = (far + near) * nf; o[11] = -1;
    o[12] = 0; o[13] = 0; o[14] = 2 * far * near * nf; o[15] = 0;
    return o;
  }

  function m4lookAt(o, ex, ey, ez, cx, cy, cz, ux, uy, uz) {
    var zx = ex - cx, zy = ey - cy, zz = ez - cz;
    var l = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1;
    zx /= l; zy /= l; zz /= l;
    var xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx;
    l = Math.sqrt(xx * xx + xy * xy + xz * xz) || 1;
    xx /= l; xy /= l; xz /= l;
    var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
    o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
    o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * ex + xy * ey + xz * ez);
    o[13] = -(yx * ex + yy * ey + yz * ez);
    o[14] = -(zx * ex + zy * ey + zz * ez);
    o[15] = 1;
    return o;
  }

  /* transpose(inverse(M)) of the upper-left 3x3. The model matrix is identity
   * here so this is really just the view rotation, but the mesh itself is built
   * with non-uniform per-ring radii and a future caller may scale the model, so
   * do it properly rather than reusing the view basis. */
  function m3normal(o, m) {
    var a00 = m[0], a01 = m[1], a02 = m[2];
    var a10 = m[4], a11 = m[5], a12 = m[6];
    var a20 = m[8], a21 = m[9], a22 = m[10];
    var b01 = a22 * a11 - a12 * a21;
    var b11 = -a22 * a10 + a12 * a20;
    var b21 = a21 * a10 - a11 * a20;
    var det = a00 * b01 + a01 * b11 + a02 * b21;
    if (!det) { o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0; o[4] = 1; o[5] = 0; o[6] = 0; o[7] = 0; o[8] = 1; return o; }
    det = 1 / det;
    o[0] = b01 * det;
    o[1] = b11 * det;
    o[2] = b21 * det;
    o[3] = (-a22 * a01 + a02 * a21) * det;
    o[4] = (a22 * a00 - a02 * a20) * det;
    o[5] = (-a21 * a00 + a01 * a20) * det;
    o[6] = (a12 * a01 - a02 * a11) * det;
    o[7] = (-a12 * a00 + a02 * a10) * det;
    o[8] = (a11 * a00 - a01 * a10) * det;
    return o;
  }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
  function shortAngle(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }

  /* Pseudo-random for micro-motion noise — deterministic, no Math.random in hot path */
  function hash1(x) { var h = Math.sin(x * 12.9898 + 78.233) * 43758.5453; return h - Math.floor(h); }
  function hash2(x, y) { var h = Math.sin(x * 12.9898 + y * 78.233 + 43758.5453) * 43758.5453; return h - Math.floor(h); }
  function noise1(x) { var i = Math.floor(x); var f = x - i; var a = hash1(i); var b = hash1(i + 1); return lerp(a, b, f * f * (3 - 2 * f)); }
  function fbm1(x, octaves, lacunarity, gain) { var sum = 0, amp = 1, freq = 1, max = 0; for (var i = 0; i < octaves; i++) { sum += noise1(x * freq) * amp; max += amp; amp *= gain; freq *= lacunarity; } return sum / max; }

  /* ===========================================================================
   * 2. Anthropometry. Fractions of stature H; HU (7.5-head grid) = frac * 7.5.
   *    ANSUR II (NATICK/TR-15/007) for landmark heights and breadths; Drillis &
   *    Contini 1966 (via NASA-STD-3000 §3.3) for segment ratios.
   * ========================================================================= */

  var Y = {
    vertex:        { m: 1.000, f: 1.000 },
    eye:           { m: 0.936, f: 0.935 },
    menton:        { m: 0.873, f: 0.871 },
    cervicale:     { m: 0.859, f: 0.860 },
    acromion:      { m: 0.822, f: 0.822 },
    suprasternale: { m: 0.818, f: 0.817 },
    axilla:        { m: 0.780, f: 0.777 },
    nipple:        { m: 0.746, f: 0.735 },
    xiphoid:       { m: 0.720, f: 0.728 },
    rib10:         { m: 0.672, f: 0.680 },
    radiale:       { m: 0.630, f: 0.633 },
    iliocristale:  { m: 0.618, f: 0.617 },
    waist:         { m: 0.612, f: 0.622 },
    omphalion:     { m: 0.600, f: 0.608 },
    asis:          { m: 0.565, f: 0.560 },
    trochanter:    { m: 0.517, f: 0.515 },
    hipMax:        { m: 0.500, f: 0.498 },
    stylion:       { m: 0.485, f: 0.489 },
    crotch:        { m: 0.474, f: 0.476 },
    gluteFold:     { m: 0.462, f: 0.460 },
    midThigh:      { m: 0.380, f: 0.381 },
    dactylion:     { m: 0.377, f: 0.380 },
    knee:          { m: 0.285, f: 0.285 },
    calfMax:       { m: 0.165, f: 0.168 },
    ankleJC:       { m: 0.045, f: 0.045 },
    sole:          { m: 0.000, f: 0.000 }
  };

  /* [breadthX, depthZ, superellipse exponent] at the BMI ~22.5 M / ~21.5 F
   * build point. Skeletal breadths are unretuned; only soft tissue was scaled.
   * A plain ellipse (n = 2) under-predicts the measured circumference and makes
   * the thorax look deflated, hence the exponents. */
  var RING = {
    m: {
      head: [0.0866, 0.1122, 2.3], neck: [0.0638, 0.0769, 2.1],
      acromion: [0.2261, 0.0980, 2.0], deltoid: [0.2760, 0.1150, 2.2],
      axilla: [0.1770, 0.1275, 2.4], nipple: [0.1780, 0.1350, 2.4],
      xiphoid: [0.1680, 0.1370, 2.5], waist: [0.1630, 0.1075, 2.3],
      navel: [0.1680, 0.1120, 2.3], crest: [0.1750, 0.1200, 2.4],
      hipMax: [0.1960, 0.1380, 2.5], thighTop: [0.1120, 0.1050, 2.2],
      midThigh: [0.0950, 0.0905, 2.2], knee: [0.0620, 0.0700, 2.3],
      calfMax: [0.0680, 0.0750, 2.2], ankle: [0.0410, 0.0480, 2.2],
      upperArm: [0.0570, 0.0600, 2.1], forearm: [0.0525, 0.0555, 2.1],
      wrist: [0.0325, 0.0225, 2.2],
      hand: [0.0507, 0.0125], handLen: 0.1105,
      foot: [0.0575, 0.0], footLen: 0.1537,
      bizygomatic: 0.0791, bigonial: 0.0632
    },
    f: {
      head: [0.0891, 0.1149, 2.3], neck: [0.0590, 0.0700, 2.1],
      acromion: [0.2181, 0.0920, 2.0], deltoid: [0.2630, 0.1080, 2.2],
      axilla: [0.1690, 0.1180, 2.4], bust: [0.1710, 0.1430, 2.5],
      underbust: [0.1570, 0.1180, 2.5], xiphoid: [0.1610, 0.1250, 2.5],
      waist: [0.1580, 0.1055, 2.2], navel: [0.1650, 0.1090, 2.2],
      crest: [0.1850, 0.1220, 2.4], hipMax: [0.2220, 0.1470, 2.6],
      thighTop: [0.1180, 0.1120, 2.2], midThigh: [0.1010, 0.0965, 2.2],
      knee: [0.0610, 0.0690, 2.3], calfMax: [0.0655, 0.0720, 2.2],
      ankle: [0.0390, 0.0455, 2.2],
      upperArm: [0.0525, 0.0555, 2.1], forearm: [0.0480, 0.0510, 2.1],
      wrist: [0.0298, 0.0208, 2.2],
      hand: [0.0479, 0.0115], handLen: 0.1100,
      foot: [0.0565, 0.0], footLen: 0.1505,
      bizygomatic: 0.0799, bigonial: 0.0614,
      bustPointSep: 0.1150, bustProminence: 0.0250
    }
  };

  var ANG = {
    carryingPronated: { m: 4, f: 5 },     /* arms-at-sides pose; the 11/14 deg
                                             supinated value would look bow-armed */
    humeralAbduction: { m: 4.2, f: 6.0 }, /* derived: just enough for the forearm
                                             to clear the waist and the hip */
    femoralObliquity: { m: 6, f: 7 },
    tibiofemoralValgus: { m: 6, f: 7 },
    tibialTorsion:    { m: 22, f: 26 },
    footProgression:  { m: 7, f: 8 },
    costalAngle:      { m: 95, f: 75 },
    lumbarLordosis:   { m: 33, f: 40 },
    jawRatio:         { m: 0.73, f: 0.69 }  /* bigonial / head breadth */
  };

  var HEAD_INFLATION = { m: 1.050, f: 1.034 };

  /* ===========================================================================
   * 3. Regions. The index is baked into the vertex buffer and into the pick
   *    colour; the string is the contract with the Python backend. Appending is
   *    safe, reordering is not.
   * ========================================================================= */

  var REGION_IDS = [
    "head", "neck", "shoulder", "chest", "upper_abdomen", "lower_abdomen",
    "pelvis", "arm", "hand", "hip", "knee", "leg", "foot",
    "back_head", "upper_back", "mid_back", "lower_back", "glutes",
    "hamstring", "calf"
  ];
  var R = {};
  for (var ri = 0; ri < REGION_IDS.length; ri++) R[REGION_IDS[ri]] = ri;

  /* Camera focus height per region, as a fraction of stature H. Derived from
   * the same landmark table (Y) used to build the mesh — head/neck/shoulder
   * from the cranium and acromion, torso bands from the costal and pelvic
   * landmarks, limbs from radiale/midThigh/knee/calfMax/dactylion. Kept as a
   * flat lookup so the focus step is O(1) and never touches the mesh.
   *
   * Deliberately conservative: the aim is a gentle reframing that confirms
   * which part was tapped, not a clinical zoom that amputates the rest of the
   * body. The look-at Y is clamped in select() to [0.32, 0.93] so the head or
   * the feet never slide out of frame. */
  var REGION_FOCUS = {
    head: 0.93, neck: 0.855, shoulder: 0.805, chest: 0.745,
    upper_abdomen: 0.69, lower_abdomen: 0.585, pelvis: 0.535, arm: 0.66,
    hand: 0.40, hip: 0.50, knee: 0.30, leg: 0.385, foot: 0.06,
    back_head: 0.93, upper_back: 0.73, mid_back: 0.62, lower_back: 0.55,
    glutes: 0.485, hamstring: 0.37, calf: 0.17
  };

  /* ===========================================================================
   * 4. Mesh builder.
   *
   * A vertex carries a region index, and the pick pass decodes that index out
   * of an interpolated varying — GLSL ES 1.00 has no `flat` qualifier. That is
   * only safe if every triangle has ONE region, otherwise a triangle straddling
   * the chest/upper_back seam would rasterise ids that belong to neither.
   *
   * So the builder keeps two vertex spaces: geometric points (shared, used for
   * area-weighted normal accumulation, so shading stays smooth across a seam)
   * and final vertices keyed by (geometric point, region). A point on a seam is
   * emitted once per region that touches it. Costs ~8% extra vertices and buys
   * hard region edges with soft shading.
   * ========================================================================= */

  function Mesh() {
    this.gp = [];      /* geometric positions, flat xyz */
    this.guv = [];     /* geometric UVs, flat uv */
    this.gtri = [];    /* geometric triangles, for normals */
    this.map = {};     /* "geomIndex*32 + region" -> final index */
    this.src = [];     /* final vertex -> geometric index */
    this.reg = [];     /* final vertex -> region index */
    this.idx = [];     /* final index buffer */
  }

  Mesh.prototype.pt = function (x, y, z, u, v) {
    this.gp.push(x, y, z);
    this.guv.push(u, v);
    return this.gp.length / 3 - 1;
  };

  Mesh.prototype.ref = function (g, r) {
    var k = g * 32 + r;
    var v = this.map[k];
    if (v === undefined) {
      v = this.src.length;
      this.map[k] = v;
      this.src.push(g);
      this.reg.push(r);
    }
    return v;
  };

  Mesh.prototype.tri = function (a, b, c, r) {
    if (a === b || b === c || a === c) return;      /* degenerate at poles */
    this.gtri.push(a, b, c);
    this.idx.push(this.ref(a, r), this.ref(b, r), this.ref(c, r));
  };

  Mesh.prototype.quad = function (a, b, c, d, r) {
    this.tri(a, b, c, r);
    this.tri(a, c, d, r);
  };

  Mesh.prototype.finish = function () {
    var gn = new Float32Array(this.gp.length);
    var gp = this.gp, t = this.gtri, i;
    for (i = 0; i < t.length; i += 3) {
      var a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3;
      var e1x = gp[b] - gp[a], e1y = gp[b + 1] - gp[a + 1], e1z = gp[b + 2] - gp[a + 2];
      var e2x = gp[c] - gp[a], e2y = gp[c + 1] - gp[a + 1], e2z = gp[c + 2] - gp[a + 2];
      /* unnormalised cross product == 2 * area * unit normal, so simply summing
       * it gives the area-weighted average we want */
      var nx = e1y * e2z - e1z * e2y;
      var ny = e1z * e2x - e1x * e2z;
      var nz = e1x * e2y - e1y * e2x;
      gn[a] += nx; gn[a + 1] += ny; gn[a + 2] += nz;
      gn[b] += nx; gn[b + 1] += ny; gn[b + 2] += nz;
      gn[c] += nx; gn[c + 1] += ny; gn[c + 2] += nz;
    }
    var n = this.src.length;
    var pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), reg = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var g = this.src[i] * 3;
      var gu = this.src[i] * 2;
      pos[i * 3] = gp[g]; pos[i * 3 + 1] = gp[g + 1]; pos[i * 3 + 2] = gp[g + 2];
      uv[i * 2] = this.guv[gu]; uv[i * 2 + 1] = this.guv[gu + 1];
      var x = gn[g], y = gn[g + 1], z = gn[g + 2];
      var l = Math.sqrt(x * x + y * y + z * z) || 1;
      nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l;
      reg[i] = this.reg[i];
    }
    return {
      position: pos, normal: nrm, uv: uv, region: reg,
      index: new Uint16Array(this.idx), count: this.idx.length
    };
  };

  /* ===========================================================================
   * 5. Rings and sweeps.
   *
   * A ring is a superellipse |u/ru|^n + |v/rv|^n = 1 in the plane spanned by
   * (u, v) at centre c, with independent radii on the +v and -v sides so a
   * cross-section can be flat-backed and round-fronted (spine vs belly) without
   * a second primitive. Sweeping a list of rings and stitching adjacent ones
   * gives every tapered segment in the body.
   *
   * Winding rule that keeps backface culling honest: for the quad
   * (A[k], A[k+1], B[k+1], B[k]) to face outwards, u x sweepDirection must
   * equal v. Vertical tubes (sweep +Y) therefore use u=(cos r,0,-sin r),
   * v=(sin r,0,cos r); the feet sweep along +Z and use u=(-cos f,0,sin f),
   * v=(0,1,0). Rings must be ordered along the sweep direction.
   * ========================================================================= */

  function ring(cx, cy, cz, ru, rvF, rvB, n, rot) {
    var co = Math.cos(rot || 0), si = Math.sin(rot || 0);
    return {
      c: [cx, cy, cz], u: [co, 0, -si], v: [si, 0, co],
      ru: ru, rv: rvF, rvN: (rvB === undefined ? rvF : rvB), n: n, ky: cy
    };
  }

  function ringXY(cx, cy, cz, ru, rvUp, rvDn, n, rot) {
    var co = Math.cos(rot), si = Math.sin(rot);
    return {
      c: [cx, cy, cz], u: [-co, 0, si], v: [0, 1, 0],
      ru: ru, rv: rvUp, rvN: rvDn, n: n, ky: cy
    };
  }

  function ringPoint(r, th, out) {
    var s = Math.sin(th), c = Math.cos(th);
    var e = 2 / r.n;
    var av = c >= 0 ? r.rv : r.rvN;
    var pu = (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), e) * r.ru;
    var pv = (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), e) * av;
    out[0] = r.c[0] + r.u[0] * pu + r.v[0] * pv;
    out[1] = r.c[1] + r.u[1] * pu + r.v[1] * pv;
    out[2] = r.c[2] + r.u[2] * pu + r.v[2] * pv;
    return out;
  }

  /* regFn(quadRowIndex, sectorIndex) -> region index.
   * cap{Lo,Hi} are [x,y,z] pole points or null. warp(p, ring, k) may displace a
   * point before it is committed (breast, buttock). */
  function sweep(mesh, rings, K, regFn, capLo, capHi, warp) {
    var grid = [], guv = [], p = [0, 0, 0], i, k;
    var ringCount = rings.length;
    for (i = 0; i < ringCount; i++) {
      var row = [], uvRow = [];
      var v = (ringCount > 1) ? i / (ringCount - 1) : 0.5;
      for (k = 0; k < K; k++) {
        var u = k / K;
        ringPoint(rings[i], u * TAU, p);
        if (warp) warp(p, rings[i], k);
        row.push(mesh.pt(p[0], p[1], p[2], u, v));
        uvRow.push(u, v);
      }
      grid.push(row);
      guv.push(uvRow);
    }
    var last = ringCount - 1;
    for (i = 0; i < last; i++) {
      for (k = 0; k < K; k++) {
        var k2 = (k + 1) % K;
        mesh.quad(grid[i][k], grid[i][k2], grid[i + 1][k2], grid[i + 1][k], regFn(i, k));
      }
    }
    if (capLo) {
      var pl = mesh.pt(capLo[0], capLo[1], capLo[2], 0.5, 0);
      for (k = 0; k < K; k++) mesh.tri(pl, grid[0][(k + 1) % K], grid[0][k], regFn(0, k));
    }
    if (capHi) {
      var ph = mesh.pt(capHi[0], capHi[1], capHi[2], 0.5, 1);
      for (k = 0; k < K; k++) mesh.tri(ph, grid[last][k], grid[last][(k + 1) % K], regFn(Math.max(0, last - 1), k));
    }
  }

  /* Resample a ring list onto a denser, smoothed spine.
   *
   * sweep() lofts straight quads between consecutive rings, so a limb built
   * from ten landmark rings has a ten-segment polyline for a silhouette: every
   * landmark shows up as a visible kink, and the arm reads as a stack of cones
   * rather than an arm. buildTorso already solves this by sampling densely and
   * running a 1-2-1 kernel over the profile — this is the same treatment,
   * packaged so the limbs, neck and head can share it.
   *
   * Linear densify then 1-2-1, deliberately, not a spline: a spline overshoots
   * at shelf landmarks like the acromion and invents bulges that no landmark
   * asked for. The kernel only ever removes curvature, so the surface stays
   * inside the measured envelope.
   *
   * Every field that varies along the sweep is carried together — centre, both
   * radii and the superellipse exponent. Smoothing the centre alone would slide
   * the surface off its radii and pinch the joints. Endpoints are pinned so the
   * caps still meet grid[0] and grid[last] exactly, and ky is rewritten from
   * the new centre because every regFn classifies rings by their own Y. */
  function smoothRings(rings, subdiv, passes) {
    var n = rings.length;
    if (n < 3 || subdiv < 2) return rings;

    function lerpRing(a, b, t) {
      var s = 1 - t;
      var cy = a.c[1] * s + b.c[1] * t;
      return {
        c: [a.c[0] * s + b.c[0] * t, cy, a.c[2] * s + b.c[2] * t],
        u: [a.u[0] * s + b.u[0] * t, a.u[1] * s + b.u[1] * t, a.u[2] * s + b.u[2] * t],
        v: [a.v[0] * s + b.v[0] * t, a.v[1] * s + b.v[1] * t, a.v[2] * s + b.v[2] * t],
        ru: a.ru * s + b.ru * t,
        rv: a.rv * s + b.rv * t,
        rvN: a.rvN * s + b.rvN * t,
        n: a.n * s + b.n * t,
        ky: cy
      };
    }

    var out = [], i, j;
    for (i = 0; i < n - 1; i++) {
      for (j = 0; j < subdiv; j++) out.push(lerpRing(rings[i], rings[i + 1], j / subdiv));
    }
    out.push(lerpRing(rings[n - 1], rings[n - 1], 0));   // exact final endpoint

    var m = out.length, p, cur, prev, next, w;
    for (p = 0; p < (passes || 2); p++) {
      var next0 = out.slice();
      for (i = 1; i < m - 1; i++) {
        prev = out[i - 1]; cur = out[i]; next = out[i + 1];
        w = {
          c: [(prev.c[0] + 2 * cur.c[0] + next.c[0]) * 0.25,
              (prev.c[1] + 2 * cur.c[1] + next.c[1]) * 0.25,
              (prev.c[2] + 2 * cur.c[2] + next.c[2]) * 0.25],
          u: cur.u, v: cur.v,
          ru: (prev.ru + 2 * cur.ru + next.ru) * 0.25,
          rv: (prev.rv + 2 * cur.rv + next.rv) * 0.25,
          rvN: (prev.rvN + 2 * cur.rvN + next.rvN) * 0.25,
          n: (prev.n + 2 * cur.n + next.n) * 0.25,
          ky: 0
        };
        w.ky = w.c[1];
        next0[i] = w;
      }
      out = next0;
    }
    return out;
  }

  /* Sector k is anterior when its centre lies within halfSpan sectors of +Z.
   * Splitting on the sector centre rather than on a vertex normal keeps the
   * seam a single clean column instead of a zig-zag, and lands it exactly on
   * the lateral midline for halfSpan = K/4. */
  function sectorFront(k, K, halfSpan) {
    var c = k + 0.5;
    return c < halfSpan || c > K - halfSpan;
  }

  /* bands: [[minY, region], ...] in descending minY order. */
  function band(bands, y) {
    for (var i = 0; i < bands.length; i++) if (y >= bands[i][0]) return bands[i][1];
    return bands[bands.length - 1][1];
  }

  /* ===========================================================================
   * 6. Body construction.
   * ========================================================================= */

  function sexParams(sex) {
    var s = sex === "female" ? "f" : "m";
    var y = {}, key;
    for (key in Y) if (Y.hasOwnProperty(key)) y[key] = Y[key][s];
    var rg = RING[s];
    var P = {
      s: s, y: y, ring: rg,
      /* glenohumeral joint centre: 0.012 H medial and 0.017 H inferior to the
       * acromion. Hanging the arm off the acromion itself makes the shoulder
       * hinge outside the body. */
      ghX: rg.acromion[0] / 2 - 0.012,
      ghY: y.acromion - 0.017,
      deltoidHalf: rg.deltoid[0] / 2,
      /* Bell et al. 1990, mid-ASIS origin convention: the hip joint centre sits
       * 0.36 * interASIS lateral, 0.30 distal, 0.19 posterior to the midpoint of
       * the ASISes. Reading those coefficients from the ASIS *point* instead
       * puts the femoral heads ~9 cm apart, which is anatomically impossible;
       * the mid-ASIS reading lands the HJC just above the trochanter, which is
       * the check you want. */
      interASIS: s === "m" ? 0.140 : 0.146,
      lordosis: ANG.lumbarLordosis[s] / ANG.lumbarLordosis.m,
      headH: (y.vertex - y.menton) * HEAD_INFLATION[s]
    };
    P.hjcX = P.interASIS * 0.36;
    P.hjcY = y.asis - P.interASIS * 0.30;
    P.hjcZ = -P.interASIS * 0.19 + 0.02;
    return P;
  }

  /* --- torso ---------------------------------------------------------------
   * Control points are [y, breadthX, depthZ, anteriorFraction, exponent]. The
   * anterior fraction splits the measured sagittal depth into a front and a back
   * half-depth: the trunk is not symmetric about its spine and pretending it is
   * costs you the buttock and the belly.
   *
   * Two deliberate departures from a literal read of the tables:
   *  - The iliac crest soft breadth (0.175 M at y 0.618) is 12 mm wider than the
   *    natural waist 6 mm below it (0.163 at 0.612). Built literally that is a
   *    shelf. Both are real measurements of different things, so the crest
   *    control point is relocated to y 0.575 where it interpolates monotonically
   *    between hipMax and waist and reads as the pelvic flare it describes.
   *  - The acromion ring is narrower than biacromial 0.2261. Biacromial is bone
   *    to bone across the acromions; the silhouette out to bideltoid 0.276 is
   *    supplied by the deltoid caps on the arms.
   */
  function torsoControl(P) {
    var y = P.y, rg = P.ring, s = P.s;
    var ctrl;
    if (s === "m") {
      ctrl = [
        [0.452, 0.1180, 0.1150, 0.34, 2.40],
        [y.crotch, 0.1560, 0.1330, 0.38, 2.45],
        [y.hipMax, rg.hipMax[0], rg.hipMax[1], 0.42, rg.hipMax[2]],
        [0.545, 0.1880, 0.1310, 0.45, 2.45],
        [0.575, rg.crest[0], rg.crest[1], 0.48, rg.crest[2]],
        [y.omphalion, rg.navel[0], rg.navel[1], 0.55, rg.navel[2]],
        [y.waist, rg.waist[0], rg.waist[1], 0.53, rg.waist[2]],
        [y.rib10, 0, 0, 0.50, 0],                       /* filled in below */
        [y.xiphoid, rg.xiphoid[0], rg.xiphoid[1], 0.50, rg.xiphoid[2]],
        [y.nipple, rg.nipple[0], rg.nipple[1], 0.52, rg.nipple[2]],
        [y.axilla, rg.axilla[0], rg.axilla[1], 0.50, rg.axilla[2]],
        [0.800, 0.1740, 0.1180, 0.49, 2.30],
        [0.812, 0.1930, 0.1040, 0.48, 2.10],
        [y.acromion, 0.2000, rg.acromion[1], 0.48, rg.acromion[2]],
        [0.832, 0.1820, 0.0940, 0.48, 2.10],
        [0.842, 0.1420, 0.0880, 0.48, 2.10],
        [0.856, 0.0900, 0.0800, 0.48, 2.10]
      ];
    } else {
      ctrl = [
        [0.450, 0.1300, 0.1230, 0.33, 2.50],
        [y.crotch, 0.1720, 0.1420, 0.37, 2.55],
        [y.hipMax, rg.hipMax[0], rg.hipMax[1], 0.40, rg.hipMax[2]],
        [0.545, 0.2050, 0.1350, 0.44, 2.50],
        [0.575, rg.crest[0], rg.crest[1], 0.48, rg.crest[2]],
        [y.omphalion, rg.navel[0], rg.navel[1], 0.55, rg.navel[2]],
        [y.waist, rg.waist[0], rg.waist[1], 0.53, rg.waist[2]],
        [y.rib10, 0, 0, 0.50, 0],
        [0.712, rg.underbust[0], rg.underbust[1], 0.50, rg.underbust[2]],
        [y.xiphoid, rg.xiphoid[0], rg.xiphoid[1], 0.50, rg.xiphoid[2]],
        /* chest WALL at bust height: the measured bust breadth/depth includes
         * the breast, which is added afterwards as a displacement, so using the
         * measured ring here would double-count it. */
        [y.nipple, 0.1660, 0.1200, 0.50, 2.40],
        [y.axilla, rg.axilla[0], rg.axilla[1], 0.50, rg.axilla[2]],
        [0.800, 0.1660, 0.1100, 0.49, 2.30],
        [0.812, 0.1860, 0.0980, 0.48, 2.10],
        [y.acromion, 0.1930, rg.acromion[1], 0.48, rg.acromion[2]],
        [0.832, 0.1760, 0.0880, 0.48, 2.10],
        [0.842, 0.1360, 0.0820, 0.48, 2.10],
        [0.856, 0.0840, 0.0740, 0.48, 2.10]
      ];
    }
    /* Infrasternal angle, made geometric. A 95 deg costal arch means the lower
     * ribs stay wide almost down to rib 10; a 75 deg arch means the thorax is a
     * narrow inverted V that only widens near the xiphoid. Express it as how far
     * the rib-10 ring has already travelled from waist to xiphoid: f = 0.85 for
     * 95 deg, 0.45 for 75 deg. This is the single most effective sex cue after
     * the hip, and far more effective than widening the shoulders. */
    var f = 0.45 + (ANG.costalAngle[s] - 75) / 20 * 0.40;
    for (var i = 0; i < ctrl.length; i++) {
      if (ctrl[i][0] !== y.rib10) continue;
      var w = null, x = null;
      for (var j = 0; j < ctrl.length; j++) {
        if (ctrl[j][0] === y.waist) w = ctrl[j];
        if (ctrl[j][0] === y.xiphoid) x = ctrl[j];
      }
      ctrl[i][1] = w[1] + (x[1] - w[1]) * f;
      ctrl[i][2] = w[2] + (x[2] - w[2]) * f;
      ctrl[i][4] = 2.3 + 0.2 * f;
    }
    return ctrl;
  }

  /* Sagittal offset of the ring centres: the spinal curve. Amplitude scales
   * with the lordosis angle (33 deg M, 40 deg F) — in profile this is the
   * difference between a straight back and a swayed one, and it is the strongest
   * side-view sex cue there is. */
  function spineZ(y, k) {
    var c = [[0.450, -0.004], [0.560, 0.004], [0.612, 0.007], [0.700, 0.000],
             [0.780, -0.005], [0.856, -0.009]];
    if (y <= c[0][0]) return c[0][1] * k;
    for (var i = 1; i < c.length; i++) {
      if (y <= c[i][0]) {
        var t = (y - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
        t = t * t * (3 - 2 * t);
        return lerp(c[i - 1][1], c[i][1], t) * k;
      }
    }
    return c[c.length - 1][1] * k;
  }

  function gauss(v, c, s) { var d = (v - c) / s; return Math.exp(-d * d); }

  function torsoWarp(P) {
    var s = P.s;
    var bustAmp = s === "f" ? RING.f.bustProminence : 0;
    var bustX = s === "f" ? RING.f.bustPointSep / 2 : 0;
    var bustY = P.y.nipple;
    var gluteAmp = s === "f" ? 0.018 : 0.013;
    var gluteX = P.ring.hipMax[0] * 0.28;
    var gluteY = P.y.hipMax - 0.008;
    return function (p, r) {
      var relB = (r.c[2] - p[2]) / r.rvN;
      if (relB > 0) {
        var g = gauss(Math.abs(p[0]), gluteX, 0.055) * gauss(p[1], gluteY, 0.050);
        p[2] -= gluteAmp * g * Math.pow(clamp(relB, 0, 1), 0.6);
      }
      if (bustAmp > 0) {
        var relF = (p[2] - r.c[2]) / r.rv;
        if (relF > 0) {
          var b = gauss(Math.abs(p[0]), bustX, 0.058) * gauss(p[1], bustY, 0.052);
          /* fade to nothing at the lateral midline so the bulge never becomes a
           * lip on the silhouette edge */
          var w = bustAmp * b * Math.pow(clamp(relF, 0, 1), 0.5);
          p[2] += w;
          p[0] += w * 0.35 * (p[0] < 0 ? -1 : 1);
        }
      }
    };
  }

  function buildTorso(mesh, P) {
    var ctrl = torsoControl(P);
    var K = 42;
    /* Sample the control profile densely, then smooth. Linear interpolation
     * between landmarks leaves a visible crease at every control point, and a
     * spline overshoots at the acromion shelf; passes of a 1-2-1 kernel round
     * the creases without inventing bulges.
     *
     * Grid and pass count are chosen together. Repeating a 1-2-1 kernel N times
     * on a grid of spacing h approximates a Gaussian of sigma ~ sqrt(N/4)*h, so
     * halving the spacing without raising N would tessellate finer while
     * actually smoothing LESS. 5 mm with 20 passes gives sigma ~11 mm: twice
     * the tessellation of the old 10 mm/4 (no visible faceting) and a slightly
     * wider kernel, so the landmark creases soften rather than just subdivide.
     *
     * Sigma is kept near a centimetre on purpose. Push it much past that and
     * the acromion shelf and the iliac crest wash out — the figure stops
     * reading as a body with a ribcage and starts reading as a bottle. */
    var GRID = 0.005, PASSES = 20;
    var ys = [], i, k;
    var boundaries = [0.806, 0.720, 0.700, 0.640, 0.620, 0.555, 0.540];
    for (i = 0; i < ctrl.length; i++) ys.push(ctrl[i][0]);
    for (i = 0; i < boundaries.length; i++) {
      if (boundaries[i] > ctrl[0][0] && boundaries[i] < ctrl[ctrl.length - 1][0]) ys.push(boundaries[i]);
    }
    ys.sort(function (a, b) { return a - b; });
    var full = [];
    for (i = 0; i < ys.length; i++) {
      if (i > 0) {
        var gap = ys[i] - ys[i - 1];
        var steps = Math.ceil(gap / GRID);
        for (k = 1; k < steps; k++) full.push(ys[i - 1] + gap * k / steps);
      }
      full.push(ys[i]);
    }
    var bx = [], bz = [], af = [], ex = [];
    for (i = 0; i < full.length; i++) {
      var y = full[i], a = ctrl[0], b = ctrl[ctrl.length - 1], j;
      for (j = 0; j < ctrl.length - 1; j++) {
        if (y >= ctrl[j][0] && y <= ctrl[j + 1][0]) { a = ctrl[j]; b = ctrl[j + 1]; break; }
      }
      var t = b[0] === a[0] ? 0 : (y - a[0]) / (b[0] - a[0]);
      bx.push(lerp(a[1], b[1], t)); bz.push(lerp(a[2], b[2], t));
      af.push(lerp(a[3], b[3], t)); ex.push(lerp(a[4], b[4], t));
    }
    /* `af` is smoothed with the rest now. It splits each ring's depth into an
     * anterior and a posterior radius, so a kink in af is a crease running
     * down the flank exactly where the front and back halves meet — the one
     * seam a viewer looks straight at. Leaving it linear while smoothing bx
     * and bz was why the waist still read as faceted after the other three
     * were rounded. */
    for (var pass = 0; pass < PASSES; pass++) {
      var nbx = bx.slice(), nbz = bz.slice(), nex = ex.slice(), naf = af.slice();
      for (i = 1; i < full.length - 1; i++) {
        nbx[i] = 0.25 * bx[i - 1] + 0.5 * bx[i] + 0.25 * bx[i + 1];
        nbz[i] = 0.25 * bz[i - 1] + 0.5 * bz[i] + 0.25 * bz[i + 1];
        nex[i] = 0.25 * ex[i - 1] + 0.5 * ex[i] + 0.25 * ex[i + 1];
        naf[i] = 0.25 * af[i - 1] + 0.5 * af[i] + 0.25 * af[i + 1];
      }
      bx = nbx; bz = nbz; ex = nex; af = naf;
    }
    var rings = [];
    for (i = 0; i < full.length; i++) {
      var cz = spineZ(full[i], P.lordosis);
      rings.push(ring(0, full[i], cz, bx[i] / 2, bz[i] * af[i], bz[i] * (1 - af[i]), ex[i], 0));
    }

    var front = [[0.806, R.shoulder], [0.720, R.chest], [0.640, R.upper_abdomen],
                 [0.555, R.lower_abdomen], [-1, R.pelvis]];
    var back = [[0.806, R.shoulder], [0.700, R.upper_back], [0.620, R.mid_back],
                [0.540, R.lower_back], [-1, R.glutes]];
    function regFn(i, k) {
      var y = (rings[i].ky + rings[i + 1].ky) * 0.5;
      return sectorFront(k, K, K / 4) ? band(front, y) : band(back, y);
    }
    var lo = full[0], hi = full[full.length - 1];
    sweep(mesh, rings, K, regFn,
      [0, lo - 0.018, spineZ(lo, P.lordosis) - 0.008],
      [0, hi + 0.012, spineZ(hi, P.lordosis)],
      torsoWarp(P));
  }

  /* --- head and neck -------------------------------------------------------
   * The 7.5-head canon wants a 0.1333 H head; ANSUR says 0.127 H (M). Keeping
   * the menton at its anthropometric height and inflating the cranium about it
   * puts the crown at ~1.006 H rather than exactly 1.000. That is the honest
   * resolution: every vertical landmark hangs off the menton, so moving the chin
   * to satisfy the canon would break all of them. The extra 0.6% is absorbed by
   * the camera framing.
   *
   * No face. Section 2 gives a skull box and a jaw width, and that is not a
   * face; a body map that fakes one lands in the uncanny valley for no gain.
   * The jaw ratio (bigonial / head breadth, 0.73 M vs 0.69 F) is carried
   * because it is a real dimorphism cue at close zoom.
   */
  function buildHead(mesh, P) {
    var K = 30, y0 = P.y.menton, H = P.headH;
    var RU = P.ring.head[0] / 2, RV = P.ring.head[1] / 2;
    var jaw = P.ring.head[0] * ANG.jawRatio[P.s] / 2;
    var zy = P.ring.bizygomatic / 2;
    var cz = 0.004;
    /* [t (menton->crown), half-breadth, anterior half-depth, posterior half-depth, n] */
    var rows = [
      [0.02, RU * 0.67, RV * 0.71, RV * 0.64, 2.5],
      [0.10, jaw, RV * 0.89, RV * 0.77, 2.4],
      [0.24, zy, RV * 1.00, RV * 0.89, 2.3],
      [0.43, RU, RV, RV, 2.3],
      [0.60, RU * 0.98, RV * 0.94, RV * 0.99, 2.3],
      [0.76, RU * 0.88, RV * 0.81, RV * 0.86, 2.2],
      [0.89, RU * 0.66, RV * 0.59, RV * 0.63, 2.2],
      [0.97, RU * 0.35, RV * 0.31, RV * 0.33, 2.2]
    ];
    var rings = [];
    for (var i = 0; i < rows.length; i++) {
      var y = y0 + rows[i][0] * H;
      /* chin carried forward, crown carried back: a straight cylinder of skull
       * reads as a helmet */
      var lean = cz + (1 - rows[i][0]) * 0.012 - rows[i][0] * 0.004;
      rings.push(ring(0, y, lean, rows[i][1], rows[i][2], rows[i][3], rows[i][4], 0));
    }
    rings = smoothRings(rings, 3, 2);
    function regFn(i, k) { return sectorFront(k, K, 6) ? R.head : R.back_head; }
    sweep(mesh, rings, K, regFn,
      [0, y0 - 0.014, cz + 0.006],
      [0, y0 + H, cz - 0.004], null);
  }

  function buildNeck(mesh, P) {
    var K = 24, rg = P.ring.neck;
    var rx = rg[0] / 2, rz = rg[1] / 2, cz = -0.008;
    var rows = [
      [0.836, 1.22, 1.15], [0.850, 1.06, 1.04],
      [0.864, 1.00, 1.00], [0.876, 0.94, 0.96]
    ];
    var rings = [];
    for (var i = 0; i < rows.length; i++) {
      rings.push(ring(0, rows[i][0], cz, rx * rows[i][1], rz * rows[i][2], rz * rows[i][2], rg[2], 0));
    }
    rings = smoothRings(rings, 3, 2);
    function regFn() { return R.neck; }
    sweep(mesh, rings, K, regFn, [0, 0.826, cz], [0, 0.884, cz], null);
  }

  /* --- arm, hand -----------------------------------------------------------
   * The arm hangs pronated (palms to the thighs). Two consequences:
   *  - The wrist's measured breadth (0.0325 M) is radioulnar, so in this pose it
   *    lies in the sagittal plane; the wrist and hand rings swap X and Z.
   *  - The carrying angle is the pronated 4/5 deg, not the supinated 11/14.
   *    Applying the supinated value here makes the figure look bow-armed.
   * Humeral abduction is set so the forearm clears the waist by ~1 cm; the
   * female figure needs ~2 deg more of it because her hips are wider.
   */
  function armAxis(P) {
    var abd = ANG.humeralAbduction[P.s] * D2R;
    var fore = abd + ANG.carryingPronated[P.s] * D2R;
    var ghX = P.ghX, ghY = P.ghY;
    var elbowX = ghX + (ghY - P.y.radiale) * Math.tan(abd);
    var wristX = elbowX + (P.y.radiale - P.y.stylion) * Math.tan(fore);
    return function (y) {
      if (y >= P.y.radiale) return ghX + (ghY - y) * Math.tan(abd);
      if (y >= P.y.stylion) return elbowX + (P.y.radiale - y) * Math.tan(fore);
      return wristX;    /* the hand hangs plumb below the wrist */
    };
  }

  function buildArm(mesh, P, side) {
    var K = 24, rg = P.ring, y = P.y;
    var ua = rg.upperArm, fa = rg.forearm, wr = rg.wrist;
    var del = P.deltoidHalf - P.ghX;      /* deltoid reaches bideltoid/2 exactly */
    var ax = armAxis(P);
    /* [y, half-X, anterior half-Z, posterior half-Z, n] */
    var rows = [
      [P.ghY, del, del * 1.20, del * 1.15, 2.1],
      [y.axilla - 0.005, ua[0] / 2 * 1.16, ua[1] / 2 * 1.20, ua[1] / 2 * 1.22, 2.1],
      [0.740, ua[0] / 2, ua[1] / 2, ua[1] / 2, ua[2]],
      [0.690, ua[0] / 2 * 0.96, ua[1] / 2 * 0.96, ua[1] / 2 * 0.98, 2.1],
      [y.radiale, ua[0] / 2 * 0.93, fa[1] / 2 * 1.04, fa[1] / 2 * 1.08, 2.2],
      [y.radiale - 0.025, fa[0] / 2, fa[1] / 2, fa[1] / 2, fa[2]],
      [(y.radiale + y.stylion) / 2, fa[0] / 2 * 0.80, fa[1] / 2 * 0.84, fa[1] / 2 * 0.82, 2.1],
      /* X/Z swapped from here down: pronated forearm */
      [y.stylion, wr[1] / 2, wr[0] / 2, wr[0] / 2, wr[2]]
    ];
    var rings = [], i;
    for (i = rows.length - 1; i >= 0; i--) {          /* ascending Y for the sweep */
      var r = rows[i];
      rings.push(ring(side * ax(r[0]), r[0], 0.004, r[1], r[2], r[3], r[4], 0));
    }
    /* deltoid cap: a dome rising above the joint centre so the shoulder reads as
     * a cap rather than a cut-off cylinder */
    rings.push(ring(side * ax(P.ghY), P.ghY + 0.012, 0.004, del * 0.88, del * 1.05, del * 1.02, 2.1, 0));
    rings.push(ring(side * ax(P.ghY), P.ghY + 0.021, 0.004, del * 0.62, del * 0.72, del * 0.70, 2.1, 0));
    rings = smoothRings(rings, 4, 3);
    function regFn(i) {
      return rings[i].ky >= y.axilla - 0.005 ? R.shoulder : R.arm;
    }
    sweep(mesh, rings, K, regFn,
      [side * ax(y.stylion), y.stylion - 0.010, 0.004],
      [side * ax(P.ghY), P.ghY + 0.028, 0.004], null);
  }

  function buildHand(mesh, P, side) {
    var K = 24, y = P.y, hb = P.ring.hand[0] / 2, ht = P.ring.hand[1] / 2;
    var wr = P.ring.wrist;
    var ax = armAxis(P);
    var top = y.stylion, bot = y.dactylion, len = top - bot;
    /* [t from wrist, half-thickness (X), half-breadth (Z), n] — no fingers.
     * At the size this figure is ever drawn, individual digits are noise; a
     * paddle with a rounded tip reads correctly and costs 40 triangles. */
    var rows = [
      [0.00, wr[1] / 2 * 1.00, wr[0] / 2 * 1.00, 2.2],
      [0.14, ht * 1.20, hb * 0.88, 2.3],
      [0.32, ht, hb, 2.4],
      [0.60, ht * 0.95, hb * 0.98, 2.4],
      [0.80, ht * 0.86, hb * 0.90, 2.3],
      [0.93, ht * 0.70, hb * 0.70, 2.2]
    ];
    var rings = [], x = side * ax(top);
    for (var i = rows.length - 1; i >= 0; i--) {
      var yy = top - rows[i][0] * len;
      rings.push(ring(x, yy, 0.004, rows[i][1], rows[i][2], rows[i][2], rows[i][3], 0));
    }
    rings = smoothRings(rings, 3, 2);
    function regFn() { return R.hand; }
    sweep(mesh, rings, K, regFn, [x, bot, 0.004], [x, top + 0.008, 0.004], null);
  }

  /* --- leg, foot -----------------------------------------------------------
   * Order matters and these do not commute: hip joint centre, then femoral
   * obliquity (knee moves medial), then tibiofemoral valgus (ankle moves back
   * out), then tibial torsion about the shank axis, then foot progression.
   *
   * The Q angle is deliberately NOT applied as a joint angle. It is a patellar
   * tracking measure between three landmarks (ASIS, patella, tibial tuberosity);
   * feeding 13-17 deg into the knee as valgus double-counts the tibiofemoral
   * valgus that is already there and produces a knock-kneed figure. The wider
   * female read comes out of hip breadth plus the 1 deg extra obliquity, which
   * is what actually drives the silhouette.
   */
  function legAxis(P) {
    var ob = ANG.femoralObliquity[P.s] * D2R;
    var vg = ANG.tibiofemoralValgus[P.s] * D2R;
    var kneeX = P.hjcX - (P.hjcY - P.y.knee) * Math.tan(ob);
    var ankleX = kneeX + (P.y.knee - P.y.ankleJC) * Math.tan(vg);
    return {
      kneeX: kneeX, ankleX: ankleX,
      at: function (y) {
        if (y >= P.y.knee) return lerp(kneeX, P.hjcX, clamp((y - P.y.knee) / (P.hjcY - P.y.knee), 0, 1));
        return lerp(kneeX, ankleX, clamp((P.y.knee - y) / (P.y.knee - P.y.ankleJC), 0, 1));
      }
    };
  }

  function buildLeg(mesh, P, side) {
    var K = 30, y = P.y, rg = P.ring;
    var tt = rg.thighTop, mt = rg.midThigh, kn = rg.knee, cf = rg.calfMax, an = rg.ankle;
    var A = legAxis(P);
    /* Tibial torsion is real but 22-26 deg of visible twist on the skin reads as
     * a deformity; the surface only carries ~40% of it, the rest lives in the
     * foot progression angle below. */
    var tors = ANG.tibialTorsion[P.s] * D2R * 0.4;
    /* [y, half-X, anterior half-Z, posterior half-Z, n] */
    var rows = [
      [P.hjcY, tt[0] / 2 * 0.93, tt[1] / 2 * 1.00, tt[1] / 2 * 1.12, 2.2],
      [y.hipMax, tt[0] / 2 * 1.04, tt[1] / 2 * 1.00, tt[1] / 2 * 1.14, 2.2],
      [y.gluteFold + 0.008, tt[0] / 2 * 1.00, tt[1] / 2 * 0.95, tt[1] / 2 * 1.05, tt[2]],
      [0.430, tt[0] / 2 * 0.93, tt[1] / 2 * 0.90, tt[1] / 2 * 0.98, 2.2],
      [y.midThigh, mt[0] / 2, mt[1] / 2 * 0.95, mt[1] / 2 * 1.05, mt[2]],
      [0.330, mt[0] / 2 * 0.84, mt[1] / 2 * 0.86, mt[1] / 2 * 0.90, 2.2],
      [y.knee + 0.022, kn[0] / 2 * 1.08, kn[1] / 2 * 1.02, kn[1] / 2 * 0.94, 2.3],
      [y.knee, kn[0] / 2, kn[1] / 2 * 1.06, kn[1] / 2 * 0.94, kn[2]],
      [y.knee - 0.022, kn[0] / 2 * 0.99, kn[1] / 2 * 0.96, kn[1] / 2 * 1.06, 2.3],
      [0.225, cf[0] / 2 * 0.95, cf[1] / 2 * 0.82, cf[1] / 2 * 1.10, 2.2],
      [y.calfMax, cf[0] / 2, cf[1] / 2 * 0.80, cf[1] / 2 * 1.20, cf[2]],
      [0.120, an[0] / 2 * 1.34, an[1] / 2 * 1.24, an[1] / 2 * 1.46, 2.2],
      [0.075, an[0] / 2, an[1] / 2 * 0.95, an[1] / 2 * 1.05, an[2]],
      [0.058, an[0] / 2 * 0.95, an[1] / 2 * 0.92, an[1] / 2 * 1.00, 2.2]
    ];
    var rings = [], i;
    for (i = rows.length - 1; i >= 0; i--) {
      var r = rows[i];
      var t = clamp((y.knee - r[0]) / (y.knee - y.ankleJC), 0, 1);
      rings.push(ring(side * A.at(r[0]), r[0], 0.0, r[1], r[2], r[3], r[4], side * tors * t));
    }
    var front = [[0.490, R.hip], [0.315, R.leg], [0.255, R.knee], [0.078, R.leg], [-1, R.foot]];
    var back = [[0.490, R.hip], [0.315, R.hamstring], [0.255, R.knee], [0.078, R.calf], [-1, R.foot]];
    rings = smoothRings(rings, 4, 3);
    function regFn(i, k) {
      var yy = (rings[i].ky + rings[i + 1].ky) * 0.5;
      return sectorFront(k, K, K / 4) ? band(front, yy) : band(back, yy);
    }
    sweep(mesh, rings, K, regFn,
      [side * A.ankleX, 0.048, 0.004],
      [side * A.at(P.hjcY), P.hjcY + 0.020, 0.0], null);
  }

  function buildFoot(mesh, P, side) {
    var K = 21, y = P.y;
    var fb = P.ring.foot[0] / 2, L = P.ring.footLen;
    var A = legAxis(P);
    var phi = side * ANG.footProgression[P.s] * D2R;
    var co = Math.cos(phi), si = Math.sin(phi);
    var ax = side * A.ankleX, az = 0.004;
    var midY = 0.028;
    /* swept along +Z from heel to toe; [dz, half-breadth, height above the
     * midline, depth below it]. rvDn ends at the sole, y = 0. */
    var rows = [
      [-0.042, fb * 0.62, 0.030, midY],
      [-0.028, fb * 0.84, 0.040, midY],
      [-0.008, fb * 0.92, 0.048, midY],
      [0.018, fb * 0.97, 0.038, midY],
      [0.052, fb, 0.024, midY],
      [0.086, fb * 0.92, 0.016, midY],
      [L - 0.045, fb * 0.66, 0.010, midY]
    ];
    var rings = [];
    for (var i = 0; i < rows.length; i++) {
      var dz = rows[i][0];
      rings.push(ringXY(ax + dz * si, midY, az + dz * co, rows[i][1], rows[i][2], rows[i][3], 3.0, phi));
    }
    function regFn() { return R.foot; }
    var hz = rows[0][0] - 0.008, tz = rows[rows.length - 1][0] + 0.010;
    sweep(mesh, rings, K, regFn,
      [ax + hz * si, midY + 0.004, az + hz * co],
      [ax + tz * si, midY - 0.008, az + tz * co], null);
    /* the shank ends at y 0.058 inside the instep, so nothing to stitch: the
     * surfaces interpenetrate, which is what an ankle looks like anyway */
    void y;
  }

  function buildBody(sex) {
    var P = sexParams(sex);
    var mesh = new Mesh();
    buildTorso(mesh, P);
    buildNeck(mesh, P);
    buildHead(mesh, P);
    for (var s = -1; s <= 1; s += 2) {
      buildArm(mesh, P, s);
      buildHand(mesh, P, s);
      buildLeg(mesh, P, s);
      buildFoot(mesh, P, s);
    }
    return mesh.finish();
  }

  /* ===========================================================================
   * 7. Shaders.
   * ========================================================================= */

var VS = [
    "attribute vec3 aPos;",
    "attribute vec3 aNrm;",
    "attribute vec2 aUV;",
    "attribute float aReg;",
    "uniform mat4 uMVP;",
    "uniform mat4 uMV;",
    "uniform mat3 uNM;",
    "uniform float uSel;",
    "uniform float uHov;",
    "uniform float uTime;",
    "uniform float uBreath;",
    "uniform float uSway;",
    "uniform float uMicroMotion;",
    "varying vec3 vN;",
    "varying vec3 vP;",
    "varying float vSel;",
    "varying float vHov;",
    "varying float vY;",
    "varying vec3 vWorldPos;",
    "varying vec2 vUV;",
    "void main() {",
    "  vN = uNM * aNrm;",
    "  vec4 worldPos = uMV * vec4(aPos, 1.0);",
    "  vP = worldPos.xyz;",
    "  vY = aPos.y;",
    "  vWorldPos = aPos;",
    "  vUV = aUV;",
    "  /* Local breathing displacement: chest/upper abdomen only. */",
    "  float breathMask = smoothstep(0.60, 0.68, vY) * (1.0 - smoothstep(0.80, 0.88, vY));",
    "  float breathOffset = (uBreath - 0.5) * 0.012 * breathMask;",
    "  vec3 displacedPos = aPos;",
    "  displacedPos.z += breathOffset;",
    "  displacedPos.y += breathOffset * 0.3;",
    "  vSel = step(abs(aReg - uSel), 0.25);",
    "  vHov = step(abs(aReg - uHov), 0.25);",
    "  gl_Position = uMVP * vec4(displacedPos, 1.0);",
    "}"
  ].join("\n");

var FS = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH",
    "precision highp float;",
    "#else",
    "precision mediump float;",
    "#endif",
    "uniform vec3 uBase;",
    "uniform vec3 uSelCol;",
    "uniform vec3 uHovCol;",
    "uniform vec3 uRimCol;",
    "uniform float uAmb;",
    "uniform float uSelMix;",
    "uniform float uHovMix;",
    "uniform float uTime;",
    "uniform float uBreath;",
    "uniform float uSway;",
    "uniform sampler2D uTexAlbedo;",
    "uniform sampler2D uTexNormal;",
    "uniform sampler2D uTexRough;",
    "uniform float uUseTextures;",
    "varying vec3 vN;",
    "varying vec3 vP;",
    "varying float vSel;",
    "varying float vHov;",
    "varying float vY;",
    "varying vec3 vWorldPos;",
    "varying vec2 vUV;",
    /* Lights in view space — stable, cinematic, no world-fixed rotation artifacts */
    "const vec3 KEY = vec3(-0.35, 0.68, 0.64);",
    "const vec3 FILL = vec3(0.48, -0.15, 0.45);",
    "const vec3 BACK = vec3(0.15, 0.15, -0.35);",
    "void main() {",
    "  vec3 N = normalize(vN);",
    "  vec3 V = normalize(-vP);",
    "  /* Sample textures if available */",
    "  vec3 texAlbedo = uBase;",
    "  vec3 texNormal = vec3(0, 0, 1);",
    "  float texRough = 0.55;",
    "  if (uUseTextures > 0.5) {",
    "    texAlbedo = texture2D(uTexAlbedo, vUV).rgb;",
    "    vec3 nMap = texture2D(uTexNormal, vUV).rgb * 2.0 - 1.0;",
    "    /* Perturb normal in view space (simplified - assumes UV tangent approx) */",
    "    N = normalize(N + nMap * 0.15);",
    "    texRough = texture2D(uTexRough, vUV).r;",
    "  }",
    "  /* Key light with subtle temporal variation for living feel */",
    "  float d = max(dot(N, normalize(KEY)), 0.0);",
    "  float f = max(dot(N, normalize(FILL)), 0.0);",
    "  float b = max(dot(N, normalize(BACK)), 0.0);",
    "  /* Non-linear Lambert for skin-like falloff */",
    "  float lit = uAmb + 0.58 * d * d * (1.6 - 0.6 * d) + 0.18 * f + 0.08 * b;",
    "  /* Fresnel rim — stronger at glancing angles, like subsurface scatter */",
    "  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);",
    "  float rim = fresnel * (0.65 + 0.25 * d);",
    "  /* Subsurface glow in thin areas (ears, nostrils) — fake SSS */",
    "  float sss = pow(1.0 - max(dot(N, vec3(0.0, 0.0, 1.0)), 0.0), 4.0) * 0.12;",
    "  /* Base color from texture or procedural */",
    "  vec3 col = texAlbedo * lit;",
    "  col += texAlbedo * sss * vec3(1.05, 0.98, 0.92);",
    "  /* Specular highlight (microfacet approx) */",
    "  float spec = pow(max(dot(N, normalize(KEY + V)), 0.0), 32.0 * (1.0 - texRough) + 4.0);",
    "  col += vec3(1.0, 0.95, 0.9) * spec * 0.15 * (1.0 - texRough);",
    "  /* Hover: warm glow, not a flat overlay */",
    "  float hov = vHov * 0.55 * uHovMix;",
    "  col = mix(col, uHovCol * (0.45 + 0.55 * lit) * (1.0 + fresnel * 0.3), hov);",
    "  /* Selection: tissue focus — deeper saturation, subtle pulse */",
    "  float sel = vSel * 0.75 * uSelMix;",
    "  col = mix(col, uSelCol * (0.55 + 0.65 * lit + fresnel * 0.25) * (1.0 + 0.15 * sin(uTime * 3.0)), sel);",
    "  /* Rim light — catches form edges */",
    "  col += uRimCol * rim * 0.55;",
    "  /* Subtle ambient occlusion fake — darken deep creases */",
    "  float ao = smoothstep(0.0, 0.35, vY) * 0.04;",
    "  col *= 1.0 - ao;",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  var PICK_VS = [
    "attribute vec3 aPos;",
    "attribute float aReg;",
    "uniform mat4 uMVP;",
    "varying float vReg;",
    "void main() { vReg = aReg; gl_Position = uMVP * vec4(aPos, 1.0); }"
  ].join("\n");

  /* Region id in the red channel, spaced 8 apart so nothing short of a broken
   * driver can round into a neighbouring id. 0 means background. */
  var PICK_FS = [
    "precision mediump float;",
    "varying float vReg;",
    "void main() {",
    "  gl_FragColor = vec4((vReg + 1.0) * 8.0 / 255.0, 0.0, 0.0, 1.0);",
    "}"
  ].join("\n");

  /* ===========================================================================
   * 8. GL helpers.
   * ========================================================================= */

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      if (global.console) console.warn("Human3D shader:", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function program(gl, vsrc, fsrc, attribs) {
    var vs = compile(gl, gl.VERTEX_SHADER, vsrc);
    var fs = compile(gl, gl.FRAGMENT_SHADER, fsrc);
    if (!vs || !fs) return null;
    var p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    for (var i = 0; i < attribs.length; i++) gl.bindAttribLocation(p, i, attribs[i]);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (global.console) console.warn("Human3D link:", gl.getProgramInfoLog(p));
      gl.deleteProgram(p);
      return null;
    }
    return p;
  }

  function uniforms(gl, p, names) {
    var u = {};
    for (var i = 0; i < names.length; i++) u[names[i]] = gl.getUniformLocation(p, names[i]);
    return u;
  }

  var FALLBACK = { base: "#f2dbcb", accent: "#c05a4a", soft: "#e8b4a0", line: "#d4a595" };

  function parseColor(str, fallback) {
    if (!str) return parseColor(fallback, "#888888");
    var s = String(str).trim();
    if (!s) return parseColor(fallback, "#888888");
    if (s.charAt(0) === "#") {
      if (s.length === 4) {
        return [parseInt(s[1] + s[1], 16) / 255, parseInt(s[2] + s[2], 16) / 255, parseInt(s[3] + s[3], 16) / 255];
      }
      if (s.length >= 7) {
        return [parseInt(s.substr(1, 2), 16) / 255, parseInt(s.substr(3, 2), 16) / 255, parseInt(s.substr(5, 2), 16) / 255];
      }
    }
    var m = s.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
    if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255];
    return parseColor(fallback, "#888888");
  }

  function luminance(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }

  /* ===========================================================================
   * 9. The instance.
   * ========================================================================= */

  function create(canvas, opts) {
    if (!canvas || !canvas.getContext) return null;
    opts = opts || {};

    var gl = null;
    try {
      var attrs = { alpha: true, antialias: true, depth: true, stencil: false,
                    premultipliedAlpha: true, preserveDrawingBuffer: false };
      gl = canvas.getContext("webgl", attrs) || canvas.getContext("experimental-webgl", attrs);
    } catch (e) { gl = null; }
    if (!gl) return null;

    var listeners = [];
    function on(target, type, fn, o) {
      target.addEventListener(type, fn, o);
      listeners.push([target, type, fn, o]);
    }

    var sex = opts.sex === "female" ? "female" : "male";
    var mesh = null, buffers = null, prog = null, pick = null, uni = null, puni = null;
    var pickFbo = null, pickTex = null, pickRb = null, pickW = 0, pickH = 0;
    var raf = 0, disposed = false, lost = false, dirty = true;

    /* camera.
       The vertical FOV is fixed at 32deg, so the framing is set entirely by
       dist. 1.95 gives strong hero presence, ~90% canvas fill.
       Slight pitch offset (0.12 rad = ~7 deg) gives a subtle hero low-angle.
       Slight yaw offset (0.15 rad = ~8.5 deg) breaks perfect symmetry. */
    var BASE_DIST = 1.95;
    var TARGET_Y_DEFAULT = 0.505;
    var yaw = 0.15, pitch = 0.12, dist = BASE_DIST;
    var yawT = 0.15, pitchT = 0.12, distT = BASE_DIST;
    var autoRotate = false;
    /* View transition (Front/Back/Left/Right). When setView() is called we
       set viewTargetYaw and let the frame loop ease toward it with kView,
       giving a calm professional glide instead of a jump. */
    var viewTargetYaw = null;
    var kView = 1 - Math.pow(3e-3, 1);  // calmer base for view transitions

    /* Camera look-at. `target` is the smoothed value the matrices read; targetT
     * is the desired value the loop eases toward. Easing the look-at — rather
     * than snapping it — is what makes a tap on, say, the knee read as a calm
     * downward glide instead of a cut. X and Z are kept at 0 so the figure never
     * drifts off-centre sideways; only the height reframes. */
    var target = [0, TARGET_Y_DEFAULT, 0];
    var targetT = [0, TARGET_Y_DEFAULT, 0];
    var targetCenter = [0, TARGET_Y_DEFAULT, 0];  // fixed world anchor for body root

    /* Selection-driven framing. focusActive is set by select() and eased in
     * the loop; while it is true the loop also nudges the camera a bit closer
     * (never farther than the user's own zoom) so the part sits a little
     * larger in frame. heightFocus is clamped here so the crown and soles
     * never leave the viewport. */
    var focusActive = false;

    /* Highlight mix factors in [0,1]. selMixCur is eased toward selMixT so a
     * selection fades in / out instead of popping; a gentle sinusoidal pulse
     * is folded in for a calm, "still there" heartbeat while a part is held. */
    var selMixT = 0, selMixCur = 0, selMixDraw = 0, hovMixT = 0, hovMixCur = 0;

    /* Micro-motion state — procedural, deterministic, film-quality */
    var time = 0;                    // global time in seconds
    var breathPhase = 0;             // breathing cycle [0, 1]
    var breathRate = 0.22;           // ~13 breaths/min — relaxed resting
    var swayPhase = 0;               // weight shift / postural sway
    var swayRate = 0.07;             // very slow, ~8 sec cycle
    var microPhase = 0;              // tiny high-freq living noise
    var microRate = 0.8;             // subtle high-freq
    var selectedRegionY = 0;         // Y of selected region for emphasis motion
    var selectionEmphasis = 0;       // 0-1, eases toward 1 when region selected

    var proj = m4(), view = m4(), mvp = m4(), nm = new Float32Array(9);

    /* highlight */
    var selIdx = -1, hovIdx = -1, lastHoverEmit = null;

    /* theme */
    var colBase = [0.95, 0.86, 0.79], colSel = [0.75, 0.35, 0.29];
    var colHov = [0.92, 0.78, 0.70], colRim = [0.98, 0.90, 0.85], ambient = 0.38;

    /* skin textures — generated procedurally, no external files */
    var texAlbedo = null, texNormal = null, texRough = null, texReady = false;

    function generateSkinTextures() {
      if (texReady) return;
      var size = 256;  // 256x256 = 64K pixels per map, ~200KB total for 3 maps
      var canvas = document.createElement("canvas");
      canvas.width = size; canvas.height = size;
      var ctx = canvas.getContext("2d");
      if (!ctx) { texReady = true; return; }

      var img = ctx.createImageData(size, size);
      var data = img.data;

      /* Deterministic pseudo-random for procedural noise */
      function rand(x, y, seed) {
        var n = Math.sin(x * 12.9898 + y * 78.233 + seed * 43758.5453) * 43758.5453;
        return n - Math.floor(n);
      }
      function fbm(x, y, octaves, lacunarity, gain, seed) {
        var sum = 0, amp = 1, freq = 1, max = 0;
        for (var i = 0; i < octaves; i++) {
          var xi = x * freq, yi = y * freq;
          var xi0 = Math.floor(xi), yi0 = Math.floor(yi);
          var fx = xi - xi0, fy = yi - yi0;
          var u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
          var a = rand(xi0, yi0, seed);
          var b = rand(xi0 + 1, yi0, seed);
          var c = rand(xi0, yi0 + 1, seed);
          var d = rand(xi0 + 1, yi0 + 1, seed);
          var v1 = a + (b - a) * u;
          var v2 = c + (d - c) * u;
          sum += (v1 + (v2 - v1) * v) * amp;
          max += amp;
          amp *= gain; freq *= lacunarity;
        }
        return sum / max;
      }

      /* Generate albedo: base skin tone + subtle variation + vascular hints */
      for (var y = 0; y < size; y++) {
        for (var x = 0; x < size; x++) {
          var u = x / size, v = y / size;
          var idx = (y * size + x) * 4;
          var baseR = 0.95, baseG = 0.86, baseB = 0.79;
          var noise = fbm(u * 8, v * 8, 4, 2.0, 0.5, 1.0);
          var varR = noise * 0.035;
          var varG = noise * 0.025;
          var varB = noise * 0.02;
          /* Subtle vascular (reddish) in thin areas - simulated by V coordinate */
          var vascular = Math.pow(Math.abs(v - 0.5) * 2, 3) * 0.015;
          data[idx] = Math.round((baseR + varR + vascular) * 255);
          data[idx + 1] = Math.round((baseG + varG) * 255);
          data[idx + 2] = Math.round((baseB + varB) * 255);
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      texAlbedo = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texAlbedo);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.generateMipmap(gl.TEXTURE_2D);

      /* Generate normal map: pore detail + fine wrinkles */
      for (y = 0; y < size; y++) {
        for (x = 0; x < size; x++) {
          var u = x / size, v = y / size;
          var idx = (y * size + x) * 4;
          var pores = fbm(u * 64, v * 64, 3, 2.0, 0.5, 2.0) * 0.015;
          var wrinkles = fbm(u * 16, v * 4, 2, 2.0, 0.5, 3.0) * 0.008;
          var bump = pores + wrinkles;
          var nx = (rand(u * 128, v, 4) - 0.5) * 0.01;
          var ny = (rand(u, v * 128, 5) - 0.5) * 0.01;
          var nz = 1.0 - bump;
          var len = Math.sqrt(nx * nx + ny * ny + nz * nz);
          data[idx] = Math.round((nx / len * 0.5 + 0.5) * 255);
          data[idx + 1] = Math.round((ny / len * 0.5 + 0.5) * 255);
          data[idx + 2] = Math.round((nz / len * 0.5 + 0.5) * 255);
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      texNormal = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texNormal);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.generateMipmap(gl.TEXTURE_2D);

      /* Generate roughness: oily T-zone, dry extremities, subtle variation */
      for (y = 0; y < size; y++) {
        for (x = 0; x < size; x++) {
          var u = x / size, v = y / size;
          var idx = (y * size + x) * 4;
          var base = 0.55;
          var noise = fbm(u * 4, v * 4, 3, 2.0, 0.5, 6.0) * 0.1;
          var tzone = Math.exp(-((u - 0.5) * (u - 0.5) + (v - 0.3) * (v - 0.3)) / 0.08) * -0.12;  // forehead/nose less rough
          var dry = Math.pow(Math.abs(v - 0.5) * 2, 4) * 0.15;  // hands/feet rougher
          var rough = clamp(base + noise + tzone + dry, 0.25, 0.85);
          data[idx] = Math.round(rough * 255);
          data[idx + 1] = Math.round(rough * 255);
          data[idx + 2] = Math.round(rough * 255);
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      texRough = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texRough);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.generateMipmap(gl.TEXTURE_2D);

      texReady = true;
    }

/* ---- GL object lifecycle ------------------------------------------- */

    function createBuffers() {
      buffers = {
        pos: gl.createBuffer(), nrm: gl.createBuffer(),
        uv: gl.createBuffer(), reg: gl.createBuffer(), idx: gl.createBuffer(), count: 0
      };
      uploadMesh();
    }

    function uploadMesh() {
      if (!mesh || !buffers) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.pos);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.position, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.nrm);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.normal, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.uv, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.reg);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.region, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.idx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
      buffers.count = mesh.count;
      dirty = true;
    }

    function initGL() {
      prog = program(gl, VS, FS, ["aPos", "aNrm", "aUV", "aReg"]);
      pick = program(gl, PICK_VS, PICK_FS, ["aPos", "aNrm", "aReg"]);
      if (!prog || !pick) return false;
      uni = uniforms(gl, prog, ["uMVP", "uMV", "uNM", "uSel", "uHov",
                                 "uBase", "uSelCol", "uHovCol", "uRimCol", "uAmb",
                                 "uSelMix", "uHovMix", "uTime", "uBreath", "uSway",
                                 "uTexAlbedo", "uTexNormal", "uTexRough",
                                 "uUseTextures"]);
      puni = uniforms(gl, pick, ["uMVP"]);
      createBuffers();
      generateSkinTextures();
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.frontFace(gl.CCW);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      return true;
    }

    function destroyPickTarget() {
      if (pickFbo) { gl.deleteFramebuffer(pickFbo); pickFbo = null; }
      if (pickTex) { gl.deleteTexture(pickTex); pickTex = null; }
      if (pickRb) { gl.deleteRenderbuffer(pickRb); pickRb = null; }
      pickW = pickH = 0;
    }

    function ensurePickTarget(w, h) {
      if (pickFbo && pickW === w && pickH === h) return true;
      destroyPickTarget();
      pickTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, pickTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      pickRb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, pickRb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      pickFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, pickFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pickTex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pickRb);
      var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) { destroyPickTarget(); return false; }
      pickW = w; pickH = h;
      return true;
    }

    /* ---- theme ---------------------------------------------------------- */

    function refreshTheme() {
      var cs = null;
      try { cs = global.getComputedStyle(canvas); } catch (e) { cs = null; }
      function prop(name, fb) {
        var v = cs ? cs.getPropertyValue(name) : "";
        return parseColor(v, fb);
      }
      var base = prop("--surface-2", FALLBACK.base);
      colSel = prop("--accent", FALLBACK.accent);
      colHov = prop("--accent-soft", FALLBACK.soft);
      colRim = prop("--line", FALLBACK.line);
      /* --surface-2 is a card fill, not a body colour. In the dark theme it is
       * near-black, and a Lambert term on near-black is just black, so lift it
       * toward a warm skin tone while keeping its hue. Light themes are left
       * alone (t == 0). */
      var lum = luminance(base);
      var t = clamp((0.42 - lum) / 0.42, 0, 1) * 0.65;
      colBase = [lerp(base[0], 0.95, t), lerp(base[1], 0.86, t), lerp(base[2], 0.79, t)];
      ambient = 0.32 + 0.18 * t;
      /* the hover tint has to survive on a dark body too */
      if (lum < 0.35 && luminance(colHov) < 0.30) {
        colHov = [lerp(colHov[0], colSel[0], 0.55), lerp(colHov[1], colSel[1], 0.55), lerp(colHov[2], colSel[2], 0.55)];
      }
      dirty = true;
    }

    /* ---- sizing --------------------------------------------------------- */

    function resize() {
      if (disposed) return;
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      var w = Math.max(1, Math.round((canvas.clientWidth || 300) * dpr));
      var h = Math.max(1, Math.round((canvas.clientHeight || 400) * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        destroyPickTarget();
      }
      dirty = true;
    }

    /* ---- camera --------------------------------------------------------- */

    function updateMatrices() {
      var w = canvas.width, h = canvas.height;
      m4perspective(proj, 32 * D2R, w / Math.max(1, h), 0.05, 20);
      var cp = Math.cos(pitch);
      var ex = target[0] + dist * Math.sin(yaw) * cp;
      var ey = target[1] + dist * Math.sin(pitch);
      var ez = target[2] + dist * Math.cos(yaw) * cp;
      m4lookAt(view, ex, ey, ez, target[0], target[1], target[2], 0, 1, 0);
      m4mul(mvp, proj, view);
      m3normal(nm, view);
    }

    function draw() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!buffers || !buffers.count) return;
      gl.useProgram(prog);
      bindAttribs(true);
      gl.uniformMatrix4fv(uni.uMVP, false, mvp);
      gl.uniformMatrix4fv(uni.uMV, false, view);
      gl.uniformMatrix3fv(uni.uNM, false, nm);
      gl.uniform1f(uni.uSel, selIdx);
      gl.uniform1f(uni.uHov, hovIdx);
      gl.uniform3fv(uni.uBase, colBase);
      gl.uniform3fv(uni.uSelCol, colSel);
      gl.uniform3fv(uni.uHovCol, colHov);
      gl.uniform3fv(uni.uRimCol, colRim);
      gl.uniform1f(uni.uAmb, ambient);
      gl.uniform1f(uni.uSelMix, selMixDraw);
      gl.uniform1f(uni.uHovMix, hovMixCur);
      gl.uniform1f(uni.uTime, time);
      gl.uniform1f(uni.uBreath, breathPhase);
      gl.uniform1f(uni.uSway, swayPhase);
      gl.uniform1f(uni.uUseTextures, texReady ? 1.0 : 0.0);
      if (texReady) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texAlbedo);
        gl.uniform1i(uni.uTexAlbedo, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texNormal);
        gl.uniform1i(uni.uTexNormal, 1);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, texRough);
        gl.uniform1i(uni.uTexRough, 2);
      }
      gl.drawElements(gl.TRIANGLES, buffers.count, gl.UNSIGNED_SHORT, 0);
    }

    function bindAttribs(withNormals) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.pos);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      if (withNormals) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers.nrm);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers.reg);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
      } else {
        /* Picking shader expects: aPos=0, aNrm=1, aReg=2 */
        gl.disableVertexAttribArray(1);
        gl.disableVertexAttribArray(2);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers.reg);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.idx);
    }

    var pixel = new Uint8Array(4);

    /* Render the pick buffer and read one pixel. Called at most once per frame
     * and only when the pointer or the camera has actually moved — a full
     * offscreen pass per frame for a hover effect is not a trade worth making. */
    function pickAt(cssX, cssY) {
      if (!buffers || !buffers.count || lost) return null;
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      var sx = canvas.width / rect.width, sy = canvas.height / rect.height;
      var px = Math.round((cssX - rect.left) * sx);
      var py = Math.round((cssY - rect.top) * sy);
      if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return null;
      if (!ensurePickTarget(canvas.width, canvas.height)) return null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, pickFbo);
      gl.viewport(0, 0, pickW, pickH);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(pick);
      bindAttribs(false);
      gl.uniformMatrix4fv(puni.uMVP, false, mvp);
      gl.drawElements(gl.TRIANGLES, buffers.count, gl.UNSIGNED_SHORT, 0);
      /* GL's origin is bottom-left, the DOM's is top-left */
      gl.readPixels(px, pickH - 1 - py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0, 0, 0, 0);
      var id = Math.round(pixel[0] / 8) - 1;
      if (id < 0 || id >= REGION_IDS.length) return null;
      return REGION_IDS[id];
    }

    /* ---- input ---------------------------------------------------------- */

    var pointers = [];       /* {id, x, y} */
    var dragging = false, dragDist = 0, downT = 0, downX = 0, downY = 0;
    var pinchStart = 0, distStart = 0;
    var hoverX = 0, hoverY = 0, hoverPending = false, hoverInside = false, lastPickT = 0;

    function findPointer(id) {
      for (var i = 0; i < pointers.length; i++) if (pointers[i].id === id) return i;
      return -1;
    }

    function pinchDistance() {
      var dx = pointers[0].x - pointers[1].x, dy = pointers[0].y - pointers[1].y;
      return Math.sqrt(dx * dx + dy * dy);
    }

    function onDown(e) {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
      pointers.push({ id: e.pointerId, x: e.clientX, y: e.clientY });
      if (pointers.length === 1) {
        dragging = true; dragDist = 0; downT = Date.now();
        downX = e.clientX; downY = e.clientY;
        viewTargetYaw = null;           // manual drag cancels any view transition
        if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
      } else if (pointers.length === 2) {
        pinchStart = pinchDistance();
        distStart = distT;
      }
      e.preventDefault();
    }

    function onMove(e) {
      var i = findPointer(e.pointerId);
      if (i < 0) {
        hoverX = e.clientX; hoverY = e.clientY;
        hoverInside = true; hoverPending = true;
        return;
      }
      var prevX = pointers[i].x, prevY = pointers[i].y;
      pointers[i].x = e.clientX;
      pointers[i].y = e.clientY;
      if (pointers.length >= 2 && pinchStart > 0) {
        var d = pinchDistance();
        if (d > 4) distT = clamp(distStart * pinchStart / d, 1.15, 5.2);
        dirty = true;
      } else if (dragging && i === 0) {
        var dx = e.clientX - prevX, dy = e.clientY - prevY;
        dragDist += Math.abs(dx) + Math.abs(dy);
        yawT += dx * 0.0085;
        pitchT = clamp(pitchT + dy * 0.0060, -0.55, 0.55);
        dirty = true;
      }
      hoverX = e.clientX; hoverY = e.clientY;
      e.preventDefault();
    }

    function onUp(e) {
      var i = findPointer(e.pointerId);
      if (i >= 0) pointers.splice(i, 1);
      if (canvas.releasePointerCapture) { try { canvas.releasePointerCapture(e.pointerId); } catch (err) {} }
      if (pointers.length < 2) pinchStart = 0;
      if (!dragging) return;
      if (pointers.length > 0) return;
      dragging = false;
      /* a drag that rotated the camera is not a click */
      var isClick = dragDist < 8 && (Date.now() - downT) < 700;
      if (isClick && e.type !== "pointercancel") {
        updateMatrices();
        var id = pickAt(downX, downY);
        setHover(id);
        if (opts.onPick) opts.onPick(id);
      }
    }

    function onWheel(e) {
      distT = clamp(distT * Math.exp(e.deltaY * 0.0011), 1.15, 5.2);
      dirty = true;
      e.preventDefault();
    }

    function onLeave() {
      hoverInside = false;
      hoverPending = false;
      setHover(null);
    }

    function setHover(id) {
      var idx = id === null || id === undefined ? -1 : (R[id] === undefined ? -1 : R[id]);
      if (idx !== hovIdx) { hovIdx = idx; dirty = true; }
      if (id !== lastHoverEmit) {
        lastHoverEmit = id;
        if (opts.onHover) opts.onHover(id === undefined ? null : id);
      }
    }

    function onContextLost(e) {
      e.preventDefault();
      lost = true;
      if (raf) { global.cancelAnimationFrame(raf); raf = 0; }
    }

    function onContextRestored() {
      lost = false;
      pickFbo = pickTex = pickRb = null;
      pickW = pickH = 0;
      if (initGL()) {
        refreshTheme();
        resize();
        dirty = true;
        if (!raf && !disposed) raf = global.requestAnimationFrame(frame);
      }
    }

    /* ---- loop ----------------------------------------------------------- */

    var lastT = 0;
    var frameCount = 0;

    function frame(now) {
      raf = global.requestAnimationFrame(frame);
      if (disposed || lost) return;
      var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
      lastT = now;
      frameCount++;

      /* Update global time (seconds) */
      time += dt;

      /* --- Micro-motion systems: procedural, deterministic, film-quality --- */
      /* 1. Breathing: chest/upper abdomen rise-fall, subtle and organic */
      var breathTarget = 0.5 + 0.5 * Math.sin(time * breathRate * TAU);
      breathPhase += (breathTarget - breathPhase) * (1 - Math.pow(0.001, dt));
      /* Add very slight per-cycle variation for organic feel */
      breathPhase += fbm1(time * 0.3, 3, 2.0, 0.5) * 0.02;

      /* 2. Postural sway: tiny weight shift, very slow */
      swayPhase = Math.sin(time * swayRate * TAU + 0.7) * 0.5 + 
                  Math.sin(time * swayRate * 1.3 * TAU + 2.1) * 0.25;

      /* 3. Micro-motion: high-frequency living noise (heartbeat, muscle tone) */
      microPhase = fbm1(time * microRate, 4, 2.2, 0.45);

      /* 4. Selection emphasis: subtle motion toward selected region */
      var kEmph = 1 - Math.pow(2e-3, dt);
      if (selIdx >= 0) {
        selectionEmphasis += (1 - selectionEmphasis) * kEmph;
        selectedRegionY = (targetT[1] - 0.505) * 0.5;  // track focus offset
      } else {
        selectionEmphasis += (0 - selectionEmphasis) * kEmph;
        selectedRegionY *= 0.98;
      }

      if (autoRotate) { yawT += 0.30 * dt; dirty = true; }

/* Frame-rate-independent exponential approach: x += (target-x)*k,
         k = 1 - base^dt. A smaller base slows the ease = smoother, calmer.
         kOrbit   — drag/orbit/pinch: responsive but not twitchy
         kView    — Front/Back/Left/Right transitions: calm professional glide
         kFocus   — look-at height reframing on selection: gentle, deliberate
         kZoom    — distance (wheel/pinch/focus nudge): snappy but smooth
         kSel     — selection highlight fade in: calm
         kSelOut  — selection highlight fade out: slightly faster
         kHov     — hover highlight: quick but not instant */
      var kOrbit = 1 - Math.pow(8e-6, dt);   // slightly slower = smoother drag
      var kView  = 1 - Math.pow(3e-3, dt);   // calmer view transitions
      var kFocus = 1 - Math.pow(4e-3, dt);   // gentle reframing
      var kZoom  = 1 - Math.pow(1.5e-4, dt); // smooth zoom
      var kSel   = 1 - Math.pow(3e-3, dt);   // calm selection fade-in
      var kSelOut = 1 - Math.pow(8e-3, dt);  // slightly faster fade-out
      var kHov   = 1 - Math.pow(6e-3, dt);   // hover: quick but smooth

      /* View transition (Front/Back): ease yaw toward viewTargetYaw if set,
         otherwise toward yawT (user drag). This gives a smooth glide instead of
         a snap when the caller requests a view change. */
      var dy = 0;
      if (viewTargetYaw !== null) {
        dy = shortAngle(viewTargetYaw - yaw);
        if (Math.abs(dy) > 1e-4) { yaw += dy * kView; dirty = true; }
        else { yaw = viewTargetYaw = shortAngle(viewTargetYaw); yawT = yaw; viewTargetYaw = null; }
      } else {
        dy = shortAngle(yawT - yaw);
        if (Math.abs(dy) > 1e-4) { yaw += dy * kOrbit; dirty = true; } else { yaw = yawT = shortAngle(yawT); }
      }
      var dp = pitchT - pitch;
      if (Math.abs(dp) > 1e-4) { pitch += dp * kOrbit; dirty = true; } else pitch = pitchT;

      /* Focus dist: only nudge closer, never farther than the user's zoom.
         Clearing the selection just stops the nudge, so the camera eases back
         to whatever distance the user had set with pinch/wheel. */
      var effDistT = focusActive ? Math.min(distT, BASE_DIST * 0.90) : distT;
      var dd = effDistT - dist;
      if (Math.abs(dd) > 1e-4) { dist += dd * kZoom; dirty = true; } else dist = effDistT;

      /* Ease the look-at height toward the (possibly focused) target. X and Z stay
         anchored to the fixed body center; only height reframes. */
      var dty = targetT[1] - target[1];
      if (Math.abs(dty) > 1e-4) { target[1] += dty * kFocus; dirty = true; } else target[1] = targetT[1];

      /* Subtle micro-sway: oscillate camera target AROUND the fixed body center.
         This creates living feel without drifting the figure off-frame. */
      target[0] = targetCenter[0] + swayPhase * 0.006 * (1 - selectionEmphasis);
      target[2] = targetCenter[2] + swayPhase * 0.003 * (1 - selectionEmphasis);
      dirty = true;

      /* Selection/hover mix: eased so highlights fade in and out instead of
         popping on a single frame. A slow, low-amplitude sinusoid breathes
         the selection mix while a part is held, so a held selection reads as
         "still highlighted" rather than a static slab of colour. */
      var dSel = selMixT - selMixCur;
      if (dSel > 1e-4) selMixCur += dSel * kSel;
      else if (dSel < -1e-4) selMixCur += dSel * kSelOut;
      else selMixCur = selMixT;
      var pulse = selMixCur > 0.01 ? 0.96 + 0.04 * Math.sin(now * 0.0022) : 0;
      selMixDraw = clamp(selMixCur * pulse, 0, 1.0);
      var dHov = hovMixT - hovMixCur;
      if (Math.abs(dHov) > 1e-4) hovMixCur += dHov * kHov; else hovMixCur = hovMixT;

      if (canvas.clientWidth && canvas.clientHeight) {
        var dpr = Math.min(global.devicePixelRatio || 1, 2);
        var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
        if (w !== canvas.width || h !== canvas.height) resize();
      }

      if (dirty) {
        updateMatrices();
        draw();
        dirty = false;
        if (hoverInside && !dragging) hoverPending = true;   /* geometry moved under the cursor */
      }

      if (hoverPending && hoverInside && !dragging && pointers.length === 0 && (now - lastPickT) > 45) {
        lastPickT = now;
        hoverPending = false;
        setHover(pickAt(hoverX, hoverY));
      }
    }

    /* ---- wire up -------------------------------------------------------- */

    if (!initGLSafely()) return null;

    function initGLSafely() {
      try {
        mesh = buildBody(sex);
        if (!initGL()) return false;
      } catch (e) {
        if (global.console) console.warn("Human3D init failed:", e);
        return false;
      }
      return true;
    }

    canvas.style.touchAction = "none";
    refreshTheme();
    resize();

    if (global.PointerEvent) {
      on(canvas, "pointerdown", onDown);
      on(canvas, "pointermove", onMove);
      on(global, "pointerup", onUp);
      on(global, "pointercancel", onUp);
      on(canvas, "pointerleave", onLeave);
      on(canvas, "pointerenter", function () { hoverInside = true; });
    } else {
      /* very old touch-only stacks: mouse path only, no pinch */
      on(canvas, "mousedown", function (e) { e.pointerId = 1; e.pointerType = "mouse"; onDown(e); });
      on(canvas, "mousemove", function (e) { e.pointerId = 1; onMove(e); });
      on(global, "mouseup", function (e) { e.pointerId = 1; onUp(e); });
      on(canvas, "mouseleave", onLeave);
    }
    on(canvas, "wheel", onWheel, { passive: false });
    on(canvas, "webglcontextlost", onContextLost, false);
    on(canvas, "webglcontextrestored", onContextRestored, false);

    var ro = null;
    if (global.ResizeObserver) {
      try {
        ro = new global.ResizeObserver(function () { resize(); });
        ro.observe(canvas);
      } catch (e) { ro = null; }
    }

    raf = global.requestAnimationFrame(frame);

    /* ---- public API ----------------------------------------------------- */

    return {
      setSex: function (next) {
        var want = next === "female" ? "female" : "male";
        if (want === sex) return;
        sex = want;
        try { mesh = buildBody(sex); } catch (e) { return; }
        uploadMesh();
      },

      setView: function (which) {
        /* "left" and "right" are the subject's, matching how the region ids read */
        var y = { front: 0.15, back: Math.PI + 0.15, left: Math.PI / 2 + 0.15, right: -Math.PI / 2 + 0.15 }[which];
        if (y === undefined) return;
        viewTargetYaw = y;              // frame loop will ease toward this
        pitchT = 0.12;                  // gentle reset to default pitch
        dirty = true;
      },

      select: function (id) {
        var idx = (id === null || id === undefined || R[id] === undefined) ? -1 : R[id];
        if (idx !== selIdx) { selIdx = idx; dirty = true; }
        /* Frame toward the tapped area. The look-at height eases (loop), and
         * the camera eases a touch nearer — but only enough to confirm the
         * part, never to amputate the rest of the body. Clearing returns the
         * look-at to centre and releases the closeness nudge. */
        if (idx >= 0 && REGION_FOCUS[id] !== undefined) {
          focusActive = true;
          targetT[1] = clamp(REGION_FOCUS[id], 0.32, 0.93);
          selMixT = 1;
        } else {
          focusActive = false;
          targetT[1] = TARGET_Y_DEFAULT;
          selMixT = 0;
        }
        dirty = true;
      },

      highlight: function (id) {
        var idx = (id === null || id === undefined || R[id] === undefined) ? -1 : R[id];
        if (idx !== hovIdx) { hovIdx = idx; dirty = true; }
        hovMixT = idx >= 0 ? 1 : 0;
      },

      setAutoRotate: function (on_) {
        autoRotate = !!on_;
        dirty = true;
      },

      resize: resize,
      refreshTheme: refreshTheme,

      /* useful for tests and for the caller's own hit-test parity checks */
      regions: function () { return REGION_IDS.slice(); },

      dispose: function () {
        if (disposed) return;
        disposed = true;
        if (raf) { global.cancelAnimationFrame(raf); raf = 0; }
        for (var i = 0; i < listeners.length; i++) {
          listeners[i][0].removeEventListener(listeners[i][1], listeners[i][2], listeners[i][3]);
        }
        listeners.length = 0;
        if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; }
        try {
          destroyPickTarget();
          if (buffers) {
            gl.deleteBuffer(buffers.pos); gl.deleteBuffer(buffers.nrm);
            gl.deleteBuffer(buffers.reg); gl.deleteBuffer(buffers.idx);
            buffers = null;
          }
          if (prog) { gl.deleteProgram(prog); prog = null; }
          if (pick) { gl.deleteProgram(pick); pick = null; }
        } catch (e) { /* context may already be gone */ }
        mesh = null;
      }
    };
  }

  global.Human3D = {
    create: function (canvas, opts) {
      try { return create(canvas, opts); }
      catch (e) {
        if (global.console) console.warn("Human3D unavailable:", e);
        return null;
      }
    },
    REGIONS: REGION_IDS.slice()
  };

}(typeof window !== "undefined" ? window : this));
