import { Vector3 } from "three";
import { PLAYER } from "../../domain/layout.js";

/**
 * Frame-shared poses (mutable singletons; never trigger React renders).
 * cameraState — orbit yaw (camera-relative input) + focus point (depth of field).
 * playerState — avatar pose written by the controller, read by camera + avatar.
 */
export const cameraState = { yaw: 0, focus: new Vector3(0, 1, 0) };
export const playerState = { x: PLAYER.spawn[0], z: PLAYER.spawn[2], yaw: 0, speed: 0, stepPhase: 0 };
