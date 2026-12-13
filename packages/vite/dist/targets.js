// Written by tools/targets.mjs from notes/frontends/targets.json: change the list, and run it.
/** What purr builds dedicated servers for: the one list every engine's package has. */
export const serverTargets = [
    { system: "windows", cpu: "x86_64", flag: "", from: ["windows"] },
    { system: "linux", cpu: "x86_64", flag: "--linux", from: ["windows", "linux", "macos"] },
    { system: "macos", cpu: "arm64", flag: "", from: ["macos"] },
];
//# sourceMappingURL=targets.js.map