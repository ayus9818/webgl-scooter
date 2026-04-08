function createBuf(gl, data, target = gl.ARRAY_BUFFER, type = Float32Array) {
  const b = gl.createBuffer();
  gl.bindBuffer(target, b);
  gl.bufferData(target, new type(data), gl.STATIC_DRAW);
  return b;
}
function finalize(gl, pos, nrm, uv, idx) {
  return {
    pos: createBuf(gl, pos),
    nrm: createBuf(gl, nrm),
    uv:  createBuf(gl, uv),
    idx: idx ? createBuf(gl, idx, gl.ELEMENT_ARRAY_BUFFER, Uint16Array) : null,
    count: idx ? idx.length : pos.length / 3,
  };
}
const WHEEL_CX = 0.5;      
const WHEEL_CY = 0.76367;  
const WHEEL_R  = 0.47266;  


// ---------------- Cube ----------------
export function createCube(gl, sx, sy, sz) {
  const x = sx/2, y = sy/2, z = sz/2;

  const P = [
    // +X
     x,-y,-z,  x, y,-z,  x, y, z,  x,-y, z,
    // -X
    -x,-y, z, -x, y, z, -x, y,-z, -x,-y,-z,
    // +Y
    -x, y,-z, -x, y, z,  x, y, z,  x, y,-z,
    // -Y
    -x,-y, z, -x,-y,-z,  x,-y,-z,  x,-y, z,
    // +Z
    -x,-y, z,  x,-y, z,  x, y, z, -x, y, z,
    // -Z
     x,-y,-z, -x,-y,-z, -x, y,-z,  x, y,-z,
  ];

  const N = [
    1,0,0, 1,0,0, 1,0,0, 1,0,0,
   -1,0,0,-1,0,0,-1,0,0,-1,0,0,
    0,1,0, 0,1,0, 0,1,0, 0,1,0,
    0,-1,0,0,-1,0,0,-1,0,0,-1,0,
    0,0,1, 0,0,1, 0,0,1, 0,0,1,
    0,0,-1,0,0,-1,0,0,-1,0,0,-1,
  ];

  const faceUV = [0,1, 0,0, 1,0, 1,1];
  const U = [].concat(faceUV, faceUV, faceUV, faceUV, faceUV, faceUV);

  const I = [];
  for (let f = 0; f < 6; f++) {
    const b = f * 4;
    I.push(b, b + 1, b + 2,  b, b + 2, b + 3);
  }
  return finalize(gl, P, N, U, I);
}

// ---------------- Cylinder ----------------
export function createCylinder(gl, r, h, slices) {
  const P = [], N = [], U = [], I = [];
  const half = h / 2;

  // side strip
  for (let i = 0; i <= slices; i++) {
    const t = i / slices * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    const x = r * c, z = r * s;

    // top then bottom (quad strip)
    P.push(x, +half, z,   x, -half, z);
    N.push(c, 0, s,       c, 0, s);

    const u = i / slices;
    U.push(u, 0,           u, 1);
  }
  for (let i = 0; i < slices; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    I.push(a, b, c,  b, d, c);
  }

  // caps (triangle fans), UVs in a unit circle within [0..1]^2
  function cap(y, ny, flip) {
    const base = P.length / 3;
    // center
    P.push(0, y, 0); N.push(0, ny, 0); U.push(0.5, 0.5);
    for (let i = 0; i <= slices; i++) {
      const t = i / slices * Math.PI * 2;
      const cs = Math.cos(t), sn = Math.sin(t);
      P.push(r * cs, y, r * sn);
      N.push(0, ny, 0);
      U.push(0.5 + 0.5 * cs, 0.5 + 0.5 * sn);
    }
    for (let i = 1; i <= slices; i++) {
      if (!flip) I.push(base, base + i, base + i + 1);
      else       I.push(base, base + i + 1, base + i);
    }
  }
  cap(+half, +1, false);
  cap(-half, -1, true);

  return finalize(gl, P, N, U, I);
}

export function createDisc(gl, radius, slices) {
  const P = [], N = [], U = [], I = [];

  const c0 = P.length/3;
  P.push(0,0,0); N.push(0,0,1); U.push(0.5,0.5);
  for (let i=0;i<=slices;i++){
    const t = i/slices * Math.PI*2, c=Math.cos(t), s=Math.sin(t);
    P.push(radius*c, radius*s, 0); N.push(0,0,1); U.push(0.5+0.5*c, 0.5+0.5*s);
  }
  for (let i=1;i<=slices;i++) I.push(c0, c0+i, c0+i+1);

  const c1 = P.length/3;
  P.push(0,0,0); N.push(0,0,-1); U.push(0.5,0.5);
  for (let i=0;i<=slices;i++){
    const t = i/slices * Math.PI*2, c=Math.cos(t), s=Math.sin(t);
    P.push(radius*c, radius*s, 0); N.push(0,0,-1); U.push(0.5+0.5*c, 0.5+0.5*s);
  }
  for (let i=1;i<=slices;i++) I.push(c1, c1+i+1, c1+i);

  return finalize(gl, P, N, U, I);
}
