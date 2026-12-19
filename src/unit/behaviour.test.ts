import { OrderType } from "@lob-sdk/types";
import { resolveIntentOrder, BehaviourUnit, UnitBehaviour } from "./behaviour";

const unit = (
  behaviour: Partial<UnitBehaviour> = {},
  { ranged = true, holdFire = false, allowed = [OrderType.Walk, OrderType.Run, OrderType.Shoot, OrderType.FireAndAdvance] } = {},
): BehaviourUnit => ({
  behaviour: { run: false, fireOnMove: true, melee: false, ...behaviour },
  holdFire,
  isRanged: () => ranged,
  canUseOrder: (type: OrderType) => allowed.includes(type) && (type !== OrderType.FireAndAdvance || ranged),
});

const path: [number, number][] = [[0, 0], [10, 0]];

describe("resolveIntentOrder", () => {
  describe("a move over ground", () => {
    it("walks firing with Fire on the move on", () => {
      expect(resolveIntentOrder(unit(), { id: 1, type: OrderType.Move, path }, false).type)
        .toBe(OrderType.FireAndAdvance);
    });

    it("walks with Fire on the move off", () => {
      expect(resolveIntentOrder(unit({ fireOnMove: false }), { id: 1, type: OrderType.Move, path }, false).type)
        .toBe(OrderType.Walk);
    });

    it("walks on Hold fire, which closes Fire on the move", () => {
      expect(resolveIntentOrder(unit({}, { holdFire: true }), { id: 1, type: OrderType.Move, path }, false).type)
        .toBe(OrderType.Walk);
    });

    it("runs with Run on while no enemy is in fire range", () => {
      expect(resolveIntentOrder(unit({ run: true }), { id: 1, type: OrderType.Move, path }, false).type)
        .toBe(OrderType.Run);
    });

    it("walks firing with Run and Fire on the move on once an enemy is in fire range", () => {
      expect(resolveIntentOrder(unit({ run: true }), { id: 1, type: OrderType.Move, path }, true).type)
        .toBe(OrderType.FireAndAdvance);
    });

    it("keeps running with an enemy in range when it does not fire on the move", () => {
      expect(resolveIntentOrder(unit({ run: true, fireOnMove: false }), { id: 1, type: OrderType.Move, path }, true).type)
        .toBe(OrderType.Run);
    });

    it("walks a unit that cannot fire, whatever Fire on the move says", () => {
      expect(resolveIntentOrder(unit({}, { ranged: false }), { id: 1, type: OrderType.Move, path }, true).type)
        .toBe(OrderType.Walk);
    });

    it("keeps the path, facing, pace and body", () => {
      const order = { id: 1, type: OrderType.Move, path, rotation: 1, pace: 3, body: "b", maintainAllySpacing: true } as const;
      expect(resolveIntentOrder(unit({ fireOnMove: false }), order, false))
        .toEqual({ ...order, type: OrderType.Walk });
    });

    it("follows a friend at Run's pace", () => {
      expect(resolveIntentOrder(unit({ run: true }), { id: 1, type: OrderType.Move, targetId: 2 }, false))
        .toEqual({ id: 1, type: OrderType.Run, targetId: 2 });
      expect(resolveIntentOrder(unit(), { id: 1, type: OrderType.Move, targetId: 2 }, false))
        .toEqual({ id: 1, type: OrderType.Walk, targetId: 2 });
    });
  });

  describe("an attack", () => {
    const attack = { id: 1, type: OrderType.Attack, targetId: 2 } as const;

    it("charges with Melee on, at a run", () => {
      expect(resolveIntentOrder(unit({ melee: true }), attack, false))
        .toEqual({ id: 1, type: OrderType.Run, targetId: 2 });
    });

    it("advances firing with Melee off and Fire on the move on", () => {
      expect(resolveIntentOrder(unit(), attack, false))
        .toEqual({ id: 1, type: OrderType.FireAndAdvance, targetId: 2 });
    });

    it("shoots with Melee and Fire on the move off", () => {
      expect(resolveIntentOrder(unit({ fireOnMove: false }), attack, false))
        .toEqual({ id: 1, type: OrderType.Shoot, targetId: 2 });
    });

    it("shoots on Hold fire", () => {
      expect(resolveIntentOrder(unit({}, { holdFire: true }), attack, false).type).toBe(OrderType.Shoot);
    });

    it("inverts Melee for this order with the override", () => {
      expect(resolveIntentOrder(unit(), { ...attack, meleeOverride: true }, false).type).toBe(OrderType.Run);
      expect(resolveIntentOrder(unit({ melee: true }), { ...attack, meleeOverride: true }, false).type)
        .toBe(OrderType.FireAndAdvance);
    });

    it("always charges with a unit that cannot fire", () => {
      expect(resolveIntentOrder(unit({}, { ranged: false }), { ...attack, meleeOverride: true }, false).type)
        .toBe(OrderType.Run);
    });

    it("charges at a walk for a unit that cannot run", () => {
      const gun = unit({ melee: true }, { allowed: [OrderType.Walk, OrderType.Shoot] });
      expect(resolveIntentOrder(gun, attack, false).type).toBe(OrderType.Walk);
    });
  });
});
