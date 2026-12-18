/**
 * A Bitbucket API object as received. Deliberately loose: the mappers read
 * only the fields they need and default everything, so a field Bitbucket
 * drops or renames degrades one value to null instead of failing the call.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Raw = Record<string, any>;

export class RawFields {
  public static user(user: Raw | null | undefined): string | null {
    return user?.display_name ?? user?.nickname ?? null;
  }

  public static html(raw: Raw | null | undefined): string | null {
    return raw?.links?.html?.href ?? null;
  }

  public static shortHash(hash: string | null | undefined): string | null {
    return typeof hash === "string" ? hash.slice(0, 12) : null;
  }

  /** The first line of a commit message: what `git log --oneline` shows. */
  public static subject(message: string | null | undefined): string | null {
    return typeof message === "string" ? message.split("\n")[0].trim() : null;
  }
}
