# Damntools NPM - Types

[![Quality Gate Status](https://sonar.dev.damntools.fr/api/project_badges/measure?project=fr.damntools.npm.types&metric=alert_status&token=sqb_648fdd5242c7b319fa69e76477ce9e22911b8854)](https://sonar.dev.damntools.fr/dashboard?id=fr.damntools.npm.types)
[![Bugs](https://sonar.dev.damntools.fr/api/project_badges/measure?project=fr.damntools.npm.types&metric=bugs&token=sqb_648fdd5242c7b319fa69e76477ce9e22911b8854)](https://sonar.dev.damntools.fr/dashboard?id=fr.damntools.npm.types)
[![Code Smells](https://sonar.dev.damntools.fr/api/project_badges/measure?project=fr.damntools.npm.types&metric=code_smells&token=sqb_648fdd5242c7b319fa69e76477ce9e22911b8854)](https://sonar.dev.damntools.fr/dashboard?id=fr.damntools.npm.types)
[![Coverage](https://sonar.dev.damntools.fr/api/project_badges/measure?project=fr.damntools.npm.types&metric=coverage&token=sqb_648fdd5242c7b319fa69e76477ce9e22911b8854)](https://sonar.dev.damntools.fr/dashboard?id=fr.damntools.npm.types)
[![Lines of Code](https://sonar.dev.damntools.fr/api/project_badges/measure?project=fr.damntools.npm.types&metric=ncloc&token=sqb_648fdd5242c7b319fa69e76477ce9e22911b8854)](https://sonar.dev.damntools.fr/dashboard?id=fr.damntools.npm.types)
[![Security Rating](https://sonar.dev.damntools.fr/api/project_badges/measure?project=fr.damntools.npm.types&metric=security_rating&token=sqb_648fdd5242c7b319fa69e76477ce9e22911b8854)](https://sonar.dev.damntools.fr/dashboard?id=fr.damntools.npm.types)

* This is a mirrored repository, you can fork but I will not accept PR here.

> Work repository : https://gitlab.dev.damntools.fr/damntools-npm/types

![api.png](.docs%2Fapi.png)

![utils.png](.docs%2Futils.png)

---

## About

`@damntools.fr/types` is a zero-dependency TypeScript library that brings a Java-inspired, strongly-typed utility layer to your projects:

- **Collections** — `ArrayList`, `StaticArrayList` (read-only), `UniqueList` (deduplicated), `BasicQueue`
- **Dictionaries** — `KV` (object-backed), `MapKV` (Map-backed), `StaticKV` (read-only)
- **Optional** — a Java-style `Optional` that never holds `null`
- **Enum** — subclass-based enum emulation with keys, ordinals and lookups
- **Streams** — a `Stream` API over in-memory arrays (`ListStream`)
- **Utilities** — `Collectors`, `Lists`, `Streams`, `Functions`, `ObjectUtils`, `DictUtils`, `TypeUtils`, `Tuples`, `Atomic*` holders, `ReferenceAccessor`
- **Global prototype extensions** — `Array.prototype.toList/toSet/toStream` and a set of `Promise.prototype` helpers (see [Prototype extensions](#prototype-extensions))

The package ships as CommonJS (`dist/index.js`), ESM (`dist/index.mjs`) and bundled type declarations (`dist/index.d.ts`). All interfaces (`List`, `Dict`, `Queue`, `Stream`, `Optionable`, `Comparator`, `ClassType`, …) are exported as types from the declarations.

### Core semantics: *defined*

Throughout the library, a value is **defined** when it is neither `null`, `undefined` nor `NaN`. Notably, `0`, `false` and `""` **are** defined. This rule (exposed as `defined()` / `notDefined()`) drives the behavior of `Optional`, `filterPresent()`, `mapDefined()`, `UniqueList`, and friends.

## Installation

The package is published on the damntools private Nexus registry:

```sh
# .npmrc
registry=https://nexus.dev.damntools.fr/repository/npm-private/
```

```sh
npm install @damntools.fr/types
```

> Importing the package has a side effect: it patches `Array.prototype` and `Promise.prototype` (see [Prototype extensions](#prototype-extensions)).

## Quickstart

```ts
import {ArrayList, KV, Optional, Streams, Tuples} from "@damntools.fr/types"

// Lists — negative indices resolve from the end
const list = new ArrayList<number>([1, 2, 3])
list.push(4)
const last = list.last().orElseUndefined() // 4

// Dictionaries
const config = KV.from<string, number>({retries: 3, timeout: 5000})
config.put("debug", true)
const timeout = config.getOrDefault("polling", 1000) // 1000

// Optional
const name: Optional<string> = Optional.nullable(undefined)
const label = name.orElseGet(() => "anonymous") // "anonymous"

// Streams
const evens = Streams.from([1, 2, 3, 4])
  .filter(n => n % 2 === 0)
  .collectArray() // [2, 4]

// Tuples
const pair = Tuples.duo("a", 1)
pair.getV1() // "a"
```

## Public API

### Lists

#### `ArrayList<T>`

The standard mutable list. Implements the `List<T>` interface.

- `new ArrayList<T>(array?: Array<T> | List<T>, capacity?: number)`
  - Passing a plain `Array` makes the list **share** that array instance (mutating one mutates the other). Passing a `List` copies its elements.
  - `capacity` limits the element count; operations exceeding it throw `ListMaxCapacityCrossedError`. Unbounded by default.
- **Indexing** — `get(index)` supports negative indices (resolved from the end). Out-of-range throws `IndexOutOfBoundError`; a non-numeric index throws `InvalidIndexError`.
- **Main methods** — `push(...items)`, `insert(start, items?)`, `replace(start, items?)`, `replaceFrom(start, items?)`, `remove(index)`, `delete(start, end?)`, `sub(start, end?)`, `concat(...arrays)`, `sort(compareFn?)`, `sortWith(key, compareFn?)`, `reverse()`, `double()` (doubles the content in place), `clear()`, `copy()`, `getOptional(index)`, `indexOf(value) → Optionable<number>`, `first()/last() → Optionable<T>`, `includes(item)`, `forEach(action)`, `size()`, `isEmpty()`, `hasElements()`, `stream()`, `getInner()`.

#### `StaticArrayList<T>`

Read-only `ArrayList` — capacity is fixed to the initial size and **every mutation throws `IllegalAccessError`** (`push`, `insert`, `remove`, `delete`, `replace`, `replaceFrom`, `sort`, `sortWith`, `reverse`, `concat`, `double`, `clear`).

#### `UniqueList<T>`

An `ArrayList` that deduplicates on construction and on every insert-like operation.

- `new UniqueList<T>(array?: Array<T> | List<T>, equalityPredicate?: (a, b) => boolean, capacity?: number)`
- Duplicates are filtered out by `push`, `insert`, `replace`, `replaceFrom` and `concat`.
- The default equality predicate is `equals` (uses the element's `.equals()` method when defined, otherwise strict `===`).

#### `BasicQueue<T>`

- `new BasicQueue()` / `new BasicQueue(items: T[])` / `new BasicQueue(maxSize: number)`
- `poll()` — FIFO dequeue; throws `QueueEmptyError` when empty.
- `pop()` — LIFO; returns `undefined` when empty (does not throw).
- `push(...items)`, `clear()` (returns a copy of the content, then empties the queue), `size()`, `isEmpty()`, `hasElements()`.

A factory helper is available via `new Queues().of(...items)` → `Queue<T>`.

### Dictionaries

All dictionary classes implement the `Dict<K, V>` interface (`K` is `string | number | symbol`).

#### `KV<K, V>` — object-backed

- **Factories** — `KV.from(object)`, `KV.of(dict)`, `KV.empty()`, `KV.ofValues(k1, v1, k2?, v2?, …)` (up to 5 pairs).
- **Mutators** — `put(key, value)`, `putAll(...objects)`, `merge(...dicts)`, `remove(key)`, `clear()`, `filter(predicate)` (in-place).
- **Accessors** — `get(key)` (returns `undefined` when missing), `getOrDefault(key, fallback)`, `getOptional(key)`, `hasKey(key)`, `find(predicate)`, `findOptional(predicate)`, `count(predicate)`, `size()`, `keys()`, `values()`, `entries() → List<{key, value}>`, `collect() → plain object`, `collectMap() → Map`.
- **Transformations** — `mapValues(fn)`, `mapKeys(fn)`, `map((key, value) => {key, value})`, `select(predicate)` (non-mutating filter), `copy()`, `equals(other)`, `log(identifier?, formatter?)`.

#### `MapKV<K, V>` — Map-backed

Same `Dict` contract as `KV`, backed by a native `Map` (supports any key type, preserves insertion order).

- **Factories** — `MapKV.from(objectOrMap)`, `MapKV.fromEntries(iterable<[K, V]>)`, `MapKV.wrap(map)` (wraps an existing Map **without copying** — the caller must not mutate or reuse it), `MapKV.ofValues(...)`, `MapKV.of(dict)`, `MapKV.empty()`.
- `putAll` accepts both plain objects and `Map`s; `merge` accepts any `Dict`.
- `toString()` serializes string-keyed entries in a JSON-like form.

#### `StaticKV<K, V>` — read-only

A `KV` whose mutators (`put`, `remove`, `clear`, `putAll`, `filter`, `merge`) all throw `IllegalAccessError`.

#### Choosing `KV` or `MapKV`

- **`KV`** — best for dense, stable, string-keyed or contiguous-numeric data: static configuration/definitions, quick `from(object)`, hot `get`/`put`, and `collect()` to plain objects. Avoid sparse numeric keys and frequent `size()` calls (`size()` is O(n)).
- **`MapKV`** — best for sparse or coordinate/numeric/symbol keys, O(1) `size()`, and iteration-heavy work (`entries`, `find`, `select`, `filter`, `map*`, `equals`): caches, spatial/chunk stores, and temporary query dictionaries. For very large delete/reinsert-heavy maps, prefer chunked maps or `KV` where applicable.

### Optional

`Optional<T>` is a container that either holds a defined value or is empty. It is the return type of many APIs (`first()`, `indexOf()`, `getOptional()`, `findOptional()`, …).

- **Factories**
  - `Optional.of(value)` — throws `UndefinedError` unless `value` is defined.
  - `Optional.empty()` — shared empty instance.
  - `Optional.nullable(value)` — never throws; `null`/`undefined` become empty.
  - `Optional.fromString(value)` — empty for `null`/`undefined`/`""`, otherwise a value.
  - `isOptional(value)` (also `Optional.isOptional`) — type guard.
- **Unwrapping** — `get()` (throws `EmptyOptionalAccessError` when empty), `orElseUndefined()`, `orElseGet(supplier)`, `orElseReturn(value)`, `orElseThrow(errorSupplier)`, `orElse(optionalSupplier)`.
- **Chaining** — `map(fn)`, `flatMap(fn)`, `mapEmpty(fn)`, `filter(predicate)`, `filterClass(type)`, `peek(fn)`, `ifPresentDo(fn)`, `ifPresentOrElse(fn, elseFn)`. Mapping/filtering that yields an undefined value produces an empty optional.
- **Inspection** — `isPresent()`, `isEmpty()`, `equals(other, predicate?)`, `toStream()`, `log(identifier?)`.

### Enum

Java-style enums are emulated with static fields on a subclass of `Enum<K>`:

```ts
class Status extends Enum<string> {
  static ACTIVE = new Status("active")
  static INACTIVE = new Status("inactive")
}

Status.all()                                        // List<Status>
Status.fromValue<string, Status>("active")          // Status, throws InvalidEnumKey when unknown
Status.optionalFromValue<string, Status>("nope")   // Optional.empty
Status.ACTIVE.key()                                 // "active"
```

- `key()` returns the string key; `ordinal()` returns the creation order (global counter).
- `equals(other)` — same class and same key.
- `compare(other)` — ordinal difference, falling back to a locale-aware key comparison.

### Streams

`Stream<T>` is a fluent API over in-memory arrays (created by `ListStream`). Chaining returns new streams; terminal operations materialize the result.

- **Creation** — `Streams.from(arrayOrList)`, `list.stream()`, `array.toStream()` (prototype extension), `Streams.concat(...streams)`.
- **Intermediate operations** — `map`, `mapDefined`, `mapUndefined`, `flatMap`, `flat(depth?)`, `filter(predicate)` (type-narrowing aware), `filterClass(...types)`, `filterPresent()`, `unique(predicate?)`, `uniqueByKey(key)`, `sort(compareFn?)`, `sortWith(key)`, `reverse()`, `concat(stream)`, `peek` / `peekDefined`, `log(identifier?)`.
- **Terminal operations** — `collectArray()`, `collectList()`, `collect(collector)`, `count(predicate?)`, `countNotPresent()`, `every` / `some` / `none`, `find`, `findOrThrow`, `findOptional`, `findFirst` / `findLast` (and their `…Index` variants), `reduce` / `reduceRight`, `join(separator?)`, `groupByKey(key)`, `groupByFunction(fn)`.
- `groupByKey` / `groupByFunction` group elements into a `Dict`; elements whose grouping key is not *defined* are grouped under the literal key `"undefined"`.

### Collectors & static helpers

#### `Collectors` (also exported as standalone functions)

`toList`, `toUnmodifiableList`, `toSet`, `toArray`, `toString`, `min`, `max`, `avg` (numbers only, `collectMin`/`collectMax`/`collectAvg`), `minMax` → `Tuple2<number, number>` (`collectMinMax`), `joining(separator | (element, index) => separator)` → a collector producing an interleaved `List`.

#### `Lists`

`range(start, end)` (static, **end-exclusive**), `of(...items)` (modifiable), `unmodifiable(...items)`, `from(array)`, `concat(...arrays)`, `empty()` (shared static instance), `singleton(item)`, `sub(list, start, end?)`, `lengthSub(list, start, length)`, `isEmpty(list)`, `hasElements(list)`.

#### `Queues`

`new Queues().of(...items)` → `BasicQueue<T>`.

### Functions, TypeUtils, ObjectUtils, DictUtils

#### `Functions` — curried predicates and accessors

`instanceOf(type)`, `containsProperty(name)`, `containsMethod(name)`, `pathAccessor(path, defaultValue?, separator?)`.

#### `TypeUtils`

`getClassName(type)`, `instanceOf(value, type)` (also recognizes the primitives `Number`, `Boolean`, `String`), `subClassOf(child, parent)`, `isRichType(value)` (`object` / `function` / array). `isClass` is **deprecated**.

#### `ObjectUtils`

- `cloneObject(obj)` — JSON deep clone (slow, use carefully).
- `containsProperty` / `containsMethod` / `entries` / `fromEntries` / `keys` / `values` / `sortEntries`.
- `pathAccessor(obj, path, defaultValue?, separator?)` — dotted-path read (a trailing `?` in a step is ignored).
- `pathModifier(obj, path, value)` / `pathDeletion(obj, path)` — dotted-path write / delete (creates intermediate objects when needed).
- `simplify(obj)` — unwraps one layer of `List` / `Dict` / `Optional` / `Enum` to a plain value.
- `simplifyDeeply(obj)` — the same, recursively.
- `flatten(obj)` — nested objects into `"a.b.c"` keys.
- `mergeDeeply(a, b)` — deep-merges `b` into `a` (in place).

#### `DictUtils`

`entries(obj)`, `fromEntries(entriesList)`, `fromObjectEntries(entries)`, `keys(obj)`, `values(obj)`. Plus the `dictEntry(key, value)` helper building a `{key, value}` object.

### Tuples

`Tuples.duo(a, b)`, `Tuples.trio(a, b, c)`, `Tuples.quad(...)`, `Tuples.quin(...)` produce `Tuple2` … `Tuple5` with `getV1()` … `getVn()`, `getV1Optional()` … `getVnOptional()`, `getCount()` and `asList()`.

### Atomic holders & reference accessors

#### `AtomicReference<T>`

A mutable single-value holder (an internal `Optional`): `get()`, `set(value)`, `clear()`, `reset()`, `getAndSet(value)`, `setAndGet(value)`, `getAndClear()`, `clearAndGet()`, `getAndReset()`, `resetAndGet()`, `getOptional()`.

Typed subclasses:

| Class | Notes |
|---|---|
| `AtomicOptional<T>` | Holds an optional value. |
| `AtomicNumber` | Defaults to `0`; adds `increment`, `incrementAndGet`, `getAndIncrement`, `decrement`, `decrementAndGet`, `getAndDecrement`. |
| `AtomicString<S extends string>` | String-typed reference. |
| `AtomicBoolean` | Defaults to `false`; adds `toggle`, `toggleAndGet`, `getAndToggle`. |
| `AtomicEnum<T extends Enum>` | Enum-typed reference. |

#### `ReferenceAccessor<T, O>`

Reads and writes a field of an object: `new ReferenceAccessor<T, O>(field, compareFn?)` with `get(ref)`, `set(ref, value)`, `compareAndSet(ref, expected, set)`, `getAndSet(ref, set)`, `getOptional(ref)`. The default comparison uses `compare`.

Typed convenience subclasses: `ReferenceStringAccessor`, `ReferenceNumberAccessor`, `ReferenceBooleanAccessor`.

### Prototype extensions

Importing the package patches built-in prototypes (all extensions are `configurable: true`):

- `Array.prototype.toList()` → `StaticArrayList` (read-only)
- `Array.prototype.toSet()` → `UniqueList`
- `Array.prototype.toStream()` → `ListStream`
- `Promise.prototype.thenDo(fn)` — runs `fn` on fulfillment and passes the original value through.
- `Promise.prototype.thenReturn(value)` — resolves to `value`.
- `Promise.prototype.thenThrow(error)` — always rejects with `error`.
- `Promise.prototype.onError(fn)` — observes the rejection (swallows errors thrown by `fn`) and re-rejects.
- `Promise.prototype.zipWith(promiseOrFactory)` — resolves to `Tuple2<T, O>`.
- `Promise.prototype.log(name?)`, `startTimer(name?)`, `logDuration(startTime?, name?)`, `logTimer(name?)` — debug-logging helpers for promise chains and timing.

> `Object.prototype.toDict()` is declared in the type declarations but is **not implemented at runtime** by this package.

### Core utilities (root exports)

`defined`, `notDefined`, `requireDefined`, `equals`, `compare`, `compareStrings`, `compareStringsIgnoreCase`, `compareNumbers`, `containsProperty`, `containsMethod`, `isList`, `isDict`, `isOptional`, `isPresent`, `isNumber`, `asNumber`, `abstractArrayToArray`, `abstractArrayToList`, `toList`, `toSet`, `toArray`, `toUnmodifiableList`, `collectMin`, `collectMax`, `collectMinMax`, `collectAvg`, `dictEntry`, `replaceError`.

### Exceptions

All custom errors extend `Error` and are exported from the package root:

| Error | Thrown when |
|---|---|
| `IndexOutOfBoundError(index, end)` | List index is out of range (after negative-index resolution). |
| `InvalidIndexError(message?)` | The index argument is not a valid number. |
| `InvalidArrayError(message?)` | An `Array` or `List` was expected but something else was given. |
| `InvalidRangeStartError` / `InvalidRangeEndError` | Invalid bounds in `Lists.range`. |
| `ListMaxCapacityCrossedError(capacity, size, insertSize)` | A list operation would exceed its capacity. |
| `IllegalAccessError(message?)` | Mutation attempted on a `StaticArrayList` / `StaticKV`. |
| `EmptyOptionalAccessError` | `Optional.get()` on an empty optional. |
| `UndefinedError(message?)` | `Optional.of` / `requireDefined` on a non-defined value. |
| `NotAnOptionalError` | An `Optional.flatMap` action did not return an `Optional`. |
| `NotImplementedError` | An operation is not implemented. |
| `QueueEmptyError(message?)` | `BasicQueue.poll()` on an empty queue. |
| `InvalidEnumValue` / `InvalidEnumKey` | Unknown enum key passed to `Enum.fromValue` / `optionalFromValue`. |
| `RuntimeError(message?, reason?)` | Generic runtime error (message, reason, or both). |
| `WrapperError(reason, message?)` | Wraps another error; the wrapped error is available via `.reason()`. |

## Deprecated

- `Promises.allSettled` / `allSuccess` / `sequence` — use [`@damntools.fr/utils-simple`](https://nexus.dev.damntools.fr/) instead.
- `TypeUtils.isClass` — use `TypeUtils.instanceOf` / `subClassOf` where applicable.

## Development

```sh
npm install            # dev dependencies (@damntools.fr/ts-lib, @damntools.fr/performer)
npm run build          # rollup → dist/ (CJS + ESM + d.ts)
npm run test           # lint + jest
npm run test:unit      # jest only
npm run lint           # eslint
npm run format         # prettier
npm run test:local     # ts-node tests/test.ts (script path is outdated — the only test file is tests/test-types.ts)
npm run test:perf      # ts-node perf/native.perftest.ts
```

Benchmark scripts live in `perf/` (`ArrayList.perftest.ts`, `dict.perftest.ts`, `optional.perftest.ts`, `stream.perftest.ts`, …) and are runnable with `ts-node`.
