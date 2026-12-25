// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

const { Tween, Ease } = require("../tween");

describe("Tween", () => {
    beforeEach(() => {
        // Frames are driven by hand through Tween._tick(time).
        jest.useFakeTimers();
        Tween.removeAllTweens();
    });

    afterEach(() => {
        Tween.removeAllTweens();
        jest.useRealTimers();
    });

    it("animates numbers over the duration and finishes on the target value", () => {
        const target = { alpha: 0, x: 10 };
        Tween.get(target).to({ alpha: 1, x: 20 }, 200);

        Tween._tick(1000);
        expect(target).toEqual({ alpha: 0, x: 10 });
        Tween._tick(1100);
        expect(target.alpha).toBeCloseTo(0.5);
        expect(target.x).toBeCloseTo(15);
        expect(Tween.hasActiveTweens()).toBe(true);

        Tween._tick(1250);
        expect(target).toEqual({ alpha: 1, x: 20 });
        expect(Tween.hasActiveTweens()).toBe(false);
    });

    it("sets values that aren't numbers at the end of the step", () => {
        const target = { alpha: 1, visible: true };
        Tween.get(target).to({ alpha: 0 }, 200).set({ visible: false });

        Tween._tick(0);
        Tween._tick(100);
        expect(target.visible).toBe(true);
        Tween._tick(200);
        expect(target).toEqual({ alpha: 0, visible: false });
    });

    it("applies a step with no duration as soon as it is reached", () => {
        // trash.js show(): jump to alpha 0 and visible, then fade in.
        const target = { alpha: 0.7, visible: false };
        Tween.get(target).to({ alpha: 0, visible: true }).to({ alpha: 1 }, 200);

        Tween._tick(0);
        expect(target).toEqual({ alpha: 0, visible: true });
        Tween._tick(100);
        expect(target.alpha).toBeCloseTo(0.5);
        Tween._tick(200);
        expect(target.alpha).toBe(1);
    });

    it("starts each step where the last one should have ended", () => {
        const target = { x: 0 };
        Tween.get(target).to({ x: 100 }, 100).to({ x: 0 }, 100);

        Tween._tick(0);
        // One late frame, 50ms into the second step.
        Tween._tick(150);
        expect(target.x).toBeCloseTo(50);
        Tween._tick(200);
        expect(target.x).toBe(0);
    });

    it("eases with the given function", () => {
        const target = { x: 0 };
        Tween.get(target).to({ x: 100 }, 100, Ease.circInOut);

        Tween._tick(0);
        Tween._tick(25);
        expect(target.x).toBeCloseTo(100 * Ease.circInOut(0.25));
        expect(target.x).toBeLessThan(25);
        Tween._tick(50);
        expect(target.x).toBeCloseTo(50);
    });

    it("stops other tweens on the same target with override", () => {
        const target = { rotation: 0 };
        const other = { rotation: 0 };
        Tween.get(target).to({ rotation: -20 }, 180);
        Tween.get(other).to({ rotation: 90 }, 100);

        Tween._tick(0);
        Tween._tick(90);
        Tween.get(target, { override: true }).to({ rotation: 0 }, 150);
        Tween._tick(100);
        Tween._tick(400);

        expect(target.rotation).toBe(0);
        expect(other.rotation).toBe(90);
        expect(Tween.hasActiveTweens()).toBe(false);
    });

    it("runs callbacks in order", () => {
        const target = { alpha: 0 };
        const seen = [];
        Tween.get(target)
            .to({ alpha: 1 }, 100)
            .call(t => seen.push(t.alpha));

        Tween._tick(0);
        Tween._tick(50);
        expect(seen).toEqual([]);
        Tween._tick(100);
        expect(seen).toEqual([1]);
    });

    it("schedules frames only while tweens are running", () => {
        expect(jest.getTimerCount()).toBe(0);
        Tween.get({ x: 0 }).to({ x: 1 }, 10);
        expect(jest.getTimerCount()).toBe(1);

        jest.advanceTimersByTime(100);
        expect(Tween.hasActiveTweens()).toBe(false);
        expect(jest.getTimerCount()).toBe(0);
    });
});
