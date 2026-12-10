// The game: what every machine in the match simulates the same, tick by tick. A class that extends Simulated is one of
// the match's kinds of entity; its fields are the match's state, and its marked methods run in the match. The page
// (main.ts) shows it with Three.js.
import { command, Events, local, on, simulate, Simulated, Time, Vec3, view, type i32, type Sender } from "@purrnet/simulation";
import type { Object3D } from "three";
import { Controls } from "./controls.js";

/** A player's runner: WASD or the arrows move it, and a click on the ground sends it there. */
export class Runner extends Simulated {
    /** How fast it runs, in units a second. */
    speed = 5;
    /** Where a click sent it, while it goes there. */
    target = Vec3.zero;
    going = false;

    /** How many have joined: where the next one starts. */
    static joined: i32 = 0;

    /** This machine's own, never the match's: how far into a stride its model is. */
    @local stride = 0;

    /** Each tick, on every machine: the owner's keys move it, or it goes where a click sent it. */
    @simulate run(controls: Controls) {
        const step = new Vec3(controls.move.x, 0, -controls.move.y);
        if (step.x !== 0 || step.z !== 0) {
            this.going = false;
            this.position = this.position.add(step.normalized().scale(this.speed * Time.deltaTime));
            return;
        }
        if (!this.going) return;
        const to = this.target.sub(this.position);
        const left = to.length();
        if (left <= this.speed * Time.deltaTime) {
            this.position = this.target;
            this.going = false;
            return;
        }
        this.position = this.position.add(to.scale(this.speed * Time.deltaTime / left));
    }

    /** Sent by the page when its player clicks the ground (main.ts): where this runner goes. */
    @command goTo(at: Vec3, sender?: Sender) {
        if (sender !== this.owner) return;
        this.target = new Vec3(at.x, 0.5, at.z);
        this.going = true;
    }

    /** A player joined: their runner, in the next place. */
    @on(Events.PlayerJoined) static join(e: Events.PlayerJoined) {
        Runner.joined += 1;
        const at = new Vec3((Runner.joined % 4) * 2 - 3, 0.5, Math.trunc(Runner.joined / 4) * 2);
        Runner.spawn({ target: at, position: at, owner: e.player });
    }

    /** This machine's, each frame: the model's body bobs while the runner goes. */
    @view bob(model: Object3D) {
        this.stride = this.going ? this.stride + 0.3 : 0;
        model.children[0]?.position.set(0, Math.abs(Math.sin(this.stride)) * 0.15, 0);
    }

    /** A player left: their runner goes with them. */
    @on(Events.PlayerLeft) static leave(e: Events.PlayerLeft) {
        for (const runner of Runner.findAll()) {
            if (runner.owner === e.player) runner.destroy();
        }
    }
}
