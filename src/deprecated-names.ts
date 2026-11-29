/**
 * The builder input types under the names they had before they were renamed
 * to end in `Input`. Each is the same type under its former name, kept for
 * one minor release so code that names it keeps compiling, and then removed.
 * They are types only and add nothing at run time.
 */

import type {
  FunctionalGroupInput,
  InterchangeInput,
  SegmentInput,
  TransactionSetInput,
} from "./builder/types.js";
import type { X12ProfileInput } from "./profiles/types.js";
import type {
  Build997ElementErrorInput,
  Build997FunctionalGroupInput,
  Build997Input,
  Build997SegmentErrorInput,
  Build997TransactionResponseInput,
  Build999ElementErrorInput,
  Build999EnvelopeInput,
  Build999FunctionalGroupInput,
  Build999Input,
  Build999SegmentErrorInput,
  Build999TransactionResponseInput,
  BuildTA1Input,
} from "./transactions/ack/types.js";
import type {
  Build275AttachmentInput,
  Build275BeginningInput,
  Build275EntityInput,
  Build275EnvelopeInput,
  Build275Input,
  Build275LineInput,
  Build275ReferenceInput,
  Build275StatusCodeInput,
  Build275StatusInput,
  Build275TraceInput,
} from "./transactions/attachments/build-275-types.js";
import type {
  Build277RfaiAmountInput,
  Build277RfaiDateInput,
  Build277RfaiEntityInput,
  Build277RfaiEnvelopeInput,
  Build277RfaiHeaderInput,
  Build277RfaiInput,
  Build277RfaiLevelInput,
  Build277RfaiQuantityInput,
  Build277RfaiReferenceInput,
  Build277RfaiRequestInput,
  Build277RfaiServiceInput,
  Build277RfaiServiceLineInput,
  Build277RfaiStatusCodeInput,
  Build277RfaiStatusInput,
  Build277RfaiTraceInput,
} from "./transactions/attachments/build-277-rfai-types.js";
import type {
  Build278DateInput,
  Build278DecisionInput,
  Build278DependentInput,
  Build278DiagnosisInput,
  Build278EntityInput,
  Build278EnvelopeInput,
  Build278HeaderInput,
  Build278Input,
  Build278MemberInput,
  Build278ReferenceInput,
  Build278ReviewInput,
  Build278SubscriberInput,
  Build278TraceInput,
} from "./transactions/auth/build-278-types.js";
import type {
  Build837AddressInput,
  Build837AdjudicationInput,
  Build837AdjustmentInput,
  Build837AmountInput,
  Build837BillingProviderInput,
  Build837ClaimInput,
  Build837ContactInput,
  Build837DateInput,
  Build837DrugInput,
  Build837EntityInput,
  Build837EnvelopeInput,
  Build837HiCodeInput,
  Build837Input,
  Build837NoteInput,
  Build837OtherSubscriberInput,
  Build837PatientInput,
  Build837ReferenceInput,
  Build837ServiceLineBaseInput,
  Build837ServiceLineDentalInput,
  Build837ServiceLineInput,
  Build837ServiceLineInstitutionalInput,
  Build837ServiceLineProfessionalInput,
  Build837SubscriberInfoInput,
  Build837SubscriberInput,
  Build837ToothInput,
} from "./transactions/claim/build-837-types.js";
import type {
  Build270AddressInput,
  Build270DateInput,
  Build270DependentInput,
  Build270EnvelopeInput,
  Build270HeaderInput,
  Build270InformationReceiverInput,
  Build270InformationSourceInput,
  Build270Input,
  Build270InquiryInput,
  Build270NameInput,
  Build270ProcedureInput,
  Build270ReferenceInput,
  Build270ServiceTypeInput,
  Build270SubscriberInput,
  Build270TraceInput,
} from "./transactions/eligibility/build-270-types.js";
import type {
  Build271AddressInput,
  Build271BenefitInput,
  Build271DateInput,
  Build271DependentInput,
  Build271EntityInput,
  Build271EnvelopeInput,
  Build271HeaderInput,
  Build271InformationReceiverInput,
  Build271InformationSourceInput,
  Build271Input,
  Build271MemberInput,
  Build271ProcedureInput,
  Build271ReferenceInput,
  Build271ServiceTypeInput,
  Build271SubscriberInput,
  Build271TraceInput,
} from "./transactions/eligibility/build-271-types.js";
import type {
  Build834AddressInput,
  Build834AmountInput,
  Build834CoordinationOfBenefitsInput,
  Build834CoverageInput,
  Build834DateInput,
  Build834EnvelopeInput,
  Build834HeaderInput,
  Build834Input,
  Build834MemberInput,
  Build834MemberNameInput,
  Build834PartyInput,
  Build834ReferenceInput,
} from "./transactions/enrollment/build-834-types.js";
import type {
  Build820AddressInput,
  Build820AdjustmentInput,
  Build820DateInput,
  Build820EntityInput,
  Build820EnvelopeInput,
  Build820Input,
  Build820OpenItemInput,
  Build820PartyInput,
  Build820PaymentInput,
  Build820PersonInput,
  Build820ReferenceInput,
  Build820RemittanceInput,
  Build820TraceInput,
} from "./transactions/premium/build-820-types.js";
import type {
  Build835AddressInput,
  Build835AdjustmentInput,
  Build835AmountInput,
  Build835ClaimInput,
  Build835ContactInput,
  Build835EnvelopeInput,
  Build835Input,
  Build835PartyInput,
  Build835PaymentInput,
  Build835PersonInput,
  Build835ProviderAdjustmentInput,
  Build835ProviderInput,
  Build835ReferenceInput,
  Build835RemarkInput,
  Build835ServiceLineInput,
  Build835TraceInput,
} from "./transactions/remit/build-835-types.js";
import type {
  Build276AmountInput,
  Build276ClaimInput,
  Build276DateInput,
  Build276DependentInput,
  Build276EnvelopeInput,
  Build276HeaderInput,
  Build276InformationReceiverInput,
  Build276InformationSourceInput,
  Build276Input,
  Build276NameInput,
  Build276ProcedureInput,
  Build276ProviderInput,
  Build276ReferenceInput,
  Build276ServiceLineInput,
  Build276SubscriberInput,
  Build276TraceInput,
} from "./transactions/status/build-276-types.js";
import type {
  Build277ClaimInput,
  Build277DateInput,
  Build277DependentInput,
  Build277EntityInput,
  Build277EnvelopeInput,
  Build277InformationReceiverInput,
  Build277InformationSourceInput,
  Build277Input,
  Build277MemberInput,
  Build277ProviderInput,
  Build277ReferenceInput,
  Build277ServiceLineInput,
  Build277StatusCodeInput,
  Build277StatusInput,
  Build277SubscriberInput,
  Build277TraceInput,
} from "./transactions/status/build-277-types.js";

