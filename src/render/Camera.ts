export class Camera {
  x = 0;
  y = 0;
  viewWidth = 480;
  viewHeight = 320;
  scale = 2;

  /**
   * Computes crisp integer zoom scale for the current CSS viewport size,
   * then centers on target while clamping cleanly to world bounds.
   */
  update(
    targetX: number,
    targetY: number,
    worldWidth: number,
    worldHeight: number,
    viewportCssWidth: number,
    viewportCssHeight: number,
  ): void {
    const minDim = Math.min(viewportCssWidth, viewportCssHeight);
    // Pick an integer logical scale that keeps ~10-16 tiles visible cleanly on mobile & desktop
    const desiredScale = Math.max(1, Math.min(3, Math.floor(minDim / 280)));
    this.scale = desiredScale;

    this.viewWidth = viewportCssWidth / this.scale;
    this.viewHeight = viewportCssHeight / this.scale;

    if (worldWidth <= this.viewWidth) {
      this.x = (worldWidth - this.viewWidth) / 2;
    } else {
      const desiredX = targetX - this.viewWidth / 2;
      this.x = Math.max(0, Math.min(worldWidth - this.viewWidth, desiredX));
    }

    if (worldHeight <= this.viewHeight) {
      this.y = (worldHeight - this.viewHeight) / 2;
    } else {
      const desiredY = targetY - this.viewHeight / 2;
      this.y = Math.max(0, Math.min(worldHeight - this.viewHeight, desiredY));
    }

    // Snap camera to integer logical pixels to avoid sub-pixel tile seam jitter
    this.x = Math.round(this.x);
    this.y = Math.round(this.y);
  }
}
