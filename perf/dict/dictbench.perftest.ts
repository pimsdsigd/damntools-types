import {Perf} from "@damntools.fr/performer"
import {KV, MapKV} from "../../src"
import {Dict} from "../../src/core"

type DictKey = string | number
type KeySpec = "number-contiguous" | "number-sparse" | "string-contiguous"

type Entry = {
  key: DictKey
  value: number
}

type Probe = {
  key: DictKey
  value: number
}

type IterationInfo = {
  iteration: number
}

type TestFunction = (info: IterationInfo) => void

type CompareSpec = {
  name: string
  fn: TestFunction
}

type FullFixture = {
  keys: Array<DictKey>
  object: any
  rawMap: Map<DictKey, number>
  entries: Array<[DictKey, number]>
  mapKv: MapKV<DictKey, number>
  kv: Dict<DictKey, number>
  probes: Array<Probe>
  missingKey: DictKey
}

type PointFixture = {
  mapKv: MapKV<DictKey, number>
  kv: Dict<DictKey, number>
  probes: Array<Probe>
  missingKey: DictKey
}

const SMALL_COUNT = 10
const BIG_COUNT = 100_000
const PROBE_LENGTH = 256
const PROBE_MASK = PROBE_LENGTH - 1

let sink: any = 0

const makeKeys = (spec: KeySpec, count: number): Array<DictKey> => {
  if (spec === "number-contiguous") {
    return Array.from({length: count}, (_, index) => index)
  }
  if (spec === "number-sparse") {
    return Array.from({length: count}, (_, index) => index * 1000 + 1)
  }
  return Array.from({length: count}, (_, index) => `k${index}`)
}

const missingKeyFor = (spec: KeySpec): DictKey =>
  spec === "number-contiguous" || spec === "number-sparse"
    ? -1
    : "__missing__"

const buildProbes = (keys: Array<DictKey>, count: number): Array<Probe> => {
  const probes = new Array<Probe>(PROBE_LENGTH)
  for (let index = 0; index < PROBE_LENGTH; index++) {
    const sourceIndex = Math.floor((index * count) / PROBE_LENGTH)
    probes[index] = {
      key: keys[sourceIndex],
      value: sourceIndex
    }
  }
  return probes
}

const addTest = (
  name: string,
  testFn: TestFunction,
  compares: Array<CompareSpec>
): void => {
  Perf.test(name)
    .I100K()
    .Repeat(10)
    .Sync(describe => {
      describe.Test(testFn)
      for (const compare of compares) {
        describe.Compare(compare.name, compare.fn)
      }
    })
}

const addKVCompareTest = (
  name: string,
  testFn: TestFunction,
  kvFn: TestFunction
): void => {
  addTest(name, testFn, [{name: "KV", fn: kvFn}])
}

const createFullFixture = (spec: KeySpec, count: number): FullFixture => {
  const keys = makeKeys(spec, count)
  const object: any = {}
  const rawMap = new Map<DictKey, number>()
  const entries = new Array<[DictKey, number]>(count)

  for (let index = 0; index < count; index++) {
    const key = keys[index]
    rawMap.set(key, index)
    object[key] = index
    entries[index] = [key, index]
  }

  return {
    keys,
    object,
    rawMap,
    entries,
    mapKv: MapKV.from<DictKey, number>(rawMap),
    kv: KV.from<DictKey, number>(object),
    probes: buildProbes(keys, count),
    missingKey: missingKeyFor(spec)
  }
}

const createPointFixture = (spec: KeySpec, count: number): PointFixture => {
  const keys = makeKeys(spec, count)
  const mapKv = MapKV.empty<DictKey, number>()
  const kv = KV.empty<DictKey, number>()

  for (let index = 0; index < count; index++) {
    const key = keys[index]
    mapKv.put(key, index)
    kv.put(key, index)
  }

  return {
    mapKv,
    kv,
    probes: buildProbes(keys, count),
    missingKey: missingKeyFor(spec)
  }
}

const collectByForEach = <K extends DictKey, V>(
  source: Map<K, V>
): Record<PropertyKey, V> => {
  const result: any = {}
  source.forEach((value, key) => {
    result[key] = value
  })
  return result
}

const collectByForOf = <K extends DictKey, V>(
  source: Map<K, V>
): Record<PropertyKey, V> => {
  const result: any = {}
  for (const [key, value] of source) {
    result[key] = value
  }
  return result
}

const KEY_SPECS: Array<KeySpec> = [
  "number-contiguous",
  "number-sparse",
  "string-contiguous"
]

