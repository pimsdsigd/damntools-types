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