/**
 * The former name of {@link Build270AddressInput}.
 *
 * @deprecated Use `Build270AddressInput`. This name is removed in the next minor release.
 */
export type Build270AddressSpec = Build270AddressInput;

/**
 * The former name of {@link Build270DateInput}.
 *
 * @deprecated Use `Build270DateInput`. This name is removed in the next minor release.
 */
export type Build270DateSpec = Build270DateInput;

/**
 * The former name of {@link Build270DependentInput}.
 *
 * @deprecated Use `Build270DependentInput`. This name is removed in the next minor release.
 */
export type Build270DependentSpec = Build270DependentInput;

/**
 * The former name of {@link Build270EnvelopeInput}.
 *
 * @deprecated Use `Build270EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build270EnvelopeSpec = Build270EnvelopeInput;

/**
 * The former name of {@link Build270HeaderInput}.
 *
 * @deprecated Use `Build270HeaderInput`. This name is removed in the next minor release.
 */
export type Build270HeaderSpec = Build270HeaderInput;

/**
 * The former name of {@link Build270InformationReceiverInput}.
 *
 * @deprecated Use `Build270InformationReceiverInput`. This name is removed in the next minor release.
 */
export type Build270InformationReceiverSpec = Build270InformationReceiverInput;

/**
 * The former name of {@link Build270InformationSourceInput}.
 *
 * @deprecated Use `Build270InformationSourceInput`. This name is removed in the next minor release.
 */
export type Build270InformationSourceSpec = Build270InformationSourceInput;

/**
 * The former name of {@link Build270InquiryInput}.
 *
 * @deprecated Use `Build270InquiryInput`. This name is removed in the next minor release.
 */
export type Build270InquirySpec = Build270InquiryInput;

/**
 * The former name of {@link Build270NameInput}.
 *
 * @deprecated Use `Build270NameInput`. This name is removed in the next minor release.
 */
export type Build270NameSpec = Build270NameInput;

/**
 * The former name of {@link Build270ProcedureInput}.
 *
 * @deprecated Use `Build270ProcedureInput`. This name is removed in the next minor release.
 */
export type Build270ProcedureSpec = Build270ProcedureInput;

/**
 * The former name of {@link Build270ReferenceInput}.
 *
 * @deprecated Use `Build270ReferenceInput`. This name is removed in the next minor release.
 */
export type Build270ReferenceSpec = Build270ReferenceInput;

/**
 * The former name of {@link Build270ServiceTypeInput}.
 *
 * @deprecated Use `Build270ServiceTypeInput`. This name is removed in the next minor release.
 */
export type Build270ServiceTypeSpec = Build270ServiceTypeInput;

/**
 * The former name of {@link Build270Input}.
 *
 * @deprecated Use `Build270Input`. This name is removed in the next minor release.
 */
export type Build270Spec = Build270Input;

/**
 * The former name of {@link Build270SubscriberInput}.
 *
 * @deprecated Use `Build270SubscriberInput`. This name is removed in the next minor release.
 */
export type Build270SubscriberSpec = Build270SubscriberInput;

/**
 * The former name of {@link Build270TraceInput}.
 *
 * @deprecated Use `Build270TraceInput`. This name is removed in the next minor release.
 */
export type Build270TraceSpec = Build270TraceInput;

/**
 * The former name of {@link Build271AddressInput}.
 *
 * @deprecated Use `Build271AddressInput`. This name is removed in the next minor release.
 */
export type Build271AddressSpec = Build271AddressInput;

/**
 * The former name of {@link Build271BenefitInput}.
 *
 * @deprecated Use `Build271BenefitInput`. This name is removed in the next minor release.
 */
export type Build271BenefitSpec = Build271BenefitInput;

/**
 * The former name of {@link Build271DateInput}.
 *
 * @deprecated Use `Build271DateInput`. This name is removed in the next minor release.
 */
export type Build271DateSpec = Build271DateInput;

/**
 * The former name of {@link Build271DependentInput}.
 *
 * @deprecated Use `Build271DependentInput`. This name is removed in the next minor release.
 */
export type Build271DependentSpec = Build271DependentInput;

/**
 * The former name of {@link Build271EntityInput}.
 *
 * @deprecated Use `Build271EntityInput`. This name is removed in the next minor release.
 */
export type Build271EntitySpec = Build271EntityInput;

/**
 * The former name of {@link Build271EnvelopeInput}.
 *
 * @deprecated Use `Build271EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build271EnvelopeSpec = Build271EnvelopeInput;

/**
 * The former name of {@link Build271HeaderInput}.
 *
 * @deprecated Use `Build271HeaderInput`. This name is removed in the next minor release.
 */
export type Build271HeaderSpec = Build271HeaderInput;

/**
 * The former name of {@link Build271InformationReceiverInput}.
 *
 * @deprecated Use `Build271InformationReceiverInput`. This name is removed in the next minor release.
 */
export type Build271InformationReceiverSpec = Build271InformationReceiverInput;

/**
 * The former name of {@link Build271InformationSourceInput}.
 *
 * @deprecated Use `Build271InformationSourceInput`. This name is removed in the next minor release.
 */
