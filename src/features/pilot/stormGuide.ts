import { Vector3, type Mesh, type SphereGeometry, type Camera } from 'three';
import { redSpot } from './opal';

// The shader samples Hubble at u minus this longitude offset. Invert
// that shift and Three's sphere mapping to get the actual rotating normal.
export const opalShift = 0.166;
const phi = 2 * Math.PI * (redSpot.x + opalShift);
const theta = Math.PI * redSpot.y;
const storm = new Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));

export class StormGuide {
  private until = 0;
  private facing?: boolean;
  private eye = new Vector3();
  frame(body: Mesh<SphereGeometry>, camera: Camera, ready: boolean, now = performance.now()) {
    if (!ready) {
      this.facing = undefined;
      return 0;
    }
    // A nearby observer sees less than half the sphere. Compare the
    // eye against the storm's tangent plane in the globe's own frame.
    camera.getWorldPosition(this.eye);
    body.worldToLocal(this.eye);
    this.facing = this.eye.dot(storm) > body.geometry.parameters.radius;
    return this.facing ? Math.min(1, Math.max(0, (this.until - now) / 500)) : 0;
  }
  get nearSide() {
    return this.facing === true;
  }
  answer(message: string, now = performance.now()) {
    const text = message
      .toLowerCase()
      .trim()
      .replace(/[.!?]+$/, '')
      .replace(/^(?:hey )?stella,? /, '')
      .replace(/^(?:can|could|would) you /, '')
      .replace(/^please /, '');
    if (
      !/^(?:(?:where is|where['’]s|find|mark|point out|show(?: me| us)?) (?:the )?(?:great )?red spot(?: on jupiter)?|is (?:the )?great red spot facing (?:me|us)|can (?:we|i) see the great red spot)$/.test(
        text,
      )
    )
      return;
    if (this.facing === undefined)
      return 'The Hubble layer isn’t ready. Try “show me the Great Red Spot in the Hubble map”.';
    this.until = now + 10000;
    if (!this.facing)
      return 'The Great Red Spot is on the far side in this model. Try “show me the Great Red Spot in the Hubble map”.';
    return (
      'The Great Red Spot was on the side facing you when you asked.' +
      ' For ten seconds a gold outline follows it only on the near side. It can be outside the frame or obscured. This is the rotating 2019 illustration, not a live longitude. Try “show me the Great Red Spot in the Hubble map”.'
    );
  }
}
