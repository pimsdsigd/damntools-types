import {MapKV} from "./MapKV"
import {KV} from "../KV"
import {Optional} from "../../optional"
import {isDict} from "../../core"

describe("MapKV", () => {
  describe("constructor()", () => {
    it("not defined initializes empty", () => {
      const dict = MapKV.empty()
      expect(dict.size()).toBe(0)
    })

    it("obj initializes", () => {
      const dict = MapKV.from({a: 5})
      expect(dict.size()).toBe(1)
      expect(dict.get("a")).toBe(5)
    })

    it("Map initializes and copies", () => {
      const source = new Map([["a", 5]])
      const dict = MapKV.from(source)
      source.set("a", 10)
      expect(dict.get("a")).toBe(5)
    })

    it("is recognized as a dict", () => {
      expect(isDict(MapKV.empty())).toBeTruthy()
    })

    it("builds from entries", () => {
      const dict = MapKV.fromEntries<string, number>([
        ["a", 5],
        ["b", 10]
      ])
      expect(dict.size()).toBe(2)
      expect(dict.get("b")).toBe(10)
    })

    it("wraps a map without copying", () => {
      const source = new Map<string, number>([["a", 5]])
      const dict = MapKV.wrap(source)
      source.set("b", 10)
      expect(dict.get("b")).toBe(10)
    })
  })

  describe("put()/putAll()/merge()/clear()/remove()", () => {
    it("puts values including undefined", () => {
      const dict = MapKV.empty<string, number | undefined>()
      dict.put("a", undefined)
      expect(dict.size()).toBe(1)
      expect(dict.hasKey("a")).toBeTruthy()
      expect(dict.get("a")).toBeUndefined()
    })

    it("putAll accepts objects and maps", () => {
      const dict = MapKV.empty<string, number>()
      dict.putAll({a: 5}, new Map([["b", 10]]))
      expect(dict.size()).toBe(2)
      expect(dict.get("a")).toBe(5)
      expect(dict.get("b")).toBe(10)
    })

    it("merges other dicts", () => {
      const dict = MapKV.from<string, number>({a: 5})
      dict.merge(KV.from({b: 10}), MapKV.from({c: 20}))
      expect(dict.size()).toBe(3)
      expect(dict.get("c")).toBe(20)
      const empty = MapKV.empty<string, number>().merge(KV.from({d: 30}))
      expect(empty.get("d")).toBe(30)
    })

    it("removes and clears", () => {
      const dict = MapKV.from({a: 5, b: 10})
      dict.remove("a")
      expect(dict.size()).toBe(1)
      expect(dict.hasKey("a")).toBe(false)
      dict.clear()
      expect(dict.size()).toBe(0)
    })
  })

  describe("accessors", () => {
    it("gets default and optional values", () => {
      const dict = MapKV.from<string, number>({a: 5})
      expect(dict.getOrDefault("a", 10)).toBe(5)
      expect(dict.getOrDefault("b", 10)).toBe(10)
      const withUndefined = MapKV.from<string, number | undefined>({u: undefined})
      expect(withUndefined.getOrDefault("u", 10)).toBeUndefined()
      expect(dict.getOptional("a").get()).toBe(5)
      expect(dict.getOptional("b")).toStrictEqual(Optional.empty())
    })

    it("collects keys, values, entries and copies", () => {
      const dict = MapKV.from({a: 5, b: 10})
      expect(dict.keys().getInner()).toStrictEqual(["a", "b"])
      expect(dict.values().getInner()).toStrictEqual([5, 10])
      expect(dict.entries().getInner()).toStrictEqual([
        {key: "a", value: 5},
        {key: "b", value: 10}
      ])
      expect(dict.collect()).toStrictEqual({a: 5, b: 10})
      const copy = dict.copy()
      copy.put("a", 50)
      expect(dict.get("a")).toBe(5)
    })

    it("collectMap returns a copy", () => {
      const dict = MapKV.from({a: 5})
      const map = dict.collectMap()
      expect(map instanceof Map).toBeTruthy()
      map.set("a", 10)
      expect(dict.get("a")).toBe(5)
    })

    it("collect handles __proto__ and symbols as own properties", () => {
      const symbol = Symbol("s")
      const dict = MapKV.empty<string | symbol, number>()
      dict.put("__proto__", 1)
      dict.put(symbol, 2)
      const collected = dict.collect()
      expect(Object.prototype.hasOwnProperty.call(collected, "__proto__")).toBeTruthy()
      expect(collected["__proto__" as any]).toBe(1)
      expect(collected[symbol as any]).toBe(2)
    })

    it("toString serializes defined values", () => {
      const dict = MapKV.from({a: 5, b: 10})
      expect(dict.toString()).toBe('{"a":5,"b":10}')
    })

    it("checks elements", () => {
      const dict = MapKV.empty()
      expect(dict.isEmpty()).toBeTruthy()
      expect(dict.hasElements()).toBeFalsy()
      dict.put("a", 5)
      expect(dict.isEmpty()).toBeFalsy()
      expect(dict.hasElements()).toBeTruthy()
    })
  })

  describe("transformations", () => {
    it("maps values and keys", () => {
      const dict = MapKV.from({a: 5, b: 10})
      expect(dict.mapValues(v => v * 2).collect()).toStrictEqual({a: 10, b: 20})
      expect(dict.mapKeys(k => k.toUpperCase()).collect()).toStrictEqual({A: 5, B: 10})
      expect(dict.map((k, v) => ({key: k + k, value: v})).collect()).toStrictEqual({
        aa: 5,
        bb: 10
      })
    })

    it("selects, counts and filters", () => {
      const dict = MapKV.from({a: 5, b: 10})
      expect(dict.select(e => e.value === 10).collect()).toStrictEqual({b: 10})
      expect(dict.count(e => typeof e.value === "number")).toBe(2)
      dict.filter(e => e.value === 10)
      expect(dict.collect()).toStrictEqual({b: 10})
    })

    it("finds entries", () => {
      const dict = MapKV.from({a: 5, b: 10})
      expect(dict.find(e => e.value === 10)).toBe(10)
      expect(dict.find(e => e.value === 30)).toBeUndefined()
      expect(dict.findOptional(e => e.value === 10).get()).toBe(10)
      expect(dict.findOptional(e => e.value === 30)).toStrictEqual(Optional.empty())
    })

    it("compares dicts", () => {
      const dict = MapKV.from<string, number>({a: 5, b: 10})
      expect(dict.equals(MapKV.from<string, number>({a: 5, b: 10}))).toBeTruthy()
      expect(dict.equals(KV.from<string, number>({a: 5, b: 10}))).toBeTruthy()
      expect(dict.equals(MapKV.from<string, number>({a: 5}))).toBeFalsy()
      expect(dict.equals(MapKV.from<string, number>({a: 5, b: 11}))).toBeFalsy()
    })
  })
})
