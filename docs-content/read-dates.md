---
id: read-dates
title: Read a date off any typed reader
sidebar_label: Read dates
description: "Read a D8 or RD8 date from any typed reader into the shared DateParts shape, and convert it with @cosyte/dates."
---

# Read a date off any typed reader

You have a service date, a statement period, or an eligibility date on a parsed
model, and you need it as calendar fields, an ISO string, or an instant. Every reader surfaces
its dates verbatim, as the qualifier the sender used plus the bytes it carried, so that nothing is
normalized behind your back.

`toObject` reads one into `DateParts`, the one shape every `@cosyte/*` package shares, so an
application holding both an X12 date and an HL7 timestamp reads them the same way. Converting the
parts is the job of [`@cosyte/dates`](https://www.npmjs.com/package/@cosyte/dates): this package
keeps no conversion of its own.

```ts runnable
import { toObject } from "@cosyte/x12";

// The shape every X12*Date carrier has: claim.dates[0], eligibility.dates[0], and so on.
const day = { formatQualifier: "D8", value: "20260601" };

toObject(day); // => { year: 2026, month: 6, day: 1 }

// A range reads to nothing: an interval is not a point in time.
const span = { formatQualifier: "RD8", value: "20260601-20260605" };
toObject(span); // => undefined

// Split it yourself and read whichever end you meant.
const [from, through] = span.value.split("-");
toObject({ formatQualifier: "D8", value: from ?? "" }); // => { year: 2026, month: 6, day: 1 }
toObject({ formatQualifier: "D8", value: through ?? "" }); // => { year: 2026, month: 6, day: 5 }

// Anything this library does not decode answers undefined, and never throws.
toObject({ formatQualifier: "D8", value: "20260230" }); // => undefined
toObject({ formatQualifier: "D8", value: "00500101" }); // => undefined
toObject({ formatQualifier: "D6", value: "202606" }); // => undefined
toObject(undefined); // => undefined
```

Then convert the parts with `@cosyte/dates`:

```ts no-run it imports @cosyte/dates, a separate package this one does not depend on
import { toISO, toInstant } from "@cosyte/dates";

const parts = { year: 2026, month: 6, day: 1 }; // what toObject(day) returned
toISO(parts); // "2026-06-01"

// A calendar day is not an instant: state the time and the offset you know.
toInstant({ ...parts, hour: 0, minute: 0, offsetMinutes: -300 }).toString(); // "2026-06-01T05:00:00Z"
```

**The decoded format qualifier set is `D8` and `RD8`, and nothing else.** Those are the two DTP-02
values this library already parses and builds: `D8` is a single `CCYYMMDD` day, `RD8` is a
`CCYYMMDD-CCYYMMDD` range. A qualifier outside that pair, an absent one, a value whose digits do not
match the shape its qualifier declares, a day that is not on the calendar, and a year below 1000
(`DateParts` holds 1000 to 9999) all read to `undefined`. Two carriers, `X12PremiumDate` and
`X12EnrollmentDate`, do not surface a format qualifier at all, so they read to `undefined` too: the
format is not knowable from what the model holds, and guessing it would turn an eligibility span
into a single date.

**No zone is ever guessed.** No X12 date element this library decodes carries a UTC offset, so the
parts never hold `offsetMinutes`, and an instant needs the offset you know. The host machine's
timezone is never read and UTC is never assumed. The same midnight is two different instants either
side of a border, and a date of birth read in the wrong zone is a day out.

**`toObject` returns only the components the value stated.** `month` is spec-native 1 to 12 rather
than the JavaScript `Date` 0 to 11, the names are singular, and there is no `precision`, `raw` or
`valid` key, so `Object.keys()` of the result tells you the precision.

`toISO` and `toDate` from this package are deprecated and are removed in the next minor release.
`toISO` and `toInstant` from `@cosyte/dates` do the same jobs over the parts.

The date-aware code-list queries, `checkCarcValidity` and `checkRarcValidity`, keep their own
contract and still throw an `X12CodeListError` on a document date they refuse. That divergence is
deliberate: they answer a caller who asked a validity question and could not state the day, while
`toObject` reads a document that was already parsed leniently, where a warning has already been
raised.

## Related

- Reference: [`toObject`](./api/src.md#toobject), [`DateParts`](./api/src.md#dateparts),
  [`checkCarcValidity`](./api/src.md#checkcarcvalidity).
