import {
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

const propertyIsEnumerable = Object.prototype.propertyIsEnumerable

const copyObjectToMap = <K extends DictKeyType, V>(
  source: DictObject<K, V>,
  target: Map<K, V>
): void => {
  const keys = Object.keys(source)
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index] as K
    target.set(key, (source as any)[key])
  }
  const symbols = Object.getOwnPropertySymbols(source)
  for (let index = 0; index < symbols.length; index++) {
    const symbol = symbols[index]
    if (propertyIsEnumerable.call(source, symbol)) {
      target.set(symbol as K, (source as any)[symbol])
    }
  }
}

const mapsEqual = <K extends DictKeyType, V>(
  left: Map<K, V>,
  right: Map<K, V>
): boolean => {
  if (left.size !== right.size) return false
  for (const [key, value] of left) {
    if (!right.has(key) || right.get(key) !== value) return false
  }
  return true
}

export class MapKV<K extends DictKeyType, V> implements Dict<K, V> {
  protected _map: Map<K, V>

  protected constructor(
    map?: DictObject<K, V> | Map<K, V>,
    copy = true
  ) {
    if (!map) {
      this._map = new Map<K, V>()
    } else if (map instanceof Map) {
      this._map = copy ? new Map(map) : map
    } else {
      const result = new Map<K, V>()
      copyObjectToMap(map, result)
      this._map = result
    }
  }

  static from<K extends DictKeyType, V>(
    map: DictObject<K, V> | Map<K, V>
  ): MapKV<K, V> {
    return new MapKV<K, V>(map)
  }

  static fromEntries<K extends DictKeyType, V>(
    entries: Iterable<[K, V]>
  ): MapKV<K, V> {
    return new MapKV<K, V>(new Map<K, V>(entries), false)
  }

  /**
   * Wraps an existing Map without copying it. The caller must not mutate or
   * reuse the provided Map outside this dictionary.
   */
  static wrap<K extends DictKeyType, V>(map: Map<K, V>): MapKV<K, V> {
    return new MapKV<K, V>(map, false)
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
  ): MapKV<K, V> {
    const map = new Map<K, V>()
    if (defined(key1)) map.set(key1, value1)
    if (defined(key2)) map.set(key2, value2)
    if (defined(key3)) map.set(key3, value3)
    if (defined(key4)) map.set(key4, value4)
    if (defined(key5)) map.set(key5, value5)
    return new MapKV<K, V>(map, false)
  }

  static of<K extends DictKeyType, V>(map: Dict<K, V>): MapKV<K, V> {
    return new MapKV<K, V>(map.collectMap(), false)
  }

  static empty<K extends DictKeyType, V>(): MapKV<K, V> {
    return new MapKV<K, V>()
  }

  put(key: K, value: V): this {
    this._map.set(key, value)
    return this
  }

  putAll(...obj: Array<DictObject<K, V> | Map<K, V>>): this {
    if (obj.length === 0) return this

    let start = 0
    if (this._map.size === 0) {
      const first = obj[0]
      if (first instanceof Map) {
        this._map = new Map(first)
      } else {
        const target = new Map<K, V>()
        copyObjectToMap(first, target)
        this._map = target
      }
      start = 1
    }

    for (let index = start; index < obj.length; index++) {
      const source = obj[index]
      if (source instanceof Map) {
        source.forEach((value, key) => this._map.set(key, value))
      } else {
        copyObjectToMap(source, this._map)
      }
    }
    return this
  }

  merge(...dict: Array<Dict<K, V>>): this {
    for (let index = 0; index < dict.length; index++) {
      const other = dict[index]
      const isMapKv = other instanceof MapKV
      const source = isMapKv ? other._map : other.collectMap()
      if (this._map.size === 0) {
        this._map = isMapKv ? new Map(source) : source
      } else {
        source.forEach((value, key) => this._map.set(key, value))
      }
    }
    return this
  }

  hasKey(key: K): boolean {
    return this._map.has(key)
  }

  clear(): this {
    this._map.clear()
    return this
  }

  collect(): DictObject<K, V> {
    const result: any = {}
    for (const [key, value] of this._map) {
      if (typeof key === "string" && key === "__proto__") {
        Object.defineProperty(result, key, {
          value,
          enumerable: true,
          writable: true,
          configurable: true
        })
      } else {
        result[key] = value
      }
    }
    return result as DictObject<K, V>
  }

  collectMap(): Map<K, V> {
    return new Map(this._map)
  }

  remove(key: K): this {
    this._map.delete(key)
    return this
  }

