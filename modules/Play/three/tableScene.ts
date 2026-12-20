import type { LaidTile } from "@/lib/play/layoutChain";
import {
  DISORDER_MS,
  JOLT_MS,
  joltEnvelope,
  joltSettleMs,
  settleRemain,
  slamMotion,
} from "@/lib/play/slam";
import type { KnockSeat, PassKnockPose } from "@/lib/play/passKnock";
import { TILE_DEPTH, type TablePose, type TableView } from "@/lib/play/tableView";
import type { WaitSpinPose } from "@/lib/play/waitSpin";
import {
  AmbientLight, BoxGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Scene, Vector3, type BufferGeometry, type Material, type WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { TableFelt } from "./felt";
import { createKnockHand } from "./knockHand";
import type { TileBack } from "./tileBack";
import { baize, dominoBack, dominoFace, walnut } from "./materials";

export type RackCounts = { top: number; left: number; right: number; slots: number };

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
  // Model in tile widths. Only the long axis stretches to fit the deal.
  const baseHeight = 0.18;
  const restHeight = 0.48;
  const restDepth = 0.24;
  const rackBase = own(new RoundedBoxGeometry(10, 1, baseHeight, 2, 0.05));
  const rackRest = own(new RoundedBoxGeometry(10, restDepth, restHeight, 2, 0.045));
  // Local -Y faces the table. The back of each bone touches the top of the rest.
  const lean = 5 * Math.PI / 180;
  const halfDepth = TILE_DEPTH / 2;
  const centerHeight = Math.cos(lean) + halfDepth * Math.sin(lean);
  const centerY = -0.5 + restDepth + halfDepth / Math.cos(lean)
    + (centerHeight - restHeight) * Math.tan(lean);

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

  const rackEnds = { top: 0, left: 0, right: 0 };
  function rack(count: number, slots: number, rotation: number, edge: number, length: number) {
    if (!rackFace || !count) return 0;
    const span = Math.max(slots, count, 1);
    const group = new Group();
    pieces.add(group);
    group.rotation.z = rotation;
    group.translateY(edge / 2 - rail - rackFace * 1.22 - 5);
    const size = Math.min(rackFace, (length * 0.7) / (span * 1.13));
    const rackWidth = span * 1.13 + 0.6;
    group.scale.setScalar(size);
    const base = mesh(group, rackBase, wood);
    base.position.z = baseHeight / 2;
    const rest = mesh(group, rackRest, wood);
    rest.position.set(0, -0.5 + restDepth / 2, baseHeight + restHeight / 2);
    for (const part of [base, rest]) {
      part.scale.x = rackWidth / rackBase.parameters.width;
      part.castShadow = true;
      part.receiveShadow = true;
    }
    for (let i = 0; i < count; i++) {
      const back = domino(group, 1, backs);
      back.position.set((i - (count - 1) / 2) * 1.13, centerY, baseHeight + centerHeight);
      back.rotation.x = Math.PI / 2 + lean;
    }
    return rackWidth * size / 2;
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
  let joltStart = 0;
  let flyingTileId: string | null = null;
  let waitPiece: Group | null = null;
  let knockPiece: Group | null = null;

  function tileJitter(id: string) {
    let hash = 2166136261;
    for (let i = 0; i < id.length; i++) {
      hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
    }
    const unit = (shift: number) => (((hash >>> shift) % 1000) / 1000) * 2 - 1;
    return { x: unit(0), y: unit(8), rot: unit(16) };
  }

  function restPose(child: Group) {
    const restPos = child.userData.restPos as Vector3 | undefined;
    return {
      pos: restPos?.clone() ?? child.position.clone(),
      scale: (child.userData.restScale as number | undefined) ?? child.scale.x,
      rot: (child.userData.restRot as number | undefined) ?? child.rotation.z,
    };
  }

  function place(tiles: LaidTile[], counts: RackCounts, flyingId: string | null, coloredPips = false) {
    flyingTileId = flyingId;
    const previous = new Map<string, { pos: Vector3; scale: number; rot: number }>();
    for (const child of pieces.children) {
      const id = child.userData.tileId as string | undefined;
      if (!id) continue;
      previous.set(id, restPose(child as Group));
    }
    pieces.clear();
    slides.length = 0;
    waitPiece = null;
    rackEnds.top = rack(counts.top, counts.slots, 0, outerH, outerW);
    rackEnds.left = rack(counts.left, counts.slots, Math.PI / 2, outerW, outerH);
    rackEnds.right = rack(counts.right, counts.slots, -Math.PI / 2, outerW, outerH);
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
      piece.userData.chainIndex = tiles.indexOf(laid);
      piece.position.set(
        x + (w - view.boardW) / 2, (view.boardH - h) / 2 - y, size * TILE_DEPTH / 2
      );
      piece.rotation.z = orientation === "horizontal" ? Math.PI / 2 : 0;
      piece.userData.restPos = piece.position.clone();
      piece.userData.restScale = piece.scale.x;
      piece.userData.restRot = piece.rotation.z;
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
    const slidingIds = new Set<string>();
    if (slides.length) {
      const t = Math.min(1, Math.max(0, now - slideStart) / 420);
      const eased = 1 - (1 - t) ** 3;
      for (const slide of slides) {
        slide.object.position.lerpVectors(slide.fromPos, slide.toPos, eased);
        const scale = slide.fromScale + (slide.toScale - slide.fromScale) * eased;
        slide.object.scale.setScalar(scale);
        slide.object.rotation.z = slide.fromRot + (slide.toRot - slide.fromRot) * eased;
        const id = slide.object.userData.tileId as string | undefined;
        if (id) slidingIds.add(id);
      }
      if (t >= 1) slides.length = 0;
    }
    const chain = pieces.children.filter((child) => child.userData.tileId);
    const elapsed = joltStart > 0 ? now - joltStart : 0;
    const jolting = joltStart > 0 && elapsed < joltSettleMs(chain.length);
    const held = joltEnvelope(DISORDER_MS / JOLT_MS);
    for (const child of chain) {
      const id = child.userData.tileId as string;
      if (id === flyingTileId) continue;
      const rest = restPose(child as Group);
      if (!slidingIds.has(id) || !slides.length) {
        child.position.copy(rest.pos);
        child.scale.setScalar(rest.scale);
        child.rotation.set(0, 0, rest.rot);
      }
      if (!jolting) continue;
      const kick = elapsed < DISORDER_MS
        ? joltEnvelope(elapsed / JOLT_MS)
        : held * settleRemain(
          elapsed - DISORDER_MS,
          (child.userData.chainIndex as number | undefined) ?? 0,
          chain.length
        );
      if (!kick) continue;
      const jitter = tileJitter(id);
      const size = child.scale.x;
      child.position.x += jitter.x * kick * size * 0.2;
      child.position.y += jitter.y * kick * size * 0.2;
      child.rotation.z += jitter.rot * kick * 0.32;
    }
    if (!jolting) joltStart = 0;
    return slides.length > 0 || jolting;
  }

  function jolt(now = performance.now()) {
    joltStart = now;
  }

  function placeWait(size: number) {
    waitPiece = domino(pieces, size, backs);
    waitPiece.userData.wait = true;
    return waitPiece;
  }

  function tablePoint(point: { x: number; y: number }, z: number) {
    const rect = renderer.domElement.getBoundingClientRect();
    const projected = new Vector3(
      ((point.x - rect.left) / rect.width) * 2 - 1,
      1 - ((point.y - rect.top) / rect.height) * 2,
      0
    ).unproject(camera).sub(camera.position);
    projected.multiplyScalar((z - camera.position.z) / projected.z).add(camera.position);
    return projected;
  }

  function applyWait(piece: Group, from: { x: number; y: number }, pose: WaitSpinPose) {
    const restZ = piece.scale.x * TILE_DEPTH / 2;
    const hand = tablePoint(from, restZ);
    const rect = renderer.domElement.getBoundingClientRect();
    const table = tablePoint({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height * 0.7,
    }, restZ);
    piece.visible = true;
    piece.position.lerpVectors(hand, table, pose.travel);
    piece.position.z = restZ + pose.lift * piece.scale.x * 1.4;
    piece.rotation.set(0, 0, pose.spin);
  }

  function knockYaw(seat: KnockSeat) {
    switch (seat) {
      case "bottom":
        return 0;
      case "top":
        return Math.PI;
      case "left":
        return -Math.PI / 2;
      case "right":
        return Math.PI / 2;
      default: {
        const exhaustive: never = seat;
        return exhaustive;
      }
    }
  }

  /** Unit step from the felt toward the player sitting on that side. */
  function knockFacing(seat: KnockSeat) {
    switch (seat) {
      case "bottom":
        return { x: 0, y: -1 };
      case "top":
        return { x: 0, y: 1 };
      case "left":
        return { x: -1, y: 0 };
      case "right":
        return { x: 1, y: 0 };
      default: {
        const exhaustive: never = seat;
        return exhaustive;
      }
    }
  }

  function knockRest(seat: KnockSeat, handRightX: number | null, size: number) {
    const restZ = size * 0.28;
    const rect = renderer.domElement.getBoundingClientRect();
    if (seat === "bottom" && handRightX != null) {
      const hit = tablePoint({
        x: handRightX + 34,
        y: rect.top + rect.height * 0.9,
      }, restZ);
      const maxX = outerW / 2 - rail - 46;
      const minX = -outerW / 2 + rail + 46;
      const nearY = -(outerH / 2 - rail - 54);
      hit.x = Math.max(minX, Math.min(maxX, hit.x));
      hit.y = nearY;
      hit.z = restZ;
      return hit;
    }
    // Leave room for the thumb between the fist and the end of the stand.
    const clearance = seat === "bottom" ? 0 : rackEnds[seat] + size * 0.67;
    const insetX = Math.max(outerW * 0.18, clearance);
    const insetY = Math.max(outerH * 0.18, clearance);
    const edgeX = outerW / 2 - rail - 34;
    const edgeY = outerH / 2 - rail - 34;
    switch (seat) {
      case "bottom":
        return new Vector3(insetX, -edgeY, restZ);
      case "top":
        return new Vector3(-insetX, edgeY, restZ);
      case "left":
        return new Vector3(-edgeX, -insetY, restZ);
      case "right":
        return new Vector3(edgeX, insetY, restZ);
      default: {
        const exhaustive: never = seat;
        return exhaustive;
      }
    }
  }

  function placeKnock(size: number) {
    knockPiece ??= createKnockHand(own);
    knockPiece.scale.setScalar(size);
    pieces.add(knockPiece);
    return knockPiece;
  }

  function applyKnock(
    piece: Group,
    seat: KnockSeat,
    handRightX: number | null,
    pose: PassKnockPose
  ) {
    const size = piece.scale.x;
    const rest = knockRest(seat, handRightX, size);
    const yaw = knockYaw(seat);
    const facing = knockFacing(seat);
    const back = size * (0.55 + pose.leave * 1.35);
    piece.visible = pose.leave < 0.98;
    piece.rotation.set(-pose.lift * 0.38, 0, yaw, "ZXY");
    piece.position.set(
      rest.x + facing.x * back,
      rest.y + facing.y * back,
      rest.z + pose.lift * size * 1.05 - pose.press * size * 0.05
    );
  }

  function flightPath(piece: Group, from: { x: number; y: number }, slam: boolean) {
    const rect = renderer.domElement.getBoundingClientRect();
    const start = new Vector3(
      ((from.x - rect.left) / rect.width) * 2 - 1,
      1 - ((from.y - rect.top) / rect.height) * 2, 0
    ).unproject(camera).sub(camera.position);
    start.multiplyScalar((piece.position.z - camera.position.z) / start.z).add(camera.position);
    const rest = restPose(piece);
    const end = rest.pos;
    const rotation = rest.rot;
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
    place, flightPath, setPose, setFelt, setBack, tick, jolt, placeWait, applyWait,
    placeKnock, applyKnock,
    render: () => renderer.render(scene, camera),
    dispose() {
      key.shadow.dispose();
      felt.map?.dispose();
      backs.map?.dispose();
      resources.forEach((resource) => resource.dispose());
    },
  };
}