Perf.group("dictbench", () => {
  Perf.group("collect", () => {
    for (const spec of KEY_SPECS) {
      const fixture = createFullFixture(spec, SMALL_COUNT)
      const rawMap = fixture.rawMap
      addTest(
        spec,
        () => {
          sink = fixture.mapKv.collect()
        },
        [
          {
            name: "KV",
            fn: () => {
              sink = fixture.kv.collect()
            }
          },
          {
            name: "fromEntries",
            fn: () => {
              sink = Object.fromEntries(rawMap)
            }
          },
          {
            name: "direct-forEach",
            fn: () => {
              sink = collectByForEach(rawMap)
            }
          },
          {
            name: "direct-forOf",
            fn: () => {
              sink = collectByForOf(rawMap)
            }
          }
        ]
      )
    }
  })

  Perf.group("construction", () => {
    for (const spec of KEY_SPECS) {
      const fixture = createFullFixture(spec, SMALL_COUNT)
      const firstKey = fixture.probes[0].key

      addTest(
        `${spec}/fromObject`,
        () => {
          sink = MapKV.from<DictKey, number>(fixture.object).get(firstKey)
        },
        [
          {
            name: "KV",
            fn: () => {
              sink = KV.from<DictKey, number>(fixture.object).get(firstKey)
            }
          },
          {
            name: "raw-newMap",
            fn: () => {
              sink = new Map<DictKey, number>(
                Object.entries(fixture.object) as Array<[DictKey, number]>
              ).get(firstKey)
            }
          }
        ]
      )

      addTest(
        `${spec}/fromMap`,
        () => {
          sink = MapKV.from<DictKey, number>(fixture.rawMap).get(firstKey)
        },
        [
          {
            name: "KV",
            fn: () => {
              sink = KV.from<DictKey, number>(fixture.object).get(firstKey)
            }
          },
          {
            name: "raw-newMap",
            fn: () => {
              sink = new Map(fixture.rawMap).get(firstKey)
            }
          },
          {
            name: "wrap",
            fn: () => {
              sink = MapKV.wrap(fixture.rawMap).get(firstKey)
            }
          }
        ]
      )

      addTest(
        `${spec}/fromEntries`,
        () => {
          sink = MapKV.fromEntries<DictKey, number>(fixture.entries).get(firstKey)
        },
        [
          {
            name: "KV",
            fn: () => {
              sink = KV.from<DictKey, number>(fixture.object).get(firstKey)
            }
          },
          {
            name: "raw-newMap",
            fn: () => {
              sink = new Map<DictKey, number>(fixture.entries).get(firstKey)
            }
          }
        ]
      )
    }
  })

  Perf.group("equals", () => {
    for (const spec of KEY_SPECS) {
      const fixture = createFullFixture(spec, SMALL_COUNT)
      const keys = fixture.keys
      const mapEqual = fixture.mapKv.copy()
      const kvEqual = fixture.kv.copy()
      const mapFirstMismatch = fixture.mapKv.copy().put(keys[0], -1)
      const kvFirstMismatch = fixture.kv.copy().put(keys[0], -1)
      const mapLastMismatch = fixture.mapKv
        .copy()
        .put(keys[keys.length - 1], -1)
      const kvLastMismatch = fixture.kv
        .copy()
        .put(keys[keys.length - 1], -1)

      addKVCompareTest(
        `${spec}/equal`,
        () => {
          sink = fixture.mapKv.equals(mapEqual)
        },
        () => {
          sink = fixture.kv.equals(kvEqual)
        }
      )

      addKVCompareTest(
        `${spec}/first-mismatch`,
        () => {
          sink = fixture.mapKv.equals(mapFirstMismatch)
        },
        () => {
          sink = fixture.kv.equals(kvFirstMismatch)
        }
      )

      addKVCompareTest(
        `${spec}/last-mismatch`,
        () => {
          sink = fixture.mapKv.equals(mapLastMismatch)
        },
        () => {
          sink = fixture.kv.equals(kvLastMismatch)
        }
      )
    }
  })

  Perf.group("search", () => {
    for (const spec of KEY_SPECS) {
      const fixture = createFullFixture(spec, SMALL_COUNT)
      const lastValue = SMALL_COUNT - 1
      const matchFirst = (entry: Entry): boolean => entry.value === 0
      const matchLast = (entry: Entry): boolean => entry.value === lastValue
      const matchMissing = (entry: Entry): boolean => entry.value === -1

      addKVCompareTest(
        `${spec}/find-first`,
        () => {
          sink = fixture.mapKv.find(matchFirst)
        },
        () => {
          sink = fixture.kv.find(matchFirst)
        }
      )

      addKVCompareTest(
        `${spec}/find-last`,
        () => {
          sink = fixture.mapKv.find(matchLast)
        },
        () => {
          sink = fixture.kv.find(matchLast)
        }
      )

      addKVCompareTest(
        `${spec}/find-missing`,
        () => {
          sink = fixture.mapKv.find(matchMissing)
        },
        () => {
          sink = fixture.kv.find(matchMissing)
        }
      )

      addKVCompareTest(
        `${spec}/findOptional-first`,
        () => {
          sink = fixture.mapKv.findOptional(matchFirst)
        },
        () => {
          sink = fixture.kv.findOptional(matchFirst)
        }
      )

      addKVCompareTest(
        `${spec}/findOptional-missing`,
        () => {
          sink = fixture.mapKv.findOptional(matchMissing)
        },
        () => {
          sink = fixture.kv.findOptional(matchMissing)
        }
      )
    }
  })

  Perf.group("mutation-big", () => {
    for (const spec of ["number-contiguous", "string-contiguous"] as Array<KeySpec>) {
      const fixture = createPointFixture(spec, BIG_COUNT)
      const {mapKv, kv, probes, missingKey} = fixture

      addKVCompareTest(
        `${spec}/remove-miss`,
        () => {
          sink = mapKv.remove(missingKey)
        },
        () => {
          sink = kv.remove(missingKey)
        }
      )

      addKVCompareTest(
        `${spec}/put-existing`,
        info => {
          const probe = probes[info.iteration & PROBE_MASK]
          mapKv.put(probe.key, probe.value)
          sink = probe.value
        },
        info => {
          const probe = probes[info.iteration & PROBE_MASK]
          kv.put(probe.key, probe.value)
          sink = probe.value
        }
      )

      addKVCompareTest(
        `${spec}/remove-restore`,
        info => {
          const probe = probes[info.iteration & PROBE_MASK]
          mapKv.remove(probe.key).put(probe.key, probe.value)
          sink = probe.value
        },
        info => {
          const probe = probes[info.iteration & PROBE_MASK]
          kv.remove(probe.key).put(probe.key, probe.value)
          sink = probe.value
        }
      )
    }
  })

  Perf.group("bulk", () => {
    for (const spec of KEY_SPECS) {
      const fixture = createFullFixture(spec, SMALL_COUNT)
      const mapKvCopy = fixture.mapKv.copy()
      const kvCopy = fixture.kv.copy()

      addKVCompareTest(
        `${spec}/putAll-empty-map`,
        () => {
          sink = MapKV.empty<DictKey, number>()
            .putAll(fixture.rawMap)
            .size()
        },
        () => {
          sink = KV.empty<DictKey, number>()
            .putAll(fixture.object)
            .size()
        }
      )

      addKVCompareTest(
        `${spec}/putAll-empty-object`,
        () => {
          sink = MapKV.empty<DictKey, number>()
            .putAll(fixture.object)
            .size()
        },
        () => {
          sink = KV.empty<DictKey, number>()
            .putAll(fixture.object)
            .size()
        }
      )

      addKVCompareTest(
        `${spec}/putAll-nonempty`,
        () => {
          fixture.mapKv.putAll(fixture.rawMap)
          sink = fixture.mapKv.size()
        },
        () => {
          fixture.kv.putAll(fixture.object)
          sink = fixture.kv.size()
        }
      )

      addKVCompareTest(
        `${spec}/merge-empty`,
        () => {
          sink = MapKV.empty<DictKey, number>()
            .merge(fixture.mapKv)
            .size()
        },
        () => {
          sink = KV.empty<DictKey, number>()
            .merge(fixture.kv)
            .size()
        }
      )

      addKVCompareTest(
        `${spec}/merge-nonempty`,
        () => {
          fixture.mapKv.merge(mapKvCopy)
          sink = fixture.mapKv.size()
        },
        () => {
          fixture.kv.merge(kvCopy)
          sink = fixture.kv.size()
        }
      )
    }
  })

  Perf.group("loop-styles", () => {
    const fixture = createFullFixture("number-contiguous", SMALL_COUNT)
    const rawMap = fixture.rawMap
    addTest(
      "forEach",
      () => {
        let total = 0
        rawMap.forEach(value => {
          total += value
        })
        sink = total
      },
      [
        {
          name: "for-of",
          fn: () => {
            let total = 0
            for (const [, value] of rawMap) total += value
            sink = total
          }
        },
        {
          name: "keys-get",
          fn: () => {
            let total = 0
            for (const key of rawMap.keys()) {
              total += rawMap.get(key) as number
            }
            sink = total
          }
        }
      ]
    )
  })
})

void sink
