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