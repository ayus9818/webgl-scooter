import { Stack } from './stack.js';
import { createCube, createCylinder } from './primitives.js';

function compile(gl, id, type){
  const src = document.getElementById(id).textContent;
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
    console.error(gl.getShaderInfoLog(sh));
  return sh;
}
function link(gl, vs, fs){
  const p = gl.createProgram();
  gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    console.error(gl.getProgramInfoLog(p));
  return p;
}
function createTexture(gl, img){
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return t;
}
function loadImages(urls, onDone){
  const imgs = new Array(urls.length);
  let left = urls.length;
  urls.forEach((u,i)=>{
    const im = new Image();
    im.onload  = ()=>{ imgs[i]=im; if(--left===0) onDone(imgs); };
    im.onerror = ()=> console.error("Failed to load image:", u);
    im.src = u;
  });
}

// ---------- matrix + draw helpers ----------
function inverseTranspose3x3(modelView){
  const nm = new Matrix4();
  nm.setInverseOf(modelView);
  nm.transpose();
  return nm;
}
function setCommon(gl, U, view, proj, model){
  const mv = new Matrix4(view).multiply(model);
  const nm = inverseTranspose3x3(mv);
  gl.uniformMatrix4fv(U.uMV,  false, mv.elements);
  gl.uniformMatrix4fv(U.uPRJ, false, proj.elements);
  gl.uniformMatrix4fv(U.uNM,  false, nm.elements);
}
function bindMesh(gl, A, mesh){
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
  gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(A.pos);

  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nrm);
  gl.vertexAttribPointer(A.nrm, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(A.nrm);

  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
  gl.vertexAttribPointer(A.uv, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(A.uv);

  if (mesh.idx) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idx);
}
function drawMesh(gl, mesh){
  if (mesh.idx) gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  else gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}
function setMaterial(gl, U, diff, spec, shininess, useTex){
  gl.uniform3fv(U.uMaterialDiffuse, diff);
  gl.uniform3fv(U.uMaterialSpecular, spec);
  gl.uniform1f (U.uShininess, shininess);
  gl.uniform1i (U.uUseTexture, useTex ? 1 : 0);
}

// lights 
function setLights(gl, U, view){
  // ambient
  gl.uniform3f(U.uAmbient, 0.18, 0.18, 0.20);

  // directional 
  const dirWorld = new Vector4([0.4, -1.0, -0.3, 0.0]); 
  const dEye = view.multiplyVector4(dirWorld);
  gl.uniform3f(U.uDirLightDir, dEye.elements[0], dEye.elements[1], dEye.elements[2]);
  gl.uniform3f(U.uDirLightColor, 1.0, 1.0, 1.0);

  // spotlight 
  const spotPosWorld = new Vector4([ 2.5, 5.0, 6.0, 1.0]); 
  const spotDirWorld = new Vector4([-0.35, -0.8, -0.5, 0.0]); 
  const sPosEye = view.multiplyVector4(spotPosWorld);
  const sDirEye = view.multiplyVector4(spotDirWorld);

  gl.uniform3f(U.uSpotPos,  sPosEye.elements[0], sPosEye.elements[1], sPosEye.elements[2]);
  gl.uniform3f(U.uSpotDir,  sDirEye.elements[0], sDirEye.elements[1], sDirEye.elements[2]);

  gl.uniform1f(U.uSpotCutoff, Math.cos(18.0 * Math.PI / 180.0)); 
  gl.uniform1f(U.uSpotExp,    12.0);
  gl.uniform3f(U.uSpotColor,  0.95, 0.95, 0.90);
}

