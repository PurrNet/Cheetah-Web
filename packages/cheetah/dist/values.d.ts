import type { FramePacket, PacketEntity, Section } from "./packet.js";
import type { Game } from "./types.js";
/**
 * @internal What a value is, whatever holds it: a field, a list's item, a map's key. The game's compiler says it
 * (purr_embed_shape, purr/embed_game.h, which says how each kind's bytes are), so nothing here reads a type's name.
 */
export interface SchemaShape {
    /** As the game writes it, to say to somebody: "Map<string, List<int>>". */
    readonly type: string;
    readonly kind: "other" | "bool" | "byte" | "char" | "int" | "long" | "float" | "double" | "quaternion" | "color" | "rect" | "matrix" | "doubleMatrix" | "enum" | "prefab" | "struct" | "optional" | "text" | "list" | "map" | "set" | "grid" | "array" | "entity" | "localEntity" | "player" | "object";
    /** A number's or a vector's lanes, a matrix's columns, 0 for what isn't of numbers. */
    readonly dim: number;
    /** One value's bytes. */
    readonly size: number;
    /** An array's items. */
    readonly count: number;
    /** A struct's and an optional's type, an enum's place among the enums, or -1. */
    readonly ref: number;
    /** The shapes of what it holds, a map's keys and its values, or -1. */
    readonly item: number;
    readonly value: number;
}
/** @internal A field as the schema says it. */
export interface SchemaField {
    readonly name: string;
    /** As the game writes it: "float3", "List<int>", "Team". */
    readonly type: string;
    /** A struct's type, or -1. */
    readonly ref: number;
    readonly offset: number;
    readonly size: number;
    /** What its value is: a place among the schema's shapes. */
    readonly shape: number;
    /** An input's: each set adds to it until a tick takes it (`@accumulate`). */
    readonly accumulate?: boolean;
}
/** @internal A type as the schema says it. */
export interface SchemaType {
    readonly name: string;
    readonly kind: string;
    readonly size: number;
    readonly local?: number;
    readonly fields: readonly SchemaField[];
    /** Its declared defaults' bytes, as hex (a component's, a command's). */
    readonly defaults?: string;
}
/** @internal An enum as the schema says it. */
export interface SchemaEnum {
    readonly name: string;
    /** A value's bytes: 1, 2 or 4. */
    readonly size: number;
    readonly members: readonly string[];
    readonly values: readonly number[];
}
/** How a number of `size` bytes, named `type` in the game, is read and written. */
interface Scalar {
    readonly size: number;
    /** Whether `get` returns a JS `number` (false for `bool` and `bigint`). */
    readonly isNumber: boolean;
    /** A 4-byte number's array type: a list of them is read and written as one, where its bytes are aligned. */
    readonly typed?: Float32ArrayConstructor | Int32ArrayConstructor | Uint32ArrayConstructor;
    get(view: DataView, at: number): number | bigint | boolean;
    set(view: DataView, at: number, value: number | bigint | boolean): void;
}
/** @internal Only numeric storage, never a string, collection handle or entity masquerading as an integer. */
export declare function numericField(type: SchemaType, shapes: readonly SchemaShape[], name: string): {
    offset: number;
    width: number;
    scalar: Scalar;
};
/** @internal Options for `Values` decoding behavior. */
export interface ValuesOptions {
    /** Simulated TypeScript uses numeric enums for user-defined enums. */
    readonly simulated?: boolean;
    /** Freeze decoded structs and lists so match values read on the page stay read-only. */
    readonly freeze?: boolean;
    /** Wrap top-level Map/Set fields in cloning getters so mutating a read Map/Set can't corrupt cached frame records. */
    readonly cloneMaps?: boolean;
    /** Converts a decoded match `PacketEntity` into its page object (e.g. a `Simulated` instance). */
    readonly resolveEntity?: (entity: PacketEntity) => unknown;
    /** The build whose classes the match's values are of (bindStructs). */
    readonly game?: Game;
}
type FieldReader = (packet: FramePacket, view: DataView, at: number) => unknown;
/** How a field that is one number or bool is read, with nothing made or called for it. */
declare const enum Plain {
    None = 0,
    F32 = 1,
    I32 = 2,
    U32 = 3,
    Bool = 4,
    F64 = 5
}
/** @internal One field of a type, found once and read many times: a simulated class's field on the page. */
export declare class FieldAt {
    readonly type: number;
    private readonly offset;
    private readonly plain;
    private readonly read;
    /** A Map (1) or a Set (2): the page gets a copy each time, which it may change. */
    private readonly copies;
    /** Made again at each read, where the page may change what it's given (`sim.get`). */
    private readonly fresh;
    /** What the field was read as where it isn't plain, by its value's place among its type's: the same object while the section's bytes are the same. */
    private made;
    /** The section's `version` each of `made` is of. */
    private versions;
    constructor(type: number, offset: number, plain: Plain, read: FieldReader, 
    /** A Map (1) or a Set (2): the page gets a copy each time, which it may change. */
    copies: 0 | 1 | 2, 
    /** Made again at each read, where the page may change what it's given (`sim.get`). */
    fresh: boolean);
    /** The field of value `i` of `section`, the packet's section of its type. */
    of(packet: FramePacket, section: Section, i: number): unknown;
}
/**
 * @internal A base class's classes, which the match keeps as one struct (`class Hunt extends WolfState`): the field that
 * says which one a value is of, from 1 in this order and 0 for null, and each one's name and the fields it has.
 */
