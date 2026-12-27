// Millimetres. Like the ruby optic, each zone has a steep wall, a narrow
// polished lip and a longer sloping face. Leave a small uncut central pupil.
export function fresnel(radius, bottom, rim, count) {
  // The same shallow spherical cap under every cut. Measuring the rise from
  // the rim keeps the apparent curvature constant across different diameters.
  const sag = radius * 0.16;
  const sphere = (radius * radius + sag * sag) / (2 * sag);
  const height = (r) => rim + sag - r * r / (sphere + Math.sqrt(sphere * sphere - r * r));
  const pitch = radius / (count + 0.6);
  const points = [
    [0, bottom],
    [radius, bottom],
    [radius, rim - 0.08],
  ];
  const transmission = [0.25, 0.25, 0.25];
  for (let i = 0; i < count; i++) {
    const r = radius - i * pitch;
    // Each side of a groove follows the cap, including its polished lip.
    for (const [offset, lift] of [[0, 0], [.174, .366], [.29, .394], [.446, .302], [.93, .014]]) {
      const x = r - pitch * offset;
      points.push([x, height(x) + pitch * lift]);
    }
    transmission.push(0.09, 0.76, 1, 0.84, 0.14);
  }
  points.push([pitch * 0.43, height(pitch * 0.43) + pitch * 0.383], [0, height(0) + pitch * 0.4]);
  transmission.push(0.92, 1);
  return { points, transmission };
}

// LatheGeometry repeats the profile at every azimuth. Keep the light loss
// in the grooves on the mesh itself, including when exported as a GLB.
export function shadeLens(geometry, transmission, T) {
  geometry.normalizeNormals();
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length / 3; i++) {
    const v = transmission[i % transmission.length];
    colors.fill(v, i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
}
