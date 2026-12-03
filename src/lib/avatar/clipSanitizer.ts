import * as THREE from "three";

export interface TrackDescriptor {
  name: string;
}

/**
 * Extracts the bone name and property from a Three.js KeyframeTrack name.
 * Handles formats like "Hips.quaternion", "Armature/Hips.position",
 * or "mixamorig:Hips.scale".
 */
export function parseTrackTarget(trackName: string): {
  boneName: string;
  property: string;
} {
  const lastDot = trackName.lastIndexOf(".");
  if (lastDot === -1) {
    return { boneName: trackName, property: "" };
  }
  const property = trackName.slice(lastDot + 1);
  const nodePath = trackName.slice(0, lastDot);
  const lastSlash = nodePath.lastIndexOf("/");
  const boneName = lastSlash >= 0 ? nodePath.slice(lastSlash + 1) : nodePath;
  return { boneName, property };
}

/**
 * Pure filter predicate for animation tracks:
 * 1. Keeps ONLY `.quaternion` tracks (drops `.position` and `.scale` to prevent body distortion/sinking).
 * 2. Drops tracks whose target bone does not exist in `availableBoneNames` (no PropertyBinding warnings).
 */
export function shouldKeepTrack(
  trackName: string,
  availableBoneNames: Set<string>
): boolean {
  const { boneName, property } = parseTrackTarget(trackName);
  if (property !== "quaternion") return false;
  return availableBoneNames.has(boneName);
}

/**
 * Sanitizes a THREE.AnimationClip for an Avaturn skeleton by stripping
 * position/scale tracks and removing tracks targeting bones absent on the avatar.
 */
export function sanitizeClipForSkeleton(
  clip: THREE.AnimationClip,
  availableBoneNames: Set<string>
): THREE.AnimationClip {
  const keptTracks = clip.tracks.filter((track) =>
    shouldKeepTrack(track.name, availableBoneNames)
  );
  return new THREE.AnimationClip(clip.name, clip.duration, keptTracks);
}

/**
 * Collects all Object3D / Bone names present under a loaded GLTF scene root.
 */
export function collectSkeletonBoneNames(root: THREE.Object3D): Set<string> {
  const names = new Set<string>();
  root.traverse((obj) => {
    if (obj.name) {
      names.add(obj.name);
    }
  });
  return names;
}

