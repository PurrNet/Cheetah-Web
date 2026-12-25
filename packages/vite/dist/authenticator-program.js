// What runs beside a dedicated server whose game is TypeScript: put into one file with the game's authenticator by
// authenticator.ts, and started by the server (platform/src/authenticator.h). Nothing here is the build's.
import { createInterface } from "node:readline";
/** @internal What runs beside the server: a proof a line on its input, an answer a line on its output, until its input ends. */
export function runAuthenticator(make, validated) {
    let authenticator;
    try {
        authenticator = make();
    }
    catch (error) {
        process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
        process.exit(2);
    }
    const lines = createInterface({ input: process.stdin });
    lines.on("line", line => {
        const [word, id, proof] = line.split(" ");
        if (word !== "check" || id === undefined || proof === undefined)
            return;
        void validated(authenticator, Buffer.from(proof, "base64").toString("utf8")).then(result => {
            if (!result) {
                process.stdout.write(`purr-auth fail ${id} \n`); // The server has the words the player is told
                return;
            }
            const said = Buffer.from(result.accepted ? result.account : result.message, "utf8").toString("base64");
            process.stdout.write(`purr-auth ${result.accepted ? "accept" : "deny"} ${id} ${said}\n`);
        });
    });
    lines.on("close", () => process.exit(0));
    process.stdout.write("purr-auth ready\n");
}
//# sourceMappingURL=authenticator-program.js.map