// The running game as the page reaches it: `Purr.host`, which purr.js makes over the program's memory
// (platform/web/purr.js, programHost). Bytes go in copied, and come out as a view of the program's memory that holds
// until the next call: what's kept longer is copied (`slice`).
/** @internal The `uint32_t` at `at` of bytes of the program's. */
export function u32(bytes, at) {
    return (bytes[at] | bytes[at + 1] << 8 | bytes[at + 2] << 16 | bytes[at + 3] << 24) >>> 0;
}
/** @internal The `float` at `at` of bytes of the program's. */
export function f32(bytes, at) {
    return new DataView(bytes.buffer, bytes.byteOffset).getFloat32(at, true);
}
/** @internal Text the program gave as UTF-8. Copied first: a decoder doesn't read memory threads share. */
export function utf8(bytes) {
    return new TextDecoder().decode(bytes.slice());
}
/** @internal UTF-8 up to its 0, in a field of so many bytes. Copied first: a decoder doesn't read memory threads share. */
export function textAt(bytes, at, most) {
    const field = bytes.slice(at, at + most), end = field.indexOf(0);
    return new TextDecoder().decode(end < 0 ? field : field.subarray(0, end));
}
//# sourceMappingURL=page.js.map