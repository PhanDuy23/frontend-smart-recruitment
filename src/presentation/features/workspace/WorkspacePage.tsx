import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import JdManagementView from '@/presentation/features/hiring-manager/components/JdManagementView'
import CreateJdModal from '@/presentation/features/hiring-manager/components/CreateJdModal'
import InterviewListView from '@/presentation/features/interviewer/components/InterviewListView'
import { workspaceSections, type WorkspaceSection } from './config'

type Row = { title: string; subtitle: string; owner: string; status: string }
const sampleRows: Partial<Record<WorkspaceSection, Row[]>> = {
  tasks: [
    {
      title: 'Hoàn thiện JD Backend Developer',
      subtitle: 'Yêu cầu tuyển dụng · Phòng Công nghệ',
      owner: 'HR phụ trách',
      status: 'Cần xử lý',
    },
    {
      title: 'Gửi phiếu đánh giá vòng kỹ thuật',
      subtitle: 'Hồ sơ ứng tuyển · Backend Developer',
      owner: 'Interviewer',
      status: 'Chờ đánh giá',
    },
  ],
  positions: [
    {
      title: 'Backend Developer',
      subtitle: 'Công nghệ · Full-time · 02 chỉ tiêu',
      owner: 'HR / Hiring Manager',
      status: 'Đang tuyển',
    },
    {
      title: 'Product Designer',
      subtitle: 'Sản phẩm · Full-time · 01 chỉ tiêu',
      owner: 'HR / Hiring Manager',
      status: 'Nháp',
    },
  ],
  applications: [
    {
      title: 'Nguyễn Minh An',
      subtitle: 'Backend Developer · Nguồn Gmail',
      owner: 'HR phụ trách',
      status: 'Sàng lọc',
    },
    {
      title: 'Trần Thu Hà',
      subtitle: 'Product Designer · Upload thủ công',
      owner: 'HR phụ trách',
      status: 'Phỏng vấn',
    },
  ],
  talent: [
    {
      title: 'Lê Hoàng Nam',
      subtitle: 'Frontend · React, TypeScript · 3 năm kinh nghiệm',
      owner: 'HR phụ trách',
      status: 'Tiềm năng',
    },
  ],
  approvals: [
    {
      title: 'Yêu cầu tuyển Backend Developer',
      subtitle: 'Yêu cầu tuyển dụng · 02 chỉ tiêu',
      owner: 'HR Manager',
      status: 'Chờ duyệt',
    },
    {
      title: 'Offer · Nguyễn Minh An',
      subtitle: 'Backend Developer · Phiên bản 1',
      owner: 'Người có thẩm quyền',
      status: 'Chờ duyệt',
    },
  ],
  offers: [
    {
      title: 'Nguyễn Minh An',
      subtitle: 'Backend Developer · Offer phiên bản 1',
      owner: 'HR phụ trách',
      status: 'Nháp',
    },
    {
      title: 'Trần Thu Hà',
      subtitle: 'Product Designer · Checklist tiếp nhận',
      owner: 'HR phụ trách',
      status: 'Chờ nhận việc',
    },
  ],
  assignments: [
    {
      title: 'Backend Developer',
      subtitle: 'Hiring Manager · Phòng Công nghệ',
      owner: 'HR phụ trách',
      status: 'Đã phân công',
    },
  ],
  email: [
    {
      title: 'Tiếp nhận hồ sơ từ Gmail',
      subtitle: 'CV được chuyển vào pipeline trích xuất và kiểm tra',
      owner: 'Hộp thư tuyển dụng',
      status: 'Chưa kết nối',
    },
  ],
}
const descriptions: Partial<Record<WorkspaceSection, string>> = {
  tasks: 'Tập trung những công việc cần bạn tiếp tục xử lý.',
  requests: 'Từ nhu cầu của bộ phận đến bản mô tả công việc được phê duyệt.',
  positions: 'Theo dõi chỉ tiêu, thời hạn và tiến độ của từng vị trí.',
  applications: 'Quản lý hành trình ứng tuyển theo từng vị trí tuyển dụng.',
  talent: 'Giữ kết nối với ứng viên tiềm năng cho những cơ hội tiếp theo.',
  interviews: 'Chuẩn bị hồ sơ, theo dõi lịch và phối hợp các vòng phỏng vấn.',
  evaluations: 'Ghi nhận điểm số, nhận xét và đề xuất chuyên môn.',
  approvals: 'Theo dõi yêu cầu và Offer đang chờ xử lý theo thẩm quyền.',
  offers: 'Theo dõi thư mời nhận việc và chuẩn bị ngày bắt đầu làm việc.',
  assignments: 'Phối hợp người phụ trách tuyển dụng và phỏng vấn.',
  email: 'Theo dõi nguồn CV, thư mời và các trao đổi tuyển dụng.',
  reports: 'Nhìn lại hiệu quả tuyển dụng và tiến độ hoàn thành chỉ tiêu.',
}
export default function WorkspacePage({
  section,
}: {
  section: WorkspaceSection
}) {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [selected, setSelected] = useState<Row | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const rows = sampleRows[section] || []
  const filtered = rows.filter(
    (row) =>
      `${row.title} ${row.subtitle} ${row.owner}`
        .toLocaleLowerCase('vi')
        .includes(query.toLocaleLowerCase('vi')) &&
      (status === 'all' || row.status === status),
  )
  const openSection = (id: WorkspaceSection, label: string) => (
    <Link to="/dashboard" search={{ section: id }} className="ws-text-link">
      {label} <span>↗</span>
    </Link>
  )
  return (
    <main className="ws-page">
      <div className="ws-page-heading">
        <div>
          <p className="ws-eyebrow">SMART RECRUITMENT / WORKSPACE</p>
          <h1>
            {section === 'overview'
              ? 'Tổng quan tuyển dụng'
              : workspaceSections.find((s) => s.id === section)?.label}
          </h1>
          <p>
            {section === 'overview'
              ? `Chào ${user?.firstName || 'bạn'}, cùng tiếp nối những cơ hội mới hôm nay.`
              : descriptions[section]}
          </p>
        </div>
        <div className="ws-heading-actions">
          <Link to="/cv-hub" className="ws-button secondary">
            Mở CV Hub ↗
          </Link>
          <button className="ws-button" onClick={() => setCreateOpen(true)}>
            ＋ Tạo yêu cầu
          </button>
        </div>
      </div>
      {section === 'overview' ? (
        <>
          <section className="ws-welcome">
            <div>
              <span className="ws-pill">
                TUYỂN ĐÚNG NGƯỜI · KẾT NỐI ĐÚNG LÚC
              </span>
              <h2>
                Một không gian.
                <br />
                Trọn hành trình tuyển dụng.
              </h2>
              <p>
                Từ yêu cầu đầu tiên đến ngày nhận việc, kết nối đội ngũ và theo
                dõi từng bước tiến của ứng viên.
              </p>
              <button className="ws-button" onClick={() => setCreateOpen(true)}>
                Bắt đầu yêu cầu mới <span>↗</span>
              </button>
            </div>
            <div className="ws-flow-art" aria-hidden="true">
              <div className="ws-orbit">✦</div>
              <div className="ws-art-card">
                <span>01 / NHU CẦU</span>
                <strong>Đúng vị trí</strong>
                <i>✓ JD & tiêu chí rõ ràng</i>
              </div>
              <div className="ws-art-card">
                <span>02 / KẾT NỐI</span>
                <strong>Đúng ứng viên</strong>
                <i>✦ AI hỗ trợ sàng lọc</i>
              </div>
              <div className="ws-art-card">
                <span>03 / ĐỒNG HÀNH</span>
                <strong>Sẵn sàng nhận việc</strong>
                <i>↗ Offer & tiếp nhận</i>
              </div>
            </div>
          </section>
          <div className="ws-demo-note">
            <span>◈</span> Bản xem trước nghiệp vụ · Các số liệu và danh sách
            dưới đây là dữ liệu minh họa. CV Hub sử dụng API hiện có.
          </div>
          <section className="ws-metrics">
            {[
              {
                label: 'Vị trí đang tuyển',
                value: '08',
                note: 'Theo dõi nhu cầu của doanh nghiệp',
                id: 'positions',
              },
              {
                label: 'Hồ sơ cần sàng lọc',
                value: '24',
                note: 'Tiếp tục hành trình của ứng viên',
                id: 'applications',
              },
              {
                label: 'Lịch phỏng vấn',
                value: '06',
                note: 'Chuẩn bị cho những cuộc gặp mới',
                id: 'interviews',
              },
              {
                label: 'Đang chờ phê duyệt',
                value: '03',
                note: 'Yêu cầu tuyển dụng & Offer',
                id: 'approvals',
              },
            ].map((metric, i) => (
              <Link
                to="/dashboard"
                search={{ section: metric.id }}
                className="ws-metric"
                key={metric.id}
              >
                <div>
                  <span>{metric.label}</span>
                  <i>0{i + 1} ↗</i>
                </div>
                <strong>{metric.value}</strong>
                <small>{metric.note}</small>
              </Link>
            ))}
          </section>
          <div className="ws-overview-grid">
            <section className="ws-panel">
              <div className="ws-panel-heading">
                <div>
                  <h2>Công việc cần chú ý</h2>
                  <p>Ưu tiên xử lý để quy trình luôn thông suốt</p>
                </div>
                {openSection('tasks', 'Xem tất cả')}
              </div>
              {[
                {
                  label: 'Yêu cầu tuyển dụng cần hoàn thiện',
                  note: 'Chuẩn hóa JD và xác nhận tiêu chí chuyên môn',
                  id: 'requests',
                  tag: 'Yêu cầu & JD',
                },
                {
                  label: 'Hồ sơ đang chờ sàng lọc',
                  note: 'Kiểm tra CV gốc và tham khảo kết quả AI',
                  id: 'applications',
                  tag: 'Sàng lọc',
                },
                {
                  label: 'Phiếu đánh giá chưa gửi',
                  note: 'Hoàn thiện nhận xét sau vòng phỏng vấn',
                  id: 'evaluations',
                  tag: 'Đánh giá',
                },
              ].map((task, i) => (
                <Link
                  key={task.id}
                  to="/dashboard"
                  search={{ section: task.id }}
                  className="ws-task-row"
                >
                  <span className="ws-task-number">0{i + 1}</span>
                  <div>
                    <strong>{task.label}</strong>
                    <small>{task.note}</small>
                  </div>
                  <span className="ws-tag">{task.tag}</span>
                  <span>↗</span>
                </Link>
              ))}
            </section>
            <section className="ws-panel ws-journey">
              <div className="ws-panel-heading">
                <div>
                  <h2>Hành trình tuyển dụng</h2>
                  <p>Mỗi bước tiến đều được kết nối</p>
                </div>
              </div>
              {[
                'Yêu cầu & hoàn thiện JD',
                'Tiếp nhận & sàng lọc CV',
                'Phỏng vấn & đánh giá',
                'Quyết định & phê duyệt',
                'Offer & xác nhận nhận việc',
              ].map((step, i) => (
                <div className="ws-step" key={step}>
                  <span>{i + 1}</span>
                  <p>{step}</p>
                </div>
              ))}
            </section>
          </div>
          <section className="ws-panel">
            <div className="ws-panel-heading">
              <div>
                <h2>Không gian nghiệp vụ</h2>
                <p>Truy cập nhanh các công cụ dành cho đội ngũ tuyển dụng</p>
              </div>
            </div>
            <div className="ws-shortcuts">
              {workspaceSections
                .filter((s) => !['overview', 'tasks', 'cv'].includes(s.id))
                .map((item) => (
                  <Link
                    key={item.id}
                    to="/dashboard"
                    search={{ section: item.id }}
                  >
                    <span>{item.icon}</span>
                    <strong>{item.label}</strong>
                    <span>↗</span>
                  </Link>
                ))}
            </div>
          </section>
        </>
      ) : (
        <>
          <div className="ws-demo-note">
            ◈ Giao diện nghiệp vụ mẫu · Dữ liệu chưa kết nối API, chưa thực hiện
            phê duyệt hoặc gửi email thật.
          </div>
          {section === 'requests' ? (
            <section className="ws-panel ws-existing">
              <JdManagementView
                key={refreshKey}
                onOpenCreateModal={() => setCreateOpen(true)}
              />
            </section>
          ) : section === 'interviews' || section === 'evaluations' ? (
            <section className="ws-panel ws-existing">
              <InterviewListView />
            </section>
          ) : section === 'reports' ? (
            <section className="ws-panel">
              <div className="ws-panel-heading">
                <div>
                  <h2>Chuyển đổi theo giai đoạn</h2>
                  <p>
                    Dữ liệu minh họa · Chỉ tính tuyển thành công khi xác nhận
                    bắt đầu làm việc.
                  </p>
                </div>
              </div>
              <div className="ws-report">
                {[
                  { label: 'Tiếp nhận', n: 100 },
                  { label: 'Sàng lọc', n: 72 },
                  { label: 'Phỏng vấn', n: 40 },
                  { label: 'Offer', n: 18 },
                  { label: 'Đã nhận việc', n: 12 },
                ].map((item) => (
                  <div key={item.label}>
                    <span>{item.label}</span>
                    <div>
                      <i style={{ width: `${item.n}%` }} />
                    </div>
                    <strong>{item.n}</strong>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <section className="ws-panel">
              <div className="ws-table-toolbar">
                <label className="ws-search">
                  ⌕
                  <input
                    aria-label="Tìm kiếm"
                    placeholder="Tìm kiếm theo tên, vị trí, người phụ trách..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Lọc trạng thái"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="all">Tất cả trạng thái</option>
                  {[...new Set(rows.map((r) => r.status))].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <span>{filtered.length} kết quả mẫu</span>
              </div>
              <div className="ws-table-scroll">
                <table className="ws-table">
                  <thead>
                    <tr>
                      <th>Hồ sơ / Nội dung</th>
                      <th>Người phụ trách</th>
                      <th>Trạng thái</th>
                      <th>
                        <span className="sr-only">Thao tác</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => (
                      <tr key={row.title}>
                        <td>
                          <strong>{row.title}</strong>
                          <small>{row.subtitle}</small>
                        </td>
                        <td>{row.owner}</td>
                        <td>
                          <span className="ws-tag">{row.status}</span>
                        </td>
                        <td>
                          <button
                            className="ws-text-link"
                            onClick={() => setSelected(row)}
                          >
                            Xem chi tiết ↗
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!filtered.length && (
                <div className="ws-empty">
                  <span>⌕</span>
                  <h2>Chưa có kết quả phù hợp</h2>
                  <p>Thử thay đổi từ khóa hoặc bộ lọc trạng thái.</p>
                  <button
                    className="ws-button secondary"
                    onClick={() => {
                      setQuery('')
                      setStatus('all')
                    }}
                  >
                    Xóa bộ lọc
                  </button>
                </div>
              )}
            </section>
          )}
        </>
      )}
      <footer className="ws-page-footer">
        <span>SmartRecruit — Kết nối con người, mở lối cơ hội.</span>
        <span>Recruitment workspace</span>
      </footer>
      <CreateJdModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={() => setRefreshKey((k) => k + 1)}
      />
      {selected && (
        <div className="ws-modal-backdrop" onClick={() => setSelected(null)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="ws-detail-title"
            className="ws-detail"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ws-panel-heading">
              <span className="ws-eyebrow">CHI TIẾT MINH HỌA</span>
              <button
                aria-label="Đóng chi tiết"
                onClick={() => setSelected(null)}
              >
                ✕
              </button>
            </div>
            <h2 id="ws-detail-title">{selected.title}</h2>
            <p>{selected.subtitle}</p>
            <dl>
              <dt>Người phụ trách</dt>
              <dd>{selected.owner}</dd>
              <dt>Trạng thái</dt>
              <dd>
                <span className="ws-tag">{selected.status}</span>
              </dd>
            </dl>
            <div className="ws-demo-note">
              Đây là bản xem trước. Các thao tác nghiệp vụ sẽ được kết nối khi
              triển khai module tương ứng.
            </div>
            <button
              className="ws-button secondary"
              onClick={() => setSelected(null)}
            >
              Đóng
            </button>
          </section>
        </div>
      )}
    </main>
  )
}
