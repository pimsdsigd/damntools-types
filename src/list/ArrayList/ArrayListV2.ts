import {
  IndexOutOfBoundError,
  InvalidArrayError,
  InvalidIndexError,
  ListMaxCapacityCrossedError
} from "../../exceptions"
import {
  abstractArrayToArray,
  AbstractedArray,
  Comparator,
  compare,
  ConcatArgType,
  defined,
  isList,
  List,
  Optionable,
  Stream
} from "../../core"
import {Optional} from "../../optional"
import {ListStream} from "../../stream/ListStream/ListStream"

const prepareIndex = (index: number, length: number) => {
  if (!index && index !== 0) throw new InvalidIndexError()
  if (index < 0) index = length + index
  if (index < 0 || index >= length) throw new IndexOutOfBoundError(index, length)
  return index
}

const copyArray = <T>(array: Array<T>): Array<T> => {
  const length = array.length
  const copy = new Array<T>(length)
  for (let i = 0; i < length; i++) copy[i] = array[i]
  return copy
}

const spliceInPlace = <T>(
  target: Array<T>,
  start: number,
  deleteCount: number,
  items: Array<T>
): void => {
  const source = items === target ? copyArray(items) : items
  const itemCount = source.length
  const length = target.length
  const remaining = length - start
  const actualDelete = deleteCount < remaining ? deleteCount : remaining
  const newLength = length - actualDelete + itemCount
  if (itemCount < actualDelete) {
    const moveEnd = length - actualDelete
    for (let i = start; i < moveEnd; i++) {
      target[i + itemCount] = target[i + actualDelete]
    }
  } else if (itemCount > actualDelete) {
    const diff = itemCount - actualDelete
    for (let i = length - 1; i >= start + actualDelete; i--) {
      target[i + diff] = target[i]
    }
  }
  for (let i = 0; i < itemCount; i++) target[start + i] = source[i]
  target.length = newLength
}

export class ArrayListV2<T> implements List<T> {
  protected array: Array<T>
  protected readonly capacity: number
  protected _size: number
  private readonly __iamList = true

  /**
   * Will store same array instance if parameter type is Array
   * If it is a List, then the array is copied into another instance
   */
  public constructor(array?: AbstractedArray<T>, capacity?: number) {
    if (array) {
      if (isList(array)) {
        this.array = array.getInner()
      } else if (Array.isArray(array)) {
        this.array = array
      } else {
        throw new InvalidArrayError()
      }
    } else {
      this.array = []
    }
    this.capacity = capacity && capacity >= 0 ? capacity : Number.MAX_VALUE
    this._size = this.array.length
  }

  copy(): List<T> {
    return new ArrayListV2(this)
  }

  stream(): Stream<T> {
    return new ListStream(this.array)
  }

  getInner(): Array<T> {
    return copyArray(this.array)
  }

  forEach(action: (value: T, index: number, array: Array<T>) => void): this {
    for (let i = 0; i < this.array.length; i++) {
      const v = this.array[i]
      if (!!v || v === 0 || v === false || v === "") action(v, i, this.array)
    }
    return this
  }

  size(): number {
    return this._size
  }

  isEmpty(): boolean {
    return this.size() <= 0
  }

  hasElements(): boolean {
    return !this.isEmpty()
  }

  get(index: number): T | undefined {
    index = prepareIndex(index, this.array.length)
    return this.array[index]
  }

  getOptional(index: number): Optionable<T> {
    const length = this.array.length
    if (!index && index !== 0) return Optional.empty()
    if (index < 0) index = length + index
    if (index < 0 || index >= length) return Optional.empty()
    return Optional.nullable(this.array[index])
  }

  includes(item: T): boolean {
    return this.array.includes(item)
  }

  indexOf(value: T): Optionable<number> {
    const index = this.array.indexOf(value)
    return index === -1 ? Optional.empty() : Optional.of(index)
  }

  first(): Optionable<T> {
    if (this.size() > 0) return this.getOptional(0)
    return Optional.empty()
  }

  last(): Optionable<T> {
    if (this.size() > 0) return this.getOptional(-1)
    return Optional.empty()
  }

  clear(): this {
    this.array = []
    this._size = this.array.length
    return this
  }

