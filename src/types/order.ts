import { EntityId, UnitCategoryId } from "@lob-sdk/types";
import type { EngagementRange } from "@lob-sdk/game-data-manager";

/**
 * Type of order that can be given to a unit.
 */
export enum OrderType {
  /** Order to walk along a path. */
  Walk = 1,
  /** Order to run along a path. */
  Run = 2,
  /** Order to shoot at a target or location. */
  Shoot = 3,
  /** Order to fire while advancing. */
  FireAndAdvance = 4,
  /** Order to place an entity at a location. */
  PlaceEntity = 5,
  /** Order to fall back along a path. */
  Fallback = 6,
  /** Order to rotate toward a target or location. */
  Rotate = 7,
  /** Move along a path or follow a friend, carried out by the unit's behaviour (Run, Fire on the move). */
  Move = 8,
  /** Attack an enemy, carried out by the unit's behaviour (Melee, Fire on the move). */
  Attack = 9,
}

/** Order types that carry intent only: the unit's behaviour decides how each tick. */
export type IntentOrderType = OrderType.Move | OrderType.Attack;

/**
 * Base interface for all orders.
 * All orders must have a unit ID.
 */
interface BaseOrder {
  /** The entity ID of the unit receiving the order. */
  id: EntityId;
}

/**
 * Properties that are mutually exclusive in order types.
 * Used to ensure type safety by preventing conflicting properties.
 */
interface ExclusiveOrderProps {
  /** Cannot be used with path or pos. */
  targetId?: never;
  /** Cannot be used with targetId or pos. */
  path?: never;
  /** Cannot be used with targetId or path. */
  pos?: never;
}

/**
 * The formation a path order was given to as a whole: one token shared by every member's
 * order, so the client draws the body a single arrow. Carried rather than inferred, because
 * pace is a template constant and any summary of the membership collides. Absent on an order
 * given to a unit on its own.
 */
interface FormationBodyProps {
  body?: string;
}

/**
 * A point on an order path, represented as [x, y] coordinates.
 */
export type OrderPathPoint = [number, number]; // [x, y]

/**
 * Order to walk along a specified path.
 */
export interface WalkOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "path">, FormationBodyProps {
  /** Order type is Walk. */
  type: OrderType.Walk;
  /** Path points to follow, in order. */
  path: OrderPathPoint[];
  /** Final rotation in radians after completing the path. */
  rotation?: number;
  /** Keep clear of hard allied formations while executing this path. */
  maintainAllySpacing?: boolean;
  /** The body's pace: each member is slowed by this over its own walk. */
  pace?: number;
}

/**
 * Order to walk while following a target unit.
 */
export interface WalkFollowOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "targetId"> {
  /** Order type is Walk. */
  type: OrderType.Walk;
  /** Entity ID of the target unit to follow. */
  targetId: EntityId;
}

/**
 * Order to fall back along a specified path.
 */
export interface FallbackOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "path">, FormationBodyProps {
  /** Order type is Fallback. */
  type: OrderType.Fallback;
  /** Path points to fall back along, in order. */
  path: OrderPathPoint[];
  /** Legacy preview facing, retained for saved orders but ignored by retreat execution. */
  rotation?: number;
  /**
   * Movement units per turn a body ordered as one keeps to, so it does not
   * stretch out: each member is slowed by this over its own walk, so terrain
   * still counts. The slowest member's walk when ordered to more than one unit.
   */
  pace?: number;
}

/**
 * Order to fall back while following a target unit (keeping distance).
 */
export interface FallbackFollowOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "targetId"> {
  /** Order type is Fallback. */
  type: OrderType.Fallback;
  /** Entity ID of the target unit to keep distance from. */
  targetId: EntityId;
}

/**
 * Order to run along a specified path.
 */
export interface RunOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "path">, FormationBodyProps {
  /** Order type is Run. */
  type: OrderType.Run;
  /** Path points to run along, in order. */
  path: OrderPathPoint[];
  /** Final rotation in radians after completing the path. */
  rotation?: number;
  /** Keep clear of hard allied formations while executing this path. */
  maintainAllySpacing?: boolean;
  /** Ignored: a running body breaks ranks, each member at its own pace. */
  pace?: number;
}

/**
 * Order to run while following a target unit.
 */
