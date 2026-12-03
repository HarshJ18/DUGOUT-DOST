"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import type { EmotionActionHint, EmotionState } from "@/lib/types";
import {
  collectSkeletonBoneNames,
  sanitizeClipForSkeleton
} from "@/lib/avatar/clipSanitizer";

interface AvatarCanvasProps {
  emotion: EmotionState;
  actionHint: EmotionActionHint;
  isSpeaking: boolean;
  getAudioAmplitude: () => number;
}

const TALKING_CLIPS = ["TalkingOne", "TalkingTwo", "TalkingThree"] as const;
const ONE_SHOT_CLIPS = new Set([
  "ThoughtfulHeadShake",
  "Surprised",
  "Defeated",
  "DismissingGesture",
  "Angry"
]);

function getRestingClipForEmotion(emotion: EmotionState): string {
  switch (emotion) {
    case "HYPED":
      return "HappyIdle";
    case "GUTTED":
      return "SadIdle";
    default:
      return "Idle";
  }
}

function getEntryClipForEmotion(
  emotion: EmotionState,
  actionHint: EmotionActionHint
): string {
  if (actionHint === "dismiss") return "DismissingGesture";
  if (actionHint === "angry") return "Angry";

  switch (emotion) {
    case "CURIOUS":
      return "ThoughtfulHeadShake";
    case "SHOCKED":
      return "Surprised";
    case "GUTTED":
      return "Defeated";
    case "HYPED":
      return "HappyIdle";
    case "TENSE":
    case "CHILL":
    default:
      return "Idle";
  }
}

interface RiggedAvatarModelProps {
  emotion: EmotionState;
  actionHint: EmotionActionHint;
  isSpeaking: boolean;
  getAudioAmplitude: () => number;
}

