// Millimetres. Like the ruby optic, each zone has a steep wall, a narrow
// polished lip and a longer sloping face. Leave a small uncut central pupil.
export function fresnel(radius, bottom, rim, sag, count) {
  const pitch = radius / (count + 0.6);
  const points = [
    [0, bottom],
    [radius, bottom],
    [radius, rim - 0.08],
  ];
  const transmission = [0.25, 0.25, 0.25];
  for (let i = 0; i < count; i++) {
    const r = radius - i * pitch;
    const z = rim + sag * (1 - (r / radius) ** 2);
    points.push(
      [r, z],
      [r - pitch * 0.174, z + pitch * 0.366],
      [r - pitch * 0.29, z + pitch * 0.394],
      [r - pitch * 0.446, z + pitch * 0.302],
      [r - pitch * 0.93, z + pitch * 0.014],
    );
    transmission.push(0.09, 0.76, 1, 0.84, 0.14);
  }
  points.push([pitch * 0.43, rim + sag + pitch * 0.21], [0, rim + sag + pitch * 0.25]);
  transmission.push(0.92, 1);
  return { points, transmission };
}

// LatheGeometry repeats the profile at every azimuth. Keep the light loss
// in the grooves on the mesh itself, including when exported as a GLB.
export function shadeLens(geometry, transmission, T) {
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length / 3; i++) {
    const v = transmission[i % transmission.length];
    colors.fill(v, i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
}
