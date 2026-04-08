// base/helpers/Camera.js
// Plain (non-module) camera that uses cuon-matrix.js globals and exposes window.Camera

(function () {
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function Camera(gl, keys) {
    this.gl = gl;
    this.keys = keys || [];

    // simple orbit camera
    this.azim = 0;      // radians around Y
    this.elev = 0.25;   // radians up/down
    this.dist = 12;     // radius

    // for compatibility with your main.js
    this.camPosX = 0; this.camPosY = 4; this.camPosZ = 12;

    this.viewMatrix = new Matrix4();
    this.projectionMatrix = new Matrix4();
  }

  Camera.prototype.handleKeys = function (keys) {
    const dt = 0.016;
    const rot = 1.6, zoom = 8.0;

    if (keys['KeyA']) this.azim -= rot * dt;
    if (keys['KeyD']) this.azim += rot * dt;
    if (keys['KeyW']) this.elev += rot * 0.5 * dt;
    if (keys['KeyS']) this.elev -= rot * 0.5 * dt;

    if (keys['KeyV']) this.dist -= zoom * dt;
    if (keys['KeyB']) this.dist += zoom * dt;

    this.dist = clamp(this.dist, 4, 40);
    this.elev = clamp(this.elev, -1.0, 1.0);

    const x = Math.sin(this.azim) * this.dist;
    const z = Math.cos(this.azim) * this.dist;
    const y = 4 + Math.sin(this.elev) * 3.0;

    this.camPosX = x; this.camPosY = y; this.camPosZ = z;
  };

  Camera.prototype.set = function () {
    const aspect = this.gl.canvas.width / this.gl.canvas.height;
    this.projectionMatrix.setPerspective(45, aspect, 0.1, 100);
    this.viewMatrix.setLookAt(
      this.camPosX, this.camPosY, this.camPosZ,
      0, 1, 0,
      0, 1, 0
    );
  };

  window.Camera = Camera; // <-- make it global
})();
