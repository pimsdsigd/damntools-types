import {ListStream} from "./ListStream"
import {ArrayListV2} from "../../list/ArrayList/ArrayListV2"
import {Lists} from "../../utils"
import {compareNumbers} from "../../core"

const stream = <T>(array?: Array<T>) => new ListStream<T>(array)

describe("ListStream", () => {
  describe("constructor()", () => {
    it("defaults to an empty stream", () => {
      expect(stream().collectArray()).toStrictEqual([])
    })
  })

  describe("map / mapDefined / mapUndefined", () => {
    it("maps values with index and array", () => {
      const input = [1, 2, 3]
      const result = stream(input).map((v, i, a) => [v * 2, i, a === input])
      expect(result.collectArray()).toStrictEqual([
        [2, 0, true],
        [4, 1, true],
        [6, 2, true]
      ])
    })
    it("maps only defined values and keeps undefined ones", () => {
      const result = stream<any>([1, undefined, null, 0, "", 2]).mapDefined(v => `v:${v}`)
      expect(result.collectArray()).toStrictEqual(["v:1", undefined, null, "v:0", "v:", "v:2"])
    })
    it("maps undefined values using index and array", () => {
      const result = stream<any>([1, undefined, 0, null]).mapUndefined(
        (i, a) => `${i}/${a?.length}`
      )
      expect(result.collectArray()).toStrictEqual([1, "1/4", 0, "3/4"])
    })
  })

  describe("concat()", () => {
    it("concatenates without mutating sources", () => {
      const left = [1, 2]
      const right = stream([3, 4])
      const result = stream(left).concat(right)
      expect(result.collectArray()).toStrictEqual([1, 2, 3, 4])
      expect(left).toStrictEqual([1, 2])
      expect(right.collectArray()).toStrictEqual([3, 4])
    })
  })

  describe("reverse / sort / sortWith", () => {
    it("reverses a copy", () => {
      const input = [1, 2, 3]
      expect(stream(input).reverse().collectArray()).toStrictEqual([3, 2, 1])
      expect(input).toStrictEqual([1, 2, 3])
    })
    it("sorts numbers", () => {
      expect(stream([3, 1, 2]).sort(compareNumbers).collectArray()).toStrictEqual([1, 2, 3])
    })
    it("sorts strings with default comparator", () => {
      expect(stream(["b", "a", "c"]).sort().collectArray()).toStrictEqual(["a", "b", "c"])
    })
    it("sorts objects by key without mutating source", () => {
      const input = [{a: 3}, {a: 1}, {a: 2}]
      expect(stream(input).sortWith("a").collectArray()).toStrictEqual([
        {a: 1},
        {a: 2},
        {a: 3}
      ])
      expect(input).toStrictEqual([{a: 3}, {a: 1}, {a: 2}])
    })
  })

  describe("peek / peekDefined", () => {
    it("runs action on each item and returns a copy", () => {
      const seen: any[] = []
      const result = stream([1, 2, 3]).peek((v, i, a) => seen.push([v, i, a?.length]))
      expect(seen).toStrictEqual([
        [1, 0, 3],
        [2, 1, 3],
        [3, 2, 3]
      ])
      expect(result.collectArray()).toStrictEqual([1, 2, 3])
    })
    it("peekDefined skips undefined values", () => {
      const seen: any[] = []
      stream<any>([1, undefined, 0, null, false, "", 2]).peekDefined(v => seen.push(v))
      expect(seen).toStrictEqual([1, 0, false, "", 2])
    })
  })

  describe("filter / filterClass / filterPresent", () => {
    it("filters with predicate args", () => {
      const input = [1, 2, 3, 4]
      const predicate: any = (v: number, i: number, a: Array<number>) =>
        v % 2 === 0 && i < a.length
      const result = stream(input).filter(predicate)
      expect(result.collectArray()).toStrictEqual([2, 4])
    })
    it("filters by class", () => {
      class A {}
      class B extends A {}
      class C {}
      const a = new A()
      const b = new B()
      const c = new C()
      expect(stream<any>([a, b, c]).filterClass(B).collectArray()).toStrictEqual([b])
      expect(stream<any>([a, b, c]).filterClass(A, C).collectArray()).toStrictEqual([a, b, c])
      expect(stream<any>([a, b, c]).filterClass().collectArray()).toStrictEqual([])
    })
    it("filters present values", () => {
      const result = stream<any>([0, undefined, false, null, "", 1]).filterPresent()
      expect(result.collectArray()).toStrictEqual([0, false, "", 1])
    })
  })

  describe("unique / uniqueByKey", () => {
    it("keeps first occurrences", () => {
      expect(stream([1, 2, 1, 3, 2]).unique().collectArray()).toStrictEqual([1, 2, 3])
    })
    it("uses custom equality predicate", () => {
      const result = stream([{a: 1}, {a: 2}, {a: 1}]).unique((x, y) => x.a === y.a)
      expect(result.collectArray()).toStrictEqual([{a: 1}, {a: 2}])
    })
    it("uses key equality", () => {
      const result = stream([{a: 1, b: 1}, {a: 2, b: 2}, {a: 1, b: 3}]).uniqueByKey("a")
      expect(result.collectArray()).toStrictEqual([{a: 1, b: 1}, {a: 2, b: 2}])
    })
  })

  describe("flat / flatMap", () => {
    it("flattens one level by default", () => {
      expect(stream<any>([1, [2, [3]], [4]]).flat().collectArray()).toStrictEqual([1, 2, [3], 4])
    })
    it("flattens with explicit depth", () => {
      expect(stream<any>([1, [2, [3]]]).flat(0).collectArray()).toStrictEqual([1, [2, [3]]])
      expect(stream<any>([1, [2, [3]]]).flat(2).collectArray()).toStrictEqual([1, 2, 3])
      expect(stream<any>([1, [2, [3]]]).flat(Infinity).collectArray()).toStrictEqual([1, 2, 3])
    })
    it("flattens lists and streams", () => {
      expect(
        stream<any>([new ArrayListV2([1, 2]), stream([3, 4])]).flat().collectArray()
      ).toStrictEqual([1, 2, 3, 4])
      expect(
        stream<any>([new ArrayListV2([1, 2])]).flatMap((v: any) => new ArrayListV2(v)).collectArray()
      ).toStrictEqual([1, 2])
    })
    it("maps then flattens", () => {
      const depthOne = stream([1, 2]).flatMap(v => [v, v * 10])
      expect(depthOne.collectArray()).toStrictEqual([1, 10, 2, 20])
      const depthTwo = stream([1, 2]).flatMap((v: any) => [v, [v * 10]], 2)
      expect(depthTwo.collectArray()).toStrictEqual([1, 10, 2, 20])
    })
  })

  describe("searches", () => {
    it("every / some / none", () => {
      expect(stream([1, 2, 3]).every(v => v > 0)).toBe(true)
      expect(stream([1, 2, 3]).every(v => v > 1)).toBe(false)
      expect(stream([1, 2, 3]).some(v => v === 2)).toBe(true)
      expect(stream([1, 2, 3]).some(v => v === 4)).toBe(false)
      expect(stream([1, 2, 3]).none(v => v === 4)).toBe(true)
      expect(stream([1, 2, 3]).none(v => v > 0)).toBe(false)
      expect(stream([1, 2, 3]).none(v => v === 2)).toBe(true)
      expect(stream().every(() => true)).toBe(false)
      expect(stream().some(() => true)).toBe(false)
      expect(stream().none(() => true)).toBe(true)
    })

    it("find / findIndex / findOptional / findOrThrow", () => {
      expect(stream([1, 2, 3]).find(v => v > 1)).toBe(2)
      expect(stream([1, 2, 3]).find(v => v > 3)).toBeUndefined()
      expect(stream([1, 2, 3]).findIndex(v => v > 1)).toBe(1)
      expect(stream([1, 2, 3]).findIndex(v => v > 3)).toBe(-1)
      expect(stream([1, 2, 3]).findOptional(v => v === 2).get()).toBe(2)
      expect(stream([1, 2, 3]).findOptional(v => v === 4).isEmpty()).toBe(true)
      expect(stream([1, 2, 3]).findOrThrow(v => v === 3, () => new Error("missing"))).toBe(3)
      expect(() =>
        stream([1, 2, 3]).findOrThrow(v => v === 4, () => new Error("missing"))
      ).toThrow("missing")
    })

    it("findFirst / findFirstIndex", () => {
      expect(stream([1, 2, 3]).findFirst(v => v > 1).get()).toBe(2)
      expect(stream([1, 2, 3]).findFirst(v => v > 3).isEmpty()).toBe(true)
      expect(stream([1, 2, 3]).findFirst().get()).toBe(1)
      expect(stream().findFirst().isEmpty()).toBe(true)
      expect(stream([1, 2, 3]).findFirstIndex(v => v === 3)).toBe(2)
      expect(stream([1, 2, 3]).findFirstIndex()).toBe(-1)
      expect(stream().findFirstIndex(() => true)).toBe(-1)
    })

    it("findLast / findLastIndex", () => {
      expect(stream([1, 2, 3, 2]).findLast(v => v === 2).get()).toBe(2)
      expect(stream([1, 2, 3, 2]).findLast(v => v === 4).isEmpty()).toBe(true)
      expect(stream([1, 2, 3, 2]).findLast().get()).toBe(2)
      expect(stream().findLast().isEmpty()).toBe(true)
      expect(stream([1, 2, 3, 2]).findLastIndex(v => v === 2)).toBe(3)
      expect(stream([1, 2, 3, 2]).findLastIndex(v => v === 4)).toBe(-1)
      expect(stream([1, 2, 3, 2]).findLastIndex()).toBe(-1)
      expect(stream().findLastIndex(() => true)).toBe(-1)
    })
  })

  describe("count / countNotPresent", () => {
    it("counts all or matching items", () => {
      expect(stream([1, 2, 3, 4]).count()).toBe(4)
      expect(stream([1, 2, 3, 4]).count(v => v % 2 === 0)).toBe(2)
      expect(stream([1, 2, 3, 4]).count(v => v > 10)).toBe(0)
    })
    it("counts not present values", () => {
      expect(stream<any>([0, undefined, false, null, "", NaN, 1]).countNotPresent()).toBe(3)
    })
  })

  describe("join", () => {
    it("joins values", () => {
      expect(stream([1, 2, 3]).join("-")).toBe("1-2-3")
      expect(stream([1, 2, 3]).join()).toBe("1,2,3")
    })
  })

  describe("reduce / reduceRight", () => {
    it("reduces left and right", () => {
      expect(stream([1, 2, 3]).reduce((acc, v) => acc + v, 0)).toBe(6)
      expect(stream([1, 2, 3]).reduceRight((acc, v) => acc + v, "")).toBe("321")
    })
    it("keeps the two-argument callback signature", () => {
      let argCount = 0
      stream([1]).reduce(function (a) {
        argCount = arguments.length
        return a
      }, 0)
      expect(argCount).toBe(2)
    })
  })

  describe("collect / collectArray", () => {
    it("collects with a custom collector", () => {
      expect(stream([1, 2, 3]).collect(items => items.length)).toBe(3)
    })
    it("collectArray returns an independent copy", () => {
      const input = [1, 2]
      const result = stream(input).collectArray()
      result.push(3)
      expect(input).toStrictEqual([1, 2])
    })
  })

  describe("log", () => {
    it("returns the same stream", () => {
      const debug = jest.spyOn(console, "debug").mockImplementation(() => undefined)
      try {
        const s = stream([1, 2])
        expect(s.log("test")).toBe(s)
        expect(s.log("test", v => `v:${v}`)).toBe(s)
      } finally {
        debug.mockRestore()
      }
    })
  })

  describe("groupByKey()", () => {
    it("correctly groups", () => {
      const list = Lists.of(
        {a: 5, b: 1},
        {a: 4, b: 2},
        {a: 5, b: 3},
        {a: null, b: 3}
      )
      const groupBy = list.stream().groupByKey("a")
      expect(groupBy.get("5").size()).toBe(2)
      expect(groupBy.get("4").size()).toBe(1)
      expect(groupBy.get("undefined").size()).toBe(1)
    })
  })

  describe("groupByFunction()", () => {
    it("correctly groups", () => {
      const list = Lists.of(
        {a: 5, b: 1},
        {a: 4, b: 2},
        {a: 5, b: 3},
        {a: null, b: 3}
      )
      const groupBy = list.stream().groupByFunction(i => i.a)
      expect(groupBy.get(5).size()).toBe(2)
      expect(groupBy.get(4).size()).toBe(1)
      expect(groupBy.get(undefined).size()).toBe(1)
    })
  })

  describe("collectList()", () => {
    it("correctly collectList", () => {
      const list = new ListStream([15, 12]).collectList()
      expect(list.size()).toBe(2)
      expect(list.get(0)).toBe(15)
      expect(list.get(1)).toBe(12)
    })
  })
})
