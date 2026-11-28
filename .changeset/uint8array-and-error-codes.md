---
"@cosyte/x12": patch
---

`parseX12`, `parse999`, `parse997`, `parse270Inquiries`, and `parse276StatusInquiries` now accept a plain `Uint8Array` as well as a string or a `Buffer`, and read it exactly as they read a `Buffer` of the same bytes; before, a `Uint8Array` that was not a `Buffer` was read as its comma-separated numbers.

`X12ProfileError` and `LoopSpecDefinitionError` now carry a `code` (`"X12_PROFILE_INVALID"` and `"X12_LOOP_SPEC_INVALID"`), so a caller can branch on `err.code` for every error the package throws.

The doc comments now say when `onWarning` is called (once per warning, in order, after the whole input is decoded and before `parseX12` returns, and not in strict mode), which base each `X12Position` field counts from, and that the fatal code set is open to additions.
