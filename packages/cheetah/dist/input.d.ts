/** What the page's devices did since the last frame, written into the program's input once a frame. */
export declare class PageDevices {
    private readonly target;
    private readonly canvas;
    private captured;
    private readonly keys;
    private readonly presses;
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
    /** This frame's input into purr_embed_input at `at` of `buffer`; what's counted per frame starts again. */
    write(buffer: ArrayBufferLike, at: number, press: (button: number) => void): void;
    /** Stops listening to the page. */
    close(): void;
}
//# sourceMappingURL=input.d.ts.map