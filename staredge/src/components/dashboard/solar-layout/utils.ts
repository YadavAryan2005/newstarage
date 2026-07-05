export const loadScript = (src: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.getAttribute('data-loaded') === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)));
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.onload = () => {
      s.setAttribute('data-loaded', 'true');
      resolve();
    };
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });

export const THREE_SCRIPTS = [
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/TransformControls.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/DRACOLoader.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/exporters/GLTFExporter.js',
] as const;

/** Load Three.js + controls in order; addons require global THREE from core. */
export async function loadThreeLibs(): Promise<void> {
  const ensureOptional = async (index: number) => {
    try {
      await loadScript(THREE_SCRIPTS[index]);
    } catch {
      // Optional addons — export/house model degrade gracefully.
    }
  };

  if (window.THREE?.WebGLRenderer && window.THREE?.OrbitControls) {
    if (!window.THREE.GLTFExporter) await ensureOptional(5);
    if (!window.THREE.GLTFLoader) await ensureOptional(3);
    return;
  }

  await loadScript(THREE_SCRIPTS[0]);
  await new Promise((r) => setTimeout(r, 100));

  if (!window.THREE?.WebGLRenderer) {
    throw new Error('Three.js core failed to load');
  }

  await loadScript(THREE_SCRIPTS[1]);
  await new Promise((r) => setTimeout(r, 50));

  if (!window.THREE?.OrbitControls) {
    throw new Error('OrbitControls failed to load');
  }

  try {
    await loadScript(THREE_SCRIPTS[2]);
  } catch {
    // TransformControls is optional — select/edit still works without it
  }

  try {
    await loadScript(THREE_SCRIPTS[3]); // GLTFLoader
  } catch {
    // House model loading will be disabled if GLTFLoader fails.
  }

  try {
    await loadScript(THREE_SCRIPTS[4]); // DRACOLoader (optional; used only if model is Draco-compressed)
  } catch {
    // Ignore
  }

  try {
    await loadScript(THREE_SCRIPTS[5]); // GLTFExporter
  } catch {
    // GLTFExporter is optional
  }
}
