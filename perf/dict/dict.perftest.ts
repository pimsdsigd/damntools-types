import {Perf} from "@damntools.fr/performer"
import {KV, MapKV} from "../../src"
import {Dict} from "../../src/core"

type DictKey = string | number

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

type KeySpec = {
  name: string
  makeKeys: (count: number) => Array<DictKey>
  missingKey: DictKey
}

type SizeSpec = {
  name: string
  count: number
}

type ScenarioFixture = {
  mapKv: MapKV<DictKey, number>
  kv: Dict<DictKey, number>
  mapKvCopy?: MapKV<DictKey, number>
  kvCopy?: Dict<DictKey, number>
  probes: Array<Probe>
  missingKey: DictKey
  count: number
}

const SMALL_COUNT = 10
const BIG_COUNT = 100_000
const PROBE_LENGTH = 256
const PROBE_MASK = PROBE_LENGTH - 1

const KEY_SPECS: Array<KeySpec> = [
  {
    name: "number-contiguous",
    makeKeys: count =>
      Array.from({length: count}, (_, index) => index),
    missingKey: -1
  },
  {
    name: "number-sparse",
    makeKeys: count =>
      Array.from({length: count}, (_, index) => index * 1000 + 1),
    missingKey: -1
  },
  {
    name: "string-contiguous",
    makeKeys: count =>
      Array.from({length: count}, (_, index) => `k${index}`),
    missingKey: "__missing__"
  },
  {
    name: "string-sparse",
    makeKeys: count =>
      Array.from({length: count}, (_, index) => `k${index * 1000 + 1}`),
    missingKey: "__missing__"
  }
]

const SIZE_SPECS: Array<SizeSpec> = [
  {name: "small", count: SMALL_COUNT},
  {name: "big", count: BIG_COUNT}
]

const halfPredicate = (entry: Entry): boolean => entry.value % 2 === 0
const alwaysTrue = (): boolean => true
const increment = (value: number): number => value + 1
const mapKey = (key: DictKey): DictKey =>
  typeof key === "number" ? key + 1 : `${key}_mapped`

let sink: any = 0

const compareTest = (
  name: string,
  testFn: TestFunction,
  compareFn: TestFunction
): void => {
  Perf.test(name)
    .I100K()
    .Repeat(10)
    .Sync(describe =>
      describe
        .Test(testFn)
        .Compare("KV", compareFn)
    )
}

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

const createConstructionFixture = (
  keySpec: KeySpec,
  count: number
): {
  keys: Array<DictKey>
  map: Map<DictKey, number>
  object: any
  firstKey: DictKey
} => {
  const keys = keySpec.makeKeys(count)
  const map = new Map<DictKey, number>()
  const object: any = {}

  for (let index = 0; index < keys.length; index++) {
    map.set(keys[index], index)
    object[keys[index]] = index
  }

  return {
    keys,
    map,
    object,
    firstKey: keys[0]
  }
}

const createScenarioFixture = (
  keySpec: KeySpec,
  count: number,
  withCopies: boolean
): ScenarioFixture => {
  const keys = keySpec.makeKeys(count)
  const mapKv = MapKV.empty<DictKey, number>()
  const kv = KV.empty<DictKey, number>()

  for (let index = 0; index < count; index++) {
    const key = keys[index]
    mapKv.put(key, index)
    kv.put(key, index)
  }

  const fixture: ScenarioFixture = {
    mapKv,
    kv,
    probes: buildProbes(keys, count),
    missingKey: keySpec.missingKey,
    count
  }

  if (withCopies) {
    fixture.mapKvCopy = mapKv.copy()
    fixture.kvCopy = kv.copy()
  }

  return fixture
}

const registerConstructionTests = (): void => {
  for (const keySpec of KEY_SPECS) {
    const fixture = createConstructionFixture(keySpec, SMALL_COUNT)

    compareTest(
      `${keySpec.name}/from`,
      () => {
        sink = MapKV.from<DictKey, number>(fixture.map).get(fixture.firstKey)
      },
      () => {
        sink = KV.from<DictKey, number>(fixture.object).get(fixture.firstKey)
      }
    )

    compareTest(
      `${keySpec.name}/put-fill`,
      () => {
        const dict = MapKV.empty<DictKey, number>()
        for (let index = 0; index < fixture.keys.length; index++) {
          dict.put(fixture.keys[index], index)
        }
        sink = dict.size()
      },
      () => {
        const dict = KV.empty<DictKey, number>()
        for (let index = 0; index < fixture.keys.length; index++) {
          dict.put(fixture.keys[index], index)
        }
        sink = dict.size()
      }
    )
  }
}

