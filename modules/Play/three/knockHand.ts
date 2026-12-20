import {
  BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SphereGeometry,
} from "three";

// Cross sections along the hand, from wrist to fingertips. Turning the sections
// through the bend keeps each curled finger a single smooth surface.
type Section = [y: number, z: number, radiusX: number, radiusZ: number, bendDegrees?: number];

function contour(sections: Section[]) {
  const positions: number[] = [];
  const indices: number[] = [];
  const sides = 20;
  for (const [y, z, rx, rz, bend = 0] of sections) {
    const angle = bend * Math.PI / 180;
    const start = positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const theta = i * 2 * Math.PI / sides;
      const h = rz * Math.sin(theta);
      positions.push(rx * Math.cos(theta), y - h * Math.sin(angle), z + h * Math.cos(angle));
      if (!start) continue;
      const a = start + i;
      const b = start + (i + 1) % sides;
      indices.push(a - sides, a, b, a - sides, b, b - sides);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Local +Y points into the table; the folded fingers strike at Z = -0.23. */
export function createKnockHand(own: <T extends { dispose(): void }>(resource: T) => T) {
  const hand = new Group();
  const skin = own(new MeshStandardMaterial({ color: 0xd89670, roughness: 0.62 }));
  function part(geometry: BufferGeometry, material = skin) {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hand.add(mesh);
    return mesh;
  }

  part(own(contour([
    [-0.62, 0.08, 0.25, 0.17],
    [-0.42, 0.06, 0.27, 0.18],
    [-0.32, 0.04, 0.32, 0.2],
    [-0.18, 0.03, 0.42, 0.22],
    [-0.1, 0.03, 0.45, 0.23],
    [-0.02, 0.035, 0.47, 0.24],
    [0.1, 0.04, 0.47, 0.235],
    [0.22, 0.04, 0.43, 0.2],
    [0.3, 0.06, 0.32, 0.16],
    [0.34, 0.04, 0, 0],
  ])));

  const finger = own(contour([
    [-0.14, 0.1, 0.08, 0.08],
    [-0.01, 0.135, 0.12, 0.13],
    [0.1, 0.165, 0.13, 0.14],
    [0.2, 0.18, 0.13, 0.16, -8],
    [0.27, 0.18, 0.126, 0.16, -26],
    [0.34, 0.13, 0.12, 0.14, -62],
    [0.37, 0.04, 0.114, 0.122, -82],
    [0.38, -0.07, 0.117, 0.126, -100],
    [0.34, -0.12, 0.115, 0.12, -135],
    [0.26, -0.125, 0.108, 0.105, -170],
    [0.13, -0.1, 0.1, 0.09, -195],
    [0.05, -0.05, 0, 0, -210],
  ]));
  // The middle knuckle leads; the row falls away toward the little finger.
  for (const [x, reach, girth] of [
    [-0.324, 0.97, 1], [-0.09, 1.06, 1.04], [0.141, 0.98, 0.96], [0.347, 0.8, 0.84],
  ]) {
    const digit = part(finger);
    digit.position.x = x;
    digit.scale.set(girth, reach, Math.min(1, girth));
  }

  // Sweep the thumb around the index finger and across the folded fingers.
  const thumb = part(own(contour([
    [-0.24, 0.25, 0.12, 0.1, 40],
    [-0.18, 0.33, 0.145, 0.127, 38],
    [-0.1, 0.39, 0.17, 0.14, 32],
    [0, 0.445, 0.165, 0.133, 22],
    [0.1, 0.48, 0.15, 0.123, 12],
    [0.19, 0.494, 0.14, 0.125, 0],
    [0.28, 0.49, 0.135, 0.125, -12],
    [0.36, 0.47, 0.13, 0.123, -25],
    [0.42, 0.43, 0.13, 0.12, -42],
    [0.474, 0.377, 0.12, 0.115, -57],
    [0.51, 0.31, 0.116, 0.11, -72],
    [0.55, 0.17, 0.11, 0.1, -79],
    [0.56, 0.11, 0.08, 0.077, -80],
    [0.57, 0.067, 0, 0, -80],
  ])));
  thumb.rotation.y = -Math.PI / 2;
  const nail = part(
    own(new SphereGeometry(1, 16, 10)),
    own(new MeshStandardMaterial({ color: 0xf0b598, roughness: 0.42 }))
  );
  nail.scale.set(0.075, 0.055, 0.023);
  nail.position.set(-0.18, 0.577, 0.09);
  nail.rotation.set(-0.35, 0, 0.22);

  const cuff = own(new MeshStandardMaterial({ color: 0x253e43, roughness: 0.9 }));
  part(own(contour([
    [-0.85, 0.09, 0, 0],
    [-0.84, 0.09, 0.3, 0.2],
    [-0.8, 0.09, 0.34, 0.24],
    [-0.53, 0.07, 0.32, 0.23],
    [-0.49, 0.07, 0.3, 0.21],
    [-0.48, 0.07, 0.25, 0.17],
  ])), cuff);
  return hand;
}
