---
"@cosyte/x12": patch
---

A `build*` refusal no longer names a value from the spec: an over-long control number, an unknown INS-03 or HD-01 maintenance type, a review HL-03 level code, a TA1-05 note code, an 837 service-line variant, an ST-02 on the acknowledgment path and the AK9 counts are now named by their element and structural locator only.

Until now those 26 refusal sites rendered up to 63 characters of the value through `renderCallerValue`, and on the acknowledgment path that value is copied from a document the caller received. The array guard also stops naming a forged object's `length` and class tag, and reports `an array-like object` or `a non-array object`. Error classes and codes are unchanged. `renderCallerValue`, `BUILD_REFUSAL_VALUE_MAX_LENGTH` and `BUILD_REFUSAL_VALUE_MAX_RENDERED` stay exported and now bound the `defineX12Profile()` refusals only.