function RiggedAvatarModel({
  emotion,
  actionHint,
  isSpeaking,
  getAudioAmplitude
}: RiggedAvatarModelProps) {
  const avatarGltf = useGLTF("/avatars/avatar-a.glb");
  const emotesGltf = useGLTF("/animations/emotes.glb");
  const { camera } = useThree();

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const activeClipRef = useRef<string | null>(null);
  const angryTimerRef = useRef<number>(0);
  const talkIndexRef = useRef<number>(0);
  const talkTimerRef = useRef<number>(0);

  const hipsBoneRef = useRef<THREE.Object3D | null>(null);
  const hipsRestPosRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const spine1Ref = useRef<THREE.Object3D | null>(null);
  const spine2Ref = useRef<THREE.Object3D | null>(null);
  const headRef = useRef<THREE.Object3D | null>(null);

  const rootScene = useMemo(() => avatarGltf.scene, [avatarGltf.scene]);

  // Setup AnimationMixer & sanitized clips from emotes.glb (ignoring avatar-b's baked clip)
  useEffect(() => {
    const boneNames = collectSkeletonBoneNames(rootScene);
    const mixer = new THREE.AnimationMixer(rootScene);
    mixerRef.current = mixer;

    hipsBoneRef.current = rootScene.getObjectByName("Hips") ?? null;
    if (hipsBoneRef.current) {
      hipsRestPosRef.current.copy(hipsBoneRef.current.position);
    }
    spine1Ref.current = rootScene.getObjectByName("Spine1") ?? null;
    spine2Ref.current = rootScene.getObjectByName("Spine2") ?? null;
    headRef.current = rootScene.getObjectByName("Head") ?? null;

    const actionMap: Record<string, THREE.AnimationAction> = {};
    for (const rawClip of emotesGltf.animations) {
      const sanitized = sanitizeClipForSkeleton(rawClip, boneNames);
      if (sanitized.tracks.length === 0) continue;
      const action = mixer.clipAction(sanitized);
      if (ONE_SHOT_CLIPS.has(rawClip.name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      actionMap[rawClip.name] = action;
    }
    actionsRef.current = actionMap;

    const initialClip = actionMap.Idle ? "Idle" : Object.keys(actionMap)[0];
    if (initialClip && actionMap[initialClip]) {
      actionMap[initialClip].reset().play();
      activeClipRef.current = initialClip;
    }

    const onFinished = (e: { action: THREE.AnimationAction }) => {
      const finishedName = e.action.getClip().name;
      if (!ONE_SHOT_CLIPS.has(finishedName)) return;
      if (isSpeaking) return;
      const targetRest = getRestingClipForEmotion(emotion);
      const nextAction = actionsRef.current[targetRest] ?? actionsRef.current.Idle;
      if (nextAction && nextAction !== e.action) {
        nextAction.reset().fadeIn(0.3).play();
        e.action.fadeOut(0.3);
        activeClipRef.current = nextAction.getClip().name;
      }
    };

    mixer.addEventListener("finished", onFinished);

    return () => {
      mixer.removeEventListener("finished", onFinished);
      mixer.stopAllAction();
      mixer.uncacheRoot(rootScene);
      actionsRef.current = {};
      mixerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootScene, emotesGltf.animations]);

  // Dispose geometries/materials/textures on unmount
  useEffect(() => {
    return () => {
      rootScene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });
    };
  }, [rootScene]);

  const crossfadeTo = (clipName: string) => {
    const actions = actionsRef.current;
    const next = actions[clipName] ?? actions.Idle;
    if (!next) return;
    const prevName = activeClipRef.current;
    if (prevName === next.getClip().name) return;

    const prev = prevName ? actions[prevName] : null;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, 0.3, true);
    } else {
      next.fadeIn(0.3);
    }
    activeClipRef.current = next.getClip().name;
    angryTimerRef.current = 0;
  };

  // Switch clip when emotion / actionHint / speaking changes
  useEffect(() => {
    if (isSpeaking) {
      const talkClip = TALKING_CLIPS[talkIndexRef.current % TALKING_CLIPS.length];
      talkTimerRef.current = 0;
      crossfadeTo(talkClip);
      return;
    }

    const entry = getEntryClipForEmotion(emotion, actionHint);
    crossfadeTo(entry);
  }, [emotion, actionHint, isSpeaking]);

  useFrame((state, delta) => {
    const mixer = mixerRef.current;
    if (!mixer) return;

    const clampedDelta = Math.min(delta, 0.05);
    mixer.update(clampedDelta);

    // Cap 19s Angry clip at 4.0s then crossfade back to emotion resting clip
    if (activeClipRef.current === "Angry" && !isSpeaking) {
      angryTimerRef.current += clampedDelta;
      if (angryTimerRef.current >= 4.0) {
        crossfadeTo(getRestingClipForEmotion(emotion));
      }
    }

    // Cycle TalkingOne/Two/Three in deterministic seeded order while speaking
    if (isSpeaking) {
      talkTimerRef.current += clampedDelta;
      if (talkTimerRef.current >= 3.2) {
        talkTimerRef.current = 0;
        talkIndexRef.current = (talkIndexRef.current + 1) % TALKING_CLIPS.length;
        crossfadeTo(TALKING_CLIPS[talkIndexRef.current]);
      }
    }

    // Clamp Hips position to rest position so avatar never drifts or sinks
    if (hipsBoneRef.current) {
      hipsBoneRef.current.position.copy(hipsRestPosRef.current);
      if (emotion === "HYPED" && !isSpeaking) {
        const bounce = Math.abs(Math.sin(state.clock.elapsedTime * 5.4)) * 0.024;
        hipsBoneRef.current.position.y += bounce;
      }
    }

    // Procedural TENSE forward lean + faster breathing
    if (emotion === "TENSE" && !isSpeaking) {
      const breath = Math.sin(state.clock.elapsedTime * 4.2) * 0.025;
      if (spine1Ref.current) spine1Ref.current.rotation.x += 0.09 + breath;
      if (spine2Ref.current) spine2Ref.current.rotation.x += 0.07 + breath * 0.8;
    }

    // Amplitude-driven head nod while speaking
    if (isSpeaking && headRef.current) {
      const amp = getAudioAmplitude();
      const nod = Math.sin(state.clock.elapsedTime * 11) * (0.04 + amp * 0.11);
      headRef.current.rotation.x += nod;
    }

    // Subtle camera dolly-in during HYPED / TENSE
    const targetZ = emotion === "HYPED" ? 2.08 : emotion === "TENSE" ? 2.18 : 2.3;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.04);
    camera.lookAt(0, 1.18, 0);
  });

  return <primitive object={rootScene} position={[0, 0, 0]} />;
}

export default function AvatarCanvas(props: AvatarCanvasProps) {
  const [isTabVisible, setIsTabVisible] = useState(true);

  useEffect(() => {
    const onVis = () => setIsTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={isTabVisible ? "always" : "never"}
      camera={{ position: [0, 1.35, 2.3], fov: 36, near: 0.1, far: 25 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      className="h-full w-full"
    >
      {/* Internal-only studio lighting (zero external HDR/Environment fetches) */}
      <hemisphereLight args={["#dbeafe", "#0f172a", 1.1]} />
      <directionalLight position={[1.8, 2.8, 2.6]} intensity={1.7} color="#ffffff" />
      <directionalLight position={[-2.2, 1.6, 1.4]} intensity={0.65} color="#38bdf8" />
      <RiggedAvatarModel {...props} />
    </Canvas>
  );
}

