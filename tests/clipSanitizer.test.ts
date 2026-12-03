import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  parseTrackTarget,
  sanitizeClipForSkeleton,
  shouldKeepTrack
} from "@/lib/avatar/clipSanitizer";

describe("clipSanitizer", () => {
  it("parses bone names and properties including nested node paths", () => {
    expect(parseTrackTarget("Hips.quaternion")).toEqual({
      boneName: "Hips",
      property: "quaternion"
    });
    expect(parseTrackTarget("Armature/Spine2.position")).toEqual({
      boneName: "Spine2",
      property: "position"
    });
  });

  it("strips .position and .scale tracks and unknown bones from AnimationClips", () => {
    const avatarBones = new Set(["Hips", "Spine", "Spine1", "Head", "LeftArm"]);

    const tracks = [
      new THREE.VectorKeyframeTrack("Hips.position", [0, 1], [0, 1, 0, 0, 1.1, 0]),
      new THREE.QuaternionKeyframeTrack("Hips.quaternion", [0, 1], [0, 0, 0, 1, 0, 0.1, 0, 1]),
      new THREE.VectorKeyframeTrack("Spine.scale", [0, 1], [1, 1, 1, 1.2, 1.2, 1.2]),
      new THREE.QuaternionKeyframeTrack("Head.quaternion", [0, 1], [0, 0, 0, 1, 0, 0.2, 0, 1]),
      // Unknown bones (eyes, finger-4, HeadTop_End, toe-end)
      new THREE.QuaternionKeyframeTrack("LeftEye.quaternion", [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
      new THREE.QuaternionKeyframeTrack("HeadTop_End.quaternion", [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
      new THREE.QuaternionKeyframeTrack("LeftHandPinky4.quaternion", [0, 1], [0, 0, 0, 1, 0, 0, 0, 1])
    ];

    const rawClip = new THREE.AnimationClip("Idle", 14, tracks);
    const sanitized = sanitizeClipForSkeleton(rawClip, avatarBones);

    expect(sanitized.name).toBe("Idle");
    expect(sanitized.duration).toBe(14);
    expect(sanitized.tracks.map((t) => t.name)).toEqual([
      "Hips.quaternion",
      "Head.quaternion"
    ]);
    expect(shouldKeepTrack("LeftEye.quaternion", avatarBones)).toBe(false);
    expect(shouldKeepTrack("Hips.position", avatarBones)).toBe(false);
  });
});

