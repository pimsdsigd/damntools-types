import {
  ClassType,
  Comparator,
  compare,
  containsProperty,
  defined,
  Dict,
  DictKeyType,
  EqualityPredicate,
  equals,
  FlatMapFunction,
  isList,
  List,
  MapDefinedFunction,
  MapFunction,
  MapUndefinedFunction,
  notDefined,
  Optionable,
  PeekFunction,
  ReducerFunction,
  SearchPredicate,
  SearchPredicateNarrowing,
  Stream,
  StreamCollector
} from "../../core"
import {Optional} from "../../optional"
import {NotImplementedError} from "../../exceptions"

const mapDefinedFn =
  (action: any) =>
  (value: any, index: number, arr: Array<any>): any =>
    defined(value) ? action(value, index, arr) : value

const mapUndefinedFn =
  (action: any) =>
  (value: any, index: number, arr: Array<any>): any =>
    notDefined(value) ? action(index, arr) : value

const flatMapFn = (item: any): any => {
  if (isList(item)) return item.getInner()
  if (containsProperty(item, "__iamStream")) return [].concat(item.array)
  return item
}

const copyArray = <T>(array: Array<T>): Array<T> => {
  const length = array.length
  const copy = new Array<T>(length)
  for (let i = 0; i < length; i++) copy[i] = array[i]
  return copy
}

const appendArray = <T>(target: Array<T>, source: Array<T>): Array<T> => {
  const base = target.length
  const sourceLength = source.length
  if (sourceLength > 0) {
    target.length = base + sourceLength
    for (let i = 0; i < sourceLength; i++) target[base + i] = source[i]
  }
  return target
}

const flatten = <U>(array: Array<any>, depth?: number): Array<U> => {
  if (depth === undefined || depth === 1) {
    return (array as any).flatMap(flatMapFn) as Array<U>
  }
  return (array as any).map(flatMapFn).flat(depth) as Array<U>
}

export class ListStream<T> implements Stream<T> {
  private readonly array: Array<T>
  private readonly __iamStream = true

  constructor(array?: Array<T>) {
    this.array = array || []
  }

  concat(stream: Stream<T>): Stream<T> {
    const left = copyArray(this.array)
    const right = stream.collectArray()
    appendArray(left, right)
    return new ListStream(left)
  }

  reverse(): Stream<T> {
    return new ListStream(copyArray(this.array).reverse())
  }

  sort(compareFn?: Comparator<T>): Stream<T> {
    compareFn = compareFn || compare
    return new ListStream(copyArray(this.array).sort(compareFn))
  }

  sortWith<K extends keyof T>(key: K, compareFn?: Comparator<T[K]>): Stream<T> {
    compareFn = compareFn || compare
    const cmp = compareFn
    return new ListStream<T>(copyArray(this.array).sort((a, b) => cmp(a[key], b[key])))
  }

  peek(action: PeekFunction<T>): Stream<T> {
    const array = copyArray(this.array)
    for (let i = 0; i < array.length; i++) {
      action(array[i], i, array)
    }
    return new ListStream(array)
  }

  peekDefined(action: PeekFunction<T>): Stream<T> {
    const array = copyArray(this.array)
    for (let i = 0; i < array.length; i++) {
      const v = array[i]
      if (!!v || v === 0 || v === false || v === "") action(v, i, array)
    }
    return new ListStream(array)
  }

  map<U>(action: (value: T) => U): Stream<U>
  map<U>(action: (value: T, index: number) => U): Stream<U>
  map<U>(action: (value: T, index: number, array: Array<T>) => U): Stream<U>
  map<U>(action: MapFunction<T, U>): Stream<U>
  map<U>(action: any): Stream<U> {
    const array = this.array.map<U>(action)
    return new ListStream<U>(array)
  }

  mapDefined<U>(action: (value: T) => U): Stream<U>
  mapDefined<U>(action: (value: T, index: number) => U): Stream<U>
  mapDefined<U>(action: (value: T, index: number, array: Array<T>) => U): Stream<U>
  mapDefined<U>(action: MapDefinedFunction<T, U>): Stream<U>
  mapDefined<U>(action: any): Stream<U> {
    const array = this.array.map<U>(mapDefinedFn(action))
    return new ListStream<U>(array)
  }

  mapUndefined<U>(action: () => U | T): Stream<U | T>
  mapUndefined<U>(action: (index: number) => U | T): Stream<U | T>
  mapUndefined<U>(action: (index: number, array: Array<T>) => U | T): Stream<U | T>
  mapUndefined(action: MapUndefinedFunction<T>): Stream<T>
  mapUndefined(action: any): Stream<any> {
    const array = this.array.map<any>(mapUndefinedFn(action))
    return new ListStream<any>(array)
  }

  flat<U>(depth?: number): Stream<U> {
    return new ListStream<U>(flatten<U>(this.array, depth))
  }

  flatMap<U>(action: FlatMapFunction<T, U>, depth?: number): Stream<U> {
    const mapped = this.array.map<any>(action as any)
    return new ListStream<U>(flatten<U>(mapped, depth))
  }

  filter<X extends T>(predicate: SearchPredicateNarrowing<T, X>): Stream<X> {
    const array = this.array.filter(predicate as any)
    return new ListStream<X>(array as any)
  }

  filterClass<U extends T>(...types: Array<ClassType<U>>): Stream<U> {
    if (types.length === 0) return new ListStream<U>()
    const typeCount = types.length
    return this.filter((c): c is U => {
      for (let i = 0; i < typeCount; i++) {
        if (c instanceof types[i]) return true
      }
      return false
    })
  }

  filterPresent(): Stream<NonNullable<T>> {
    return this.filter(defined)
  }

