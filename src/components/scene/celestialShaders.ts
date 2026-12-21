/** Rotation only: all celestial layers sit at infinity, independent of camera translation. */
export const celestialVertex = /* glsl */ `
  varying vec3 vDirection;
  varying float vAltitude;
  void main() {
    vDirection = normalize(position);
    vec3 worldDirection = mat3(modelMatrix) * position;
    vAltitude = normalize(worldDirection).y;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * worldDirection, 1.0);
    gl_Position.z = gl_Position.w;
  }
`;

export const galaxyFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uWide;
  uniform float uOpacity;
  uniform bool uHorizon;
  varying vec3 vDirection;
  varying float vAltitude;
  void main() {
    if (uHorizon && vAltitude < 0.0) discard;
    vec3 direction = normalize(vDirection);
    vec2 uv = vec2(atan(direction.z, direction.x) / 6.28318530718 + 0.5,
                   asin(clamp(direction.y, -1.0, 1.0)) / 3.14159265359 + 0.5);
    // Avoid a dark mipmap seam as the flight pans through ±180°.
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    dx.x -= floor(dx.x + .5);
    dy.x -= floor(dy.x + .5);
    vec3 light = textureGrad(uMap, uv, dx, dy).rgb;
    if (uWide > 0.) {
      // Keep the broad dust lanes while suppressing magnified raster
      // noise. Apply exposure before output conversion so the sky stays
      // consistent with and without the bloom render target.
      vec3 diffuse = textureGrad(uMap, uv, 7.0*dx, 7.0*dy).rgb;
      vec3 wide = mix(diffuse, light, .33);
      float density = dot(wide, vec3(.2126, .7152, .0722));
      vec3 tint = mix(vec3(.36,.53,1.), vec3(1.,.87,.80), smoothstep(.06,.34,density));
      light = mix(light, vec3(.00045,.00083,.0022) + wide*tint*(.035+.25*density), uWide);
    }
    gl_FragColor = vec4(light, uOpacity);
    #include <colorspace_fragment>
  }
`;

export const constellationFragment = /* glsl */ `
  uniform float uOpacity;
  uniform bool uHorizon;
  varying float vAltitude;
  void main() {
    if (uHorizon && vAltitude < 0.0) discard;
    gl_FragColor = vec4(0.21, 0.39, 0.75, uOpacity);
    #include <colorspace_fragment>
  }
`;