export interface RunFollowOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "targetId"> {
  /** Order type is Run. */
  type: OrderType.Run;
  /** Entity ID of the target unit to follow. */
  targetId: EntityId;
}

/**
 * Order to shoot at a target unit.
 */
export interface ShootTargetOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "targetId"> {
  /** Order type is Shoot. */
  type: OrderType.Shoot;
  /** Entity ID of the target unit to shoot at. */
  targetId: EntityId;
}

/**
 * Order to shoot at a specific location.
 */
export interface ShootLocationOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "pos"> {
  /** Order type is Shoot. */
  type: OrderType.Shoot;
  /** Target position as [x, y] coordinates. */
  pos: [number, number];
}

/**
 * Order to rotate toward a target unit.
 */
export interface RotateTargetOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "targetId"> {
  /** Order type is Rotate. */
  type: OrderType.Rotate;
  /** Entity ID of the target unit to rotate toward. */
  targetId: EntityId;
}

/**
 * Order to rotate toward a specific location.
 */
export interface RotateLocationOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "pos"> {
  /** Order type is Rotate. */
  type: OrderType.Rotate;
  /** Target position as [x, y] coordinates. */
  pos: [number, number];
}

/**
 * Order to fire and advance toward a target unit.
 */
export interface FireAndAdvanceToTargetOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "targetId"> {
  /** Order type is FireAndAdvance. */
  type: OrderType.FireAndAdvance;
  /** Entity ID of the target unit to advance toward. */
  targetId: EntityId;
}

/**
 * Order to fire and advance along a specified path.
 */
export interface FireAndAdvanceOnPathOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "path">, FormationBodyProps {
  /** Order type is FireAndAdvance. */
  type: OrderType.FireAndAdvance;
  /** Path points to advance along while firing, in order. */
  path: OrderPathPoint[];
  /** Final rotation in radians after completing the path. */
  rotation?: number;
  /** Keep clear of hard allied formations while executing this path. */
  maintainAllySpacing?: boolean;
  /**
   * Movement units per turn a body ordered as one keeps to, so it does not
   * stretch out: each member is slowed by this over its own walk, so terrain
   * still counts. The slowest member's walk when ordered to more than one unit.
   */
  pace?: number;
}

/**
 * Order to move along a path, at the pace and fire its unit's behaviour gives.
 */
export interface MoveOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "path">, FormationBodyProps {
  type: OrderType.Move;
  path: OrderPathPoint[];
  /** Final rotation in radians after completing the path. */
  rotation?: number;
  /** Keep clear of hard allied formations while executing this path. */
  maintainAllySpacing?: boolean;
  /** The body's pace: each member is slowed by this over its own walk. */
  pace?: number;
}

/**
 * Order to follow one of your own or an ally's units.
 */
export interface MoveFollowOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "targetId"> {
  type: OrderType.Move;
  targetId: EntityId;
}

/**
 * Order to attack an enemy: a charge with Melee on, else fire on it.
 */
export interface AttackOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "targetId"> {
  type: OrderType.Attack;
  targetId: EntityId;
  /** The opposite of the unit's Melee for this order (Alt + right-click). */
  meleeOverride?: boolean;
}

export type IntentOrder = MoveOrder | MoveFollowOrder | AttackOrder;

/**
 * Order to place an entity at a specific location.
 */
export interface PlaceEntityOrder
  extends BaseOrder, Omit<ExclusiveOrderProps, "pos"> {
  /** Order type is PlaceEntity. */
  type: OrderType.PlaceEntity;
  /** Position to place the entity at as [x, y] coordinates. */
  pos: [number, number];
  /** Rotation in radians for the placed entity. */
  rotation?: number;
}

/**
 * Union type representing any valid order.
 */
export type AnyOrder =
  | WalkOrder
  | WalkFollowOrder
  | RunOrder
  | RunFollowOrder
  | ShootTargetOrder
  | ShootLocationOrder
  | RotateTargetOrder
  | RotateLocationOrder
  | FireAndAdvanceToTargetOrder
  | FireAndAdvanceOnPathOrder
  | PlaceEntityOrder
  | FallbackOrder
  | FallbackFollowOrder
  | MoveOrder
  | MoveFollowOrder
  | AttackOrder;

