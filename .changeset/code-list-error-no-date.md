---
"@cosyte/x12": patch
---

`X12CodeListError`, thrown by `checkCarcValidity` and `checkRarcValidity` for a document date that is not a calendar day, no longer carries the date: its `message` names the type of what was passed, and `rejectedValue` now holds that type (`"string"`, `"number"`, `"null"` and so on) in place of a bounded copy of the value.

The error code `X12_CODE_LIST_INVALID_DOCUMENT_DATE` is unchanged, and `rejectedValue` keeps its name and its `string` type. What a caller must change: code that read the refused date from `rejectedValue` or from `message` reads it from its own argument instead.
