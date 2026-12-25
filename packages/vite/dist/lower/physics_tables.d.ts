import { type PType } from "./model.js";
import type { JointSpec, PhysicsCompSpec, PhysicsDim, PhysicsEventField } from "./physics.js";
export declare const PHYSICS3D_COMPONENTS: Readonly<Record<string, PhysicsCompSpec>>;
export declare const PHYSICS3D_EVENTS: Readonly<Record<string, Readonly<Record<string, PhysicsEventField>>>>;
export declare const PHYSICS3D_JOINTS: Readonly<Record<string, JointSpec>>;
export declare const PHYSICS2D_COMPONENTS: Readonly<Record<string, PhysicsCompSpec>>;
export declare const PHYSICS2D_EVENTS: Readonly<Record<string, Readonly<Record<string, PhysicsEventField>>>>;
export declare const PHYSICS2D_JOINTS: Readonly<Record<string, JointSpec>>;
/** What every joint takes. */
export declare const JOINT_COMMON: Readonly<Record<PhysicsDim, Readonly<Record<string, PType>>>>;
/** The world's settings. */
export declare const PHYSICS_WORLD_SETTINGS: Readonly<Record<PhysicsDim, Readonly<Record<string, PType>>>>;
//# sourceMappingURL=physics_tables.d.ts.map