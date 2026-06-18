import { createSkillTree } from '@skill-tree/core'
import type { SkillTreeState } from '@skill-tree/core'
import { useSkillTree } from '@skill-tree/react'
import { SkillTreeSvg } from '@skill-tree/react-svg'
import { useCallback, useMemo, useState } from 'react'
import { DEFAULT_POINTS, LIFE_SKILLS } from './skillData.js'
import type { LifeSkill } from './skillData.js'

const STORAGE_KEY = 'skill-tree-demo:v1'

// The engine is built once. Persistence is intentionally NOT owned by the
// library — the demo wires value/onChange to localStorage itself.
const graph = createSkillTree<LifeSkill>(LIFE_SKILLS)

function loadState(): SkillTreeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as SkillTreeState
  } catch {
    /* ignore corrupt storage */
  }
  return { ranks: {}, points: DEFAULT_POINTS }
}

const LEGEND: { status: string; label: string; color: string }[] = [
  { status: 'available', label: '取得可能', color: '#1f6feb' },
  { status: 'acquired', label: '取得済み', color: '#2ea043' },
  { status: 'maxed', label: '最大ランク', color: '#d29922' },
  { status: 'locked', label: 'ロック', color: '#2a2f3a' },
]

export function App() {
  const [state, setState] = useState<SkillTreeState>(loadState)
  const [selected, setSelected] = useState<string>('foundation')

  const persist = useCallback((next: SkillTreeState) => {
    setState(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }, [])

  const tree = useSkillTree<LifeSkill>({ graph, value: state, onChange: persist })

  const node = useMemo(() => graph.get(selected), [selected])
  const detailStatus = tree.status(selected)
  const spent = DEFAULT_POINTS - tree.pointsLeft

  return (
    <div className="app">
      <header className="hero">
        <h1>
          <span className="logo">⛓</span> skill-tree
        </h1>
        <p className="tag">Headless × Framework-agnostic × Graph-based — 人生スキルツリー demo</p>
      </header>

      <section className="hud">
        <div className="points">
          <span className="points-num">{tree.pointsLeft}</span>
          <span className="points-label">ポイント残 · {spent} 消費</span>
        </div>
        <button className="reset" onClick={tree.reset} disabled={spent === 0}>
          リセット
        </button>
        <ul className="legend">
          {LEGEND.map((l) => (
            <li key={l.status}>
              <span className="swatch" style={{ background: l.color }} /> {l.label}
            </li>
          ))}
        </ul>
        <p className="hint">クリックで取得 · 右クリック / Alt+クリックで返金（依存先は自動カスケード）</p>
      </section>

      <main className="stage">
        <SkillTreeSvg<LifeSkill>
          graph={graph}
          value={state}
          onChange={persist}
          onNodeClick={(args, event) => {
            setSelected(args.node.id)
            if (event.altKey || event.metaKey) args.refund()
            else args.acquire()
          }}
          style={{ width: '100%', height: 'auto', background: '#0d1117', borderRadius: 12 }}
        />
      </main>

      {node && (
        <aside className="detail">
          <div className={`badge badge-${detailStatus}`}>{detailStatus}</div>
          <h2>{node.data?.title}</h2>
          <p>{node.data?.description}</p>
          <dl>
            <div>
              <dt>コスト</dt>
              <dd>{node.cost ?? 1} pt / rank</dd>
            </div>
            <div>
              <dt>ランク</dt>
              <dd>
                {tree.state.ranks[node.id] ?? 0} / {node.maxRank ?? 1}
              </dd>
            </div>
            <div>
              <dt>前提</dt>
              <dd>{node.requires ? JSON.stringify(node.requires) : 'なし（ルート）'}</dd>
            </div>
          </dl>
          <div className="detail-actions">
            <button onClick={() => tree.acquire(node.id)} disabled={!tree.canAcquire(node.id)}>
              取得 +1
            </button>
            <button onClick={() => tree.refund(node.id)} disabled={!tree.canRefund(node.id)}>
              返金 -1
            </button>
          </div>
        </aside>
      )}

      <footer className="foot">
        <code>@skill-tree/core</code> · <code>@skill-tree/react</code> ·{' '}
        <code>@skill-tree/react-svg</code> — MIT
      </footer>
    </div>
  )
}
