/**
 * Next.js hides messages of errors thrown by Server Actions in production, so actions whose
 * failure the person must understand return the message instead of throwing it.
 */
export type ActionResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };
