// The page's devices as the game's `Devices` sees them: what purr_embed_input (purr/embed.h) says a window read this
// frame, which the program turns into presses and movement until a tick samples them. Keys by physical position
// (KeyboardEvent.code), so WASD is WASD on any layout, as in purr's own windows.
//
// With a canvas (LoadOptions.canvas), the game is that element: the mouse and touches are where they are on it, a
// press or the wheel counts when it's over it, and its size is the game's screen. Keys are the page's, but those typed
// into the page's own fields (an input, a text area, something editable), which are the page's UI's.

// purr/devices.h's PURR_KEYBOARD_KEYS, in its order, as KeyboardEvent.code names them
const KEYS = [
    ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(letter => `Key${letter}`),
    ..."0123456789".split("").map(digit => `Digit${digit}`),
    "Space", "Enter", "Escape", "Tab", "Backspace",
    "Insert", "Delete", "Home", "End", "PageUp", "PageDown",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
    "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "CapsLock",
    "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12",
    "Minus", "Equal", "BracketLeft", "BracketRight", "Backslash",
    "Semicolon", "Quote", "Comma", "Period", "Slash", "Backquote",
    ..."0123456789".split("").map(digit => `Numpad${digit}`),
    "NumpadEnter", "NumpadAdd", "NumpadSubtract", "NumpadMultiply", "NumpadDivide", "NumpadDecimal",
];
const KEY_INDEX = new Map(KEYS.map((code, i) => [code, i]));

// The DOM's mouse buttons (0 left, 1 middle, 2 right, 3 back, 4 forward) in purr_mouse's order
const MOUSE_BUTTON = [0, 2, 1, 3, 4];
// The standard gamepad's buttons in purr_gamepad's order (south, east, west, north, shoulders, stick buttons, start,
// select), then the d-pad's (up, down, left, right)
const PAD_BUTTONS = [0, 1, 2, 3, 4, 5, 10, 11, 9, 8, 12, 13, 14, 15];

// purr_embed_input's layout
const INPUT_SIZE = 212 + 16 * 32;
const TEXT_MAX = 32;
const TOUCH_MAX = 32;
const TOUCH_BEGAN = 0, TOUCH_MOVED = 1, TOUCH_ENDED = 2, TOUCH_CANCELED = 3;

/** A key typed into the page's own field: the page's UI's, not the game's. */
function typing(event: KeyboardEvent): boolean {
    const element = event.target as HTMLElement | null;
    if (!element || typeof element.tagName !== "string") return false;
    return element.isContentEditable || element.tagName === "INPUT" || element.tagName === "TEXTAREA" || element.tagName === "SELECT";
}

/** What the page's devices did since the last frame, written into the program's input once a frame. */
export class PageDevices {
    private captured = false;
    private readonly keys = new Uint8Array(16);
    // Fresh presses since the last write. The first 128 indices are the keyboard bitset, then the mouse.
    private readonly presses = new Uint8Array(17);
    private mouseX = 0;
    private mouseY = 0;
    private wheelX = 0;
    private wheelY = 0;
    private movedX = 0;
    private movedY = 0;
    private mouseButtons = 0;
    private text: number[] = [];
    private touches: { phase: number; source: number; x: number; y: number }[] = [];
    private readonly touchscreen = typeof navigator !== "undefined" && navigator.maxTouchPoints > 0;
    private readonly listening: [EventTarget, string, EventListener][] = [];

    constructor(private readonly target: Window, private readonly canvas: HTMLElement | null) {
        const area: EventTarget = canvas ?? target;
        const on = <E extends Event>(where: EventTarget, name: string, handler: (event: E) => void) => {
            const listener = handler as unknown as EventListener;
            where.addEventListener(name, listener, { passive: true });
            this.listening.push([where, name, listener]);
        };
        on<KeyboardEvent>(target, "keydown", event => {
            if (typing(event)) return;
            this.key(event.code, true);
            // A character typed: the game's text input (one code point at a time, as the browser gives them)
            if (event.key.length && [...event.key].length === 1 && !event.ctrlKey && !event.metaKey) {
                const point = event.key.codePointAt(0);
                if (point !== undefined && this.text.length < TEXT_MAX) this.text.push(point);
            }
        });
        on<KeyboardEvent>(target, "keyup", event => this.key(event.code, false));
        // A page that loses the keyboard hears no key go up: none stays held
        on(target, "blur", () => {
            this.keys.fill(0);
            this.presses.fill(0);
            this.mouseButtons = 0;
        });
        on<MouseEvent>(target, "mousemove", event => {
            [this.mouseX, this.mouseY] = this.place(event.clientX, event.clientY);
            this.movedX += event.movementX;
            this.movedY += event.movementY;
        });
        on<MouseEvent>(area, "mousedown", event => {
            const bit = MOUSE_BUTTON[event.button];
            if (bit !== undefined) {
                if (!(this.mouseButtons & (1 << bit))) this.presses[16]! |= 1 << bit;
                this.mouseButtons |= 1 << bit;
            }
        });
        on<MouseEvent>(target, "mouseup", event => {
            const bit = MOUSE_BUTTON[event.button];
            if (bit !== undefined) this.mouseButtons &= ~(1 << bit);
        });
        on<WheelEvent>(area, "wheel", event => {
            // In lines, as a window's wheel says them; y positive away from the user
            const scale = event.deltaMode === 1 ? 1 : event.deltaMode === 2 ? 3 : 1 / 100;
            this.wheelX += event.deltaX * scale;
            this.wheelY -= event.deltaY * scale;
        });
        const touch = (phase: number) => (event: TouchEvent) => {
            for (const t of Array.from(event.changedTouches)) {
                const [x, y] = this.place(t.clientX, t.clientY);
                if (this.touches.length < TOUCH_MAX) this.touches.push({ phase, source: t.identifier, x, y });
            }
        };
        // A touch that began on the canvas is followed wherever it goes: its events go to where it began
        on(area, "touchstart", touch(TOUCH_BEGAN));
        on(area, "touchmove", touch(TOUCH_MOVED));
        on(area, "touchend", touch(TOUCH_ENDED));
        on(area, "touchcancel", touch(TOUCH_CANCELED));
    }