export interface Family {
    readonly tag: string;
    readonly kinds: readonly (readonly [name: string, fields: readonly string[]])[];
}
type Families = Readonly<Record<string, Family>>;
/** The fields TypeScript has as undefined where the match has no value (`aim?: Vec3`), by their type's name. The others are null then. */
type Unset = Readonly<Record<string, readonly string[]>>;
/** @internal What a game's module says of its types (@purrnet/vite). */
export declare function bindStructs(game: Game, families: Families, unset: Unset): void;
/** @internal A build put in a running one's place with none of its own, the host's edit built here, has that one's (keepAuthenticator). */
export declare function keepStructs(from: Game, to: Game): void;
/** @internal What @purrnet/vite's build adds after a class whose objects the match keeps (`brain = new Machine()`): the page's have its methods. `family`: the struct of the one it is of. */
export declare function bindPlain(type: {
    readonly prototype: object;
}, name: string, family?: string): void;
/** @internal Whether this page has every class of `game`'s families, for one put in a running one's place: a class written since isn't loaded. */
export declare function hasClasses(game: Game): boolean;
/** @internal An enum of a .purr file's that TypeScript has as its own: the page reads and sends its numbers. */
export declare function numberEnum(name: string): void;
/** @internal The game's values, read and written by the schema. */
export declare class Values {
    private readonly types;
    private readonly shapes;
    private readonly enums;
    private readonly flags;
    private readonly simulated;
    private readonly freeze;
    private readonly cloneMaps;
    private readonly resolveEntity;
    private readonly recordReaders;
    private readonly structReaders;
    private readonly compilingStructs;
    /** What a record of a type with fields the page isn't given is made from: reading one of those says so. */
    private readonly holders;
    private readonly families;
    private readonly unset;
    constructor(types: readonly SchemaType[], shapes: readonly SchemaShape[], enums: readonly SchemaEnum[], flags: readonly string[], options?: boolean | ValuesOptions);
    /** User enums are top-level or a .purr file's, and NUMBERED's others are TypeScript's own. Other packages' types such as Box3D.BodyType keep their names. */
    private typescriptEnum;
    /** The value of type `type` at `at` of the packet's view: an object of its fields. */
    read(packet: FramePacket, type: number, at: number): Record<string, unknown>;
    /** Whether the page is given a value: a grid's it isn't, nor a C library's, nor what holds one of those. */
    private shown;
    /** The names of `type`'s fields that are read on the page. */
    fieldNames(type: number): string[];
    /** Type `type`'s field `name`, or null for one it hasn't or that the page isn't given. */
    field(type: number, name: string): FieldAt | null;
    /** Throws where type `type` has a field `name` that the page isn't given. */
    given(type: number, name: string): void;
    /** Reads type `type`'s field `name` of the value at `at`, or null for one it hasn't or that the page isn't given. */
    reader(type: number, name: string): FieldReader | null;
    /** What a record of `type` is made from, where it has fields the page isn't given or is a class's object; else null. */
    private holderOf;
    /** What an object of the family's class `kind` is made from: its prototype, and what says so of a field the page isn't given. */
    private kindHolder;
    private family;
    /** Whether type `type`'s field `name` is undefined, not null, where it has no value. */
    private isUnset;
    private fieldReader;
    private structReader;
    private compileRecord;
    /** A record of any fields, a Map or a Set of its own copied at each read. */
    private recordOf;
    private compileShape;
    /**
     * The bytes `values` are sent as for the command `type` (`name` in messages): its value, its declared defaults
     * where `values` leaves a field out, then its text and lists, as purr_embed_command takes them. `written` has
     * the name a message says for a field the game names otherwise than the developer did (a worker's `input`, `input_` there).
     */
    write(type: number, name: string, values: Record<string, unknown>, texts: Readonly<Record<string, string>>, written?: Readonly<Record<string, string>>): Uint8Array;
    /**
     * An input's value over `view`, which is its size: each field of `fields` (TypeScript's name to the game's) from
     * `values`, and the rest zero.
     */
    writeInput(type: number, name: string, values: Readonly<Record<string, unknown>>, fields: Readonly<Record<string, string>>, view: DataView): void;
    /** Sets what was given of an input's `@accumulate` fields to zero in `values`: the game has it now. */
    clearAccumulated(type: number, values: Record<string, unknown>, fields: Readonly<Record<string, string>>): void;
    /** What the page takes for `shape`, as a sentence says it. */
    private label;
    private unlike;
    /** A number for `shape`, or the refusal: a finite one, and a whole one its bytes have room for where it isn't a float. */
    private number;
    private writeShape;
    /** One of a container's: the `i`th, or of a map its key or its value. */
    private writeItem;
}
export {};
//# sourceMappingURL=values.d.ts.map