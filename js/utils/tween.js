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

/* exported Tween, Ease */

/**
 * A small replacement for the part of TweenJS that Music Blocks uses:
 *
 *     Tween.get(target, { override: true })
 *         .to({ alpha: 1, visible: true }, 200, Ease.circInOut)
 *         .set({ visible: false });
 *     Tween.hasActiveTweens();
 *
 * Steps run one after another. Numbers are animated from their value when
 * the step starts; anything else (like `visible`) is set when the step ends,
 * as TweenJS does. A step with no duration is applied as soon as it is
 * reached. `override: true` stops the other tweens on the same target.
 *
 * Tweens advance on requestAnimationFrame, so they keep a smooth frame rate
 * even when the stage ticker is slowed down while idle.
 */

const Ease = {
    linear: t => t,
    circInOut: t => {
        t *= 2;
        if (t < 1) return -0.5 * (Math.sqrt(1 - t * t) - 1);
        t -= 2;
        return 0.5 * (Math.sqrt(1 - t * t) + 1);
    }
};

const _now = () =>
    typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();

const _requestFrame = callback =>
    typeof requestAnimationFrame === "function"
        ? requestAnimationFrame(callback)
        : setTimeout(() => callback(_now()), 16);

class Tween {
    constructor(target) {
        this.target = target;
        this._steps = [];
        this._index = 0;
        this._stepStart = null;
        this._from = null;
        this.active = true;
    }

    /**
     * Starts a tween on `target`. With `{ override: true }`, any other tween
     * on the same target is stopped first.
     *
     * @param {Object} target
     * @param {{override?: boolean}} [options]
     * @returns {Tween}
     */
    static get(target, options = {}) {
        if (options.override) Tween.removeTweens(target);
        const tween = new Tween(target);
        Tween._tweens.push(tween);
        Tween._schedule();
        return tween;
    }

    /** Stops every tween on `target`, leaving its properties where they are. */
    static removeTweens(target) {
        for (const tween of Tween._tweens) {
            if (tween.target === target) tween.active = false;
        }
        Tween._tweens = Tween._tweens.filter(tween => tween.active);
    }

    /** Stops every tween. */
    static removeAllTweens() {
        for (const tween of Tween._tweens) tween.active = false;
        Tween._tweens = [];
    }

    /** @returns {boolean} whether any tween is still running */
    static hasActiveTweens() {
        return Tween._tweens.length > 0;
    }

    /**
     * Animates to `props` over `duration` milliseconds.
     *
     * @param {Object} props
     * @param {number} [duration=0]
     * @param {(t: number) => number} [ease=Ease.linear]
     * @returns {Tween}
     */
    to(props, duration = 0, ease = Ease.linear) {
        this._steps.push({ props, duration: Math.max(0, duration || 0), ease });
        return this;
    }

    /**
     * Sets `props` once the steps before it are done.
     *
     * @param {Object} props
     * @returns {Tween}
     */
    set(props) {
        return this.to(props, 0);
    }

    /**
     * Calls `callback` once the steps before it are done.
     *
     * @param {Function} callback
     * @returns {Tween}
     */
    call(callback) {
        this._steps.push({ callback, duration: 0 });
        return this;
    }

    // Moves the tween to `time`. Returns false once all its steps are done.
    _advance(time) {
        if (this._stepStart === null) this._stepStart = time;
        while (this.active && this._index < this._steps.length) {
            const step = this._steps[this._index];
            if (this._from === null) {
                // Numbers animate from wherever the target is when the step starts.
                this._from = {};
                for (const key in step.props) {
                    if (typeof step.props[key] === "number") {
                        this._from[key] = Number(this.target[key]) || 0;
                    }
                }
            }

            const elapsed = time - this._stepStart;
            if (elapsed < step.duration) {
                const ratio = step.ease(elapsed / step.duration);
                for (const key in this._from) {
                    const from = this._from[key];
                    this.target[key] = from + (step.props[key] - from) * ratio;
                }
                return true;
            }

            if (step.callback) {
                step.callback(this.target);
            } else {
                Object.assign(this.target, step.props);
            }
            // The next step starts where this one should have ended, so a
            // late frame doesn't stretch the whole sequence.
            this._stepStart += step.duration;
            this._from = null;
            this._index++;
        }
        this.active = false;
        return false;
    }

    static _tick(time) {
        Tween._frame = null;
        Tween._tweens = Tween._tweens.filter(tween => tween._advance(time));
        Tween._schedule();
    }

    static _schedule() {
        if (Tween._frame === null && Tween._tweens.length > 0) {
            Tween._frame = _requestFrame(Tween._tick);
        }
    }
}

Tween._tweens = [];
Tween._frame = null;

if (typeof module !== "undefined" && module.exports) {
    module.exports = { Tween, Ease };
}

if (typeof window !== "undefined") {
    window.Tween = Tween;
    window.Ease = Ease;
}