  remove(index: number): this {
    index = prepareIndex(index, this.array.length)
    if (this.hasElements()) this.array.splice(index, 1)
    this._size = this._size - 1
    return this
  }

  delete(start: number, end?: number): this {
    start = prepareIndex(start, this.array.length)
    if (defined(end)) {
      if (end < start) throw new InvalidIndexError("End cannot be before start !")
      this.array.splice(start, end - start)
    } else {
      this.array.splice(start)
    }
    this._size = this.array.length
    return this
  }

  sub(start: number, end?: number): this {
    start = prepareIndex(start, this.array.length)
    if (defined(end)) {
      if (end < start) throw new InvalidIndexError("End cannot be before start !")
      this.array = this.array.slice(start, end)
    } else {
      this.array = this.array.slice(start)
    }
    this._size = this.array.length
    return this
  }

  insert(start: number, items?: AbstractedArray<T>): this {
    start = prepareIndex(start, this.array.length)
    const array = abstractArrayToArray(items)
    if (array.length > this.capacity - this.size())
      throw new ListMaxCapacityCrossedError(this.capacity, this.size(), array.length)
    spliceInPlace(this.array, start, 0, array)
    this._size = this.array.length
    return this
  }

  replace(start: number, items?: AbstractedArray<T>): this {
    start = prepareIndex(start, this.array.length)
    const array = abstractArrayToArray(items)
    if (array.length - 1 > this.capacity - this.size())
      throw new ListMaxCapacityCrossedError(this.capacity, this.size(), array.length)
    spliceInPlace(this.array, start, 1, array)
    this._size = this.array.length
    return this
  }

  replaceFrom(start: number, items?: AbstractedArray<T>): this {
    start = prepareIndex(start, this.array.length)
    const array = abstractArrayToArray(items)
    if (array.length > this.capacity - this.size())
      throw new ListMaxCapacityCrossedError(this.capacity, this.size(), array.length)
    spliceInPlace(this.array, start, array.length, array)
    this._size = this.array.length
    return this
  }

  push(...items: Array<T | undefined>): this {
    if (items.length > this.capacity - this.size())
      throw new ListMaxCapacityCrossedError(this.capacity, this.size(), items.length)
    const array = this.array
    const base = array.length
    const count = items.length
    if (count > 0) {
      array.length = base + count
      for (let i = 0; i < count; i++) array[base + i] = items[i] as T
    }
    this._size = array.length
    return this
  }

  concat(...items: ConcatArgType<T>): this {
    if (items) {
      const container: Array<Array<T>> = this.getConcatArgs(...items)
      const array = this.array
      for (let k = 0; k < container.length; k++) {
        const source = container[k]
        const base = array.length
        const sourceLength = source.length
        if (sourceLength > 0) {
          array.length = base + sourceLength
          for (let i = 0; i < sourceLength; i++) array[base + i] = source[i]
        }
      }
      this._size = array.length
    }
    return this
  }

  sort(compareFn?: Comparator<T>): this {
    compareFn = compareFn || compare
    if (this.hasElements()) this.array.sort(compareFn)
    return this
  }

  sortWith<K extends keyof T>(key: keyof T, compareFn?: Comparator<T[K]>): this {
    compareFn = compareFn || compare
    const cmp = compareFn
    if (this.hasElements())
      this.array.sort((a, b) => cmp(a[key] as T[K], b[key] as T[K]))
    return this
  }

  reverse(): this {
    if (this.hasElements()) this.array.reverse()
    return this
  }

  double(): this {
    if (this.isEmpty()) return this
    const array = this.array
    const length = array.length
    if (length > this.capacity - this.size())
      throw new ListMaxCapacityCrossedError(this.capacity, this.size(), length)
    for (let i = 0; i < length; i++) array[length + i] = array[i]
    this._size = array.length
    return this
  }

  protected getConcatArgs(...args: ConcatArgType<T>) {
    const container: Array<Array<T>> = []
    let totalLength = 0
    for (let i = 0; i < args.length; i++) {
      const arg = args[i]
      if (!defined(arg)) continue
      const array = abstractArrayToArray(arg)
      container.push(array)
      totalLength += array.length
    }
    if (totalLength > this.capacity - this.size())
      throw new ListMaxCapacityCrossedError(this.capacity, this.size(), totalLength)
    return container
  }
}
