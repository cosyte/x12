---
"@cosyte/x12": patch
---

The package description and the README tagline no longer say the serializer emits "spec-clean" output: `serializeX12` emits the segments it read verbatim, and the builders refuse what they cannot write exactly.
