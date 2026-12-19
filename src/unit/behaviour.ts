import { ConcreteOrder, IntentOrder, MoveFollowOrder, MoveOrder, OrderType } from "@lob-sdk/types";

/** How a unit carries out the orders it is given. Properties of the unit, not of an order. */
export interface UnitBehaviour {
  run: boolean;
  fireOnMove: boolean;
  /** A right-click on an enemy charges it. Locked on for a unit that cannot fire. */
  melee: boolean;
}

export const BEHAVIOUR_KEYS = ["run", "fireOnMove", "melee"] as const satisfies readonly (keyof UnitBehaviour)[];

export const DEFAULT_BEHAVIOUR: Readonly<UnitBehaviour> = { run: false, fireOnMove: true, melee: false };

/** The behaviour a template's initial order stands for: Run for guns, a plain walk for Walk. */
export const behaviourForInitialOrder = (initialOrder: OrderType | undefined): Partial<UnitBehaviour> => {
  switch (initialOrder) {
    case OrderType.Run: return { run: true, fireOnMove: false };
    case OrderType.Walk: return { fireOnMove: false };
    default: return {};
  }
};

export interface BehaviourUnit {
  behaviour: UnitBehaviour;
  holdFire: boolean;
  isRanged(): boolean;
  canUseOrder(type: OrderType): boolean;
}

/** Fire on the move as it applies: closed by Hold fire, and by a unit that cannot fire. */
export const firesOnMove = (unit: BehaviourUnit) =>
  unit.behaviour.fireOnMove && !unit.holdFire && unit.canUseOrder(OrderType.FireAndAdvance);

/** Whether an attack on an enemy is a charge: Melee, inverted by the override, locked on without a ranged weapon. */
export const attackCharges = (unit: BehaviourUnit, meleeOverride = false) =>
  !unit.isRanged() || unit.behaviour.melee !== meleeOverride;

const pace = (unit: BehaviourUnit, run: boolean): OrderType.Run | OrderType.Walk =>
  run && unit.canUseOrder(OrderType.Run) ? OrderType.Run : OrderType.Walk;

export type MoveOrderType = OrderType.Run | OrderType.Walk | OrderType.FireAndAdvance;
export type AttackOrderType = MoveOrderType | OrderType.Shoot;

/** What a move over ground is carried out as: Run and Fire on the move together walk firing once an enemy is in range. */
export const moveOrderType = (unit: BehaviourUnit, enemyInFireRange = false): MoveOrderType => {
  const { run } = unit.behaviour;
  if (firesOnMove(unit) && (!run || enemyInFireRange)) return OrderType.FireAndAdvance;
  return pace(unit, run);
};

/** What an attack on an enemy is carried out as: a charge at a run, an advance firing, or a shot. */
export const attackOrderType = (unit: BehaviourUnit, meleeOverride = false): AttackOrderType => {
  if (attackCharges(unit, meleeOverride)) return pace(unit, true);
  return firesOnMove(unit) ? OrderType.FireAndAdvance : OrderType.Shoot;
};

/**
 * The order the battle carries out this tick for an intent order. Run and Fire on the move
 * together run while no enemy is in fire range, then walk firing.
 */
export function resolveIntentOrder(unit: BehaviourUnit, order: MoveOrder, enemyInFireRange: boolean): ConcreteOrder;
export function resolveIntentOrder(unit: BehaviourUnit, order: IntentOrder, enemyInFireRange: boolean): ConcreteOrder;
export function resolveIntentOrder(unit: BehaviourUnit, order: IntentOrder, enemyInFireRange: boolean): ConcreteOrder {
  if (order.type === OrderType.Attack) {
    const { id, targetId, meleeOverride } = order;
    return { id, targetId, type: attackOrderType(unit, meleeOverride) };
  }
  if (order.targetId !== undefined) return resolveFollow(unit, order);
  return { ...order, type: moveOrderType(unit, enemyInFireRange) };
}

const resolveFollow = (unit: BehaviourUnit, { id, targetId }: MoveFollowOrder): ConcreteOrder =>
  ({ id, targetId, type: pace(unit, unit.behaviour.run) });


export const isIntentOrder = <T extends { type: OrderType }>(order: T): order is T & IntentOrder =>
  order.type === OrderType.Move || order.type === OrderType.Attack;
