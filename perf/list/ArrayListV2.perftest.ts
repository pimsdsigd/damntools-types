import {Perf} from "@damntools.fr/performer"
import {ArrayList} from "../../src/list/ArrayList/ArrayList"
import {ArrayListV2} from "../../src/list/ArrayList/ArrayListV2"
import {compareNumbers} from "../../src/core"

type IterationInfo = {
  iteration: number
}

type TestFunction = (info: IterationInfo) => void

type TestSpec = {
  name: string
  testFn: TestFunction
  compareFn: TestFunction
}

const SMALL_COUNT = 10
const ACCESS_COUNT = 100_000
const MUTATION_COUNT = 16
const ACCESS_INDEX = ACCESS_COUNT / 2
const MUTATION_INDEX = 4
const LAST_MUTATION_INDEX = MUTATION_COUNT - 1

let sink: any = 0

const makeNumbers = (count: number, start = 0): Array<number> => {
  const array = new Array<number>(count)
  for (let index = 0; index < count; index++) array[index] = start + index
  return array
}

const makeObjects = (count: number): Array<{val: number}> => {
  const array = new Array<{val: number}>(count)
  for (let index = 0; index < count; index++) array[index] = {val: count - index}
  return array
}

const addComparison = (spec: TestSpec): void => {
  Perf.test(spec.name)
    .I100K()
    .Repeat(10)
    .Sync(describe => {
      describe.Test(spec.testFn).Compare("V1", spec.compareFn)
    })
}

const addPair = (
  name: string,
  oldFixture: any,
  newFixture: any,
  run: (fixture: any) => void
): void => {
  addComparison({
    name,
    testFn: () => run(newFixture),
    compareFn: () => run(oldFixture)
  })
}

