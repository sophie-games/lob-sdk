import { BaseUnit } from "./base-unit";
import { Vector2 } from "@lob-sdk/vector";
import {
  AmmoPools,
  CollisionShapeType,
  OrderType,
  UnitCategoryId,
  UnitStatus,
  UnitTemplate,
  UnitType,
} from "@lob-sdk/types";
import { Polygon } from "@lob-sdk/shapes";
import { EngagementRange, GameDataManager } from "@lob-sdk/game-data-manager";
import { BeenInMelee, Rotated180 } from "@lob-sdk/unit-effects";
import { Direction } from "@lob-sdk/types";

describe("BaseUnit", () => {
  const gameDataManager = GameDataManager.get("napoleonic");
  const { stamina } = gameDataManager.getGameRules();

  if (!stamina) {
    throw new Error(`Stamina rules are not defined for ${gameDataManager.era}`);
  }

  const template = gameDataManager.getUnitTemplateManager().getTemplate(1); // LineInfantry
  const categoryTemplate = gameDataManager.getUnitCategoryTemplate("infantry");

  class TestUnit extends BaseUnit {
    player = 1;
    team = 1;
    hp: number = 800;
    org: number = 500;
    stamina: number | null = template.stamina ?? null;
    ammo: AmmoPools | null = null;
    supply: number | null = null;
    position: Vector2 = new Vector2(0, 0);
    category: UnitCategoryId = "infantry";
    type: UnitType = 1; // LineInfantry
    public template: UnitTemplate = template;
    protected categoryTemplate = categoryTemplate;
    public effects: Map<number, any> = (this as any).effects;
    accumulatedRun: number = 0;
    rotation: number = 0;
    hardAllyOverlap: number = 0;
    softAllyOverlap: number = 0;
    autofireRange: EngagementRange = EngagementRange.Max;
    approachRange: EngagementRange | undefined = undefined;
    entrenchment: number = 0;
    status = UnitStatus.Standing;
    currentFormation: string = "column";
    pendingFormationId: string | null = null;
    formationChangeTicksRemaining: number = 0;
    cannotChangeFormation = false;
    cannotCharge = false;
    reorgDebuff = 0;
    routingAtSafeDistance = false;

    getPolygon() {
      return 0 as unknown as Polygon;
    }

    isMoving() {
      return false;
    }

    inMelee(): boolean {
      return false;
    }
  }

  let unit: TestUnit;

  beforeEach(() => {
    const id = 10;
    unit = new TestUnit(id, gameDataManager);
  });

  describe("getPower()", () => {
    const basePower = BaseUnit.getBasePower(template);

    it("loses its power for victory points by the time it is spent, as when 1.7 wiped it out", () => {
      unit.hp = unit.maxHp * 0.75;
      expect(unit.getPower()).toBeCloseTo(basePower * 0.5);
      unit.hp = unit.maxHp * 0.5;
      expect(unit.getPower()).toBe(0);
      unit.hp = unit.maxHp * 0.3;
      expect(unit.getPower()).toBe(0);
    });

    it("halves a routing unit's power", () => {
      unit.hp = unit.maxHp * 0.75;
      unit.status = UnitStatus.Routing;
      expect(unit.getPower()).toBeCloseTo(basePower * 0.25);
    });
  });

  describe("approach tier", () => {
    it("closes to Medium until the player picks one, never past the fire tier", () => {
      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Max });
      expect(unit.effectiveApproachRange).toBe(EngagementRange.Medium);

      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Low });
      expect(unit.effectiveApproachRange).toBe(EngagementRange.Low);
    });

    it("keeps far as a choice of its own, never a fire tier it cannot reach", () => {
      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Max, approachRange: EngagementRange.Max });
      expect(unit.effectiveApproachRange).toBe(EngagementRange.Max);

      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Low, approachRange: EngagementRange.Max });
      expect(unit.effectiveApproachRange).toBe(EngagementRange.Low);
    });
  });

  describe("behaviour", () => {
    it("starts with its category's defaults", () => {
      expect(unit.behaviour).toEqual({ run: false, fireOnMove: true, melee: false });
    });

    it("takes the changes a turn carries and keeps what it omits", () => {
      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Max, run: true, melee: true });
      expect(unit.behaviour).toEqual({ run: true, fireOnMove: true, melee: true });

      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Max, fireOnMove: false });
      expect(unit.behaviour).toEqual({ run: true, fireOnMove: false, melee: true });
    });

    it("carries on the wire only what differs from the defaults", () => {
      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Max, run: true, fireOnMove: true });
      expect(unit.behaviourWire).toEqual({ run: true });

      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Max, run: false });
      expect(unit.behaviourWire).toBeUndefined();
    });

    it("starts as its template's initial order: a gun runs and does not fire on the move", () => {
      unit.template = { ...template, initialOrder: OrderType.Run };
      expect(unit.behaviour).toEqual({ run: true, fireOnMove: false, melee: false });
    });
  });

  describe("hold fire", () => {
    it("opens fire by default", () => {
      expect(unit.holdFire).toBe(false);
    });

    it("holds fire while a config change says so and keeps its tier for when it reopens", () => {
      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Low, holdFire: true });
      expect(unit.holdFire).toBe(true);
      expect(unit.autofireRange).toBe(EngagementRange.Low);

      unit.applyAutofireConfig({ unitId: 10, autofireRange: EngagementRange.Low });
      expect(unit.holdFire).toBe(false);
    });
  });

  it("exposes its unit template charge sound", () => {
    expect(unit.chargeSound).toBe("infantry-charge");
  });

  it("falls back to the movement sound when no run movement sound is configured", () => {
    expect(unit.runMovementSound).toBe(unit.movementSound);
  });

  it("exposes a configured run movement sound", () => {
    unit.template = {
      ...template,
      runMovementSound: "infantry-running",
    };

    expect(unit.runMovementSound).toBe("infantry-running");
  });

  it("walks at its formation's share of its walk, which is what its body's pace measures", () => {
    expect(unit.formationWalkMovement).toBe(unit.walkMovement);
    unit.currentFormation = "line";
    expect(unit.formationWalkMovement).toBeCloseTo(unit.walkMovement * 0.75);
    unit.pendingFormationId = "column";
    expect(unit.formationWalkMovement).toBe(unit.walkMovement);
  });

  it("sets its body's pace unless its category lists the order as exempt", () => {
    expect(unit.isExemptFromBodyPace(OrderType.FireAndAdvance)).toBe(false);
    (unit as unknown as { categoryTemplate: unknown }).categoryTemplate = {
      ...categoryTemplate,
      ordersExemptFromBodyPace: [OrderType.FireAndAdvance],
    };
    expect(unit.isExemptFromBodyPace(OrderType.FireAndAdvance)).toBe(true);
    expect(unit.isExemptFromBodyPace(OrderType.Run)).toBe(false);
  });

  describe("rotation thresholds", () => {
    it("falls back to the walk threshold when no run threshold is configured", () => {
      expect(unit.runRotationMaxThreshold).toBe(unit.rotationMaxThreshold);
    });

    it("exposes a separately configured run threshold", () => {
      unit.template = {
        ...template,
        runRotationMaxThreshold: template.rotationMaxThreshold * 2,
      };

      expect(unit.runRotationMaxThreshold).toBe(
        template.rotationMaxThreshold * 2,
      );
    });
  });

  describe("hasEffect()", () => {
    it("should return true if the effect exists", () => {
      unit.effects.set(Rotated180.id, new Rotated180(10));
      expect(unit.hasEffect(Rotated180.id)).toBe(true);
    });

    it("should return false if the effect does not exist", () => {
      expect(unit.hasEffect(BeenInMelee.id)).toBe(false);
    });

    it("should return true if the effect exists and has enough ticks", () => {
      unit.effects.set(Rotated180.id, new Rotated180(10));
      expect(unit.hasEffect(Rotated180.id, 5)).toBe(true);
    });

    it("should return false if the effect exists but does not have enough ticks", () => {
      unit.effects.set(BeenInMelee.id, new BeenInMelee(3, 0));
      expect(unit.hasEffect(BeenInMelee.id, 5)).toBe(false);
    });

    it("should return false if the effect does not exist, regardless of inTicks", () => {
      expect(unit.hasEffect(Rotated180.id, 5)).toBe(false);
    });

    it("should handle zero ticks as a valid check", () => {
      unit.effects.set(Rotated180.id, new Rotated180(0));
      expect(unit.hasEffect(Rotated180.id, 0)).toBe(true);
    });
  });

  describe("isRunning()", () => {
    it("should return true when stamina proportion is above STAMINA_LOWER_MODIFIER_LIMIT, order is Run, and accumulatedRun >= timeToRun", () => {
      unit.stamina = unit.maxStamina * (stamina.lowerModifierLimit + 0.1);
      const activeOrder = OrderType.Run;
      unit.accumulatedRun = unit.timeToRun;
      expect(unit.isRunning(activeOrder)).toBe(true);
    });

    it("should return false when stamina proportion is equal to STAMINA_LOWER_MODIFIER_LIMIT", () => {
      unit.stamina = unit.maxStamina * stamina.lowerModifierLimit;
      const activeOrder = OrderType.Run;
      unit.accumulatedRun = unit.timeToRun;
      expect(unit.isRunning(activeOrder)).toBe(false);
    });

    it("should return false when stamina proportion is below STAMINA_LOWER_MODIFIER_LIMIT", () => {
      unit.stamina = unit.maxStamina * (stamina.lowerModifierLimit - 0.01);
      const activeOrder = OrderType.Run;
      unit.accumulatedRun = unit.timeToRun;
      expect(unit.isRunning(activeOrder)).toBe(false);
    });

    it("should return false when order is not Run, even if stamina is above limit and accumulatedRun >= timeToRun", () => {
      unit.stamina = unit.maxStamina * (stamina.lowerModifierLimit + 0.1);
      const activeOrder = OrderType.Walk;
      unit.accumulatedRun = unit.timeToRun;
      expect(unit.isRunning(activeOrder)).toBe(false);
    });

    it("should return false when accumulatedRun is less than timeToRun, even if stamina is above limit and order is Run", () => {
      unit.stamina = unit.maxStamina * (stamina.lowerModifierLimit + 0.1);
      const activeOrder = OrderType.Run;
      unit.accumulatedRun = unit.timeToRun - 1;
      expect(unit.isRunning(activeOrder)).toBe(false);
    });
  });

  describe("getDirectionToPoint() with flexible arcs", () => {
    it("returns Front for points within custom front/back arc", () => {
      unit.rotation = 0;
      // 180 degree arc (PI) for both front and back
      const frontBackArc = Math.PI;
      // Point directly in front
      expect(unit.getDirectionToPoint(new Vector2(10, 0), frontBackArc)).toBe(
        Direction.Front
      );
      // Point at 89 degrees (just inside front arc)
      const angle = (frontBackArc / 2) * 0.99;
      expect(
        unit.getDirectionToPoint(
          new Vector2(Math.cos(angle) * 10, Math.sin(angle) * 10),
          frontBackArc
        )
      ).toBe(Direction.Front);
    });

    it("returns Back for points within custom back arc", () => {
      unit.rotation = 0;
      // Use a wide arc so back detection is generous
      const frontBackArc = Math.PI;
      // Point directly behind
      expect(unit.getDirectionToPoint(new Vector2(-10, 0), frontBackArc)).toBe(
        Direction.Back
      );
      // Point at 179 degrees (just inside back arc)
      const angle = Math.PI - (frontBackArc / 2) * 0.99;
      expect(
        unit.getDirectionToPoint(
          new Vector2(Math.cos(angle) * 10, Math.sin(angle) * 10),
          frontBackArc
        )
      ).toBe(Direction.Back);
    });

    it("returns Right for points in right flank with custom arcs", () => {
      unit.rotation = 0;
      const frontBackArc = Math.PI / 2;
      // Point at 60 degrees (right flank)
      const angle = Math.PI / 3;
      expect(
        unit.getDirectionToPoint(
          new Vector2(Math.cos(angle) * 10, Math.sin(angle) * 10),
          frontBackArc
        )
      ).toBe(Direction.Right);
    });

    it("returns Left for points in left flank with custom arcs", () => {
      unit.rotation = 0;
      const frontBackArc = Math.PI / 2;
      // Point at 240 degrees (left flank)
      const angle = (4 * Math.PI) / 3;
      expect(
        unit.getDirectionToPoint(
          new Vector2(Math.cos(angle) * 10, Math.sin(angle) * 10),
          frontBackArc
        )
      ).toBe(Direction.Left);
    });

    it("returns correct directions with very narrow front arc", () => {
      unit.rotation = 0;
      const frontBackArc = Math.PI / 6; // 30 degrees
      // Only points very close to the front are considered Front
      expect(unit.getDirectionToPoint(new Vector2(10, 0), frontBackArc)).toBe(
        Direction.Front
      );
      // Point at 20 degrees (outside narrow front arc)
      const angle = frontBackArc / 2 + 0.1;
      expect(
        unit.getDirectionToPoint(
          new Vector2(Math.cos(angle) * 10, Math.sin(angle) * 10),
          frontBackArc
        )
      ).not.toBe(Direction.Front);
    });

    it("returns Left for point that should be Left with large negative angle normalization", () => {
      // This test case reproduces a bug where angle normalization failed
      // when the angle was very negative, causing incorrect direction detection
      unit.position = new Vector2(760.21, 416.02);
      unit.rotation = 5.57;
      const frontBackArc = 1.5707963267948966; // π/2 (90 degrees)
      const point = new Vector2(748.5, 396.11);

      // The point is to the left of the unit, so it should return Left
      expect(unit.getDirectionToPoint(point, frontBackArc)).toBe(
        Direction.Left
      );
    });

    it("returns Front from any angle for a circle formation (no facing/rear)", () => {
      const customManager = GameDataManager.createWithCustomDefs("napoleonic", {
        customUnitFormations: [
          {
            id: "test-circle",
            baseSprite: "infantry/line",
            collisionShape: { type: CollisionShapeType.Circle, radius: 8 },
          } as never,
        ],
      });
      const circle = new TestUnit(22, customManager);
      circle.currentFormation = "test-circle";
      circle.position = new Vector2(0, 0);
      circle.rotation = 0;
      // No explicit arc -> derived from the formation; a circle classifies every hit as Front.
      expect(circle.getDirectionToPoint(new Vector2(-10, 0))).toBe(Direction.Front);
      expect(circle.getDirectionToPoint(new Vector2(0, 10))).toBe(Direction.Front);
    });
  });

  describe("calculateCollisionShapes()", () => {
    // Build a per-game manager with a custom formation, then swap the unit's
    // formation onto it — lets us test zero-knob behavior without touching
    // built-in formation data.
    const makeUnitWithFormation = (
      collisionCircles: number,
      collisionCircleSize: number,
    ): TestUnit => {
      const customManager = GameDataManager.createWithCustomDefs("napoleonic", {
        customUnitFormations: [
          {
            id: "test-no-collision",
            baseSprite: "infantry/line",
            collisionCircles,
            collisionCircleSize,
          } as never,
        ],
      });
      const u = new TestUnit(20, customManager);
      u.currentFormation = "test-no-collision";
      return u;
    };

    it("returns [] when collisionCircles is 0 (flying/ghost unit)", () => {
      const flying = makeUnitWithFormation(0, 16);
      expect(flying.calculateCollisionShapes()).toEqual([]);
    });

    it("returns [] when collisionCircleSize is 0 (flying/ghost unit)", () => {
      const flying = makeUnitWithFormation(1, 0);
      expect(flying.calculateCollisionShapes()).toEqual([]);
    });

    it("returns non-empty circles when both knobs are positive", () => {
      const normal = makeUnitWithFormation(3, 8);
      expect(normal.calculateCollisionShapes().length).toBe(3);
    });
  });

  describe("calculateObbCorners()", () => {
    // A fixed mock OBB (frontage 32, depth 8 -> getUnitDimensions { width:8,
    // height:32 }) so these geometry assertions don't read the live `line`
    // formation: change the real formation sizes and this test stays green.
    const makeObbUnit = () => {
      const manager = GameDataManager.createWithCustomDefs("napoleonic", {
        customUnitFormations: [
          {
            id: "test-obb",
            baseSprite: "infantry/line",
            collisionShape: {
              type: CollisionShapeType.Obb,
              frontage: 32,
              depth: 8,
            },
          } as never,
        ],
      });
      const u = new TestUnit(20, manager);
      u.currentFormation = "test-obb";
      return u;
    };

    it("puts the front on +X (depth) and the frontage on Y at rotation 0", () => {
      const u = makeObbUnit();
      u.rotation = 0;
      expect(u.calculateObbCorners()).toEqual([
        { x: -4, y: -16 },
        { x: 4, y: -16 },
        { x: 4, y: 16 },
        { x: -4, y: 16 },
      ]);
    });

    it("rotates the corners by the unit's rotation (90deg maps local (x,y) -> (-y,x))", () => {
      const u = makeObbUnit();
      u.rotation = Math.PI / 2;
      const [c0, , c2] = u.calculateObbCorners();
      expect(c0.x).toBeCloseTo(16);
      expect(c0.y).toBeCloseTo(-4);
      expect(c2.x).toBeCloseTo(-16);
      expect(c2.y).toBeCloseTo(4);
    });

    it("honours an explicit rotation override, ignoring the unit's own", () => {
      const u = makeObbUnit();
      u.rotation = 0;
      const [c0] = u.calculateObbCorners({ x: 0, y: 0 }, Math.PI / 2);
      expect(c0.x).toBeCloseTo(16);
      expect(c0.y).toBeCloseTo(-4);
    });
  });

  describe("getFlankMod()", () => {
    // getFlankMod derives the flank ramp from the formation's OBB footprint (getFlankAngles):
    // no flank within the front face, full once the rear face begins. Circles (no facing) and
    // formations flagged disablesFlankMelee take no flank from any angle.
    const makeFlankUnit = (formation: object): TestUnit => {
      const customManager = GameDataManager.createWithCustomDefs("napoleonic", {
        customUnitFormations: [
          { id: "test-flank", baseSprite: "infantry/line", ...formation } as never,
        ],
      });
      const u = new TestUnit(21, customManager);
      u.currentFormation = "test-flank";
      u.position = new Vector2(0, 0);
      u.rotation = 0;
      return u;
    };

    // A 16x16 OBB -> front arc 90deg -> flank ramp [45deg, 135deg].
    const obb16 = {
      collisionShape: { type: CollisionShapeType.Obb, frontage: 16, depth: 16 },
    };

    it("gives no flank from dead ahead", () => {
      expect(makeFlankUnit(obb16).getFlankMod(new Vector2(10, 0))).toBe(0);
    });

    it("gives half flank from the side (90deg, midway up the ramp)", () => {
      expect(makeFlankUnit(obb16).getFlankMod(new Vector2(0, 10))).toBeCloseTo(0.5);
    });

    it("gives full flank from directly behind", () => {
      const mod = makeFlankUnit(obb16).getFlankMod(new Vector2(-10, 0));
      expect(Number.isNaN(mod)).toBe(false);
      expect(mod).toBe(1);
    });

    it("returns 0 for a circle formation (no facing)", () => {
      const u = makeFlankUnit({
        collisionShape: { type: CollisionShapeType.Circle, radius: 4 },
      });
      expect(u.getFlankMod(new Vector2(-10, 0))).toBe(0);
    });

    it("returns 0 for an unflankable formation (disablesFlankMelee)", () => {
      const u = makeFlankUnit({ ...obb16, disablesFlankMelee: true });
      expect(u.getFlankMod(new Vector2(-10, 0))).toBe(0);
    });

    // A formation change is not done until it completes: melee drops it on contact, and
    // the charge reads the held formation's resistance, so the held one decides the flank.
    // 114deg off the facing is past a line's flank ramp; a square takes no flank from any angle.
    const offFacing = new Vector2(Math.cos(2), Math.sin(2)).scale(10);
    const changingFormation = (from: string, to: string): TestUnit => {
      const u = new TestUnit(21, gameDataManager);
      u.currentFormation = from;
      u.pendingFormationId = to;
      u.position = new Vector2(0, 0);
      u.rotation = 0;
      return u;
    };

    it("flanks a line from behind while it is still forming square", () => {
      expect(changingFormation("line", "square").getFlankMod(offFacing)).toBe(1);
    });

    it("gives no flank to a square still forming line", () => {
      expect(changingFormation("square", "line").getFlankMod(offFacing)).toBe(0);
    });
  });

  // Every client and replay draws the held formation until the change completes, so the body
  // that touches enemies is the held one too.
  describe("while changing formation", () => {
    const changing = (from: string, to: string | null): TestUnit => {
      const u = new TestUnit(21, gameDataManager);
      u.currentFormation = from;
      u.pendingFormationId = to;
      u.position = new Vector2(100, 100);
      u.rotation = 0.5;
      return u;
    };

    it("keeps the held formation's footprint", () => {
      const held = changing("column", null);
      const forming = changing("column", "line");
      expect(forming.calculateObbCorners()).toEqual(held.calculateObbCorners());
      expect(forming.getCollisionBoundingRadius()).toBe(held.getCollisionBoundingRadius());
    });

    it("keeps the held formation's collision levels", () => {
      const held = changing("dispersed", null);
      const forming = changing("dispersed", "line");
      expect(forming.enemyCollisionLevel).toBe(held.enemyCollisionLevel);
      expect(forming.allyCollisionLevel).toBe(held.allyCollisionLevel);
    });

    it("keeps the held formation's front and back arcs", () => {
      const directions = (u: TestUnit) =>
        Array.from({ length: 32 }, (_, i) => {
          const angle = 0.5 + (i * Math.PI) / 16;
          return u.getDirectionToPoint(new Vector2(100 + Math.cos(angle), 100 + Math.sin(angle)));
        });
      expect(directions(changing("column", "line"))).toEqual(directions(changing("column", null)));
    });

    it("keeps the held formation's friendly-fire immunity", () => {
      expect(changing("skirmish", "line").isFriendlyFireImmune("musket")).toBe(true);
      expect(changing("line", "skirmish").isFriendlyFireImmune("musket")).toBe(false);
    });
  });
});
