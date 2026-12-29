import {
  containsProperty,
  defined,
  Dict,
  DictEntryPredicate,
  DictKeyType,
  DictLogFormatter,
  DictObject,
  DictObjectEntry,
  List,
  Optionable
} from "../../core"
import {Optional} from "../../optional"
import {StaticArrayList} from "../../list"

const hasOwn = Object.prototype.hasOwnProperty
const propertyIsEnumerable = Object.prototype.propertyIsEnumerable

const defineOwnEnumerable = (
  target: any,
  key: PropertyKey,
  value: any
): void => {
  if (key === "__proto__") {
    Object.defineProperty(target, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true
    })
  } else {
    target[key] = value
  }
}

const copyOwnEnumerable = (source: any, target: any): void => {
  if (source === null || source === undefined) return
  const keys = Object.keys(source)
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index]
    defineOwnEnumerable(target, key, source[key])
  }
  const symbols = Object.getOwnPropertySymbols(source)
  for (let index = 0; index < symbols.length; index++) {
    const symbol = symbols[index]
    if (propertyIsEnumerable.call(source, symbol)) {
      defineOwnEnumerable(target, symbol, source[symbol])
    }
  }
}

export const fromEntriesFn = <K extends DictKeyType, V>(
  entries: List<DictObjectEntry<K, V>>
): Dict<K, V> => {
  const obj: any = {}
  const size = entries.size()
  for (let index = 0; index < size; index++) {
    const entry = entries.get(index) as DictObjectEntry<K, V>
    defineOwnEnumerable(obj, entry.key, entry.value)
  }
  return KV.from(obj as DictObject<K, V>)
}

export class KV<K extends DictKeyType, V> implements Dict<K, V> {
  protected _map: DictObject<K, V>
  private readonly __iamDict = true

  protected constructor(map?: DictObject<K, V>, copy = true) {
    if (map) {
      this._map = copy ? {...map} : map
    } else {
      this._map = {} as DictObject<K, V>
    }
  }

