import { lazy, Suspense, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { processIntelligenceApi } from '@/infrastructure/services/processIntelligenceApi'
import { queryKeys } from '@/shared/queryKeys'
import HandoffPanel from '../../process-intelligence/HandoffPanel'
import InvestigationPanel from '../../process-intelligence/InvestigationPanel'
import { OperationsDrawer } from '../../process-intelligence/OperationsDrawer'
import {
  deriveOperationsMetrics,
  formatOperationsDate,
  stages,
  type SignalSession,
  type Snapshot,
} from '../../process-intelligence/operationsModel'
import {
  BRAND_GREEN,
  Glyph,
  Message,
  formatSessionCode,
} from './hrm/OperationsSubComponents'
import { MonitoringTab } from './hrm/MonitoringTab'
import { CoordinationTab } from './hrm/CoordinationTab'
import { GmailSyncBar } from '../../recruitment-sessions/components/GmailSyncBar'
import '../../process-intelligence/process.css'
import '../../process-intelligence/operations.css'
import '../../process-intelligence/operations-design.css'
import './hrm-dashboard.css'

const ProcessExplorer = lazy(
  () => import('../../process-intelligence/ProcessExplorer'),
)

export default function HrManagerDashboard() {
  const [view, setView] = useState<'overview' | 'history'>('overview')
  const [activeTab, setActiveTab] = useState<'monitoring' | 'coordination'>(
    'monitoring',
  )
  const [activeKpi, setActiveKpi] = useState<
    'open' | 'alerts' | 'bottlenecks' | 'pending' | null
  >(null)
  const [onlyAlerts, setOnlyAlerts] = useState(false)
  const [selected, setSelected] = useState<string>()
  const [expandedHrs, setExpandedHrs] = useState<string[]>([])
  const [handoffOpen, setHandoffOpen] = useState(false)
  const [transferSession, setTransferSession] = useState('')
  const [step, setStep] = useState<'detail' | 'investigate' | 'handoff'>(
    'detail',
  )
  const [investigated, setInvestigated] = useState('')
  const [explorerId, setExplorerId] = useState<string>()

  const query = useQuery({
    queryKey: queryKeys.operations.snapshot(),
    queryFn: ({ signal }) =>
      processIntelligenceApi.getOperations<Snapshot>(signal),
  })
  const snapshot = query.data

  const signals = useQuery({
    queryKey: queryKeys.operations.signals(),
    enabled: !!snapshot?.sessions,
    retry: false,
    queryFn: ({ signal }) =>
      processIntelligenceApi.getOperationsSignals<{
        sessions: SignalSession[]
      }>(signal),
  })

  const {
    mined,
    sessions,
    alerts,
    bottlenecks,
    otherAlerts,
    missingHistory,
    stageKeys,
    stageLabels,
    queueTotals,
    rankedStaff,
    suggested,
    firstSuggested,
  } = deriveOperationsMetrics(snapshot, signals.data?.sessions)

  const visible = onlyAlerts ? alerts : sessions
  const activeId = visible.some((s) => s.id === selected)
    ? selected
    : visible[0]?.id
  const activeSession = visible.find((s) => s.id === activeId)

  const totalPendingCvs = queueTotals.reduce((a, b) => a + b, 0)
  const stageChartData = stageLabels.map((label, i) => ({
    name: label,
    count: queueTotals[i],
    fill: BRAND_GREEN,
  }))

  const statusDonut = [
    {
      name: 'Điểm nghẽn',
      count: signals.data ? bottlenecks.length : 0,
      fill: '#dc2626',
      unknown: !signals.data,
    },
    { name: 'Cảnh báo khác', count: otherAlerts, fill: '#d97706' },
    { name: 'Thiếu lịch sử', count: missingHistory, fill: '#CBD5E1' },
    {
      name: 'Chưa có cảnh báo',
      count: Math.max(0, sessions.length - alerts.length - missingHistory),
      fill: BRAND_GREEN,
    },
  ]

  const staffChartData = rankedStaff.map((hr) => {
    const row: Record<string, string | number> = {
      name: hr.fullname,
      sessions: hr.sessions,
    }
    stageKeys.forEach((key) => {
      row[stages[key]] = hr.queues[key]
    })
    return row
  })

  function openExplorer(id?: string) {
    setExplorerId(id)
    setView('history')
  }

  function refresh() {
    void query.refetch()
    if (snapshot?.sessions) void signals.refetch()
  }

  const chartTooltip = {
    backgroundColor: 'var(--hrmc-card)',
    border: '1px solid var(--hrmc-border)',
    color: 'var(--hrmc-text)',
    borderRadius: 8,
    fontSize: 12,
  }

  if (view === 'history') {
    return (
      <main className="ws-page hrmc">
        <div className="hrmc-heading">
          <div>
            <h1>Phân tích quy trình</h1>
          </div>
          <div className="hrmc-toolbar">
            <button
              type="button"
              className="hrmc-button"
              onClick={() => setView('overview')}
            >
              ← Quay lại tổng quan
            </button>
          </div>
        </div>
        <Suspense fallback={<Message text="Đang tải phân tích quy trình…" />}>
          <ProcessExplorer initialSessionId={explorerId} />
        </Suspense>
      </main>
    )
  }

  const staffChartHeight = Math.max(200, rankedStaff.length * 52 + 76)
  const isRefreshing = query.isFetching || signals.isFetching

  const kpis = [
    {
      id: 'open' as const,
      title: 'Phiên đang mở',
      value: snapshot?.sessions ? sessions.length : '—',
      icon: 'briefcase' as const,
      semantic: 'brand' as const,
      click: () => {
        setActiveKpi('open')
        setActiveTab('monitoring')
        setOnlyAlerts(false)
        document
          .getElementById('hrmc-sessions')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
    {
      id: 'alerts' as const,
      title: 'Cần chú ý',
      value: snapshot ? alerts.length : '—',
      icon: 'clock' as const,
      semantic: snapshot && alerts.length > 0 ? ('warning' as const) : ('neutral' as const),
      click: () => {
        setActiveKpi('alerts')
        setActiveTab('monitoring')
        setOnlyAlerts(true)
        document
          .getElementById('hrmc-sessions')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
    {
      id: 'bottlenecks' as const,
      title: 'Điểm nghẽn',
      value: signals.data ? bottlenecks.length : '—',
      icon: 'file' as const,
      semantic:
        signals.data && bottlenecks.length > 0
          ? ('danger' as const)
          : ('neutral' as const),
      click: () => {
        setActiveKpi('bottlenecks')
        setActiveTab('monitoring')
        setOnlyAlerts(true)
        document
          .getElementById('hrmc-sessions')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
    {
      id: 'pending' as const,
      title: 'CV đang chờ',
      value: snapshot ? totalPendingCvs : '—',
      icon: 'check' as const,
      semantic: 'deep-teal' as const,
      click: () => {
        setActiveKpi('pending')
        setActiveTab('monitoring')
        document
          .getElementById('hrmc-stages')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    },
  ]

  const activeSessionCode = activeSession
    ? formatSessionCode(activeSession.intake_code, activeSession.id)
    : null

  return (
    <main className="ws-page hrmc">
      {/* Slim SaaS Top Header */}
      <header className="hrmc-topbar">
        <div className="hrmc-topbar-left">
          <nav
            className="hrmc-tabs"
            role="tablist"
            aria-label="Phân hệ điều phối tuyển dụng"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'monitoring'}
              data-active={activeTab === 'monitoring'}
              onClick={() => setActiveTab('monitoring')}
              className="hrmc-tab"
            >
              Giám sát tuyển dụng
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'coordination'}
              data-active={activeTab === 'coordination'}
              onClick={() => setActiveTab('coordination')}
              className="hrmc-tab"
            >
              Điều phối HR
            </button>
          </nav>
        </div>
        <div className="hrmc-topbar-right">
          {snapshot?.as_of && (
            <span className="hrmc-updated">
              Cập nhật {formatOperationsDate(snapshot.as_of)}
            </span>
          )}
          <button
            type="button"
            className="hrmc-button"
            onClick={refresh}
            disabled={isRefreshing}
          >
            <span className={isRefreshing ? 'hrmc-spin' : ''}>
              <Glyph kind="refresh" />
            </span>
            {isRefreshing ? 'Đang làm mới…' : 'Làm mới'}
          </button>
        </div>
      </header>

      <GmailSyncBar canReconnect />

      <section className="hrmc-kpis" aria-label="Chỉ số hiện tại">
        {kpis.map((k) => (
          <button
            key={k.title}
            type="button"
            onClick={k.click}
            data-active={activeKpi === k.id}
            className={`hrmc-kpi ${k.semantic}`}
          >
            <span className={`hrmc-icon ${k.semantic}`}>
              <Glyph kind={k.icon} />
            </span>
            <span className="hrmc-kpi-label">{k.title}</span>
            <strong>{k.value}</strong>
            <span className="hrmc-kpi-arrow" aria-hidden="true">
              ↗
            </span>
          </button>
        ))}
      </section>

      {query.isError && (
        <p role="alert" className="hrmc-error">
          Không tải được dữ liệu điều phối.{' '}
          <button type="button" onClick={refresh}>
            Thử lại
          </button>
        </p>
      )}
      {signals.isError && (
        <p className="hrmc-error">
          Chưa đọc được nhật ký quy trình. Vẫn có thể xem hạn tuyển và điều phối
          HR.
        </p>
      )}
      {!snapshot && query.isLoading && (
        <p role="status" className="hrmc-message">
          Đang kiểm tra phiên mở và phân công HR…
        </p>
      )}

      {snapshot && activeTab === 'monitoring' && (
        <MonitoringTab
          totalPendingCvs={totalPendingCvs}
          alerts={alerts}
          sessions={sessions}
          visible={visible}
          activeId={activeId}
          activeSession={activeSession}
          activeSessionCode={activeSessionCode}
          mined={mined}
          onlyAlerts={onlyAlerts}
          signalsIsFetching={signals.isFetching}
          signalsIsSuccess={signals.isSuccess}
          stageChartData={stageChartData}
          statusDonut={statusDonut}
          chartTooltip={chartTooltip}
          onChangeOnlyAlerts={(next) => {
            setOnlyAlerts(next)
            setStep('detail')
          }}
          onSelectSession={(id) => {
            setSelected(id)
            setStep('detail')
          }}
          onInvestigate={(id) => {
            setInvestigated(id)
            setStep('investigate')
          }}
          onHandoff={() => setStep('handoff')}
          onCompareStaff={() => {
            setActiveTab('coordination')
            setTimeout(() => {
              document
                .getElementById('hrmc-hr-workload')
                ?.scrollIntoView({ behavior: 'smooth' })
            }, 50)
          }}
          onOpenExplorer={openExplorer}
        />
      )}

      {snapshot && activeTab === 'coordination' && (
        <CoordinationTab
          rankedStaff={rankedStaff}
          staffChartData={staffChartData}
          staffChartHeight={staffChartHeight}
          stageLabels={stageLabels}
          chartTooltip={chartTooltip}
          suggested={suggested}
          firstSuggested={firstSuggested}
          sessions={snapshot.sessions ?? []}
          transferSession={transferSession}
          expandedHrs={expandedHrs}
          onChangeTransferSession={setTransferSession}
          onOpenHandoff={() => setHandoffOpen(true)}
          onToggleExpandHr={(hrId) =>
            setExpandedHrs((ids) =>
              ids.includes(hrId)
                ? ids.filter((id) => id !== hrId)
                : [...ids, hrId],
            )
          }
          onOpenExplorer={() => openExplorer()}
        />
      )}

      {activeSession && investigated === activeSession.id && (
        <OperationsDrawer
          title="Điều tra bằng AI"
          subtitle={activeSession.title}
          open={step === 'investigate'}
          close={() => setStep('detail')}
        >
          <InvestigationPanel
            key={activeSession.id}
            coordination
            focus={activeSession.id}
            ids={[activeSession.id]}
            initialStage={
              mined
                .get(activeSession.id)
                ?.stage_signals.find((r) => r.bottleneck)?.stage
            }
            peers={(signals.data?.sessions ?? [])
              .filter(
                (r) =>
                  r.id !== activeSession.id &&
                  r.jd === mined.get(activeSession.id)?.jd,
              )
              .map((r) => ({
                id: r.id,
                title: `${r.title} · ${r.id.slice(-8)}`,
              }))}
            openSession={openExplorer}
            reviewHandoff={() => setStep('handoff')}
          />
        </OperationsDrawer>
      )}

      {activeSession && step === 'handoff' && (
        <OperationsDrawer
          title="Xem phương án bàn giao"
          subtitle={activeSession.title}
          close={() => setStep('detail')}
        >
          <HandoffPanel
            key={activeSession.id}
            sessionId={activeSession.id}
            onKeep={() => setStep('detail')}
            onApplied={() => {
              toast.success(
                `Đã cập nhật HR phụ trách phiên ${activeSession.title}`,
              )
              setStep('detail')
              void query.refetch()
            }}
          />
        </OperationsDrawer>
      )}

      {transferSession && handoffOpen && (
        <OperationsDrawer
          title="Xem phương án bàn giao"
          close={() => setHandoffOpen(false)}
        >
          <HandoffPanel
            key={transferSession}
            sessionId={transferSession}
            onKeep={() => setHandoffOpen(false)}
            onApplied={() => {
              toast.success('Đã cập nhật HR phụ trách phiên.')
              setHandoffOpen(false)
              void query.refetch()
            }}
          />
        </OperationsDrawer>
      )}
    </main>
  )
}