export function main(){
  
  const canvas = document.getElementById("myCanvas");
  const gl = canvas.getContext("webgl");
  if (!gl){ alert("WebGL not available"); return; }

  
  const vs = compile(gl, "littex-vertex-shader",   gl.VERTEX_SHADER);
  const fs = compile(gl, "littex-fragment-shader", gl.FRAGMENT_SHADER);
  const program = link(gl, vs, fs);
  gl.useProgram(program);

 
  const A = {
    pos: gl.getAttribLocation(program, "aVertexPosition"),
    nrm: gl.getAttribLocation(program, "aVertexNormal"),
    uv:  gl.getAttribLocation(program, "aVertexTexCoord"),
  };
  const U = {
    uMV: gl.getUniformLocation(program, "uModelViewMatrix"),
    uPRJ: gl.getUniformLocation(program, "uProjectionMatrix"),
    uNM: gl.getUniformLocation(program, "uNormalMatrix"),

    uSampler: gl.getUniformLocation(program, "uSampler"),
    uUseTexture: gl.getUniformLocation(program, "uUseTexture"),

    uAmbient: gl.getUniformLocation(program, "uAmbient"),
    uDirLightDir: gl.getUniformLocation(program, "uDirLightDir"),
    uDirLightColor: gl.getUniformLocation(program, "uDirLightColor"),

    uSideOffset: gl.getUniformLocation(program, "uSideOffset"),
    uSideScale:  gl.getUniformLocation(program, "uSideScale"),
    uCapOffset:  gl.getUniformLocation(program, "uCapOffset"),
    uCapScale:   gl.getUniformLocation(program, "uCapScale"),

    uMaterialDiffuse: gl.getUniformLocation(program, "uMaterialDiffuse"),
    uMaterialSpecular: gl.getUniformLocation(program, "uMaterialSpecular"),
    uShininess: gl.getUniformLocation(program, "uShininess"),

    // spotlight
    uSpotPos:    gl.getUniformLocation(program, "uSpotPos"),
    uSpotDir:    gl.getUniformLocation(program, "uSpotDir"),
    uSpotCutoff: gl.getUniformLocation(program, "uSpotCutoff"),
    uSpotExp:    gl.getUniformLocation(program, "uSpotExp"),
    uSpotColor:  gl.getUniformLocation(program, "uSpotColor"),
  };

  // render 
  const R = {
    gl, program, A, U, canvas,
    stack: new Stack(),
    keys: [],                   
    cam: { yaw: 0, dist: 12 },  
    state: {
      steer: 0,
      steerMax: Math.PI/4,
      wheelSpinSpeed: 0,
      wheelRot: 0,
      fps: { frameCount: 0, lastStamp: 0 }
    },
    geo: null,
    tex: null,
    constants: {
      DECK_LEN: 2.5,
      SIDE_OFFSET: [0.0, 0.0],
      SIDE_SCALE:  [0.52734, 0.52734],
      CAP_OFFSET:  [0.0, 0.52734],
      CAP_SCALE:   [0.47266, 0.47266],
    }
  };

  
  document.addEventListener("keydown", e => R.keys[e.code] = true);
  document.addEventListener("keyup",   e => R.keys[e.code] = false);

  // Geometry
  R.geo = {
    ground: createCube(gl, 30, 0.02, 30),
    deck:   createCube(gl, R.constants.DECK_LEN, 0.25, 0.35),
    rearArm: createCube(gl, 0.22, 0.95, 0.16),
    rearTop: createCube(gl, 1.0, 0.14, 0.16),
    stem:   createCylinder(gl, 0.15, 1.9, 32),
    handle: createCube(gl, 1.6, 0.15, 0.15),
    grip:   createCylinder(gl, 0.08, 0.5, 24),
    axle:   createCylinder(gl, 0.06, 0.7, 24),
    wheel:  createCylinder(gl, 0.60, 0.18, 64),
  };

  // Textures
  loadImages(
    ["./textures/metal1.png", "./textures/wheelTexture-1-2.png"],
    (imgs) => {
      R.tex = {
        metal: createTexture(gl, imgs[0]),
        wheel: createTexture(gl, imgs[1]),
      };
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(U.uSampler, 0);
      animate(R);
    }
  );
}