export type Build271InformationSourceSpec = Build271InformationSourceInput;

/**
 * The former name of {@link Build271MemberInput}.
 *
 * @deprecated Use `Build271MemberInput`. This name is removed in the next minor release.
 */
export type Build271MemberSpec = Build271MemberInput;

/**
 * The former name of {@link Build271ProcedureInput}.
 *
 * @deprecated Use `Build271ProcedureInput`. This name is removed in the next minor release.
 */
export type Build271ProcedureSpec = Build271ProcedureInput;

/**
 * The former name of {@link Build271ReferenceInput}.
 *
 * @deprecated Use `Build271ReferenceInput`. This name is removed in the next minor release.
 */
export type Build271ReferenceSpec = Build271ReferenceInput;

/**
 * The former name of {@link Build271ServiceTypeInput}.
 *
 * @deprecated Use `Build271ServiceTypeInput`. This name is removed in the next minor release.
 */
export type Build271ServiceTypeSpec = Build271ServiceTypeInput;

/**
 * The former name of {@link Build271Input}.
 *
 * @deprecated Use `Build271Input`. This name is removed in the next minor release.
 */
export type Build271Spec = Build271Input;

/**
 * The former name of {@link Build271SubscriberInput}.
 *
 * @deprecated Use `Build271SubscriberInput`. This name is removed in the next minor release.
 */
export type Build271SubscriberSpec = Build271SubscriberInput;

/**
 * The former name of {@link Build271TraceInput}.
 *
 * @deprecated Use `Build271TraceInput`. This name is removed in the next minor release.
 */
export type Build271TraceSpec = Build271TraceInput;

/**
 * The former name of {@link Build275AttachmentInput}.
 *
 * @deprecated Use `Build275AttachmentInput`. This name is removed in the next minor release.
 */
export type Build275AttachmentSpec = Build275AttachmentInput;

/**
 * The former name of {@link Build275BeginningInput}.
 *
 * @deprecated Use `Build275BeginningInput`. This name is removed in the next minor release.
 */
export type Build275BeginningSpec = Build275BeginningInput;

/**
 * The former name of {@link Build275EntityInput}.
 *
 * @deprecated Use `Build275EntityInput`. This name is removed in the next minor release.
 */
export type Build275EntitySpec = Build275EntityInput;

/**
 * The former name of {@link Build275EnvelopeInput}.
 *
 * @deprecated Use `Build275EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build275EnvelopeSpec = Build275EnvelopeInput;

/**
 * The former name of {@link Build275LineInput}.
 *
 * @deprecated Use `Build275LineInput`. This name is removed in the next minor release.
 */
export type Build275LineSpec = Build275LineInput;

/**
 * The former name of {@link Build275ReferenceInput}.
 *
 * @deprecated Use `Build275ReferenceInput`. This name is removed in the next minor release.
 */
export type Build275ReferenceSpec = Build275ReferenceInput;

/**
 * The former name of {@link Build275Input}.
 *
 * @deprecated Use `Build275Input`. This name is removed in the next minor release.
 */
export type Build275Spec = Build275Input;

/**
 * The former name of {@link Build275StatusCodeInput}.
 *
 * @deprecated Use `Build275StatusCodeInput`. This name is removed in the next minor release.
 */
export type Build275StatusCodeSpec = Build275StatusCodeInput;

/**
 * The former name of {@link Build275StatusInput}.
 *
 * @deprecated Use `Build275StatusInput`. This name is removed in the next minor release.
 */
export type Build275StatusSpec = Build275StatusInput;

/**
 * The former name of {@link Build275TraceInput}.
 *
 * @deprecated Use `Build275TraceInput`. This name is removed in the next minor release.
 */
export type Build275TraceSpec = Build275TraceInput;

/**
 * The former name of {@link Build276AmountInput}.
 *
 * @deprecated Use `Build276AmountInput`. This name is removed in the next minor release.
 */
export type Build276AmountSpec = Build276AmountInput;

/**
 * The former name of {@link Build276ClaimInput}.
 *
 * @deprecated Use `Build276ClaimInput`. This name is removed in the next minor release.
 */
export type Build276ClaimSpec = Build276ClaimInput;

/**
 * The former name of {@link Build276DateInput}.
 *
 * @deprecated Use `Build276DateInput`. This name is removed in the next minor release.
 */
export type Build276DateSpec = Build276DateInput;

/**
 * The former name of {@link Build276DependentInput}.
 *
 * @deprecated Use `Build276DependentInput`. This name is removed in the next minor release.
 */
export type Build276DependentSpec = Build276DependentInput;

/**
 * The former name of {@link Build276EnvelopeInput}.
 *
 * @deprecated Use `Build276EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build276EnvelopeSpec = Build276EnvelopeInput;

/**
 * The former name of {@link Build276HeaderInput}.
 *
 * @deprecated Use `Build276HeaderInput`. This name is removed in the next minor release.
 */
export type Build276HeaderSpec = Build276HeaderInput;

/**
 * The former name of {@link Build276InformationReceiverInput}.
 *
 * @deprecated Use `Build276InformationReceiverInput`. This name is removed in the next minor release.
 */
export type Build276InformationReceiverSpec = Build276InformationReceiverInput;

/**
 * The former name of {@link Build276InformationSourceInput}.
 *
 * @deprecated Use `Build276InformationSourceInput`. This name is removed in the next minor release.
 */
export type Build276InformationSourceSpec = Build276InformationSourceInput;

/**
 * The former name of {@link Build276NameInput}.
 *
 * @deprecated Use `Build276NameInput`. This name is removed in the next minor release.
 */
export type Build276NameSpec = Build276NameInput;

/**
 * The former name of {@link Build276ProcedureInput}.
 *
 * @deprecated Use `Build276ProcedureInput`. This name is removed in the next minor release.
 */
export type Build276ProcedureSpec = Build276ProcedureInput;

