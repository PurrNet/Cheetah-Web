// Anonymous usage counts, as the other engines' packages send them (docs/pages/telemetry.md says what, and how to turn it
// off): this one as the page opens a room or is in a match with others. The dev server sends the other, as it starts
// (@purrnet/vite's telemetry.ts).
/** A built page's ID, for as long as it's open: nothing is kept in a player's browser. */
let visit = "";
/** @internal Whether a browser may send at all, whatever the project says: one with no window or run by a program doesn't. */
export function mayCount(browser) {
    return !browser.webdriver && !/headless/i.test(browser.userAgent);
}
/** @internal What carries a match, or "" for one with no room and nobody else in it, which isn't counted. */
export function transportOf(consensus, server, players, room) {
    if (players < 1)
        return ""; // One just left, whose room is told as gone
    if (consensus === 2)
        return "Consensus";
    if (server && players < 2 && !room)
        return "";
    // A dedicated server's match has its address and number for a code ("play.example.com:5001/1")
    return room && !room.includes("/") ? "PurrLay" : "Direct";
}
/** @internal Tells of a match. `counts` is null where it's turned off. The game never hears of it failing. */
export async function countMatch(counts, transport, players, browser = navigator) {
    if (!counts || !mayCount(browser))
        return;
    try {
        await fetch(counts.to, {
            method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
            body: JSON.stringify({
                installation_id: counts.installation || (visit ||= crypto.randomUUID()), event_type: "cheetah_connection", source: counts.installation ? "editor" : "build",
                metadata: { cheetah_version: counts.version, transport, player_count: players },
            }),
        });
    }
    catch {
        // Offline, or the page's own rules refuse it
    }
}
//# sourceMappingURL=telemetry.js.map