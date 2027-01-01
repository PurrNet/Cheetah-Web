export declare const KEYS: readonly ["KeyA", "KeyB", "KeyC", "KeyD", "KeyE", "KeyF", "KeyG", "KeyH", "KeyI", "KeyJ", "KeyK", "KeyL", "KeyM", "KeyN", "KeyO", "KeyP", "KeyQ", "KeyR", "KeyS", "KeyT", "KeyU", "KeyV", "KeyW", "KeyX", "KeyY", "KeyZ", "Digit0", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Space", "Enter", "Escape", "Tab", "Backspace", "Insert", "Delete", "Home", "End", "PageUp", "PageDown", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "CapsLock", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "Minus", "Equal", "BracketLeft", "BracketRight", "Backslash", "Semicolon", "Quote", "Comma", "Period", "Slash", "Backquote", "Numpad0", "Numpad1", "Numpad2", "Numpad3", "Numpad4", "Numpad5", "Numpad6", "Numpad7", "Numpad8", "Numpad9", "NumpadEnter", "NumpadAdd", "NumpadSubtract", "NumpadMultiply", "NumpadDivide", "NumpadDecimal"];
/** What the page's devices did since the last frame, read once a frame as the program's input. */
export declare class PageDevices {
    private readonly target;
    private readonly canvas;
    private readonly input;
    private readonly view;
    private captured;
    private readonly keys;
    private readonly keyPresses;
    private mousePresses;
    private padHeld;
    private padLetGo;
    private mouseX;
    private mouseY;
    private wheelX;
    private wheelY;
    private movedX;
    private movedY;
    private mouseButtons;
    private text;
    private touches;
    private readonly touchscreen;
    private readonly listening;
    constructor(target: Window, canvas: HTMLElement | null);
    set capturing(open: boolean);
    /** The game's screen: the canvas's size, or the window's. */
    size(): [number, number];
    /** A point of the page's (client coordinates) on the game's screen. */
    private place;
    private key;
    /** This frame's input, a purr_embed_input good until the next: what's counted per frame starts again. */
    read(): Uint8Array;
    /** Stops listening to the page. */
    close(): void;
}
//# sourceMappingURL=input.d.ts.map