/**
 * The former name of {@link Build276ProviderInput}.
 *
 * @deprecated Use `Build276ProviderInput`. This name is removed in the next minor release.
 */
export type Build276ProviderSpec = Build276ProviderInput;

/**
 * The former name of {@link Build276ReferenceInput}.
 *
 * @deprecated Use `Build276ReferenceInput`. This name is removed in the next minor release.
 */
export type Build276ReferenceSpec = Build276ReferenceInput;

/**
 * The former name of {@link Build276ServiceLineInput}.
 *
 * @deprecated Use `Build276ServiceLineInput`. This name is removed in the next minor release.
 */
export type Build276ServiceLineSpec = Build276ServiceLineInput;

/**
 * The former name of {@link Build276Input}.
 *
 * @deprecated Use `Build276Input`. This name is removed in the next minor release.
 */
export type Build276Spec = Build276Input;

/**
 * The former name of {@link Build276SubscriberInput}.
 *
 * @deprecated Use `Build276SubscriberInput`. This name is removed in the next minor release.
 */
export type Build276SubscriberSpec = Build276SubscriberInput;

/**
 * The former name of {@link Build276TraceInput}.
 *
 * @deprecated Use `Build276TraceInput`. This name is removed in the next minor release.
 */
export type Build276TraceSpec = Build276TraceInput;

/**
 * The former name of {@link Build277ClaimInput}.
 *
 * @deprecated Use `Build277ClaimInput`. This name is removed in the next minor release.
 */
export type Build277ClaimSpec = Build277ClaimInput;

/**
 * The former name of {@link Build277DateInput}.
 *
 * @deprecated Use `Build277DateInput`. This name is removed in the next minor release.
 */
export type Build277DateSpec = Build277DateInput;

/**
 * The former name of {@link Build277DependentInput}.
 *
 * @deprecated Use `Build277DependentInput`. This name is removed in the next minor release.
 */
export type Build277DependentSpec = Build277DependentInput;

/**
 * The former name of {@link Build277EntityInput}.
 *
 * @deprecated Use `Build277EntityInput`. This name is removed in the next minor release.
 */
export type Build277EntitySpec = Build277EntityInput;

/**
 * The former name of {@link Build277EnvelopeInput}.
 *
 * @deprecated Use `Build277EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build277EnvelopeSpec = Build277EnvelopeInput;

/**
 * The former name of {@link Build277InformationReceiverInput}.
 *
 * @deprecated Use `Build277InformationReceiverInput`. This name is removed in the next minor release.
 */
export type Build277InformationReceiverSpec = Build277InformationReceiverInput;

/**
 * The former name of {@link Build277InformationSourceInput}.
 *
 * @deprecated Use `Build277InformationSourceInput`. This name is removed in the next minor release.
 */
export type Build277InformationSourceSpec = Build277InformationSourceInput;

/**
 * The former name of {@link Build277MemberInput}.
 *
 * @deprecated Use `Build277MemberInput`. This name is removed in the next minor release.
 */
export type Build277MemberSpec = Build277MemberInput;

/**
 * The former name of {@link Build277ProviderInput}.
 *
 * @deprecated Use `Build277ProviderInput`. This name is removed in the next minor release.
 */
export type Build277ProviderSpec = Build277ProviderInput;

/**
 * The former name of {@link Build277ReferenceInput}.
 *
 * @deprecated Use `Build277ReferenceInput`. This name is removed in the next minor release.
 */
export type Build277ReferenceSpec = Build277ReferenceInput;

/**
 * The former name of {@link Build277RfaiAmountInput}.
 *
 * @deprecated Use `Build277RfaiAmountInput`. This name is removed in the next minor release.
 */
export type Build277RfaiAmountSpec = Build277RfaiAmountInput;

/**
 * The former name of {@link Build277RfaiDateInput}.
 *
 * @deprecated Use `Build277RfaiDateInput`. This name is removed in the next minor release.
 */
export type Build277RfaiDateSpec = Build277RfaiDateInput;

/**
 * The former name of {@link Build277RfaiEntityInput}.
 *
 * @deprecated Use `Build277RfaiEntityInput`. This name is removed in the next minor release.
 */
export type Build277RfaiEntitySpec = Build277RfaiEntityInput;

/**
 * The former name of {@link Build277RfaiEnvelopeInput}.
 *
 * @deprecated Use `Build277RfaiEnvelopeInput`. This name is removed in the next minor release.
 */
export type Build277RfaiEnvelopeSpec = Build277RfaiEnvelopeInput;

/**
 * The former name of {@link Build277RfaiHeaderInput}.
 *
 * @deprecated Use `Build277RfaiHeaderInput`. This name is removed in the next minor release.
 */
export type Build277RfaiHeaderSpec = Build277RfaiHeaderInput;

/**
 * The former name of {@link Build277RfaiLevelInput}.
 *
 * @deprecated Use `Build277RfaiLevelInput`. This name is removed in the next minor release.
 */
export type Build277RfaiLevelSpec = Build277RfaiLevelInput;

/**
 * The former name of {@link Build277RfaiQuantityInput}.
 *
 * @deprecated Use `Build277RfaiQuantityInput`. This name is removed in the next minor release.
 */
export type Build277RfaiQuantitySpec = Build277RfaiQuantityInput;

/**
 * The former name of {@link Build277RfaiReferenceInput}.
 *
 * @deprecated Use `Build277RfaiReferenceInput`. This name is removed in the next minor release.
 */
export type Build277RfaiReferenceSpec = Build277RfaiReferenceInput;

/**
 * The former name of {@link Build277RfaiRequestInput}.
 *
 * @deprecated Use `Build277RfaiRequestInput`. This name is removed in the next minor release.
 */
export type Build277RfaiRequestSpec = Build277RfaiRequestInput;

/**
 * The former name of {@link Build277RfaiServiceLineInput}.
 *
 * @deprecated Use `Build277RfaiServiceLineInput`. This name is removed in the next minor release.
 */