  get(key: K): V {
    return this._map.get(key) as V
  }

  getOrDefault(key: K, defaultValue: V): V {
    const value = this._map.get(key)
    if (value !== undefined) return value as V
    if (this._map.has(key)) return value as V
    return defaultValue
  }

  getOptional(key: K): Optionable<V> {
    return Optional.nullable(this.get(key))
  }

  keys(): List<K> {
    return new StaticArrayList<K>(Array.from(this._map.keys()))
  }

  values(): List<V> {
    return new StaticArrayList<V>(Array.from(this._map.values()))
  }

  entries(): List<DictObjectEntry<K, V>> {
    const entries = new Array<DictObjectEntry<K, V>>(this._map.size)
    let index = 0
    this._map.forEach((value, key) => {
      entries[index++] = {key, value}
    })
    return new StaticArrayList(entries)
  }

  size(): number {
    return this._map.size
  }

  copy(): MapKV<K, V> {
    return new MapKV<K, V>(this._map)
  }

  mapValues<O>(mapper: (value: V) => O): Dict<K, O>
  mapValues<O>(mapper: (value: V, key: K) => O): Dict<K, O>
  mapValues<O>(mapper: (value: V, key: K) => O): Dict<K, O> {
    const mapped = new Map<K, O>()
    this._map.forEach((value, key) => mapped.set(key, mapper(value, key)))
    return new MapKV<K, O>(mapped, false)
  }

  mapKeys<NK extends DictKeyType>(mapper: (value: K) => NK): Dict<NK, V> {
    const mapped = new Map<NK, V>()
    this._map.forEach((value, key) => mapped.set(mapper(key), value))
    return new MapKV<NK, V>(mapped, false)
  }

  map<KO extends DictKeyType, O>(
    mapper: (key: K, value: V) => DictObjectEntry<KO, O>
  ): Dict<K, O> {
    const mapped = new Map<KO, O>()
    this._map.forEach((value, key) => {
      const entry = mapper(key, value)
      mapped.set(entry.key, entry.value)
    })
    return new MapKV<K, O>(mapped as any, false)
  }

  equals(other: Dict<K, V>): boolean {
    if (!other) return false
    if (other === this) return true
    if (other instanceof MapKV) {
      return mapsEqual(this._map, other._map)
    }
    if (other.size() !== this._map.size) return false
    return mapsEqual(this._map, other.collectMap())
  }

  select(predicate: DictEntryPredicate<K, V>): MapKV<K, V> {
    const selected = new Map<K, V>()
    this._map.forEach((value, key) => {
      if (predicate({key, value})) selected.set(key, value)
    })
    return new MapKV<K, V>(selected, false)
  }

  count(predicate: DictEntryPredicate<K, V>): number {
    let count = 0
    this._map.forEach((value, key) => {
      if (predicate({key, value})) count++
    })
    return count
  }

  filter(predicate: DictEntryPredicate<K, V>): this {
    const filtered = new Map<K, V>()
    this._map.forEach((value, key) => {
      if (predicate({key, value})) filtered.set(key, value)
    })
    this._map = filtered
    return this
  }

  find(predicate: DictEntryPredicate<K, V>): V | undefined {
    for (const [key, value] of this._map) {
      if (predicate({key, value})) return value
    }
    return undefined
  }

  findOptional(predicate: DictEntryPredicate<K, V>): Optionable<V> {
    for (const [key, value] of this._map) {
      if (predicate({key, value})) return Optional.nullable(value)
    }
    return Optional.empty()
  }

  hasElements(): boolean {
    return this._map.size > 0
  }

  isEmpty(): boolean {
    return this._map.size === 0
  }

  log(identifier?: string | number, entryFormatter?: DictLogFormatter<K, V>): this {
    const id = identifier || "MapKV"
    let message: any
    if (this._map.size === 0) {
      message = "Empty"
    } else if (entryFormatter) {
      const dict = this.collect()
      message = []
      this._map.forEach((value, key) => {
        message.push(entryFormatter({key, value}, dict))
      })
    } else {
      message = this.collect()
    }
    console.log(id, message)
    return this
  }

  toString(): string {
    const parts: Array<string> = []
    this._map.forEach((value, key) => {
      if (typeof key === "symbol") return
      const serialized = JSON.stringify(value)
      if (serialized === undefined) return
      parts.push(`${JSON.stringify(String(key))}:${serialized}`)
    })
    return `{${parts.join(",")}}`
  }
}

Object.defineProperty(MapKV.prototype, "__iamDict", {
  value: true,
  configurable: true
})
