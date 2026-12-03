import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FACILITY_DISTANCE_M, facilityTypes } from '../lib/facilities'
import type { Facility, FacilitySearch, FacilityType } from '../lib/facilities'
import type { KakaoMaps, MapInstance } from '../lib/kakaoMaps'

type FacilityPanel = { result: FacilitySearch | null; example: boolean; retry: () => void; visible: boolean }

type FacilityDetailsProps = {
  maps: KakaoMaps | null
  map: MapInstance | null
  panel: FacilityPanel
}

type FacilitySelection = { list: Facility[]; facility: Facility; source: 'list' | 'map' }
type AddressCopyResult = { selection: FacilitySelection; outcome: 'copied' | 'failed' }

const facilityOrder = Object.keys(facilityTypes) as FacilityType[]
const detailBackButtonClass = 'min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold'

function FacilitySummary({ facility, example, copyConfirmed, copyFailed, onCopyAddress }: {
  facility: Facility
  example: boolean
  copyConfirmed: boolean
  copyFailed: boolean
  onCopyAddress: () => void
}) {
  const address = facility.address?.trim()

  return <>
    <p className="mt-1 text-sm">{facilityTypes[facility.type].label}</p>
    <p className="mt-1 text-sm">{address || (example ? '예시 위치' : '주소 정보 없음')}</p>
    {facility.distanceM !== undefined && <p className="mt-1 text-xs text-ui-muted">
      경로에서 약 {Math.round(facility.distanceM)}m
    </p>}
    {address && <button type="button" onClick={onCopyAddress}
      className="mt-1 inline-flex min-h-11 items-center rounded-lg text-xs font-semibold shadow-none">
      <span aria-live="polite" className="button-surface inline-flex min-h-8 items-center rounded-md border border-ui-border bg-ui-surface px-2.5">
        {copyConfirmed ? '복사 완료' : '주소 복사'}
      </span>
    </button>}
    {copyFailed && <p role="alert" className="mt-2 text-sm text-[#9d3037]">
      주소를 복사하지 못했어요. 주소를 직접 선택해 복사해 주세요.
    </p>}
  </>
}

function AddressCopySnackbar({ visible }: { visible: boolean }) {
  return <div role="status" className="pointer-events-none fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 flex justify-center">
    {visible && <p className="facility-fade-enter rounded-xl bg-ui-ink px-4 py-3 text-sm font-semibold text-white shadow-ui-overlay">
      주소를 복사했어요
    </p>}
  </div>
}

function FacilityGroup({ type, facilities, onSelect }: {
  type: FacilityType
  facilities: Facility[]
  onSelect: (facility: Facility) => void
}) {
  const { icon, label } = facilityTypes[type]

  return <div className="space-y-2 border-t border-ui-border pt-3">
    <h3 className="flex items-center gap-2 text-sm font-semibold">
      <img src={icon} alt="" className="size-5" />
      {label} {facilities.length}곳
    </h3>
    <ul className="space-y-1">
      {facilities.map((facility) => <li key={facility.id}>
        <button type="button"
          className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-lg px-2 py-2 text-left text-sm shadow-none hover:bg-ui-soft active:bg-ui-soft"
          onClick={() => onSelect(facility)}>
          <span className="min-w-0 wrap-break-word">{facility.name}</span>
          {facility.distanceM !== undefined && <span className="shrink-0 text-xs text-ui-muted">
            경로에서 약 {Math.round(facility.distanceM)}m
          </span>}
        </button>
      </li>)}
    </ul>
  </div>
}