export type Build277RfaiServiceLineSpec = Build277RfaiServiceLineInput;

/**
 * The former name of {@link Build277RfaiServiceInput}.
 *
 * @deprecated Use `Build277RfaiServiceInput`. This name is removed in the next minor release.
 */
export type Build277RfaiServiceSpec = Build277RfaiServiceInput;

/**
 * The former name of {@link Build277RfaiInput}.
 *
 * @deprecated Use `Build277RfaiInput`. This name is removed in the next minor release.
 */
export type Build277RfaiSpec = Build277RfaiInput;

/**
 * The former name of {@link Build277RfaiStatusCodeInput}.
 *
 * @deprecated Use `Build277RfaiStatusCodeInput`. This name is removed in the next minor release.
 */
export type Build277RfaiStatusCodeSpec = Build277RfaiStatusCodeInput;

/**
 * The former name of {@link Build277RfaiStatusInput}.
 *
 * @deprecated Use `Build277RfaiStatusInput`. This name is removed in the next minor release.
 */
export type Build277RfaiStatusSpec = Build277RfaiStatusInput;

/**
 * The former name of {@link Build277RfaiTraceInput}.
 *
 * @deprecated Use `Build277RfaiTraceInput`. This name is removed in the next minor release.
 */
export type Build277RfaiTraceSpec = Build277RfaiTraceInput;

/**
 * The former name of {@link Build277ServiceLineInput}.
 *
 * @deprecated Use `Build277ServiceLineInput`. This name is removed in the next minor release.
 */
export type Build277ServiceLineSpec = Build277ServiceLineInput;

/**
 * The former name of {@link Build277Input}.
 *
 * @deprecated Use `Build277Input`. This name is removed in the next minor release.
 */
export type Build277Spec = Build277Input;

/**
 * The former name of {@link Build277StatusCodeInput}.
 *
 * @deprecated Use `Build277StatusCodeInput`. This name is removed in the next minor release.
 */
export type Build277StatusCodeSpec = Build277StatusCodeInput;

/**
 * The former name of {@link Build277StatusInput}.
 *
 * @deprecated Use `Build277StatusInput`. This name is removed in the next minor release.
 */
export type Build277StatusSpec = Build277StatusInput;

/**
 * The former name of {@link Build277SubscriberInput}.
 *
 * @deprecated Use `Build277SubscriberInput`. This name is removed in the next minor release.
 */
export type Build277SubscriberSpec = Build277SubscriberInput;

/**
 * The former name of {@link Build277TraceInput}.
 *
 * @deprecated Use `Build277TraceInput`. This name is removed in the next minor release.
 */
export type Build277TraceSpec = Build277TraceInput;

/**
 * The former name of {@link Build278DateInput}.
 *
 * @deprecated Use `Build278DateInput`. This name is removed in the next minor release.
 */
export type Build278DateSpec = Build278DateInput;

/**
 * The former name of {@link Build278DecisionInput}.
 *
 * @deprecated Use `Build278DecisionInput`. This name is removed in the next minor release.
 */
export type Build278DecisionSpec = Build278DecisionInput;

/**
 * The former name of {@link Build278DependentInput}.
 *
 * @deprecated Use `Build278DependentInput`. This name is removed in the next minor release.
 */
export type Build278DependentSpec = Build278DependentInput;

/**
 * The former name of {@link Build278DiagnosisInput}.
 *
 * @deprecated Use `Build278DiagnosisInput`. This name is removed in the next minor release.
 */
export type Build278DiagnosisSpec = Build278DiagnosisInput;

/**
 * The former name of {@link Build278EntityInput}.
 *
 * @deprecated Use `Build278EntityInput`. This name is removed in the next minor release.
 */
export type Build278EntitySpec = Build278EntityInput;

/**
 * The former name of {@link Build278EnvelopeInput}.
 *
 * @deprecated Use `Build278EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build278EnvelopeSpec = Build278EnvelopeInput;

/**
 * The former name of {@link Build278HeaderInput}.
 *
 * @deprecated Use `Build278HeaderInput`. This name is removed in the next minor release.
 */
export type Build278HeaderSpec = Build278HeaderInput;

/**
 * The former name of {@link Build278MemberInput}.
 *
 * @deprecated Use `Build278MemberInput`. This name is removed in the next minor release.
 */
export type Build278MemberSpec = Build278MemberInput;

/**
 * The former name of {@link Build278ReferenceInput}.
 *
 * @deprecated Use `Build278ReferenceInput`. This name is removed in the next minor release.
 */
export type Build278ReferenceSpec = Build278ReferenceInput;

/**
 * The former name of {@link Build278ReviewInput}.
 *
 * @deprecated Use `Build278ReviewInput`. This name is removed in the next minor release.
 */
export type Build278ReviewSpec = Build278ReviewInput;

/**
 * The former name of {@link Build278Input}.
 *
 * @deprecated Use `Build278Input`. This name is removed in the next minor release.
 */
export type Build278Spec = Build278Input;

/**
 * The former name of {@link Build278SubscriberInput}.
 *
 * @deprecated Use `Build278SubscriberInput`. This name is removed in the next minor release.
 */
export type Build278SubscriberSpec = Build278SubscriberInput;

/**
 * The former name of {@link Build278TraceInput}.
 *
 * @deprecated Use `Build278TraceInput`. This name is removed in the next minor release.
 */
export type Build278TraceSpec = Build278TraceInput;

/**
 * The former name of {@link Build820AddressInput}.
 *
 * @deprecated Use `Build820AddressInput`. This name is removed in the next minor release.
 */
export type Build820AddressSpec = Build820AddressInput;

/**
 * The former name of {@link Build820AdjustmentInput}.
 *
 * @deprecated Use `Build820AdjustmentInput`. This name is removed in the next minor release.
 */
export type Build820AdjustmentSpec = Build820AdjustmentInput;

/**
 * The former name of {@link Build820DateInput}.
 *
 * @deprecated Use `Build820DateInput`. This name is removed in the next minor release.
 */
