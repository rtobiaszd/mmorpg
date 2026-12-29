import { IsometricRenderer } from './engine/IsometricRenderer';
import { TacticalGameWorld } from './gameplay/TacticalGameWorld';
import { HudController } from './ui/HudController';

function bootstrap(): void {
  const canvasRoot = document.getElementById('canvas-root');
  const floatingLayer = document.getElementById('floating-layer');
  if (!canvasRoot || !floatingLayer) return;

  const world = new TacticalGameWorld();
  const renderer = new IsometricRenderer(canvasRoot, floatingLayer, world);
  new HudController(world, renderer);

  // Acquire Geolocation asynchronously with simulator fallback
  void world.bootstrapGeoLocation();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
