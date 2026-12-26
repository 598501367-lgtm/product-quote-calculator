export type Kind = 'fence' | 'barrier' | 'enclosure'
export type Config = {
  kind: Kind
  height: number
  span: number
  corners: number
  ral: string
  swing: boolean
  slide: boolean
  distributor: boolean
  freight: boolean
  install: boolean
  margin: number
  extras: Record<string, number>
}
export interface Part {
  key: string
  sku: string
  name: string
  spec: string
  ral: string
  qty: number
  auto: number
  unit: number
  cost: number
  kg: number
  note: string
}
export interface SalesLine {
  name: string
  detail: string
  amount: number
}
export interface Quote {
  id: string
  issued: string
  valid: string
  product: string
  finish: string
  terms: string
  config: Config
  parts: Part[]
  lines: SalesLine[]
  panels: number
  posts: number
  bolts: number
  netSpan: number
  leafWidth: number
  weight: number
  materials: number
  freight: number
  installation: number
  cost: number
  price: number
  profit: number
  actual: number
  needsReview: boolean
}
// USD values in integer cents. kg per unit; distances in metres; margin and actual in percentage points.
// Finish description includes "RAL 1023". Issued/valid already formatted in English. All lines contain outward-facing prices only.
