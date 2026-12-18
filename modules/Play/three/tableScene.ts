import type { LaidTile } from "@/lib/play/layoutChain";
import { slamMotion } from "@/lib/play/slam";
import { TILE_DEPTH, type TablePose, type TableView } from "@/lib/play/tableView";
import {
  AmbientLight, BoxGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Scene, Vector3, type BufferGeometry, type Material, type WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { TableFelt } from "./felt";
import type { TileBack } from "./tileBack";
import { baize, dominoBack, dominoFace, walnut } from "./materials";

export type RackCounts = { top: number; left: number; right: number };

/** Rebuild the furniture only when the viewport or camera changes. */
export function createTable(renderer: WebGLRenderer, view: TableView) {
  const { width, height, outerW, outerH, rail, distance, rackFace } = view;
  const scene = new Scene();
  const pieces = new Group();
  scene.add(pieces);
  const span = Math.max(outerW, outerH);
  const camera = new PerspectiveCamera(
    2 * Math.atan(height / (2 * distance)) * 180 / Math.PI,
    width / height, distance * 0.1, distance * 2
  );
  function setPose({ pitch, yaw, zoom }: TablePose) {
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const key = new DirectionalLight(0xffecd0, 2.2);
  key.position.set(-span * 0.45, span * 0.55, span);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const bound = span * 0.74;
  Object.assign(key.shadow.camera, {
    left: -bound, right: bound, top: bound, bottom: -bound,
    near: span * 0.1, far: span * 2.5,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.3;
  key.shadow.radius = 2.5;
  const fill = new DirectionalLight(0xc5e8ff, 0.65);
  fill.position.set(1, -1, 0.5);
  scene.add(key, fill, new AmbientLight(0xfff1dc, 1.4));

  const resources = new Set<{ dispose(): void }>();
  function own<T extends { dispose(): void }>(resource: T) {
    resources.add(resource);
    return resource;
  }
  const wood = own(new MeshStandardMaterial({ map: own(walnut()), roughness: 0.42 }));
  const brass = own(new MeshStandardMaterial({ color: 0xf1bd65, roughness: 0.3, metalness: 0.35 }));
  const bone = own(new MeshStandardMaterial({ color: 0xfff6e4, roughness: 0.34 }));
  const felt = own(new MeshStandardMaterial({ roughness: 1 }));
  let currentFelt: TableFelt | undefined;
  function setFelt(next: TableFelt) {
    if (next === currentFelt) return;
    const map = baize(outerW - 2 * rail, outerH - 2 * rail, next);
    felt.map?.dispose();
    felt.map = map;
    currentFelt = next;
  }
  const backs = own(new MeshBasicMaterial({ alphaTest: 0.5 }));
  let currentBack: TileBack | undefined;
  function setBack(next: TileBack) {
    if (next === currentBack) return;
    const map = dominoBack(next);
    backs.map?.dispose();
    backs.map = map;
    backs.needsUpdate = true;
    currentBack = next;
  }
  const faces = new Map<string, Material>();
  const plane = own(new PlaneGeometry());
  const block = own(new BoxGeometry());
  const tile = own(new RoundedBoxGeometry(1, 2, TILE_DEPTH, 2, 0.075));
  function mesh(parent: Group | Scene, geometry: BufferGeometry, material: Material) {
    const object = new Mesh(geometry, material);
    parent.add(object);
    return object;
  }

  // Layered walnut slab, brass binding and recessed cloth.
  function slab(inset: number, top: number, material: Material) {
    const geometry = own(new RoundedBoxGeometry(
      outerW - inset * 2, outerH - inset * 2, rail, 3, rail * 0.32
    ));
    const body = mesh(scene, geometry, material);
    body.position.z = top - rail / 2;
    body.receiveShadow = true;
  }
  slab(0, -rail * 0.12, wood);
  slab(rail * 0.12, -rail * 0.075, brass);
  slab(rail * 0.2, -rail * 0.04, wood);
  const cloth = mesh(scene, plane, felt);
  cloth.scale.set(outerW - 2 * rail, outerH - 2 * rail, 1);
  cloth.receiveShadow = true;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const stud = mesh(scene, block, brass);
      stud.position.set(sx * (outerW / 2 - rail * 0.68), sy * (outerH / 2 - rail * 0.68), 0);
      stud.scale.set(rail * 0.32, rail * 0.32, rail * 0.12);
      stud.rotation.z = Math.PI / 4;
    }
  }

  function domino(parent: Group, size: number, detail: Material) {
    const group = new Group();
    group.scale.setScalar(size);
    parent.add(group);
    const body = mesh(group, tile, bone);
    body.castShadow = true;
    body.receiveShadow = true;
    const print = mesh(group, plane, detail);
    print.scale.set(0.9, 1.9, 1);
    print.position.z = TILE_DEPTH / 2 + 0.002;
    return group;
  }

  function rack(count: number, rotation: number, edge: number, length: number) {
    if (!rackFace || !count) return;
    const group = new Group();
    pieces.add(group);
    group.rotation.z = rotation;
    group.translateY(edge / 2 - rail - rackFace * 1.22);
    const size = Math.min(rackFace, (length * 0.7) / (count * 1.13));
    const lip = mesh(group, block, wood);
    lip.position.z = size * 0.18;
    lip.scale.set((count * 1.13 + 0.6) * size, size * 1.32, size * 0.36);
    lip.castShadow = true;
    for (let i = 0; i < count; i++) {
      const back = domino(group, size, backs);
      back.position.set((i - (count - 1) / 2) * size * 1.13, 0, size * 1.3);
      back.rotation.x = Math.PI * 0.34;
    }
  }

  const slides: {
    object: Group;
    fromPos: Vector3;
    toPos: Vector3;
    fromScale: number;
    toScale: number;
    fromRot: number;
    toRot: number;
  }[] = [];
  let slideStart = 0;

  function place(tiles: LaidTile[], counts: RackCounts, flyingId: string | null, coloredPips = false) {
    const previous = new Map<string, { pos: Vector3; scale: number; rot: number }>();
    for (const child of pieces.children) {
      const id = child.userData.tileId as string | undefined;
      if (!id) continue;
      previous.set(id, {
        pos: child.position.clone(),
        scale: child.scale.x,
        rot: child.rotation.z,
      });
    }
    pieces.clear();
    slides.length = 0;
    rack(counts.top, 0, outerH, outerW);
    rack(counts.left, Math.PI / 2, outerW, outerH);
    rack(counts.right, -Math.PI / 2, outerW, outerH);
    const reduce = typeof window !== "undefined"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let flying: Group | undefined;
    for (const laid of tiles) {
      const { faceA, faceB, orientation, x, y, width: w, height: h } = laid;
      const id = `${faceA}:${faceB}:${coloredPips ? "color" : "ink"}`;
      let detail = faces.get(id);
      if (!detail) {
        detail = own(new MeshBasicMaterial({ map: own(dominoFace(faceA, faceB, coloredPips)), alphaTest: 0.4 }));
        faces.set(id, detail);
      }
      const size = Math.min(w, h);
      const piece = domino(pieces, size, detail);
      piece.userData.tileId = laid.tile.id;
      piece.position.set(
        x + (w - view.boardW) / 2, (view.boardH - h) / 2 - y, size * TILE_DEPTH / 2
      );
      piece.rotation.z = orientation === "horizontal" ? Math.PI / 2 : 0;
      const prior = previous.get(laid.tile.id);
      if (prior && laid.tile.id !== flyingId && !reduce) {
        const toPos = piece.position.clone();
        const toScale = piece.scale.x;
        const toRot = piece.rotation.z;
        const moved = prior.pos.distanceTo(toPos) > 0.4
          || Math.abs(prior.scale - toScale) > 0.4
          || Math.abs(prior.rot - toRot) > 0.02;
        if (moved) {
          piece.position.copy(prior.pos);
          piece.scale.setScalar(prior.scale);
          piece.rotation.z = prior.rot;
          slides.push({
            object: piece,
            fromPos: prior.pos,
            toPos,
            fromScale: prior.scale,
            toScale,
            fromRot: prior.rot,
            toRot,
          });
        }
      }
      if (laid.tile.id === flyingId) {
        flying = piece;
        piece.visible = false;
      }
    }
    if (slides.length) slideStart = performance.now();
    return flying;
  }

  function tick(now: number) {
    if (!slides.length) return false;
    const t = Math.min(1, Math.max(0, now - slideStart) / 420);
    const eased = 1 - (1 - t) ** 3;
    for (const slide of slides) {
      slide.object.position.lerpVectors(slide.fromPos, slide.toPos, eased);
      const scale = slide.fromScale + (slide.toScale - slide.fromScale) * eased;
      slide.object.scale.setScalar(scale);
      slide.object.rotation.z = slide.fromRot + (slide.toRot - slide.fromRot) * eased;
    }
    if (t >= 1) slides.length = 0;
    return slides.length > 0;
  }

  function flightPath(piece: Group, from: { x: number; y: number }, slam: boolean) {
    const rect = renderer.domElement.getBoundingClientRect();
    const start = new Vector3(
      ((from.x - rect.left) / rect.width) * 2 - 1,
      1 - ((from.y - rect.top) / rect.height) * 2, 0
    ).unproject(camera).sub(camera.position);
    start.multiplyScalar((piece.position.z - camera.position.z) / start.z).add(camera.position);
    const end = piece.position.clone();
    const rotation = piece.rotation.z;
    piece.visible = true;
    return (progress: number) => {
      if (slam) {
        const motion = slamMotion(progress);
        piece.position.lerpVectors(start, end, motion.travel);
        piece.position.z += motion.height * piece.scale.x;
        piece.rotation.set(motion.tip, motion.twist * 0.5, rotation * motion.travel + motion.twist);
        return;
      }
      const t = 1 - (1 - progress) ** 2;
      const lift = Math.sin(Math.PI * t);
      piece.position.lerpVectors(start, end, t);
      piece.position.z += lift * piece.scale.x * 1.65;
      piece.rotation.set(lift * 0.45, -lift * 0.28, rotation * t);
    };
  }

  return {
    place, flightPath, setPose, setFelt, setBack, tick,
    render: () => renderer.render(scene, camera),
    dispose() {
      key.shadow.dispose();
      felt.map?.dispose();
      backs.map?.dispose();
      resources.forEach((resource) => resource.dispose());
    },
  };
}