export type Build820DateSpec = Build820DateInput;

/**
 * The former name of {@link Build820EntityInput}.
 *
 * @deprecated Use `Build820EntityInput`. This name is removed in the next minor release.
 */
export type Build820EntitySpec = Build820EntityInput;

/**
 * The former name of {@link Build820EnvelopeInput}.
 *
 * @deprecated Use `Build820EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build820EnvelopeSpec = Build820EnvelopeInput;

/**
 * The former name of {@link Build820OpenItemInput}.
 *
 * @deprecated Use `Build820OpenItemInput`. This name is removed in the next minor release.
 */
export type Build820OpenItemSpec = Build820OpenItemInput;

/**
 * The former name of {@link Build820PartyInput}.
 *
 * @deprecated Use `Build820PartyInput`. This name is removed in the next minor release.
 */
export type Build820PartySpec = Build820PartyInput;

/**
 * The former name of {@link Build820PaymentInput}.
 *
 * @deprecated Use `Build820PaymentInput`. This name is removed in the next minor release.
 */
export type Build820PaymentSpec = Build820PaymentInput;

/**
 * The former name of {@link Build820PersonInput}.
 *
 * @deprecated Use `Build820PersonInput`. This name is removed in the next minor release.
 */
export type Build820PersonSpec = Build820PersonInput;

/**
 * The former name of {@link Build820ReferenceInput}.
 *
 * @deprecated Use `Build820ReferenceInput`. This name is removed in the next minor release.
 */
export type Build820ReferenceSpec = Build820ReferenceInput;

/**
 * The former name of {@link Build820RemittanceInput}.
 *
 * @deprecated Use `Build820RemittanceInput`. This name is removed in the next minor release.
 */
export type Build820RemittanceSpec = Build820RemittanceInput;

/**
 * The former name of {@link Build820Input}.
 *
 * @deprecated Use `Build820Input`. This name is removed in the next minor release.
 */
export type Build820Spec = Build820Input;

/**
 * The former name of {@link Build820TraceInput}.
 *
 * @deprecated Use `Build820TraceInput`. This name is removed in the next minor release.
 */
export type Build820TraceSpec = Build820TraceInput;

/**
 * The former name of {@link Build834AddressInput}.
 *
 * @deprecated Use `Build834AddressInput`. This name is removed in the next minor release.
 */
export type Build834AddressSpec = Build834AddressInput;

/**
 * The former name of {@link Build834AmountInput}.
 *
 * @deprecated Use `Build834AmountInput`. This name is removed in the next minor release.
 */
export type Build834AmountSpec = Build834AmountInput;

/**
 * The former name of {@link Build834CoordinationOfBenefitsInput}.
 *
 * @deprecated Use `Build834CoordinationOfBenefitsInput`. This name is removed in the next minor release.
 */
export type Build834CoordinationOfBenefitsSpec = Build834CoordinationOfBenefitsInput;

/**
 * The former name of {@link Build834CoverageInput}.
 *
 * @deprecated Use `Build834CoverageInput`. This name is removed in the next minor release.
 */
export type Build834CoverageSpec = Build834CoverageInput;

/**
 * The former name of {@link Build834DateInput}.
 *
 * @deprecated Use `Build834DateInput`. This name is removed in the next minor release.
 */
export type Build834DateSpec = Build834DateInput;

/**
 * The former name of {@link Build834EnvelopeInput}.
 *
 * @deprecated Use `Build834EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build834EnvelopeSpec = Build834EnvelopeInput;

/**
 * The former name of {@link Build834HeaderInput}.
 *
 * @deprecated Use `Build834HeaderInput`. This name is removed in the next minor release.
 */
export type Build834HeaderSpec = Build834HeaderInput;

/**
 * The former name of {@link Build834MemberNameInput}.
 *
 * @deprecated Use `Build834MemberNameInput`. This name is removed in the next minor release.
 */
export type Build834MemberNameSpec = Build834MemberNameInput;

/**
 * The former name of {@link Build834MemberInput}.
 *
 * @deprecated Use `Build834MemberInput`. This name is removed in the next minor release.
 */
export type Build834MemberSpec = Build834MemberInput;

/**
 * The former name of {@link Build834PartyInput}.
 *
 * @deprecated Use `Build834PartyInput`. This name is removed in the next minor release.
 */
export type Build834PartySpec = Build834PartyInput;

/**
 * The former name of {@link Build834ReferenceInput}.
 *
 * @deprecated Use `Build834ReferenceInput`. This name is removed in the next minor release.
 */
export type Build834ReferenceSpec = Build834ReferenceInput;

/**
 * The former name of {@link Build834Input}.
 *
 * @deprecated Use `Build834Input`. This name is removed in the next minor release.
 */
export type Build834Spec = Build834Input;

/**
 * The former name of {@link Build835AddressInput}.
 *
 * @deprecated Use `Build835AddressInput`. This name is removed in the next minor release.
 */
export type Build835AddressSpec = Build835AddressInput;

/**
 * The former name of {@link Build835AdjustmentInput}.
 *
 * @deprecated Use `Build835AdjustmentInput`. This name is removed in the next minor release.
 */
export type Build835AdjustmentSpec = Build835AdjustmentInput;

/**
 * The former name of {@link Build835AmountInput}.
 *
 * @deprecated Use `Build835AmountInput`. This name is removed in the next minor release.
 */
export type Build835AmountSpec = Build835AmountInput;

/**
 * The former name of {@link Build835ClaimInput}.
 *
 * @deprecated Use `Build835ClaimInput`. This name is removed in the next minor release.
 */
export type Build835ClaimSpec = Build835ClaimInput;

/**
 * The former name of {@link Build835ContactInput}.
 *
 * @deprecated Use `Build835ContactInput`. This name is removed in the next minor release.
 */
export type Build835ContactSpec = Build835ContactInput;