const registerPointTests = (fixture: ScenarioFixture): void => {
  const {mapKv, kv, probes, missingKey} = fixture

  compareTest(
    "get-hit",
    info => {
      sink = mapKv.get(probes[info.iteration & PROBE_MASK].key)
    },
    info => {
      sink = kv.get(probes[info.iteration & PROBE_MASK].key)
    }
  )

  compareTest(
    "get-miss",
    () => {
      sink = mapKv.get(missingKey)
    },
    () => {
      sink = kv.get(missingKey)
    }
  )

  compareTest(
    "hasKey-hit",
    info => {
      sink = mapKv.hasKey(probes[info.iteration & PROBE_MASK].key)
    },
    info => {
      sink = kv.hasKey(probes[info.iteration & PROBE_MASK].key)
    }
  )

  compareTest(
    "hasKey-miss",
    () => {
      sink = mapKv.hasKey(missingKey)
    },
    () => {
      sink = kv.hasKey(missingKey)
    }
  )

  compareTest(
    "getOrDefault-hit",
    info => {
      const probe = probes[info.iteration & PROBE_MASK]
      sink = mapKv.getOrDefault(probe.key, -1)
    },
    info => {
      const probe = probes[info.iteration & PROBE_MASK]
      sink = kv.getOrDefault(probe.key, -1)
    }
  )

  compareTest(
    "put-existing",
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

  compareTest(
    "remove-restore",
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

const registerWholeMapTests = (fixture: ScenarioFixture): void => {
  const {mapKv, kv, probes, mapKvCopy, kvCopy, count} = fixture
  const lastValue = count - 1

  compareTest(
    "size",
    () => {
      sink = mapKv.size()
    },
    () => {
      sink = kv.size()
    }
  )

  compareTest(
    "keys",
    () => {
      sink = mapKv.keys().size()
    },
    () => {
      sink = kv.keys().size()
    }
  )

  compareTest(
    "values",
    () => {
      sink = mapKv.values().size()
    },
    () => {
      sink = kv.values().size()
    }
  )

  compareTest(
    "entries",
    () => {
      sink = mapKv.entries().size()
    },
    () => {
      sink = kv.entries().size()
    }
  )

  compareTest(
    "collect",
    () => {
      sink = mapKv.collect()
    },
    () => {
      sink = kv.collect()
    }
  )

  compareTest(
    "collectMap",
    () => {
      sink = mapKv.collectMap()
    },
    () => {
      sink = kv.collectMap()
    }
  )

  compareTest(
    "select-half",
    () => {
      sink = mapKv.select(halfPredicate).size()
    },
    () => {
      sink = kv.select(halfPredicate).size()
    }
  )

  compareTest(
    "count-half",
    () => {
      sink = mapKv.count(halfPredicate)
    },
    () => {
      sink = kv.count(halfPredicate)
    }
  )

  compareTest(
    "filter-keep-all",
    () => {
      mapKv.filter(alwaysTrue)
      sink = mapKv.size()
    },
    () => {
      kv.filter(alwaysTrue)
      sink = kv.size()
    }
  )

  compareTest(
    "mapValues",
    () => {
      sink = mapKv.mapValues(increment).size()
    },
    () => {
      sink = kv.mapValues(increment).size()
    }
  )

  compareTest(
    "mapKeys",
    () => {
      sink = mapKv.mapKeys(mapKey).size()
    },
    () => {
      sink = kv.mapKeys(mapKey).size()
    }
  )

  compareTest(
    "find-first",
    () => {
      sink = mapKv.find(entry => entry.value === probes[0].value)
    },
    () => {
      sink = kv.find(entry => entry.value === probes[0].value)
    }
  )

  compareTest(
    "find-last",
    () => {
      sink = mapKv.find(entry => entry.value === lastValue)
    },
    () => {
      sink = kv.find(entry => entry.value === lastValue)
    }
  )

  compareTest(
    "equals-equal",
    () => {
      sink = mapKv.equals(mapKvCopy)
    },
    () => {
      sink = kv.equals(kvCopy)
    }
  )
}

Perf.group("MapKV-vs-KV", () => {
  Perf.group("construction", () => {
    registerConstructionTests()
  })

  for (const sizeSpec of SIZE_SPECS) {
    for (const keySpec of KEY_SPECS) {
      Perf.group(`${keySpec.name}/${sizeSpec.name}`, () => {
        const fixture = createScenarioFixture(
          keySpec,
          sizeSpec.count,
          sizeSpec.name === "small"
        )
        registerPointTests(fixture)
        if (sizeSpec.name === "small") {
          registerWholeMapTests(fixture)
        }
      })
    }
  }
})

void sink