export default function FacilityDetails({ maps, map, panel }: FacilityDetailsProps) {
  const { result, example, retry } = panel
  const facilities = result?.facilities
  const [filter, setFilter] = useState<FacilityType | 'all'>('all')
  const [selection, setSelection] = useState<FacilitySelection | null>(null)
  const [copyResult, setCopyResult] = useState<AddressCopyResult | null>(null)
  const activeSelection = selection?.list === facilities ? selection : null
  const selected = activeSelection?.source === 'list' ? activeSelection.facility : null
  const mapFacility = activeSelection?.source === 'map' ? activeSelection.facility : null
  const highlightedFacility = activeSelection?.facility
  // Android에서 시스템 클립보드 알림과 하단 스낵바가 겹치지 않도록 한다.
  const confirmCopyInButton = typeof navigator !== 'undefined' && /\bAndroid\b/i.test(navigator.userAgent)
  const copiedAddress = copyResult?.outcome === 'copied'
  const showCopySnackbar = copiedAddress && !confirmCopyInButton
  const copyConfirmed = confirmCopyInButton && copiedAddress && copyResult.selection === activeSelection
  const copyFailed = copyResult?.outcome === 'failed' && copyResult.selection === activeSelection
  const copying = useRef(false)
  const body = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const dialogTitleId = useId()
  const listScrollTop = useRef(0)
  const previousFacilities = useRef<Facility[] | undefined>(undefined)
  const groups = useMemo(() => facilityOrder.map((type) => ({
    type, facilities: facilities?.filter((facility) => facility.type === type) ?? [],
  })), [facilities])
  const visibleFacilities = filter === 'all' ? facilities : groups.find(({ type }) => type === filter)?.facilities
  const selectMarker = useEffectEvent((facility: Facility, list: Facility[]) => {
    if (list === facilities && visibleFacilities?.includes(facility)) {
      setSelection({ list, facility, source: 'map' })
    }
  })

  useLayoutEffect(() => {
    const element = dialog.current
    if (!element) return
    if (mapFacility && !element.open) element.showModal()
    if (!mapFacility && element.open) element.close()
  }, [mapFacility])

  useEffect(() => {
    if (copyResult?.outcome !== 'copied') return
    const timer = window.setTimeout(() => setCopyResult(null), 2400)
    return () => window.clearTimeout(timer)
  }, [copyResult])

  useLayoutEffect(() => {
    if (previousFacilities.current !== facilities) {
      previousFacilities.current = facilities
      listScrollTop.current = 0
    }
    if (body.current) body.current.scrollTop = selected ? 0 : listScrollTop.current
  }, [facilities, filter, selected])

  useEffect(() => {
    if (!maps || !map || !facilities || !visibleFacilities?.length) return
    const markers = visibleFacilities.map((facility) => {
      const { icon } = facilityTypes[facility.type]
      const [longitude, latitude] = facility.coordinate
      const marker = new maps.Marker({ map, title: facility.name, zIndex: 2, clickable: true,
        position: new maps.LatLng(latitude, longitude),
        image: new maps.MarkerImage(icon, new maps.Size(34, 34), { offset: new maps.Point(17, 17) }),
      })
      const select = () => selectMarker(facility, facilities)
      maps.event.addListener(marker, 'click', select)
      return { marker, select }
    })
    return () => markers.forEach(({ marker, select }) => {
      maps.event.removeListener(marker, 'click', select)
      marker.setMap(null)
    })
  }, [maps, map, facilities, visibleFacilities])

  useEffect(() => {
    if (!maps || !map || !highlightedFacility) return
    const [longitude, latitude] = highlightedFacility.coordinate
    const anchor = document.createElement('span')
    anchor.className = 'pointer-events-none relative block size-0'
    anchor.setAttribute('aria-hidden', 'true')
    const ring = document.createElement('span')
    ring.className = 'pointer-events-none absolute top-0 left-0 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ui-accent'
    anchor.append(ring)
    const highlight = new maps.CustomOverlay({
      map, content: anchor, position: new maps.LatLng(latitude, longitude),
      xAnchor: 0.5, yAnchor: 0.5, zIndex: 4,
    })
    return () => highlight.setMap(null)
  }, [maps, map, highlightedFacility])

  function selectFilter(next: FacilityType | 'all') {
    if (next === filter) return
    listScrollTop.current = 0
    setFilter(next)
    setSelection(null)
  }

  function selectFromList(facility: Facility) {
    if (!facilities) return
    listScrollTop.current = body.current?.scrollTop ?? 0
    body.current?.focus({ preventScroll: true })
    setSelection({ list: facilities, facility, source: 'list' })
    const [lng, lat] = facility.coordinate
    if (maps && map) map.setCenter(new maps.LatLng(lat, lng))
  }

  async function copyAddress() {
    if (!activeSelection || copying.current) return
    const address = activeSelection.facility.address?.trim()
    if (!address) return

    copying.current = true
    setCopyResult(null)
    try {
      await navigator.clipboard.writeText(address)
      setCopyResult({ selection: activeSelection, outcome: 'copied' })
    } catch {
      setCopyResult({ selection: activeSelection, outcome: 'failed' })
    } finally {
      copying.current = false
    }
  }

  const filterClass = 'flex items-center gap-1 rounded-full bg-ui-soft px-2.5 py-1.5 text-xs font-semibold hover:bg-ui-sage/25 aria-pressed:bg-ui-ink aria-pressed:text-white'

  return <section aria-label="경로 주변 시설" className="flex h-[clamp(260px,42dvh,360px)] flex-col gap-3 rounded-xl bg-ui-surface p-4 text-ui-ink shadow-ui-card">
    <div className="flex shrink-0 items-baseline justify-between gap-2">
      <h2 className="text-sm font-semibold">{example ? '개발용 예시 안전시설' : '경로 주변 시설'}</h2>
      {!example && <p className="text-xs text-ui-muted">경로에서 {FACILITY_DISTANCE_M}m 이내</p>}
    </div>
    {!!facilities?.length && <div role="group" aria-label="시설 유형 필터" className="flex shrink-0 flex-wrap gap-2">
      <button type="button" aria-pressed={filter === 'all'} className={filterClass} onClick={() => selectFilter('all')}>
        전체 {facilities.length}
      </button>
      {groups.map(({ type, facilities }) => <button type="button" key={type} aria-pressed={filter === type}
        className={filterClass} onClick={() => selectFilter(type)}>
        <img src={facilityTypes[type].icon} alt="" className="size-4" />
        {facilityTypes[type].label} {facilities.length}
      </button>)}
    </div>}
    <div ref={body} role="region" aria-label={selected ? '시설 상세' : '시설 목록'} tabIndex={0}
      className="min-h-0 flex-1 space-y-3 overflow-y-auto rounded-sm pr-2 focus-visible:outline-2 focus-visible:outline-ui-ink">
      {selected ? <div key={selected.id} className="facility-fade-enter flex items-start justify-between gap-3 rounded-lg bg-ui-soft p-3 shadow-ui-button">
        <div className="min-w-0 wrap-break-word">
          <h3 aria-live="polite" className="font-semibold">{selected.name}</h3>
          <FacilitySummary facility={selected} example={example}
            copyConfirmed={copyConfirmed} copyFailed={copyFailed} onCopyAddress={copyAddress} />
        </div>
        <button type="button" className={`${detailBackButtonClass} bg-ui-sage/25`} onClick={() => {
          body.current?.focus({ preventScroll: true })
          setSelection(null)
        }}>
          목록으로
        </button>
      </div> : <>
        {!result && <>
          <p role="status" className="text-sm text-ui-muted">주변 시설을 찾고 있어요</p>
          <ul aria-hidden="true" className="space-y-2 motion-safe:animate-pulse">
            {[1, 2, 3].map((row) => <li key={row} className="flex items-center gap-3 rounded-lg bg-ui-soft px-3 py-2">
              <span className="size-6 shrink-0 rounded-full bg-ui-skeleton" />
              <span className="h-3 min-w-0 flex-1 rounded-full bg-ui-skeleton" />
              <span className="h-2.5 w-12 shrink-0 rounded-full bg-ui-skeleton" />
            </li>)}
          </ul>
        </>}
        {result?.incomplete && <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <p role="status" className="text-[#9d3037]">{result.successful ? '일부 시설만 확인했어요.' : '주변 시설을 불러오지 못했어요.'}</p>
          <button type="button" className={`${detailBackButtonClass} bg-ui-soft`} onClick={() => {
            body.current?.focus({ preventScroll: true })
            retry()
          }}>시설 다시 찾기</button>
        </div>}
        {result && !result.incomplete && !facilities?.length && <p role="status" className="text-sm">경로 주변에 표시할 시설이 없어요.</p>}
        {filter !== 'all' && !!facilities?.length && !visibleFacilities?.length && <p role="status" className="text-sm">
          {result?.incomplete ? '현재 확인한 시설 중 ' : '경로 주변에 '}{facilityTypes[filter].label} 검색 결과가 없어요.
        </p>}
        {groups.map(({ type, facilities }) => (filter === 'all' || filter === type) && !!facilities.length &&
          <FacilityGroup key={type} type={type} facilities={facilities} onSelect={selectFromList} />)}
      </>}
    </div>
    <dialog ref={dialog} aria-labelledby={dialogTitleId}
      className="facility-dialog fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-ui-surface p-5 text-ui-ink shadow-ui-overlay backdrop:bg-black/30 sm:inset-y-0 sm:my-auto sm:w-11/12 sm:rounded-2xl"
      onCancel={(event) => {
        event.preventDefault()
        setSelection(null)
      }}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {mapFacility && <img src={facilityTypes[mapFacility.type].icon} alt="" className="size-8 shrink-0" />}
          <h2 id={dialogTitleId} className="wrap-break-word text-lg font-semibold">{mapFacility?.name ?? '시설 상세'}</h2>
        </div>
        <button type="button" className={`${detailBackButtonClass} bg-ui-soft`}
          onClick={() => setSelection(null)}>닫기</button>
      </div>
      {mapFacility && <div className="mt-3 wrap-break-word">
        <FacilitySummary facility={mapFacility} example={example}
          copyConfirmed={copyConfirmed} copyFailed={copyFailed} onCopyAddress={copyAddress} />
      </div>}
      <AddressCopySnackbar visible={!!mapFacility && showCopySnackbar} />
    </dialog>
    <AddressCopySnackbar visible={!mapFacility && showCopySnackbar} />
  </section>
}

export type { FacilityPanel }