/**
 * The former name of {@link Build835EnvelopeInput}.
 *
 * @deprecated Use `Build835EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build835EnvelopeSpec = Build835EnvelopeInput;

/**
 * The former name of {@link Build835PartyInput}.
 *
 * @deprecated Use `Build835PartyInput`. This name is removed in the next minor release.
 */
export type Build835PartySpec = Build835PartyInput;

/**
 * The former name of {@link Build835PaymentInput}.
 *
 * @deprecated Use `Build835PaymentInput`. This name is removed in the next minor release.
 */
export type Build835PaymentSpec = Build835PaymentInput;

/**
 * The former name of {@link Build835PersonInput}.
 *
 * @deprecated Use `Build835PersonInput`. This name is removed in the next minor release.
 */
export type Build835PersonSpec = Build835PersonInput;

/**
 * The former name of {@link Build835ProviderAdjustmentInput}.
 *
 * @deprecated Use `Build835ProviderAdjustmentInput`. This name is removed in the next minor release.
 */
export type Build835ProviderAdjustmentSpec = Build835ProviderAdjustmentInput;

/**
 * The former name of {@link Build835ProviderInput}.
 *
 * @deprecated Use `Build835ProviderInput`. This name is removed in the next minor release.
 */
export type Build835ProviderSpec = Build835ProviderInput;

/**
 * The former name of {@link Build835ReferenceInput}.
 *
 * @deprecated Use `Build835ReferenceInput`. This name is removed in the next minor release.
 */
export type Build835ReferenceSpec = Build835ReferenceInput;

/**
 * The former name of {@link Build835RemarkInput}.
 *
 * @deprecated Use `Build835RemarkInput`. This name is removed in the next minor release.
 */
export type Build835RemarkSpec = Build835RemarkInput;

/**
 * The former name of {@link Build835ServiceLineInput}.
 *
 * @deprecated Use `Build835ServiceLineInput`. This name is removed in the next minor release.
 */
export type Build835ServiceLineSpec = Build835ServiceLineInput;

/**
 * The former name of {@link Build835Input}.
 *
 * @deprecated Use `Build835Input`. This name is removed in the next minor release.
 */
export type Build835Spec = Build835Input;

/**
 * The former name of {@link Build835TraceInput}.
 *
 * @deprecated Use `Build835TraceInput`. This name is removed in the next minor release.
 */
export type Build835TraceSpec = Build835TraceInput;

/**
 * The former name of {@link Build837AddressInput}.
 *
 * @deprecated Use `Build837AddressInput`. This name is removed in the next minor release.
 */
export type Build837AddressSpec = Build837AddressInput;

/**
 * The former name of {@link Build837AdjudicationInput}.
 *
 * @deprecated Use `Build837AdjudicationInput`. This name is removed in the next minor release.
 */
export type Build837AdjudicationSpec = Build837AdjudicationInput;

/**
 * The former name of {@link Build837AdjustmentInput}.
 *
 * @deprecated Use `Build837AdjustmentInput`. This name is removed in the next minor release.
 */
export type Build837AdjustmentSpec = Build837AdjustmentInput;

/**
 * The former name of {@link Build837AmountInput}.
 *
 * @deprecated Use `Build837AmountInput`. This name is removed in the next minor release.
 */
export type Build837AmountSpec = Build837AmountInput;

/**
 * The former name of {@link Build837BillingProviderInput}.
 *
 * @deprecated Use `Build837BillingProviderInput`. This name is removed in the next minor release.
 */
export type Build837BillingProviderSpec = Build837BillingProviderInput;

/**
 * The former name of {@link Build837ClaimInput}.
 *
 * @deprecated Use `Build837ClaimInput`. This name is removed in the next minor release.
 */
export type Build837ClaimSpec = Build837ClaimInput;

/**
 * The former name of {@link Build837ContactInput}.
 *
 * @deprecated Use `Build837ContactInput`. This name is removed in the next minor release.
 */
export type Build837ContactSpec = Build837ContactInput;

/**
 * The former name of {@link Build837DateInput}.
 *
 * @deprecated Use `Build837DateInput`. This name is removed in the next minor release.
 */
export type Build837DateSpec = Build837DateInput;

/**
 * The former name of {@link Build837DrugInput}.
 *
 * @deprecated Use `Build837DrugInput`. This name is removed in the next minor release.
 */
export type Build837DrugSpec = Build837DrugInput;

/**
 * The former name of {@link Build837EntityInput}.
 *
 * @deprecated Use `Build837EntityInput`. This name is removed in the next minor release.
 */
export type Build837EntitySpec = Build837EntityInput;

/**
 * The former name of {@link Build837EnvelopeInput}.
 *
 * @deprecated Use `Build837EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build837EnvelopeSpec = Build837EnvelopeInput;

/**
 * The former name of {@link Build837HiCodeInput}.
 *
 * @deprecated Use `Build837HiCodeInput`. This name is removed in the next minor release.
 */
export type Build837HiCodeSpec = Build837HiCodeInput;

/**
 * The former name of {@link Build837NoteInput}.
 *
 * @deprecated Use `Build837NoteInput`. This name is removed in the next minor release.
 */
export type Build837NoteSpec = Build837NoteInput;

/**
 * The former name of {@link Build837OtherSubscriberInput}.
 *
 * @deprecated Use `Build837OtherSubscriberInput`. This name is removed in the next minor release.
 */
export type Build837OtherSubscriberSpec = Build837OtherSubscriberInput;

/**
 * The former name of {@link Build837PatientInput}.
 *
 * @deprecated Use `Build837PatientInput`. This name is removed in the next minor release.
 */
export type Build837PatientSpec = Build837PatientInput;

/**
 * The former name of {@link Build837ReferenceInput}.
 *
 * @deprecated Use `Build837ReferenceInput`. This name is removed in the next minor release.
 */
export type Build837ReferenceSpec = Build837ReferenceInput;

/**
 * The former name of {@link Build837ServiceLineBaseInput}.
 *
 * @deprecated Use `Build837ServiceLineBaseInput`. This name is removed in the next minor release.
 */