    // Clear on both edges. A key typed just before closing can otherwise reach the next game frame.
    set capturing(open: boolean) {
        this.captured = open;
        this.keys.fill(0);
        this.presses.fill(0);
        this.mouseButtons = 0;
        this.wheelX = this.wheelY = this.movedX = this.movedY = 0;
        this.text.length = this.touches.length = 0;
    }

    /** The game's screen: the canvas's size, or the window's. */
    size(): [number, number] {
        return this.canvas ? [this.canvas.clientWidth, this.canvas.clientHeight] : [this.target.innerWidth, this.target.innerHeight];
    }

    /** A point of the page's (client coordinates) on the game's screen. */
    private place(x: number, y: number): [number, number] {
        if (!this.canvas) return [x, y];
        const box = this.canvas.getBoundingClientRect();
        return [x - box.left, y - box.top];
    }

    private key(code: string, down: boolean): void {
        const i = KEY_INDEX.get(code);
        if (i === undefined) return;
        if (down) {
            if (!(this.keys[i >> 3]! & (1 << (i & 7)))) this.presses[i >> 3]! |= 1 << (i & 7);
            this.keys[i >> 3]! |= 1 << (i & 7);
        } else this.keys[i >> 3]! &= ~(1 << (i & 7));
    }

    /** This frame's input into purr_embed_input at `at` of `buffer`; what's counted per frame starts again. */
    write(buffer: ArrayBufferLike, at: number, press: (button: number) => void): void {
        const view = new DataView(buffer, at, INPUT_SIZE);
        new Uint8Array(buffer, at, INPUT_SIZE).fill(0);
        if (this.captured) return;
        const keys = new Uint8Array(buffer, at, 16);
        // A short tap counts as pressed for this poll. Report its edge separately, even if the previous
        // poll also saw a press. Only cross into Wasm for fresh presses, never for a held button.
        for (let i = 0; i < this.presses.length; i++) {
            const fresh = this.presses[i]!;
            if (i < 16) keys[i] = this.keys[i]! | fresh;
            for (let bits = fresh; bits; bits &= bits - 1) {
                press(i * 8 + 31 - Math.clz32(bits & -bits));
            }
        }
        view.setFloat32(16, this.mouseX, true);
        view.setFloat32(20, this.mouseY, true);
        view.setFloat32(24, this.wheelX, true);
        view.setFloat32(28, this.wheelY, true);
        view.setFloat32(32, this.movedX, true);
        view.setFloat32(36, this.movedY, true);
        view.setUint32(40, this.mouseButtons | this.presses[16]!, true);
        view.setUint8(44, this.target.document.pointerLockElement ? 1 : 0);
        view.setUint8(46, this.touchscreen ? 1 : 0);
        // The first gamepad that's connected, by the standard mapping
        const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
        const pad = Array.from(pads).find(p => p && p.connected && p.mapping === "standard") ?? null;
        if (pad) {
            view.setUint8(45, 1);
            view.setFloat32(48, pad.axes[0] ?? 0, true);
            view.setFloat32(52, pad.axes[1] ?? 0, true);
            view.setFloat32(56, pad.axes[2] ?? 0, true);
            view.setFloat32(60, pad.axes[3] ?? 0, true);
            view.setFloat32(64, pad.buttons[6]?.value ?? 0, true);
            view.setFloat32(68, pad.buttons[7]?.value ?? 0, true);
            let buttons = 0;
            PAD_BUTTONS.forEach((button, bit) => {
                if (pad.buttons[button]?.pressed) buttons |= 1 << bit;
            });
            view.setUint32(72, buttons, true);
        }
        view.setUint32(76, this.text.length, true);
        this.text.forEach((point, i) => view.setUint32(80 + i * 4, point, true));
        view.setUint32(208, this.touches.length, true);
        this.touches.forEach((t, i) => {
            const place = 212 + i * 16;
            view.setUint32(place, t.phase, true);
            view.setUint32(place + 4, t.source, true);
            view.setFloat32(place + 8, t.x, true);
            view.setFloat32(place + 12, t.y, true);
        });
        this.wheelX = this.wheelY = this.movedX = this.movedY = 0;
        this.presses.fill(0);
        this.text.length = 0;
        this.touches.length = 0;
    }

    /** Stops listening to the page. */
    close(): void {
        for (const [where, name, listener] of this.listening) where.removeEventListener(name, listener);
        this.listening.length = 0;
    }
}
