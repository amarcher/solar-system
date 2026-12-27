import { BufferAttribute, BufferGeometry } from 'three';

// The terrain and wave shaders displace a unit lattice using position.xy.
// Build the final buffers directly. Each mesh needs its own writable index
// because the stereo visibility pass repacks tiles as the viewer turns.
export class TitanGridGeometry extends BufferGeometry {
  override readonly type = 'TitanGridGeometry';
  readonly parameters: { widthSegments: number; heightSegments: number };

  constructor(segments: number) {
    super();
    this.parameters = { widthSegments: segments, heightSegments: segments };
    const stride = segments + 1;
    const count = stride * stride;
    const positions = new Float32Array(count * 3);
    const Index = count > 65535 ? Uint32Array : Uint16Array;
    const indices = new Index(segments * segments * 6);
    const step = 1 / segments;
    let offset = 0;
    for (let row = 0; row <= segments; row++) {
      for (let col = 0; col <= segments; col++) {
        const a = row * stride + col;
        positions[a * 3] = col * step - .5;
        positions[a * 3 + 1] = -(row * step - .5);
        if (row === segments || col === segments) continue;
        const b = a + stride;
        // Bank height interpolation and the visibility pass use this diagonal.
        indices[offset++] = a;
        indices[offset++] = b;
        indices[offset++] = a + 1;
        indices[offset++] = b;
        indices[offset++] = b + 1;
        indices[offset++] = a + 1;
      }
    }
    this.setIndex(new BufferAttribute(indices, 1));
    this.setAttribute('position', new BufferAttribute(positions, 3));
  }
}