export type Build837ServiceLineBaseSpec = Build837ServiceLineBaseInput;

/**
 * The former name of {@link Build837ServiceLineDentalInput}.
 *
 * @deprecated Use `Build837ServiceLineDentalInput`. This name is removed in the next minor release.
 */
export type Build837ServiceLineDentalSpec = Build837ServiceLineDentalInput;

/**
 * The former name of {@link Build837ServiceLineInstitutionalInput}.
 *
 * @deprecated Use `Build837ServiceLineInstitutionalInput`. This name is removed in the next minor release.
 */
export type Build837ServiceLineInstitutionalSpec = Build837ServiceLineInstitutionalInput;

/**
 * The former name of {@link Build837ServiceLineProfessionalInput}.
 *
 * @deprecated Use `Build837ServiceLineProfessionalInput`. This name is removed in the next minor release.
 */
export type Build837ServiceLineProfessionalSpec = Build837ServiceLineProfessionalInput;

/**
 * The former name of {@link Build837ServiceLineInput}.
 *
 * @deprecated Use `Build837ServiceLineInput`. This name is removed in the next minor release.
 */
export type Build837ServiceLineSpec = Build837ServiceLineInput;

/**
 * The former name of {@link Build837Input}.
 *
 * @deprecated Use `Build837Input`. This name is removed in the next minor release.
 */
export type Build837Spec = Build837Input;

/**
 * The former name of {@link Build837SubscriberInfoInput}.
 *
 * @deprecated Use `Build837SubscriberInfoInput`. This name is removed in the next minor release.
 */
export type Build837SubscriberInfoSpec = Build837SubscriberInfoInput;

/**
 * The former name of {@link Build837SubscriberInput}.
 *
 * @deprecated Use `Build837SubscriberInput`. This name is removed in the next minor release.
 */
export type Build837SubscriberSpec = Build837SubscriberInput;

/**
 * The former name of {@link Build837ToothInput}.
 *
 * @deprecated Use `Build837ToothInput`. This name is removed in the next minor release.
 */
export type Build837ToothSpec = Build837ToothInput;

/**
 * The former name of {@link Build997ElementErrorInput}.
 *
 * @deprecated Use `Build997ElementErrorInput`. This name is removed in the next minor release.
 */
export type Build997ElementErrorSpec = Build997ElementErrorInput;

/**
 * The former name of {@link Build997FunctionalGroupInput}.
 *
 * @deprecated Use `Build997FunctionalGroupInput`. This name is removed in the next minor release.
 */
export type Build997FunctionalGroupSpec = Build997FunctionalGroupInput;

/**
 * The former name of {@link Build997SegmentErrorInput}.
 *
 * @deprecated Use `Build997SegmentErrorInput`. This name is removed in the next minor release.
 */
export type Build997SegmentErrorSpec = Build997SegmentErrorInput;

/**
 * The former name of {@link Build997Input}.
 *
 * @deprecated Use `Build997Input`. This name is removed in the next minor release.
 */
export type Build997Spec = Build997Input;

/**
 * The former name of {@link Build997TransactionResponseInput}.
 *
 * @deprecated Use `Build997TransactionResponseInput`. This name is removed in the next minor release.
 */
export type Build997TransactionResponseSpec = Build997TransactionResponseInput;

/**
 * The former name of {@link Build999ElementErrorInput}.
 *
 * @deprecated Use `Build999ElementErrorInput`. This name is removed in the next minor release.
 */
export type Build999ElementErrorSpec = Build999ElementErrorInput;

/**
 * The former name of {@link Build999EnvelopeInput}.
 *
 * @deprecated Use `Build999EnvelopeInput`. This name is removed in the next minor release.
 */
export type Build999EnvelopeSpec = Build999EnvelopeInput;

/**
 * The former name of {@link Build999FunctionalGroupInput}.
 *
 * @deprecated Use `Build999FunctionalGroupInput`. This name is removed in the next minor release.
 */
export type Build999FunctionalGroupSpec = Build999FunctionalGroupInput;

/**
 * The former name of {@link Build999SegmentErrorInput}.
 *
 * @deprecated Use `Build999SegmentErrorInput`. This name is removed in the next minor release.
 */
export type Build999SegmentErrorSpec = Build999SegmentErrorInput;

/**
 * The former name of {@link Build999Input}.
 *
 * @deprecated Use `Build999Input`. This name is removed in the next minor release.
 */
export type Build999Spec = Build999Input;

/**
 * The former name of {@link Build999TransactionResponseInput}.
 *
 * @deprecated Use `Build999TransactionResponseInput`. This name is removed in the next minor release.
 */
export type Build999TransactionResponseSpec = Build999TransactionResponseInput;

/**
 * The former name of {@link BuildTA1Input}.
 *
 * @deprecated Use `BuildTA1Input`. This name is removed in the next minor release.
 */
export type BuildTA1Spec = BuildTA1Input;

/**
 * The former name of {@link FunctionalGroupInput}.
 *
 * @deprecated Use `FunctionalGroupInput`. This name is removed in the next minor release.
 */
export type FunctionalGroupSpec = FunctionalGroupInput;

/**
 * The former name of {@link InterchangeInput}.
 *
 * @deprecated Use `InterchangeInput`. This name is removed in the next minor release.
 */
export type InterchangeSpec = InterchangeInput;

/**
 * The former name of {@link SegmentInput}.
 *
 * @deprecated Use `SegmentInput`. This name is removed in the next minor release.
 */
export type SegmentSpec = SegmentInput;

/**
 * The former name of {@link TransactionSetInput}.
 *
 * @deprecated Use `TransactionSetInput`. This name is removed in the next minor release.
 */
export type TransactionSetSpec = TransactionSetInput;

/**
 * The former name of {@link X12ProfileInput}.
 *
 * @deprecated Use `X12ProfileInput`. This name is removed in the next minor release.
 */
export type X12ProfileSpec = X12ProfileInput;