// animate 
function animate(R){
  const { keys, cam, state } = R;
  let last = performance.now();

  function frame(now){
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // controls
    if (keys["KeyJ"]) state.steer -= 1.6 * dt;
    if (keys["KeyL"]) state.steer += 1.6 * dt;
    state.steer = Math.max(-state.steerMax, Math.min(state.steerMax, state.steer));

    if (keys["KeyF"]) state.wheelSpinSpeed += 5.5 * dt;
    if (keys["KeyG"]) state.wheelSpinSpeed -= 5.5 * dt;
    state.wheelSpinSpeed *= 0.985;
    state.wheelRot += state.wheelSpinSpeed * dt;

    // camera
    if (keys["KeyA"]) cam.yaw  -= 1.2 * dt;
    if (keys["KeyD"]) cam.yaw  += 1.2 * dt;
    if (keys["KeyV"]) cam.dist = Math.max(4,  cam.dist - 8 * dt);
    if (keys["KeyB"]) cam.dist = Math.min(40, cam.dist + 8 * dt);

    draw(R);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

//  draw 
function draw(R){
  const { gl, canvas, A, U, tex, geo, stack: M, cam, state, constants: C } = R;

  // clear
  gl.viewport(0,0,canvas.width, canvas.height);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LESS);
  gl.clearColor(0.95,0.97,0.98,1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  // camera
  const aspect = canvas.width / canvas.height;
  const proj   = new Matrix4().setPerspective(45, aspect, 0.1, 100);
  const eyeX = Math.sin(cam.yaw) * cam.dist;
  const eyeZ = Math.cos(cam.yaw) * cam.dist;
  const eyeY = 4.0;
  const view = new Matrix4().setLookAt(eyeX, eyeY, eyeZ,  0, 0.8, 0,  0, 1, 0);

  // lights 
  setLights(gl, U, view);

  const DEG = 180 / Math.PI;

  M.empty(); M.pushMatrix(new Matrix4());

  // ground
  {
    const m = M.peekMatrix();
    m.translate(1, -0.01, 0);
    setCommon(gl, U, view, proj, m);
    setMaterial(gl, U, [0.76, 0.69, 0.50], [0.55, 0.55, 0.55], 24.0, false);
    bindMesh(gl, A, geo.ground);
    drawMesh(gl, geo.ground);
  }

  // scooter root at deck height
  M.pushMatrix(M.peekMatrix());
  {
    const mDeckRoot = M.peekMatrix();
    mDeckRoot.translate(1, 1, 0);

    // deck 
    let deckOffsetZ = 0;
    let deckScaleX  = 1.2;
    M.pushMatrix(mDeckRoot);
    {
      const mDeck = M.peekMatrix();
      mDeck.translate(-0.3, 0, deckOffsetZ);
      mDeck.scale(deckScaleX, 1, 2);
      setCommon(gl, U, view, proj, mDeck);
      gl.bindTexture(gl.TEXTURE_2D, tex.metal);
      setMaterial(gl, U, [0.90, 0.15, 0.15], [0.6, 0.6, 0.6], 28.0, false);
      bindMesh(gl, A, geo.deck);
      drawMesh(gl, geo.deck);
    }
    M.popMatrix();

    // rear angled arm
    M.pushMatrix(mDeckRoot);
    {
      const m = M.peekMatrix();
      m.translate(-1.35, 0.15, 0);
      m.rotate(-38, 0, 0, 1);
      setCommon(gl, U, view, proj, m);
      gl.bindTexture(gl.TEXTURE_2D, tex.metal);
      setMaterial(gl, U, [0.90, 0.15, 0.15], [0.6, 0.6, 0.6], 28.0, false);
      bindMesh(gl, A, geo.rearArm);
      drawMesh(gl, geo.rearArm);
    }
    M.popMatrix();

    // rear top
    M.pushMatrix(mDeckRoot);
    {
      const m = M.peekMatrix();
      m.translate(-1.60, 0.55, 0);
      setCommon(gl, U, view, proj, m);
      gl.bindTexture(gl.TEXTURE_2D, tex.metal);
      setMaterial(gl, U, [0.90, 0.15, 0.15], [0.6, 0.6, 0.6], 28.0, false);
      bindMesh(gl, A, geo.rearTop);
      drawMesh(gl, geo.rearTop);
    }
    M.popMatrix();

    // rear wheel
    M.pushMatrix(mDeckRoot);
    {
      const w = M.peekMatrix();
      w.translate(-1.9, -0.2, 0);
      w.rotate(-state.wheelRot * DEG, 0, 0, 1); 
      w.rotate(90, 1, 0, 0);                   
      setCommon(gl, U, view, proj, w);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex.wheel);
      gl.uniform2f(U.uSideOffset, C.SIDE_OFFSET[0], C.SIDE_OFFSET[1]);
      gl.uniform2f(U.uSideScale,  C.SIDE_SCALE[0],  C.SIDE_SCALE[1]);
      gl.uniform2f(U.uCapOffset,  C.CAP_OFFSET[0],  C.CAP_OFFSET[1]);
      gl.uniform2f(U.uCapScale,   C.CAP_SCALE[0],   C.CAP_SCALE[1]);
      setMaterial(gl, U, [1,1,1], [0.3,0.3,0.3], 16, true);
      bindMesh(gl, A, geo.wheel);
      drawMesh(gl, geo.wheel);
    }
    M.popMatrix();

    // front assembly 
    M.pushMatrix(mDeckRoot);
    {
      const mf = M.peekMatrix();
      mf.translate(+1.90, 0.00, 0.00);
      mf.rotate(state.steer * DEG, 0, 1, 0);

      // head clamp )
      M.pushMatrix(mDeckRoot);
      {
        const m = M.peekMatrix();
        m.translate(1.42, 0.60, 0.0);
        m.rotate(48, 0,0,1);
        m.scale(0.64, 0.70, 0.40);
        setCommon(gl, U, view, proj, m);
        setMaterial(gl, U, [0.90, 0.15, 0.15], [0.6,0.6,0.6], 28, false);
        bindMesh(gl, A, geo.deck);
        drawMesh(gl, geo.deck);
      }
      M.popMatrix();

      // stem 
      M.pushMatrix(mf);
      {
        const m = M.peekMatrix();
        m.translate(0.1, 1.3, 0.0);
        m.rotate(-8, 0, 0, 1);
        m.scale(0.80, 1.40, 0.9);
        setCommon(gl, U, view, proj, m);
        gl.bindTexture(gl.TEXTURE_2D, tex.metal);
        setMaterial(gl, U, [0.90, 0.15, 0.15], [0.6, 0.6, 0.6], 28.0, false);
        bindMesh(gl, A, geo.stem);
        drawMesh(gl, geo.stem);
      }
      M.popMatrix();

      // handle + grips 
      M.pushMatrix(mf);
      {
        const m = M.peekMatrix();
        m.translate(0.1, 2.6, 0);
        setCommon(gl, U, view, proj, m);
        gl.bindTexture(gl.TEXTURE_2D, tex.metal);
        setMaterial(gl, U, [0.90, 0.15, 0.15], [0.6, 0.6, 0.6], 28.0, false);
        bindMesh(gl, A, geo.handle);
        drawMesh(gl, geo.handle);

        // left grip
        M.pushMatrix(m);
        {
          const g = M.peekMatrix();
          g.translate(-0.9, 0, 0);
          g.rotate(90, 0, 0, 1);
          setCommon(gl, U, view, proj, g);
          setMaterial(gl, U, [0.05,0.05,0.05], [0.2,0.2,0.2], 8, false);
          bindMesh(gl, A, geo.grip);
          drawMesh(gl, geo.grip);
        }
        M.popMatrix();

        // right grip
        M.pushMatrix(m);
        {
          const g = M.peekMatrix();
          g.translate(+0.9, 0, 0);
          g.rotate(90, 0, 0, 1);
          setCommon(gl, U, view, proj, g);
          setMaterial(gl, U, [0.05,0.05,0.05], [0.2,0.2,0.2], 8, false);
          bindMesh(gl, A, geo.grip);
          drawMesh(gl, geo.grip);
        }
        M.popMatrix();
      }
      M.popMatrix();

      // front wheel 
      M.pushMatrix(mf);
      {
        const w = M.peekMatrix();
        w.translate(0, 0.01, 0);
        w.rotate(+state.wheelRot * DEG, 0, 0, 1); 
        w.rotate(90, 1, 0, 0);                    
        setCommon(gl, U, view, proj, w);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex.wheel);
        gl.uniform2f(U.uSideOffset, C.SIDE_OFFSET[0], C.SIDE_OFFSET[1]);
        gl.uniform2f(U.uSideScale,  C.SIDE_SCALE[0],  C.SIDE_SCALE[1]);
        gl.uniform2f(U.uCapOffset,  C.CAP_OFFSET[0],  C.CAP_OFFSET[1]);
        gl.uniform2f(U.uCapScale,   C.CAP_SCALE[0],   C.CAP_SCALE[1]);
        setMaterial(gl, U, [1,1,1], [0.3,0.3,0.3], 16, true);
        bindMesh(gl, A, geo.wheel);
        drawMesh(gl, geo.wheel);
      }
      M.popMatrix();
    }
    M.popMatrix(); 
  }
  M.popMatrix(); 

  // FPS HUD
  const hud = document.getElementById('fpsHud');
  if (hud){
    const now = performance.now();
    state.fps.frameCount++;
    if (now - state.fps.lastStamp > 500){
      const fps = (state.fps.frameCount * 1000) / (now - state.fps.lastStamp);
      hud.textContent = `FPS: ${fps.toFixed(1)}`;
      state.fps.frameCount = 0;
      state.fps.lastStamp = now;
    }
  }
}



