/**
 * Error taxonomy for the `@cosyte/x12` profile subsystem.
 *
 * `X12ProfileError` is thrown by `defineX12Profile()` when a profile definition
 * is structurally invalid - a bad/missing name, an unknown option key, or a
 * quirk that violates the locked hard rule (missing `fixture`, unknown
 * `effect`, an `expectedWarnings` code outside the Tier-2 registry). It is a
 * definition-time error (developer mistake), distinct from the Tier-3
 * runtime `X12ParseError` thrown on corrupt input.
 */

/**
 * Thrown by `defineX12Profile()` and profile-validation code when a profile
 * definition is structurally invalid. Carries the offending profile name
 * (when known) so consumers can pinpoint which definition failed.
 *
 * @example
 * ```ts
 * import { defineX12Profile, X12ProfileError } from "@cosyte/x12";
 * try {
 *   defineX12Profile({ name: "" });
 * } catch (err) {
 *   if (err instanceof X12ProfileError) {
 *     console.error(err.message, err.profileName);
 *   }
 * }
 * ```
 */
export class X12ProfileError extends Error {
  /**
   * The stable code every `X12ProfileError` carries, so a consumer can branch
   * on `err.code` as it does for every other error this package throws.
   */
  public readonly code = "X12_PROFILE_INVALID" as const;

  public readonly profileName: string | undefined;

  /**
   * Construct a new `X12ProfileError`. `profileName` is optional so the
   * name validator can throw before a usable name is available.
   *
   * @internal
   */
  public constructor(message: string, profileName?: string) {
    super(message);
    this.name = "X12ProfileError";
    this.profileName = profileName;
  }
}
