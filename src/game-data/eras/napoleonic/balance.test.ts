import {
  GameDataManager,
  STAT_PRECISION_SCALE,
} from "@lob-sdk/game-data-manager";
import type { RangedDamageTypeTemplate } from "@lob-sdk/game-data-manager/types";
import { TerrainType } from "@lob-sdk/types";

describe("Napoleonic balance", () => {
  const gameDataManager = GameDataManager.get("napoleonic");

  it("uses the requested routing-unit organization-radius multiplier", () => {
    expect(
      gameDataManager.getGameRules().organization
        ?.routingUnitNearbyUnitsOrgBonus,
    ).toBe(5);
  });

  it("uses the requested cavalry turning and pushing values", () => {
    const expectedByName = {
      hussars: {
        rotationSpeed: 0.37,
        runRotationSpeed: 0.17,
        pushStrength: 12,
        pushDistance: 0.8,
      },
      lancers: {
        rotationSpeed: 0.37,
        runRotationSpeed: 0.15,
        pushStrength: 12,
        pushDistance: 0.8,
      },
      horse_archers: {
        rotationSpeed: 0.37,
        runRotationSpeed: 0.34,
        pushStrength: 12,
        pushDistance: 0.8,
      },
      dragoons: {
        rotationSpeed: 0.35,
        runRotationSpeed: 0.135,
        pushStrength: 16,
        pushDistance: 1,
      },
      cuirassiers: {
        rotationSpeed: 0.33,
        runRotationSpeed: 0.125,
        pushStrength: 20,
        pushDistance: 1.2,
      },
    };

    const unitTemplates = gameDataManager
      .getUnitTemplateManager()
      .getTemplates();

    for (const [name, expected] of Object.entries(expectedByName)) {
      const unit = unitTemplates.find((template) => template.name === name);

      expect(unit).toMatchObject(expected);
    }
  });

  it("gives skirmish infantry the requested 80% artillery shot resistance", () => {
    const includedDamageTypes = [
      "18lb-cannon-ball",
      "18lb-canister-fire",
      "12lb-cannon-ball",
      "12lb-canister-fire",
      "10lb-cannon-ball",
      "10lb-canister-fire",
      "8lb-cannon-ball",
      "8lb-canister-fire",
      "6lb-cannon-ball",
      "6lb-canister-fire",
      "4lb-cannon-ball",
      "4lb-canister-fire",
      "howitzer-canister",
    ];

    for (const damageType of includedDamageTypes) {
      expect(
        gameDataManager.getUnitCategoryResistance(
          "skirmishInfantry",
          damageType,
        ),
      ).toBe(0.8);
    }

    const excludedDamageTypes = [
      "18lb-explosive-shell",
      "10lb-explosive-shell",
      "explosive-shell",
      "rocket",
    ];

    for (const damageType of excludedDamageTypes) {
      expect(
        gameDataManager.getUnitCategoryResistance(
          "skirmishInfantry",
          damageType,
        ),
      ).not.toBe(0.8);
    }
  });

  it("limits skirmishers to a 120-degree firing arc", () => {
    const skirmish = gameDataManager
      .getFormationManager()
      .getTemplate("skirmish");

    expect(skirmish?.fireEdges).toEqual([
      { edge: 1, arc: 120, emitters: 2 },
    ]);
  });

  it("uses a 450 organization damage ratio for skirmisher and rifle fire", () => {
    for (const damageType of ["marksman-musket", "rifle"]) {
      const { orgDamageRatio } =
        gameDataManager.getDamageTypeByName(damageType);

      expect(orgDamageRatio / STAT_PRECISION_SCALE).toBe(450);
    }
  });

  it("uses the 1.7.5 ammo received per 25 unspent gold", () => {
    const ammoPer25Gold = {
      micro: 300,
      clash: 275,
      combat: 250,
      battle: 225,
      grand_battle: 200,
    } as const;

    for (const [battleType, expectedAmmo] of Object.entries(ammoPer25Gold)) {
      expect(
        (25 * gameDataManager.getGoldToAmmoRate(battleType)) /
          STAT_PRECISION_SCALE,
      ).toBe(expectedAmmo);
    }
  });

  it("uses the requested universal ammo reserves", () => {
    const ammoReserveByBattleType = {
      micro: 500,
      clash: 1000,
      combat: 2000,
      battle: 3000,
      grand_battle: 4800,
    } as const;

    for (const [battleType, expectedAmmo] of Object.entries(
      ammoReserveByBattleType,
    )) {
      expect(
        gameDataManager.getAmmoReserve(battleType) / STAT_PRECISION_SCALE,
      ).toBe(expectedAmmo);
    }
  });

  it("uses the requested artillery canister and long-range field-gun balance", () => {
    const canisterNames = [
      "18lb-canister-fire",
      "12lb-canister-fire",
      "10lb-canister-fire",
      "8lb-canister-fire",
      "6lb-canister-fire",
      "4lb-canister-fire",
    ];

    for (const name of canisterNames) {
      const canister =
        gameDataManager.getDamageTypeByName<RangedDamageTypeTemplate>(name);

      expect(canister.orgDamageRatio / STAT_PRECISION_SCALE).toBe(285);
    }

    expect(
      gameDataManager.getDamageTypeByName<RangedDamageTypeTemplate>(
        "howitzer-canister",
      ).orgDamageRatio / STAT_PRECISION_SCALE,
    ).toBe(320);

    const normalCanisterAmmo = {
      "12lb-canister-fire": 193,
      "8lb-canister-fire": 187,
      "6lb-canister-fire": 180,
      "4lb-canister-fire": 175,
    };

    for (const [name, ammoCost] of Object.entries(normalCanisterAmmo)) {
      const canister =
        gameDataManager.getDamageTypeByName<RangedDamageTypeTemplate>(name);

      expect(canister.ammoCost! / STAT_PRECISION_SCALE).toBe(ammoCost);
      expect(canister.ranges).toMatchObject([
        {
          name: "close",
          damageModifier: { near: 3.5, far: 2.7 },
        },
        {
          name: "long",
          damageModifier: { near: 2.2, far: 1 },
        },
      ]);
    }

    expect(
      gameDataManager.getDamageTypeByName<RangedDamageTypeTemplate>(
        "18lb-canister-fire",
      ).ammoCost! / STAT_PRECISION_SCALE,
    ).toBe(193);
    expect(
      gameDataManager.getDamageTypeByName<RangedDamageTypeTemplate>(
        "10lb-canister-fire",
      ).ammoCost! / STAT_PRECISION_SCALE,
    ).toBe(187);
    expect(
      gameDataManager.getDamageTypeByName<RangedDamageTypeTemplate>(
        "howitzer-canister",
      ).ammoCost! / STAT_PRECISION_SCALE,
    ).toBe(197);

    for (const name of [
      "12lb-cannon-ball",
      "8lb-cannon-ball",
      "6lb-cannon-ball",
      "4lb-cannon-ball",
    ]) {
      const cannonBall =
        gameDataManager.getDamageTypeByName<RangedDamageTypeTemplate>(name);
      const longRange = cannonBall.ranges.find((range) => range.name === "long");

      expect(longRange).toMatchObject({
        damageModifier: { near: 0.25, far: -0.65 },
        orgDamageModifier: { near: 0.24, far: 0.31 },
      });
    }
  });

  it("uses eight-gun tallies and 100 push strength for combat artillery", () => {
    const artilleryNames = [
      "8lb_artillery",
      "6lb_artillery_horse",
      "6in_howitzer",
      "12lb_artillery",
      "4lb_artillery",
      "6lb_artillery",
      "rockets",
      "10lb_licorne",
      "18lb_licorne",
    ];
    const artillery = gameDataManager
      .getUnitTemplateManager()
      .getTemplates()
      .filter((template) => artilleryNames.includes(template.name));

    expect(artillery).toHaveLength(artilleryNames.length);
    for (const unit of artillery) {
      expect(unit.pushStrength).toBe(100);
      expect(unit.reportStats!.guns).toBe(unit.name === "rockets" ? 6 : 8);
    }
  });

  it("uses the requested Licorne shell balance", () => {
    const tenPound =
      gameDataManager.getDamageTypeByName<RangedDamageTypeTemplate>(
        "10lb-explosive-shell",
      );
    const eighteenPound =
      gameDataManager.getDamageTypeByName<RangedDamageTypeTemplate>(
        "18lb-explosive-shell",
      );

    expect(tenPound.reorgDebuff).toBe(0.85);
    expect(tenPound.areaOfEffect).toMatchObject({
      edgeDamageModifier: -0.65,
      ranges: [{ startRadius: 32, endRadius: 38 }],
    });
    expect(eighteenPound.areaOfEffect).toMatchObject({
      edgeDamageModifier: -0.7,
    });
  });

  it("uses the 1.7.5 infantry formation balance", () => {
    const unitTemplates = gameDataManager
      .getUnitTemplateManager()
      .getTemplates();

    expect(
      unitTemplates.find((template) => template.name === "militia")
        ?.chargeResistance,
    ).toBe(0.2);
    expect(
      gameDataManager.getFormationManager().getTemplate("column"),
    ).toMatchObject({
      rangedAttackModifier: -0.8,
      flankChargeResistance: -0.6,
    });
    expect(
      gameDataManager.getFormationManager().getTemplate("line"),
    ).toMatchObject({
      flankChargeResistance: -0.6,
    });
  });

  it("uses the requested elite infantry balance", () => {
    const expectedByName = {
      guards: {
        org: 950,
        chargeResistance: 0.5,
        meleeAttack: 48,
        orgRadiusBonus: 13,
      },
      grenadiers: { org: 725, chargeResistance: 0.55 },
    } as const;
    const unitTemplates = gameDataManager
      .getUnitTemplateManager()
      .getTemplates();

    for (const [name, expected] of Object.entries(expectedByName)) {
      const unit = unitTemplates.find((template) => template.name === name)!;

      expect(unit.org / STAT_PRECISION_SCALE).toBe(expected.org);
      expect(unit.chargeResistance).toBe(expected.chargeResistance);

      if ("meleeAttack" in expected) {
        expect(unit.meleeAttack / STAT_PRECISION_SCALE).toBe(
          expected.meleeAttack,
        );
        expect(unit.orgRadiusBonus! / STAT_PRECISION_SCALE).toBe(
          expected.orgRadiusBonus,
        );
      }
    }
  });

  it("uses the requested light infantry attack and organization", () => {
    const lightInfantry = gameDataManager
      .getUnitTemplateManager()
      .getTemplates()
      .find((template) => template.name === "light_infantry")!;

    expect(lightInfantry).toMatchObject({
      rangedAttack: 20 * STAT_PRECISION_SCALE,
      org: 725 * STAT_PRECISION_SCALE,
    });
  });

  it("lets neighbours add at most 10% charge resistance", () => {
    expect(
      gameDataManager.getGameConstants().NEARBY_UNITS_CHARGE_RESISTANCE_MODIFIER_CAP,
    ).toBe(0.1);
  });

  it("braces a square against charges by 50%", () => {
    expect(
      gameDataManager.getFormationManager().getTemplate("square")
        ?.chargeResistanceModifier,
    ).toBe(0.5);
  });

  it("uses the requested cavalry charge and organization balance", () => {
    const expectedByName = {
      cuirassiers: {
        chargeBonus: 126,
        chargeResistance: 0.35,
        orgRadiusBonus: 14,
        timeToRun: 5,
      },
      lancers: {
        chargeBonus: 126,
        chargeResistance: 0.2,
        orgRadiusBonus: 8,
        timeToRun: 5,
      },
      dragoons: {
        chargeBonus: 113,
        chargeResistance: 0.3,
        orgRadiusBonus: 9,
        org: 850,
        timeToRun: 4,
      },
      hussars: {
        chargeBonus: 90,
        chargeResistance: 0.2,
        orgRadiusBonus: 5,
        timeToRun: 3,
      },
      horse_archers: {
        chargeBonus: 80,
        chargeResistance: 0.2,
        orgRadiusBonus: 4,
        timeToRun: 3,
      },
    } as const;
    const unitTemplates = gameDataManager
      .getUnitTemplateManager()
      .getTemplates();

    for (const [name, expected] of Object.entries(expectedByName)) {
      const unit = unitTemplates.find((template) => template.name === name)!;

      expect(unit.chargeBonus / STAT_PRECISION_SCALE).toBe(
        expected.chargeBonus,
      );
      expect(unit.orgRadiusBonus! / STAT_PRECISION_SCALE).toBe(
        expected.orgRadiusBonus,
      );
      expect(unit.orgRadius).toBe(64);
      expect(unit.timeToRun).toBe(expected.timeToRun);
      expect(unit.chargeResistance).toBe(expected.chargeResistance);

      if ("org" in expected) {
        expect(unit.org / STAT_PRECISION_SCALE).toBe(expected.org);
      }
    }
  });

  it("gives skirmish infantry full charge resistance in forest and city", () => {
    for (const terrain of [TerrainType.Forest, TerrainType.City]) {
      expect(
        gameDataManager.getChargeResistanceModifier(
          "skirmishInfantry",
          terrain,
        ),
      ).toBe(1);
    }
  });

  it("uses the requested dispersed formation run speed modifier", () => {
    expect(
      gameDataManager.getFormationManager().getTemplate("dispersed"),
    ).toMatchObject({ runMovementModifier: 2 });
  });

  it("uses the requested infantry, column, and cavalry charge balance", () => {
    const unitTemplates = gameDataManager
      .getUnitTemplateManager()
      .getTemplates();
    const expectedInfantry = [
      "line_infantry",
      "guards",
      "light_infantry",
      "militia",
      "grenadiers",
      "skirmishers",
      "rifles",
    ];

    for (const name of expectedInfantry) {
      const unit = unitTemplates.find((template) => template.name === name);

      expect(unit?.flankChargePenBonus).toBe(0.25);
    }

    expect(
      unitTemplates.find((template) => template.name === "grenadiers")
        ?.chargePenetration,
    ).toBe(0.9);

    expect(
      gameDataManager.getFormationManager().getTemplate("column"),
    ).toMatchObject({
      chargeResistanceModifier: 0.1,
      rangedOrgResistance: 0.3,
      receivedMeleeDamageModifier: 0,
    });

    for (const category of [
      "midCavalry",
      "scoutCavalry",
      "lightCavalry",
      "heavyCavalry",
    ]) {
      const cavalry = gameDataManager.getUnitCategoryTemplate(category);

      expect(cavalry.damageTypeResistances?.bayonet).toBe(0);
      expect(cavalry.chainsCharges).toBe(true);
      expect(cavalry.hasRanMeleeAttackModifier).toBe(0.25);
      expect(cavalry.chargeStaminaCost! / STAT_PRECISION_SCALE).toBe(25);
    }
  });
});