  private snapshotEntries(): Array<DictObjectEntry<K, V>> {
    const keys = Object.keys(this._map) as Array<K>
    const entries = new Array<DictObjectEntry<K, V>>(keys.length)
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index]
      entries[index] = {key, value: this._map[key]}
    }
    return entries
  }

  static from<K extends DictKeyType, V>(map: DictObject<K, V>): Dict<K, V> {
    return new KV<K, V>(map)
  }

  static ofValues<K extends DictKeyType, V>(
    key1: K,
    value1: V,
    key2?: K,
    value2?: V,
    key3?: K,
    value3?: V,
    key4?: K,
    value4?: V,
    key5?: K,
    value5?: V
  ): Dict<K, V> {
    const dict = new KV<K, V>()
    if (defined(key1)) dict.put(key1, value1)
    if (defined(key2)) dict.put(key2, value2)
    if (defined(key3)) dict.put(key3, value3)
    if (defined(key4)) dict.put(key4, value4)
    if (defined(key5)) dict.put(key5, value5)
    return dict
  }

  static of<K extends DictKeyType, V>(map: Dict<K, V>): Dict<K, V> {
    return this.from(map.collect())
  }

  static empty<K extends DictKeyType, V>(): Dict<K, V> {
    return new KV<K, V>()
  }

  put(key: K, value: V): this {
    this._map[key] = value
    return this
  }

  putAll(...obj: Array<DictObject<K, V>>): this {
    if (obj.length === 0) return this
    const result: any = {}
    copyOwnEnumerable(this._map, result)
    for (let index = 0; index < obj.length; index++) {
      copyOwnEnumerable(obj[index], result)
    }
    this._map = result as DictObject<K, V>
    return this
  }

  merge(...dict: Array<Dict<K, V>>): this {
    if (dict.length === 0) return this
    const result: any = {}
    copyOwnEnumerable(this._map, result)
    for (let index = 0; index < dict.length; index++) {
      copyOwnEnumerable(dict[index].collect(), result)
    }
    this._map = result as DictObject<K, V>
    return this
  }

  hasKey(key: K): boolean {
    return containsProperty(this._map as object, String(key))
  }

  clear(): this {
    this._map = {} as DictObject<K, V>
    return this
  }

  collect(): DictObject<K, V> {
    return {...this._map}
  }

  collectMap(): Map<K, V> {
    const map = new Map<K, V>()
    for (const key of Reflect.ownKeys(this._map)) {
      if (Object.prototype.propertyIsEnumerable.call(this._map, key)) {
        map.set(key as K, this._map[key as K])
      }
    }
    return map
  }

  remove(key: K): this {
    delete this._map[key]
    return this
  }

  get(key: K): V {
    return this._map[key]
  }

  getOrDefault(key: K, defaultValue: V): V {
    if (hasOwn.call(this._map, String(key))) return this.get(key)
    return defaultValue
  }

  getOptional(key: K): Optionable<V> {
    return Optional.nullable(this.get(key))
  }

  keys(): List<K> {
    return new StaticArrayList<K>(Object.keys(this._map) as Array<K>)
  }

  values(): List<V> {
    return new StaticArrayList<V>(Object.values(this._map) as Array<V>)
  }

  entries(): List<DictObjectEntry<K, V>> {
    return new StaticArrayList(this.snapshotEntries())
  }

  size(): number {
    return Object.keys(this._map).length
  }

  copy(): Dict<K, V> {
    return new KV<K, V>(this._map)
  }

  mapValues<O>(mapper: (value: V) => O): Dict<K, O>
  mapValues<O>(mapper: (value: V, key: K) => O): Dict<K, O>
  mapValues<O>(mapper: (value: V, key: K) => O): Dict<K, O> {
    const entries = this.snapshotEntries()
    const obj: any = {}
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index]
      defineOwnEnumerable(obj, entry.key, mapper(entry.value, entry.key))
    }
    return new KV<K, O>(obj, false)
  }

  mapKeys<NK extends DictKeyType>(mapper: (value: K) => NK): Dict<NK, V> {
    const entries = this.snapshotEntries()
    const obj: any = {}
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index]
      defineOwnEnumerable(obj, mapper(entry.key), entry.value)
    }
    return new KV<NK, V>(obj, false)
  }

  map<KO extends DictKeyType, O>(
    mapper: (key: K, value: V) => DictObjectEntry<KO, O>
  ): Dict<K, O> {
    const entries = this.snapshotEntries()
    const obj: any = {}
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index]
      const mapped = mapper(entry.key, entry.value)
      defineOwnEnumerable(obj, mapped.key, mapped.value)
    }
    return new KV<K, O>(obj, false)
  }

  equals(other: Dict<K, V>): boolean {
    if (!other) return false
    if (other.size() !== this.size()) return false
    const entries = this.snapshotEntries()
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index]
      if (!other.hasKey(entry.key) || other.get(entry.key) !== entry.value) {
        return false
      }
    }
    return true
  }

  select(predicate: DictEntryPredicate<K, V>): Dict<K, V> {
    const entries = this.snapshotEntries()
    const obj: any = {}
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index]
      if (predicate(entry)) defineOwnEnumerable(obj, entry.key, entry.value)
    }
    return new KV<K, V>(obj, false)
  }

  count(predicate: DictEntryPredicate<K, V>): number {
    const entries = this.snapshotEntries()
    let count = 0
    for (let index = 0; index < entries.length; index++) {
      if (predicate(entries[index])) count++
    }
    return count
  }

  filter(predicate: DictEntryPredicate<K, V>): this {
    const entries = this.snapshotEntries()
    const filtered: any = {}
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index]
      if (predicate(entry)) defineOwnEnumerable(filtered, entry.key, entry.value)
    }
    this._map = filtered as DictObject<K, V>
    return this
  }

  find(predicate: DictEntryPredicate<K, V>): V | undefined {
    return this.findOptional(predicate).orElseUndefined()
  }

  findOptional(predicate: DictEntryPredicate<K, V>): Optionable<V> {
    const entries = this.snapshotEntries()
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index]
      if (predicate(entry)) return Optional.nullable(entry.value)
    }
    return Optional.empty()
  }

  hasElements(): boolean {
    return !this.isEmpty()
  }

  isEmpty(): boolean {
    for (const key in this._map) {
      if (hasOwn.call(this._map, key)) return false
    }
    return true
  }

  log(identifier?: string | number, entryFormatter?: DictLogFormatter<K, V>): this {
    const id = identifier || "KV"
    let message: any
    if (this.isEmpty()) message = "Empty"
    else if (entryFormatter)
      message = this.entries()
        .stream()
        .map(e => entryFormatter(e, this._map))
        .collectArray()
    else message = this._map
    console.log(id, message)
    return this
  }

  toString(): string {
    return
  }
}
