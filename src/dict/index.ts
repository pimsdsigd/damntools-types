import {KV} from "./KV"

export * from "./KV"
export * from "./StaticKV"
export * from "./MapKV"

Object.defineProperty(Object.prototype, "toKV", {
  value: function () {
    return KV.from(this)
  },
  configurable: true
})
