/**
 * Barrel for the 835 Healthcare Claim Payment/Advice (ERA) surface - TR3
 * `005010X221A1`. The public entry point is {@link get835}; types
 * surface the typed result shape; the loop spec is exported so consumers
 * can introspect or extend it. {@link build835} is the emit counterpart -
 * it REFUSES an out-of-balance spec rather than emit a cash-posting hazard.
 *
 * @example
 * ```ts
 * import { parseX12, get835 } from "@cosyte/x12";
 * const ix = parseX12(raw);
 * const tx = ix.groups[0]?.transactions.find((t) => t.st.elements[1] === "835");
 * const remit = tx === undefined ? undefined : get835(ix.delimiters, tx);
 * remit?.payment.totalActualPayment.toString();
 * ```
 */

export { get835 } from "./get-835.js";
export { build835 } from "./build-835.js";
export {
  REMIT_835_BUILD_ERROR_CODES,
  Remit835BuildError,
  type Remit835BuildErrorCode,
} from "./build-errors.js";
export type {
  Build835AddressInput,
  Build835AdjustmentInput,
  Build835AmountInput,
  Build835ClaimInput,
  Build835ContactInput,
  Build835EnvelopeInput,
  Build835PartyInput,
  Build835PaymentInput,
  Build835PersonInput,
  Build835ProviderAdjustmentInput,
  Build835ProviderInput,
  Build835ReferenceInput,
  Build835RemarkInput,
  Build835ServiceLineInput,
  Build835Input,
  Build835TraceInput,
} from "./build-835-types.js";
export {
  REMIT_835_LOOP_1000A,
  REMIT_835_LOOP_1000B,
  REMIT_835_LOOP_2000,
  REMIT_835_LOOP_2100,
  REMIT_835_LOOP_2110,
} from "./loop-spec.js";
export { checkClaimBalance, checkRemitTotalBalance, checkServiceLineBalance } from "./balance.js";
export {
  CORE_BUSINESS_SCENARIOS,
  CORE_CODE_COMBINATION_OUTCOMES,
  CORE_CODE_COMBINATION_UNEVALUATED_REASONS,
  checkCoreCodeCombination,
  type CoreBusinessScenario,
  type CoreCodeCombinationOutcome,
  type CoreCodeCombinationQuery,
  type CoreCodeCombinationResult,
  type CoreCodeCombinationRow,
  type CoreCodeCombinationTable,
  type CoreCodeCombinationUnevaluatedReason,
} from "./core-code-combinations.js";
export {
  CORE_CODE_COMBINATION_ERROR_CODES,
  CoreCodeCombinationTableError,
  type CoreCodeCombinationErrorCode,
  type CoreCodeCombinationTableField,
} from "./core-code-combination-errors.js";
export type {
  X12RemitAdjustment,
  X12RemitAddress,
  X12RemitAmount,
  X12RemitClaim,
  X12RemitContact,
  X12RemitParty,
  X12RemitPaymentHeader,
  X12RemitPerson,
  X12RemitProvider,
  X12RemitProviderAdjustment,
  X12RemitReference,
  X12RemitRemark,
  X12RemitServiceLine,
  X12RemitTrace,
  X12Remittance,
} from "./types.js";
