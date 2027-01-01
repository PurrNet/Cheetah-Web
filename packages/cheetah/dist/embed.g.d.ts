/** Where the fields of purr_embed_touch are, in bytes: each of purr_embed_input's touches. */
export declare const TOUCH_AT: {
    readonly phase: 0;
    readonly source: 4;
    readonly x: 8;
    readonly y: 12;
};
export declare const TOUCH_SIZE = 16;
/** Where the fields of purr_embed_input are, in bytes. */
export declare const INPUT_AT: {
    readonly keys: 0;
    readonly mouseX: 16;
    readonly mouseY: 20;
    readonly wheelX: 24;
    readonly wheelY: 28;
    readonly movedX: 32;
    readonly movedY: 36;
    readonly mouseButtons: 40;
    readonly mouseLocked: 44;
    readonly gamepad: 45;
    readonly touchscreen: 46;
    readonly leftX: 48;
    readonly leftY: 52;
    readonly rightX: 56;
    readonly rightY: 60;
    readonly leftTrigger: 64;
    readonly rightTrigger: 68;
    readonly gamepadButtons: 72;
    readonly textCount: 76;
    readonly text: 80;
    readonly touchCount: 208;
    readonly touches: 212;
    readonly keysPressed: 724;
    readonly mousePressed: 740;
    readonly gamepadPressed: 744;
};
export declare const INPUT_SIZE = 748;
/** How many each of its arrays holds. */
export declare const INPUT_ROOM: {
    readonly keys: 16;
    readonly text: 32;
    readonly touches: 32;
    readonly keysPressed: 16;
};
/** Where the fields of purr_embed_status are, in bytes. */
export declare const STATUS_AT: {
    readonly state: 0;
    readonly reason: 4;
    readonly player: 8;
    readonly pingMs: 12;
    readonly verifiedTick: 16;
    readonly predictedTick: 20;
    readonly delayTicks: 24;
    readonly resyncs: 28;
    readonly worldResends: 32;
    readonly repairs: 36;
    readonly sentBytes: 40;
    readonly receivedBytes: 48;
    readonly server: 56;
    readonly open: 57;
    readonly consensus: 58;
    readonly room: 60;
    readonly region: 124;
    readonly message: 188;
    readonly quit: 444;
    readonly startHeld: 445;
    readonly match: 446;
    readonly disconnects: 448;
    readonly againTicks: 452;
    readonly sentRate: 456;
    readonly receivedRate: 460;
    readonly againRate: 464;
    readonly aheadTicks: 468;
    readonly joinProgress: 472;
};
export declare const STATUS_SIZE = 480;
/** How many each of its arrays holds. */
export declare const STATUS_ROOM: {
    readonly room: 64;
    readonly region: 64;
    readonly message: 256;
};
/** Where the fields of purr_embed_session_event are, in bytes. */
export declare const SESSION_EVENT_AT: {
    readonly kind: 0;
    readonly number: 4;
    readonly request: 8;
    readonly ok: 12;
    readonly room: 16;
    readonly text: 80;
};
export declare const SESSION_EVENT_SIZE = 336;
/** How many each of its arrays holds. */
export declare const SESSION_EVENT_ROOM: {
    readonly room: 64;
    readonly text: 256;
};
/** Where the fields of purr_embed_travel are, in bytes. */
export declare const TRAVEL_AT: {
    readonly state: 0;
    readonly first: 4;
    readonly kept: 8;
    readonly last: 12;
    readonly shown: 16;
    readonly tickRate: 20;
    readonly checked: 24;
    readonly differs: 28;
    readonly unreadable: 32;
    readonly playing: 36;
    readonly otherBuild: 37;
    readonly background: 38;
    readonly followed: 39;
    readonly hash: 40;
    readonly expected: 48;
    readonly got: 56;
    readonly why: 64;
    readonly refused: 192;
    readonly fieldsReset: 320;
    readonly entitiesDropped: 324;
    readonly tasksDropped: 328;
    readonly can: 332;
};
export declare const TRAVEL_SIZE = 336;
/** How many each of its arrays holds. */
export declare const TRAVEL_ROOM: {
    readonly why: 128;
    readonly refused: 128;
};
/** Where the fields of purr_embed_checkpoint are, in bytes. */
export declare const CHECKPOINT_AT: {
    readonly tick: 0;
    readonly fieldsReset: 4;
    readonly entitiesDropped: 8;
    readonly tasksDropped: 12;
    readonly converted: 16;
    readonly reopen: 17;
    readonly lost: 20;
    readonly said: 276;
};
export declare const CHECKPOINT_SIZE = 788;
/** How many each of its arrays holds. */
export declare const CHECKPOINT_ROOM: {
    readonly lost: 256;
    readonly said: 512;
};
/** Where the fields of purr_embed_profile_totals are, in bytes. */
export declare const PROFILE_TOTALS_AT: {
    readonly ticks: 0;
    readonly ticksAgain: 4;
    readonly rollbacks: 8;
    readonly systemsMs: 16;
    readonly afterMs: 24;
    readonly againMs: 32;
    readonly rollbackMs: 40;
};
export declare const PROFILE_TOTALS_SIZE = 48;
/** Where the fields of purr_embed_network are, in bytes. */
export declare const NETWORK_AT: {
    readonly ask: 0;
    readonly serial: 4;
    readonly port: 8;
    readonly datagram: 12;
    readonly supplied: 16;
    readonly connected: 17;
    readonly moved: 18;
    readonly migrates: 19;
    readonly text: 20;
};
export declare const NETWORK_SIZE = 276;
/** How many each of its arrays holds. */
export declare const NETWORK_ROOM: {
    readonly text: 256;
};
/** purr_embed_weight. */
export declare const SaidWeight: {
    readonly Line: 0;
    readonly Warning: 1;
    readonly Error: 2;
    readonly Quiet: 3;
};
export type SaidWeight = (typeof SaidWeight)[keyof typeof SaidWeight];
/** purr_embed_log_kind. */
export declare const LogKind: {
    readonly Game: 1;
    readonly Problem: 2;
    readonly Reloaded: 3;
    readonly StartedOver: 4;
    readonly Notice: 5;
    readonly GameError: 6;
};
export type LogKind = (typeof LogKind)[keyof typeof LogKind];
/** purr_console_mode. */
export declare const ConsoleMode: {
    readonly Run: 0;
    readonly Hint: 1;
    readonly Next: 2;
    readonly Previous: 3;
    readonly Up: 4;
    readonly Down: 5;
    readonly Submit: 6;
    readonly Open: 7;
    readonly Shortcut: 8;
    readonly Dump: 9;
    readonly Restore: 10;
    readonly Local: 11;
    readonly ClearLocals: 12;
    readonly LocalOk: 13;
    readonly Keys: 14;
};
export type ConsoleMode = (typeof ConsoleMode)[keyof typeof ConsoleMode];
/** purr_embed_work_state. */
export declare const WorkState: {
    readonly Unknown: 0;
    readonly Pending: 1;
    readonly Result: 2;
    readonly Refused: 3;
};
export type WorkState = (typeof WorkState)[keyof typeof WorkState];
/** purr_embed_session_kind. */
export declare const SessionKind: {
    readonly Connected: 1;
    readonly Disconnected: 2;
    readonly Room: 3;
    readonly Joined: 4;
    readonly Left: 5;
    readonly Host: 6;
    readonly Asked: 7;
};
export type SessionKind = (typeof SessionKind)[keyof typeof SessionKind];
/** purr_embed_words_kind. */
export declare const Words: {
    readonly Session: 0;
    readonly Travel: 1;
    readonly TravelNote: 2;
};
export type Words = (typeof Words)[keyof typeof Words];
/** purr_embed_travel_state, by its number. */
export declare const TRAVEL_STATES: readonly ["off", "none", "live", "paused", "replay"];
/** PURR_TRAVEL_CAN_*. */
export declare const TravelCan: {
    readonly Pause: 1;
    readonly Back: 2;
    readonly Step: 4;
    readonly Continue: 8;
    readonly Save: 16;
    readonly Open: 32;
};
export type TravelCan = (typeof TravelCan)[keyof typeof TravelCan];
/** PURR_EMBED_NETWORK_*. */
export declare const NetworkAsk: {
    readonly Idle: 0;
    readonly Host: 1;
    readonly Join: 2;
};
export type NetworkAsk = (typeof NetworkAsk)[keyof typeof NetworkAsk];
/** purr_embed_who. */
export declare const Who: {
    readonly Anyone: 0;
    readonly Checked: 1;
    readonly Network: 2;
};
export type Who = (typeof Who)[keyof typeof Who];
/** purr_packet_kind. */
export declare const SectionKind: {
    readonly Component: 1;
    readonly Singleton: 2;
    readonly ComponentLocal: 3;
    readonly SingletonLocal: 4;
    readonly Strings: 5;
    readonly Events: 6;
};
export type SectionKind = (typeof SectionKind)[keyof typeof SectionKind];
/** purr_session_state, by its number. */
export declare const SESSION_STATES: readonly ["offline", "connecting", "connected"];
/** purr_disconnect_reason, by its number. */
export declare const DISCONNECT_REASONS: readonly ["left", "timed-out", "wrong-build", "server-left", "failed", "ended", "kicked", "banned", "full", "closed", "denied"];
/** purr_session_request_kind. */
export declare const SessionRequest: {
    readonly Start: 1;
    readonly Join: 2;
    readonly Connect: 3;
    readonly Leave: 4;
    readonly Open: 5;
    readonly Close: 6;
    readonly Kick: 7;
    readonly KickAll: 8;
    readonly End: 9;
    readonly Ban: 13;
    readonly Unban: 14;
};
export type SessionRequest = (typeof SessionRequest)[keyof typeof SessionRequest];
/** purr_touch_phase. */
export declare const TouchPhase: {
    readonly Began: 0;
    readonly Moved: 1;
    readonly Ended: 2;
    readonly Canceled: 3;
};
export type TouchPhase = (typeof TouchPhase)[keyof typeof TouchPhase];
export declare const PACKET_MAGIC = 1447315796;
export declare const PACKET_VERSION = 6;
export declare const PACKET_HEADER = 48;
export declare const PACKET_ENTITY = 32;
export declare const PACKET_SECTION = 24;
export declare const PACKET_EVENT = 40;
export declare const PACKET_EVENT_AGAIN = 4;
export declare const PACKET_NONE = 4294967295;
export declare const PACKET_BYTES = 512;
export declare const PACKET_TYPES = 32;
export declare const PACKET_SENT = 0;
export declare const PACKET_NO_MATCH = 1;
export declare const PACKET_TOO_BIG = 2;
export declare const PACKET_TOO_OFTEN = 3;
export declare const PACKET_TOO_MANY = 4;
export declare const PACKET_NO_RELAY = 5;
export declare const PACKET_IN_MATCH = 1;
export declare const PACKET_ENTITY_OWNED_BY_ME = 1;
export declare const PACKET_ENTITY_OWNED = 2;
export declare const PACKET_ENTITY_LOCAL = 4;
export declare const PACKET_EVENT_PREDICTED = 1;
export declare const PACKET_EVENT_VERIFIED = 2;
/** What an event of a packet's was heard as (purr/events.h). */
export declare const HEARD_PREDICTED = 1, HEARD_VERIFIED = 2;
//# sourceMappingURL=embed.g.d.ts.map