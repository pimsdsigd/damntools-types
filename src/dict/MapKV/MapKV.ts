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

const forEachSourceEntry = <K extends DictKeyType, V>(
  source: DictObject<K, V> | Map<K, V>,
  action: (key: K, value: V) => void
): void => {
  if (source instanceof Map) {
    source.forEach((value, key) => action(key, value))
  } else {
    for (const key of Reflect.ownKeys(source)) {
      if (propertyIsEnumerable.call(source, key)) {
        action(key as K, (source as any)[key])
      }
    }
  }
}

export class MapKV<K extends DictKeyType, V> implements Dict<K, V> {
  protected _map: Map<K, V>
  private readonly __iamDict = true

  protected constructor(
    map?: DictObject<K, V> | Map<K, V>,
    copy = true
  ) {
    if (!map) {
      this._map = new Map<K, V>()
    } else if (map instanceof Map) {
      this._map = copy ? new Map(map) : map
    } else {
      this._map = new Map<K, V>()
      forEachSourceEntry(map, (key, value) => this._map.set(key, value))
    }
  }

  static from<K extends DictKeyType, V>(
    map: DictObject<K, V> | Map<K, V>
  ): MapKV<K, V> {
    return new MapKV<K, V>(map)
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
    const dict = new MapKV<K, V>()
    if (defined(key1)) dict.put(key1, value1)
    if (defined(key2)) dict.put(key2, value2)
    if (defined(key3)) dict.put(key3, value3)
    if (defined(key4)) dict.put(key4, value4)
    if (defined(key5)) dict.put(key5, value5)
    return dict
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
    for (const source of obj) {
      forEachSourceEntry(source, (key, value) => this._map.set(key, value))
    }
    return this
  }

  merge(...dict: Array<Dict<K, V>>): this {
    for (const other of dict) {
      if (other instanceof MapKV) {
        other._map.forEach((value, key) => this._map.set(key, value))
      } else {
        other.collectMap().forEach((value, key) => this._map.set(key, value))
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
    return Object.fromEntries(this._map) as DictObject<K, V>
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
    if (this._map.has(key)) return this._map.get(key) as V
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
      if (other._map.size !== this._map.size) return false
      let equal = true
      this._map.forEach((value, key) => {
        if (equal && (!other._map.has(key) || other._map.get(key) !== value)) {
          equal = false
        }
      })
      return equal
    }
    if (other.size() !== this._map.size) return false
    let equal = true
    this._map.forEach((value, key) => {
      if (equal && (!other.hasKey(key) || other.get(key) !== value)) {
        equal = false
      }
    })
    return equal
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
    for (const key of this._map.keys()) {
      const value = this._map.get(key) as V
      if (predicate({key, value})) return value
    }
    return undefined
  }

  findOptional(predicate: DictEntryPredicate<K, V>): Optionable<V> {
    for (const key of this._map.keys()) {
      const value = this._map.get(key) as V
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
    return JSON.stringify(this.collect())
  }
}