Perf.group("ArrayListV2-vs-ArrayList", () => {
  const accessArray = makeNumbers(ACCESS_COUNT)
  const oldAccess = new ArrayList<number>(accessArray)
  const newAccess = new ArrayListV2<number>(accessArray)

  const smallArray = makeNumbers(SMALL_COUNT)
  const oldSmall = new ArrayList<number>(smallArray)
  const newSmall = new ArrayListV2<number>(smallArray)

  const objectArray = makeObjects(SMALL_COUNT)
  const oldObjects = new ArrayList<any>(objectArray)
  const newObjects = new ArrayListV2<any>(objectArray)

  Perf.group("access", () => {
    addPair("get/hit", oldAccess, newAccess, list => {
      sink = list.get(ACCESS_INDEX)
    })

    addPair("get/negative", oldAccess, newAccess, list => {
      sink = list.get(-1)
    })

    addPair("getOptional/valid", oldAccess, newAccess, list => {
      sink = list.getOptional(ACCESS_INDEX).orElseUndefined()
    })

    addPair("getOptional/invalid", oldAccess, newAccess, list => {
      sink = list.getOptional(ACCESS_COUNT).orElseUndefined()
    })

    addPair("first", oldAccess, newAccess, list => {
      sink = list.first().orElseUndefined()
    })

    addPair("last", oldAccess, newAccess, list => {
      sink = list.last().orElseUndefined()
    })

    addPair("size", oldAccess, newAccess, list => {
      sink = list.size()
    })

    addPair("isEmpty", oldAccess, newAccess, list => {
      sink = list.isEmpty()
    })

    addPair("includes/miss", oldSmall, newSmall, list => {
      sink = list.includes(SMALL_COUNT)
    })

    addPair("includes/hit-last", oldSmall, newSmall, list => {
      sink = list.includes(SMALL_COUNT - 1)
    })

    addPair("indexOf/miss", oldSmall, newSmall, list => {
      sink = list.indexOf(SMALL_COUNT).orElseUndefined()
    })

    addPair("indexOf/hit-last", oldSmall, newSmall, list => {
      sink = list.indexOf(SMALL_COUNT - 1).orElseUndefined()
    })
  })

  Perf.group("iteration", () => {
    const forEachAction = (value: number, index: number, array: Array<number>) => {
      sink = value + index + array.length
    }

    addPair("forEach", oldSmall, newSmall, list => {
      list.forEach(forEachAction)
    })
  })

  Perf.group("copy", () => {
    addPair("getInner", oldSmall, newSmall, list => {
      sink = list.getInner()
    })

    addPair("copy", oldSmall, newSmall, list => {
      sink = list.copy()
    })

    addComparison({
      name: "stream",
      testFn: () => {
        sink = new ArrayListV2<number>(smallArray).stream().collectArray()
      },
      compareFn: () => {
        sink = new ArrayList<number>(smallArray).stream().collectArray()
      }
    })

    addComparison({
      name: "sub/range",
      testFn: () => {
        sink = new ArrayListV2<number>(smallArray).sub(2, 7).getInner()
      },
      compareFn: () => {
        sink = new ArrayList<number>(smallArray).sub(2, 7).getInner()
      }
    })

    addComparison({
      name: "clear",
      testFn: () => {
        sink = new ArrayListV2<number>(smallArray).clear().size()
      },
      compareFn: () => {
        sink = new ArrayList<number>(smallArray).clear().size()
      }
    })
  })

  Perf.group("ordering", () => {
    const scrambled = [7, 2, 9, 0, 5, 1, 8, 3, 6, 4]
    const oldSort = new ArrayList<number>(scrambled.slice())
    const newSort = new ArrayListV2<number>(scrambled.slice())

    addPair("sort/numbers", oldSort, newSort, list => {
      list.sort(compareNumbers)
      list.reverse()
      sink = list.size()
    })

    const oldObjectsSort = new ArrayList<any>(makeObjects(SMALL_COUNT))
    const newObjectsSort = new ArrayListV2<any>(makeObjects(SMALL_COUNT))

    addPair("sortWith", oldObjectsSort, newObjectsSort, list => {
      list.sortWith("val")
      list.reverse()
      sink = list.size()
    })

    const oldReverse = new ArrayList<number>(makeNumbers(SMALL_COUNT))
    const newReverse = new ArrayListV2<number>(makeNumbers(SMALL_COUNT))

    addPair("reverse", oldReverse, newReverse, list => {
      list.reverse()
      sink = list.size()
    })
  })

  Perf.group("mutation", () => {
    const items = makeNumbers(8, 100)
    const originalSegment = makeNumbers(8, MUTATION_INDEX)
    const deleteSegment = makeNumbers(6, 4)
    const tailSegment = makeNumbers(6, 10)

    const addMutation = (name: string, action: (list: any) => void): void => {
      const oldList = new ArrayList<number>(makeNumbers(MUTATION_COUNT))
      const newList = new ArrayListV2<number>(makeNumbers(MUTATION_COUNT))
      addComparison({
        name,
        testFn: () => {
          action(newList)
          sink = newList.size()
        },
        compareFn: () => {
          action(oldList)
          sink = oldList.size()
        }
      })
    }

    addMutation("push/one", list => {
      list.push(999)
      list.delete(MUTATION_COUNT)
    })

    addMutation("push/many", list => {
      list.push(...items)
      list.delete(MUTATION_COUNT)
    })

    addMutation("insert/many", list => {
      list.insert(MUTATION_INDEX, items)
      list.delete(MUTATION_INDEX, MUTATION_INDEX + items.length)
    })

    addMutation("replace/one", list => {
      list.replace(MUTATION_INDEX, [999])
    })

    addMutation("replace/many", list => {
      list.replace(LAST_MUTATION_INDEX, items)
      list.delete(LAST_MUTATION_INDEX)
      list.push(LAST_MUTATION_INDEX)
    })

    addMutation("replaceFrom/same-length", list => {
      list.replaceFrom(MUTATION_INDEX, items)
      list.replaceFrom(MUTATION_INDEX, originalSegment)
    })

    addMutation("remove/middle", list => {
      list.remove(8)
      list.insert(8, [8])
    })

    addMutation("remove/last", list => {
      list.remove(-1)
      list.push(LAST_MUTATION_INDEX)
    })

    addMutation("delete/range", list => {
      list.delete(4, 10)
      list.insert(4, deleteSegment)
    })

    addMutation("delete/tail", list => {
      list.delete(10)
      list.push(...tailSegment)
    })

    addMutation("concat/array", list => {
      list.concat(items)
      list.delete(MUTATION_COUNT)
    })

    addMutation("double", list => {
      list.double()
      list.delete(MUTATION_COUNT)
    })

    const oldItems = new ArrayList<number>(items)
    const newItems = new ArrayListV2<number>(items)
    const oldConcatTarget = new ArrayList<number>(makeNumbers(MUTATION_COUNT))
    const newConcatTarget = new ArrayListV2<number>(makeNumbers(MUTATION_COUNT))

    addComparison({
      name: "concat/list",
      testFn: () => {
        newConcatTarget.concat(newItems)
        newConcatTarget.delete(MUTATION_COUNT)
        sink = newConcatTarget.size()
      },
      compareFn: () => {
        oldConcatTarget.concat(oldItems)
        oldConcatTarget.delete(MUTATION_COUNT)
        sink = oldConcatTarget.size()
      }
    })
  })
})

void sink
