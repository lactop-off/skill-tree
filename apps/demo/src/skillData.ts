import type { SkillNode } from '@skill-tree/core'

/** Payload carried on every node — purely user-defined (the engine ignores it). */
export interface LifeSkill {
  title: string
  description: string
  x: number
  y: number
}

/**
 * "人生スキルツリー" — a small DAG that exercises every requirement form:
 * - plain prerequisites (string)
 * - multi-rank nodes + `{ node, rank }` gates
 * - AND (`all`) and OR (`any`)
 * - a cumulative `{ points }` threshold gate
 */
export const LIFE_SKILLS: SkillNode<LifeSkill>[] = [
  {
    id: 'foundation',
    data: { title: '自己認識', description: '全ての土台。まずは自分を知ることから。', x: 430, y: 60 },
  },
  {
    id: 'exercise',
    requires: 'foundation',
    maxRank: 3,
    data: { title: '運動習慣', description: '多段ランク。鍛えるほど体力の前提を満たす。', x: 110, y: 200 },
  },
  {
    id: 'nutrition',
    requires: 'foundation',
    data: { title: '栄養管理', description: 'バランスの取れた食事。', x: 270, y: 200 },
  },
  {
    id: 'reading',
    requires: 'foundation',
    maxRank: 3,
    data: { title: '読書習慣', description: '多段ランク。積むほど教養の前提を満たす。', x: 470, y: 200 },
  },
  {
    id: 'logic',
    requires: 'foundation',
    data: { title: '論理思考', description: '筋道を立てて考える力。', x: 620, y: 200 },
  },
  {
    id: 'listening',
    requires: 'foundation',
    data: { title: '傾聴', description: '相手の話を聴く力。', x: 770, y: 200 },
  },
  {
    id: 'fitness',
    cost: 2,
    requires: { all: [{ node: 'exercise', rank: 2 }, 'nutrition'] },
    data: { title: '体力', description: 'AND: 運動Rank2 かつ 栄養管理。', x: 190, y: 345 },
  },
  {
    id: 'erudition',
    cost: 2,
    requires: { all: [{ node: 'reading', rank: 2 }, 'logic'] },
    data: { title: '教養', description: 'AND: 読書Rank2 かつ 論理思考。', x: 545, y: 345 },
  },
  {
    id: 'network',
    requires: { points: 6 },
    data: { title: '人脈', description: 'ポイント閾値: 累計6ポイント消費で解放。', x: 770, y: 345 },
  },
  {
    id: 'empathy',
    requires: { any: ['listening', 'network'] },
    data: { title: '共感力', description: 'OR: 傾聴 または 人脈。', x: 690, y: 470 },
  },
  {
    id: 'actualization',
    cost: 3,
    requires: { all: ['fitness', 'erudition', { any: ['empathy', 'network'] }] },
    data: {
      title: '自己実現',
      description: 'キャップストーン。体力・教養・(共感力 または 人脈)。',
      x: 430,
      y: 470,
    },
  },
]

export const DEFAULT_POINTS = 12