/** An order the battle carries out as it is given: any but an intent order. */
export type ConcreteOrder = Exclude<AnyOrder, IntentOrder>;

/**
 * Order types that use paths for movement.
 */
export type PathOrderType =
  | OrderType.Walk
  | OrderType.FireAndAdvance
  | OrderType.Fallback;

/**
 * Union type representing orders that use paths.
 */
export type PathOrder =
  | WalkOrder
  | RunOrder
  | FallbackOrder
  | FireAndAdvanceOnPathOrder
  | MoveOrder;

/**
 * Template configuration for an order type.
 * Defines modifiers and properties that apply when a unit executes this order.
 */
export interface OrderTemplate {
  /** The order type ID. */
  id: OrderType;
  /** Name of the order. */
  name: string;
  /** Modifier for ranged damage dealt while executing this order. */
  rangedDamageModifier?: number;
  /** Ranged damage modifier per unit category. Overides default but falls back if no category is provided */
  rangedDamageModifierByCategory?: Partial<Record<UnitCategoryId, number>>;
  /** Modifier for movement speed while executing this order. */
  speedModifier?: number;
  /** Modifier for movement speed while executing this order. Overrides default but falls back if no category is provided*/
  speedModifierByCategory?: Partial<Record<UnitCategoryId, number>>;
  /** Modifier for movement speed when shooting while executing this order and shooting. */
  speedModifierWhenShooting?: number;
  /** Modifier for movement speed per unit category. Overrides default but falls back if no category is provided */
  speedModifierWhenShootingByCategory?: Partial<Record<UnitCategoryId, number>>;
  /** Modifier for damage received while executing this order. */
  receivedDamageModifier?: number;
  /** Whether the unit can fire while moving. */
  allowFireWhenMoving?: boolean;
  /** Charge resistance bonus while executing this order. */
  chargeResistance?: number;
  /** Whether this order keeps enemy units running. */
  keepsEnemyRun?: boolean;
  /** Organization damage received while executing this order. */
  receivedOrgDamage?: number;
  /** Whether the unit can focus on a specific location. */
  canFocusLocation?: boolean;
  /** Modifier for organization regain rate while executing this order. */
  orgRegainModifier?: number;
  /** When true, the UI selects this order by default at the start of a game. At most one order per era should set this. */
  isDefault?: boolean;
  /** When false, this order is hidden from the player's order selector (modal, cycle, keybinds). System orders like placeEntity/rotate set this. Defaults to true if omitted. */
  userSelectable?: boolean;
}

/**
 * Submission of orders for a player's turn.
 */
export interface TurnSubmission {
  /** The turn number this submission is for. */
  turn: number;
  /** Array of orders to execute this turn. */
  orders: AnyOrder[];
  /** Optional autofire configuration changes for units. */
  autofireConfigChanges?: UnitAutofireConfigChange[];
  /** Optional formation changes for units. */
  formationChanges?: UnitFormationChange[];
  /** Turn 0 only: the commander-in-chief's reassignment of the team's deployment positions. */
  deploymentZoneAssignments?: DeploymentZoneAssignments;
}

/**
 * Authored command seat (the `player` of its deployment zones) to the seat that
 * now holds that position, or null when nobody does. Missing seats keep their owner.
 */
export type DeploymentZoneAssignments = Record<number, number | null>;

/**
 * Change to a unit's autofire configuration.
 */
export interface UnitAutofireConfigChange {
  /** Entity ID of the unit. */
  unitId: EntityId;
  /** Autofire engagement-range tier to apply to the unit. */
  autofireRange: EngagementRange;
  /** Tier whose distance Fire & Advance closes to. Omitted, it closes to Medium, never past `autofireRange`. */
  approachRange?: EngagementRange;
  /** Hold all fire the unit is not ordered to give. Omitted when false. */
  holdFire?: boolean;
  /** Run. Omitted, the unit keeps what it has, so older clients change nothing. */
  run?: boolean;
  /** Fire on the move. Omitted, kept. */
  fireOnMove?: boolean;
  /** Melee: a right-click on an enemy charges it. Omitted, kept. */
  melee?: boolean;
}

/**
 * Change to a unit's formation.
 */
export interface UnitFormationChange {
  /** Entity ID of the unit. */
  unitId: EntityId;
  /** ID of the formation to change to. */
  formationId: string;
}
