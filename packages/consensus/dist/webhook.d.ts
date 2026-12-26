import type { ConsensusMatch } from "./index.js";
/**
 * The match a message to your webhook is about, or null for a test. Its `check` says what it came to when you asked for that,
 * and is null before. It throws when purrnet.dev didn't sign it: answer 400
 * then.
 *
 * `body` is the request's own bytes or text, not what a framework made of its JSON. `headers` are the request's, of Node's
 * `http` or a `Headers`. `secret` is the one `setWebhook` gave.
 */
export declare function readWebhook(secret: string, headers: Headers | Record<string, string | string[] | undefined>, body: string | Uint8Array): ConsensusMatch | null;
//# sourceMappingURL=webhook.d.ts.map