  unique(equalityPredicate?: EqualityPredicate<T, T>): Stream<T> {
    const predicate = equalityPredicate || equals
    const array = this.array
    const length = array.length
    const result: Array<T> = []
    for (let idx = 0; idx < length; idx++) {
      if (!(idx in array)) continue
      const cur = array[idx]
      let found = false
      for (let i = 0; i < result.length; i++) {
        if (predicate(result[i], cur)) {
          found = true
          break
        }
      }
      if (!found) result.push(cur)
    }
    return new ListStream<T>(result)
  }

  uniqueByKey(key: keyof T): Stream<T> {
    return this.unique((a, b) => compare(a[key], b[key]) === 0)
  }

  every(predicate: SearchPredicate<T>): boolean {
    if (this.array.length === 0) return false
    return this.array.every(predicate as any)
  }

  some(predicate: SearchPredicate<T>): boolean {
    if (this.array.length === 0) return false
    return this.array.some(predicate as any)
  }

  none(predicate: SearchPredicate<T>): boolean {
    return !this.every(predicate)
  }

  findOrThrow(predicate: SearchPredicate<T>, exception: () => Error): T {
    const found = this.find(predicate)
    if (found !== undefined) return found
    throw exception()
  }

  find(predicate: SearchPredicate<T>): T | undefined {
    return this.array.find(predicate as any)
  }

  findIndex(predicate: SearchPredicate<T>): number {
    return this.array.findIndex(predicate as any)
  }

  findOptional(predicate: SearchPredicate<T>): Optionable<T> {
    return Optional.nullable(this.find(predicate))
  }

  findFirst(predicate?: SearchPredicate<T>): Optionable<T> {
    const array = this.array
    if (array.length === 0) return Optional.empty()
    if (predicate) {
      for (let i = 0; i < array.length; i++) {
        const v = array[i]
        if (predicate(v)) {
          return Optional.of(v)
        }
      }
      return Optional.empty()
    } else {
      return Optional.of(array[0])
    }
  }

  findFirstIndex(predicate?: SearchPredicate<T>): number {
    if (this.array.length === 0) return -1
    if (predicate) return this.findIndex(predicate)
    else {
      return -1
    }
  }

  findLast(predicate?: SearchPredicate<T>): Optionable<T> {
    const array = this.array
    if (array.length === 0) return Optional.empty()
    if (predicate) {
      const length = array.length
      for (let i = length - 1; i >= 0; i--) {
        const v = array[i]
        if (predicate(v)) {
          return Optional.of(v)
        }
      }
      return Optional.empty()
    } else {
      return Optional.of(array[array.length - 1])
    }
  }

  findLastIndex(predicate?: SearchPredicate<T>): number {
    const array = this.array
    if (array.length === 0) return -1
    if (predicate) {
      const length = array.length
      const reversed = new Array<T>(length)
      for (let i = 0; i < length; i++) reversed[i] = array[length - 1 - i]
      const index = reversed.findIndex(predicate as any)
      return index === -1 ? index : array.length - 1 - index
    } else {
      return -1
    }
  }

  groupByKey<K extends DictKeyType>(): Dict<K, List<T>> {
    throw new Error("Not implemented")
  }

  groupByFunction<K extends DictKeyType>(): Dict<K, List<T>> {
    throw new Error("Not implemented")
  }

  count(predicate?: SearchPredicate<T>): number {
    const array = this.array
    if (!predicate) return array.length
    const length = array.length
    let result = 0
    for (let i = 0; i < length; i++) {
      if (!(i in array)) continue
      if (predicate(array[i], i, array)) result++
    }
    return result
  }

  countNotPresent(): number {
    return (this.array as any).filter(notDefined).length
  }

  join(separator?: string): string {
    return this.array.join(separator)
  }

  reduce<U>(callbackFn: (previousValue: U, currentValue: T) => U, initialValue: U): U
  reduce<U>(
    callbackFn: (previousValue: U, currentValue: T, index: number) => U,
    initialValue: U
  ): U
  reduce<U>(
    callbackFn: (previousValue: U, currentValue: T, index: number, array: Array<T>) => U,
    initialValue: U
  ): U
  reduce<U>(callbackFn: ReducerFunction<T, U>, initialValue: U): U
  reduce<U>(callbackFn: any, initialValue: U): U {
    let other = initialValue
    const array = this.array
    for (let i = 0; i < array.length; i++) {
      other = callbackFn(other, array[i])
    }
    return other
  }

  reduceRight<U>(callbackFn: (previousValue: U, currentValue: T) => U, initialValue: U): U
  reduceRight<U>(
    callbackFn: (previousValue: U, currentValue: T, index: number) => U,
    initialValue: U
  ): U
  reduceRight<U>(
    callbackFn: (previousValue: U, currentValue: T, index: number, array: Array<T>) => U,
    initialValue: U
  ): U
  reduceRight<U>(callbackFn: ReducerFunction<T, U>, initialValue: U): U
  reduceRight<U>(callbackFn: any, initialValue: U): U {
    let other = initialValue
    const array = this.array
    for (let i = array.length - 1; i >= 0; i--) {
      other = callbackFn(other, array[i])
    }
    return other
  }

  collect<R>(collector: StreamCollector<T, R>): R {
    return collector(this.array)
  }

  collectArray(): Array<T> {
    return copyArray(this.array)
  }

  log(
    identifier?: string | number,
    entryFormatter?: (entry: T, index?: number, array?: Array<T>) => string
  ): Stream<T> {
    const id = identifier || "ListLog"
    if (this.array.length === 0) console.debug(id, "Empty")
    else if (entryFormatter)
      console.debug(
        id,
        this.array.map((e, i, a) => entryFormatter(e, i, a))
      )
    else console.debug(id, this.array)
    return this
  }

  collectList(): List<T> {
    throw new NotImplementedError()
  }
}
