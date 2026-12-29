import {ArrayListV2} from "./ArrayListV2"
import {
  IndexOutOfBoundError,
  InvalidArrayError,
  InvalidIndexError,
  ListMaxCapacityCrossedError
} from "../../exceptions"
import {compareNumbers, compareStrings} from "../../core"

const newArray = <T>(array?: any, capacity?: number) =>
  new ArrayListV2<T>(array, capacity)

describe("ArrayListV2", () => {
  describe("constructor()", () => {
    it("with undefined returns empty", () => {
      expect(newArray().size()).toBe(0)
    })
    it("not an array throws", () => {
      expect(() => newArray(1)).toThrow(InvalidArrayError)
      expect(() => newArray(true)).toThrow(InvalidArrayError)
      expect(() => newArray({})).toThrow(InvalidArrayError)
      expect(newArray("").size()).toBe(0)
    })
    it("array provided", () => {
      expect(newArray([1]).size()).toBe(1)
    })
    it("list provided is copied", () => {
      const source = new ArrayListV2([1, 2])
      const copy = new ArrayListV2(source)
      source.push(3)
      expect(copy.getInner()).toStrictEqual([1, 2])
    })
  })

  describe("copy()", () => {
    it("does not mutate old", () => {
      const arr1 = new ArrayListV2([5, 10])
      const arr2 = arr1.copy()
      expect(arr1.size()).toBe(2)
      expect(arr2.size()).toBe(2)
      arr1.push(15)
      expect(arr1.size()).toBe(3)
      expect(arr2.size()).toBe(2)
      arr2.push(20, 25)
      expect(arr1.size()).toBe(3)
      expect(arr2.size()).toBe(4)
    })
  })

  describe("getInner()", () => {
    it("does not mutate old", () => {
      const arr1 = new ArrayListV2([5, 10])
      const arr2 = arr1.getInner()
      expect(arr1.size()).toBe(2)
      expect(arr2.length).toBe(2)
      arr1.push(15)
      expect(arr1.size()).toBe(3)
      expect(arr2.length).toBe(2)
      arr2.push(20, 25)
      expect(arr1.size()).toBe(3)
      expect(arr2.length).toBe(4)
    })
  })

  describe("stream()", () => {
    it("returns a stream over the current items", () => {
      const arr = new ArrayListV2([3, 1, 2])
      expect(arr.stream().sort(compareNumbers).collectArray()).toStrictEqual([1, 2, 3])
    })
  })

  describe("forEach()", () => {
    it("traverses each defined item", () => {
      const arr = new ArrayListV2<any>([5, undefined, null, 0, false, "", 10])
      const seen: any[] = []
      arr.forEach((i: any, index: number) => seen.push([i, index]))
      expect(seen).toStrictEqual([
        [5, 0],
        [0, 3],
        [false, 4],
        ["", 5],
        [10, 6]
      ])
    })
  })

  describe("hasElements()", () => {
    it("empty returns false", () => {
      expect(new ArrayListV2().hasElements()).toBe(false)
    })
    it("not empty returns true", () => {
      expect(new ArrayListV2([5, 10]).hasElements()).toBeTruthy()
    })
  })

  describe("isEmpty()", () => {
    it("empty returns true", () => {
      expect(new ArrayListV2().isEmpty()).toBeTruthy()
    })
    it("not empty returns false", () => {
      expect(new ArrayListV2([5, 10]).isEmpty()).toBe(false)
    })
  })

  describe("get()", () => {
    it("on empty throws", () => {
      const arr = new ArrayListV2()
      expect(() => arr.get(-1)).toThrow(IndexOutOfBoundError)
      expect(() => arr.get(0)).toThrow(IndexOutOfBoundError)
      expect(() => arr.get(1)).toThrow(IndexOutOfBoundError)
    })
    it("index undefined throws", () => {
      expect(() => new ArrayListV2().get(undefined as any)).toThrow(InvalidIndexError)
    })
    it("negative and positive indexes", () => {
      const arr = new ArrayListV2([5, 10, 15])
      expect(arr.get(-1)).toBe(15)
      expect(arr.get(-3)).toBe(5)
      expect(arr.get(0)).toBe(5)
      expect(arr.get(2)).toBe(15)
      expect(() => arr.get(3)).toThrow(IndexOutOfBoundError)
    })
  })

  describe("getOptional()", () => {
    it("returns empty on invalid indexes", () => {
      const arr = new ArrayListV2([5, 10])
      expect(arr.getOptional(-3).isEmpty()).toBeTruthy()
      expect(arr.getOptional(2).isEmpty()).toBeTruthy()
      expect(arr.getOptional(undefined as any).isEmpty()).toBeTruthy()
    })
    it("returns empty on undefined and null items", () => {
      const arr = new ArrayListV2([undefined, null, 0, false, ""])
      expect(arr.getOptional(0).isEmpty()).toBeTruthy()
      expect(arr.getOptional(1).isEmpty()).toBeTruthy()
      expect(arr.getOptional(2).get()).toBe(0)
      expect(arr.getOptional(3).get()).toBe(false)
      expect(arr.getOptional(4).get()).toBe("")
    })
    it("resolves negative indexes", () => {
      const arr = new ArrayListV2([5, 10])
      expect(arr.getOptional(-1).get()).toBe(10)
      expect(arr.getOptional(-2).get()).toBe(5)
    })
  })

  describe("includes()", () => {
    it("detects items", () => {
      const arr = new ArrayListV2([1, 2, 3])
      expect(arr.includes(2)).toBe(true)
      expect(arr.includes(4)).toBe(false)
    })
  })

  describe("indexOf()", () => {
    it("on empty returns empty", () => {
      expect(new ArrayListV2().indexOf("T").isEmpty()).toBeTruthy()
    })
    it("on not found returns empty", () => {
      expect(new ArrayListV2(["A"]).indexOf("T").isEmpty()).toBeTruthy()
    })
    it("on found returns index", () => {
      const index = new ArrayListV2(["A", "T", "B"]).indexOf("T")
      expect(index.isPresent()).toBeTruthy()
      expect(index.get()).toBe(1)
    })
  })

  describe("first() and last()", () => {
    it("empty returns empty", () => {
      const arr = new ArrayListV2()
      expect(arr.first().isEmpty()).toBeTruthy()
      expect(arr.last().isEmpty()).toBeTruthy()
    })
    it("returns first and last", () => {
      const arr = new ArrayListV2(["A", "T", "B"])
      expect(arr.first().get()).toBe("A")
      expect(arr.last().get()).toBe("B")
      expect(new ArrayListV2(["A"]).last().get()).toBe("A")
    })
  })

  describe("clear()", () => {
    it("empties the list", () => {
      const arr = new ArrayListV2(["A", "T", "B"])
      expect(arr.size()).toBe(3)
      expect(arr.clear().size()).toBe(0)
    })
    it("does not mutate the original provided array", () => {
      const raw = ["A", "T", "B"]
      const arr = new ArrayListV2(raw)
      arr.clear()
      expect(raw).toStrictEqual(["A", "T", "B"])
    })
  })

  describe("remove()", () => {
    it("on empty throws", () => {
      const arr = new ArrayListV2()
      expect(() => arr.remove(-1)).toThrow(IndexOutOfBoundError)
      expect(() => arr.remove(0)).toThrow(IndexOutOfBoundError)
      expect(() => arr.remove(1)).toThrow(IndexOutOfBoundError)
    })
    it("removes negative and positive indexes", () => {
      const arr1 = new ArrayListV2([5, 10])
      arr1.remove(-1)
      expect(arr1.getInner()).toStrictEqual([5])
      const arr2 = new ArrayListV2([5, 10])
      arr2.remove(0)
      expect(arr2.getInner()).toStrictEqual([10])
    })
    it("index out of range throws", () => {
      expect(() => new ArrayListV2([5, 10]).remove(2)).toThrow(IndexOutOfBoundError)
    })
  })

  describe("delete()", () => {
    it("on empty throws", () => {
      const arr = new ArrayListV2()
      expect(() => arr.delete(-1)).toThrow(IndexOutOfBoundError)
      expect(() => arr.delete(0)).toThrow(IndexOutOfBoundError)
      expect(() => arr.delete(1)).toThrow(IndexOutOfBoundError)
    })
    it("deletes from start to end", () => {
      const arr = new ArrayListV2([5, 10, 15, 20, 25])
      arr.delete(-2)
      expect(arr.getInner()).toStrictEqual([5, 10, 15])
      const arr2 = new ArrayListV2([5, 10, 15, 20, 25])
      arr2.delete(1, 3)
      expect(arr2.getInner()).toStrictEqual([5, 20, 25])
    })
    it("end before start throws", () => {
      expect(() => new ArrayListV2([5, 10, 15]).delete(2, 1)).toThrow(InvalidIndexError)
    })
  })

  describe("sub()", () => {
    it("on empty throws", () => {
      const arr = new ArrayListV2()
      expect(() => arr.sub(-1)).toThrow(IndexOutOfBoundError)
      expect(() => arr.sub(0)).toThrow(IndexOutOfBoundError)
      expect(() => arr.sub(1)).toThrow(IndexOutOfBoundError)
    })
    it("subs from start", () => {
      const arr = new ArrayListV2([5, 10, 15, 20, 25])
      expect(arr.sub(-2).getInner()).toStrictEqual([20, 25])
      expect(new ArrayListV2([5, 10, 15, 20, 25]).sub(1).getInner()).toStrictEqual([
        10,
        15,
        20,
        25
      ])
    })
    it("subs between bounds", () => {
      expect(new ArrayListV2([5, 10, 15, 20, 25]).sub(1, 3).getInner()).toStrictEqual([
        10,
        15
      ])
    })
    it("end before start throws", () => {
      expect(() => new ArrayListV2([5, 10, 15]).sub(2, 1)).toThrow(InvalidIndexError)
    })
  })

  describe("insert()", () => {
    it("on empty throws", () => {
      const arr = new ArrayListV2()
      expect(() => arr.insert(-1)).toThrow(IndexOutOfBoundError)
      expect(() => arr.insert(0)).toThrow(IndexOutOfBoundError)
      expect(() => arr.insert(1)).toThrow(IndexOutOfBoundError)
    })
    it("inserts at negative and positive indexes", () => {
      const arr = new ArrayListV2([5, 10, 15, 20, 25])
      arr.insert(-1, [100])
      expect(arr.getInner()).toStrictEqual([5, 10, 15, 20, 100, 25])
      const arr2 = new ArrayListV2([5, 10, 15, 20, 25])
      arr2.insert(1, new ArrayListV2([100, 101]))
      expect(arr2.getInner()).toStrictEqual([5, 100, 101, 10, 15, 20, 25])
    })
    it("inserting empty items does nothing", () => {
      const arr = new ArrayListV2([5, 10])
      expect(arr.insert(1, []).getInner()).toStrictEqual([5, 10])
    })
    it("respects capacity", () => {
      const arr = new ArrayListV2([5, 10], 2)
      expect(() => arr.insert(1, [1])).toThrow(ListMaxCapacityCrossedError)
      expect(arr.getInner()).toStrictEqual([5, 10])
    })
  })

  describe("replace()", () => {
    it("on empty throws", () => {
      const arr = new ArrayListV2()
      expect(() => arr.replace(undefined)).toThrow(InvalidIndexError)
      expect(() => arr.replace(-1)).toThrow(IndexOutOfBoundError)
      expect(() => arr.replace(0)).toThrow(IndexOutOfBoundError)
    })
    it("replaces one item with many", () => {
      const arr = new ArrayListV2([5, 10, 15, 20, 25])
      arr.replace(0, [100, 101])
      expect(arr.getInner()).toStrictEqual([100, 101, 10, 15, 20, 25])
    })
    it("replaces with a list", () => {
      const arr = new ArrayListV2([5, 10, 15])
      arr.replace(1, new ArrayListV2([100]))
      expect(arr.getInner()).toStrictEqual([5, 100, 15])
    })
    it("replaces with empty items removes the item", () => {
      const arr = new ArrayListV2([5, 10, 15])
      arr.replace(1, [])
      expect(arr.getInner()).toStrictEqual([5, 15])
    })
    it("respects capacity", () => {
      const arr = new ArrayListV2([5, 10, 15], 3)
      expect(() => arr.replace(1, [1, 2, 3])).toThrow(ListMaxCapacityCrossedError)
      expect(arr.getInner()).toStrictEqual([5, 10, 15])
    })
  })

  describe("replaceFrom()", () => {
    it("on empty throws", () => {
      const arr = new ArrayListV2()
      expect(() => arr.replaceFrom(undefined)).toThrow(InvalidIndexError)
      expect(() => arr.replaceFrom(-1)).toThrow(IndexOutOfBoundError)
      expect(() => arr.replaceFrom(0)).toThrow(IndexOutOfBoundError)
    })
    it("replaces items from start", () => {
      const arr = new ArrayListV2([5, 10, 15, 20, 25])
      arr.replaceFrom(-2, [100, 101])
      expect(arr.getInner()).toStrictEqual([5, 10, 15, 100, 101])
    })
    it("replaces with a different length", () => {
      const arr = new ArrayListV2([5, 10, 15, 20, 25])
      arr.replaceFrom(1, new ArrayListV2([100, 101]))
      expect(arr.getInner()).toStrictEqual([5, 100, 101, 20, 25])
    })
    it("expands when replacing the tail", () => {
      const arr = new ArrayListV2([1, 2, 3])
      arr.replaceFrom(1, [4, 5, 6, 7])
      expect(arr.getInner()).toStrictEqual([1, 4, 5, 6, 7])
    })
  })

  describe("push()", () => {
    it("pushes several items", () => {
      const arr = new ArrayListV2([1])
      arr.push(2, 3, undefined)
      expect(arr.getInner()).toStrictEqual([1, 2, 3, undefined])
      expect(arr.size()).toBe(4)
    })
    it("respects capacity", () => {
      const arr = new ArrayListV2([1, 2], 2)
      expect(() => arr.push(3)).toThrow(ListMaxCapacityCrossedError)
      expect(arr.getInner()).toStrictEqual([1, 2])
    })
  })

  describe("concat()", () => {
    it("adds arrays and lists", () => {
      const arr = new ArrayListV2([5])
      arr.concat([1], new ArrayListV2([2]))
      expect(arr.getInner()).toStrictEqual([5, 1, 2])
      expect(arr.size()).toBe(3)
    })
    it("ignores undefined", () => {
      const arr = new ArrayListV2([5])
      arr.concat(undefined)
      expect(arr.getInner()).toStrictEqual([5])
    })
    it("respects capacity without mutating on error", () => {
      const arr = new ArrayListV2([5], 2)
      expect(() => arr.concat([1, 2])).toThrow(ListMaxCapacityCrossedError)
      expect(arr.getInner()).toStrictEqual([5])
    })
  })

  describe("double()", () => {
    it("duplicates content", () => {
      const arr = new ArrayListV2([1, 2])
      expect(arr.double().getInner()).toStrictEqual([1, 2, 1, 2])
      expect(arr.size()).toBe(4)
    })
    it("empty is unchanged", () => {
      const arr = new ArrayListV2()
      expect(arr.double()).toBe(arr)
      expect(arr.size()).toBe(0)
    })
    it("respects capacity", () => {
      const arr = new ArrayListV2([1, 2], 3)
      expect(() => arr.double()).toThrow(ListMaxCapacityCrossedError)
      expect(arr.getInner()).toStrictEqual([1, 2])
    })
  })

  describe("in-place operations keep the provided array instance", () => {
    it("mutates the raw array for insert/replace/push/concat/double", () => {
      const raw = [1, 3]
      const arr = new ArrayListV2(raw)
      arr.insert(1, [2])
      expect(raw).toStrictEqual([1, 2, 3])
      arr.replace(0, [7, 8])
      expect(raw).toStrictEqual([7, 8, 2, 3])
      arr.replaceFrom(1, [4])
      expect(raw).toStrictEqual([7, 4, 2, 3])
      arr.push(5)
      expect(raw).toStrictEqual([7, 4, 2, 3, 5])
      arr.concat([6])
      expect(raw).toStrictEqual([7, 4, 2, 3, 5, 6])
      arr.double()
      expect(raw).toStrictEqual([7, 4, 2, 3, 5, 6, 7, 4, 2, 3, 5, 6])
    })
  })

  describe("sort() and sortWith()", () => {
    it("on empty does nothing", () => {
      const arr = new ArrayListV2()
      arr.sort(compareNumbers)
      expect(arr.size()).toBe(0)
    })
    it("sorts numbers", () => {
      const arr = new ArrayListV2([10, 6, 33, 85, 6, 5, 6])
      arr.sort(compareNumbers)
      expect(arr.getInner()).toStrictEqual([5, 6, 6, 6, 10, 33, 85])
    })
    it("sorts strings", () => {
      const arr = new ArrayListV2(["10", "6", "33", "85", "6", "5", "6"])
      arr.sort(compareStrings)
      expect(arr.getInner()).toStrictEqual(["10", "33", "5", "6", "6", "6", "85"])
    })
    it("sorts objects by key", () => {
      const gen = (i: number) => ({val: i})
      const arr = new ArrayListV2([gen(10), gen(6), gen(33), gen(6), gen(5)])
      arr.sortWith("val")
      expect(arr.getInner()).toStrictEqual([gen(5), gen(6), gen(6), gen(10), gen(33)])
    })
  })

  describe("reverse()", () => {
    it("reverses content", () => {
      const arr = new ArrayListV2([1, 2, 3])
      expect(arr.reverse().getInner()).toStrictEqual([3, 2, 1])
    })
    it("on empty does nothing", () => {
      const arr = new ArrayListV2()
      expect(arr.reverse().size()).toBe(0)
    })
  })
})
