import * as THREE from 'three';

// Thin wrapper around THREE.WebGLRenderer with performance-conscious defaults
// for entry-level GPUs: capped pixel ratio, soft shadow maps only when enabled,
// and ACES tone mapping for a moody, filmic look. Handles canvas resizing.
export default class Renderer {
  constructor(canvas, settings) {
    this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, settings.get('pixelRatioCap')),
    );
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.renderer.shadowMap.enabled = settings.get('shadowsEnabled');
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);
  }

  attachCamera(camera) {
    this.camera = camera;
    this._onResize();
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, this.settings.get('pixelRatioCap')),
    );
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  render(scene, camera) {
    this.renderer.render(scene, camera);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
