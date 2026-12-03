import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCurrentPosition } from '../hooks/useCurrentPosition'
import type { PositionFix } from '../hooks/useCurrentPosition'
import { FIX_MAX_AGE_MS, isRouteArrival, MAX_ACCURACY_M, measureNavigation, projectPosition } from '../lib/navigation'
import type { Progress } from '../lib/navigation'
import { recommendRoute } from '../lib/routes'
import type { RecommendedRoute, ServiceArea } from '../lib/routes'
import type { Location, SelectedLocations } from '../types/location'
import KaKaoMap from './KaKaoMap'
import FacilityDetails from './FacilityDetails'
import type { FacilityPanel } from './FacilityDetails'
import type { KakaoMaps, MapInstance } from '../lib/kakaoMaps'

type HomeGuideProps = {
  route: RecommendedRoute
  locations: SelectedLocations
  serviceArea: ServiceArea | null
  facilityPanel: FacilityPanel
  onMapReady: (maps: KakaoMaps) => void
  storageMessage: string
  onEnd: () => void
  onArrive: () => void
  onRouteChange: (route: RecommendedRoute, start: Location) => void
}

type RerouteStatus = 'idle' | 'loading' | 'failed'

export default function HomeGuide({ route, locations, serviceArea, facilityPanel, onMapReady, storageMessage, onEnd, onArrive, onRouteChange }: HomeGuideProps) {
  const [target, setTarget] = useState<Location | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [rerouteStatus, setRerouteStatus] = useState<RerouteStatus>('idle')
  const [facilityMap, setFacilityMap] = useState<{ maps: KakaoMaps; map: MapInstance } | null>(null)
  const handleMapReady = useCallback((maps: KakaoMaps, map: MapInstance) => {
    setFacilityMap({ maps, map })
    onMapReady(maps)
  }, [onMapReady])
  const latestFix = useRef<PositionFix | null>(null)
  const previous = useRef<{ route: RecommendedRoute; fix: PositionFix; progress: Progress } | undefined>(undefined)
  const missedFixes = useRef(0)
  const arrivalFixes = useRef(0)
  const rerouteRequest = useRef<AbortController | null>(null)
  const lastReroute = useRef(0)
  const navigation = useMemo(() => route.navigation ? measureNavigation(route.navigation) : null, [route])

  useEffect(() => () => {
    rerouteRequest.current?.abort()
    rerouteRequest.current = null
  }, [])

  function updateProgress(activeRoute: RecommendedRoute, measured: ReturnType<typeof measureNavigation>, fix: PositionFix) {
    const last = previous.current?.route === activeRoute ? previous.current : undefined
    const projected = projectPosition(measured, fix, last)
    if (!projected || projected.distanceFromRoute > Math.max(35, fix.accuracy * 1.5)) {
      setProgress(null)
      return null
    }
    previous.current = { route: activeRoute, fix, progress: projected }
    setProgress(projected)
    return projected
  }

  async function reroute(fix: PositionFix) {
    const end = locations.end
    if (!end || rerouteRequest.current) return
    const controller = new AbortController()
    rerouteRequest.current = controller
    lastReroute.current = Date.now()
    missedFixes.current = 0
    arrivalFixes.current = 0
    setProgress(null)
    setRerouteStatus('loading')
    try {
      const result = await recommendRoute(fix.location, end, controller.signal)
      if (!result.lines.length && !result.navigation) throw new Error('No route geometry')
      if (rerouteRequest.current === controller) {
        previous.current = undefined
        const freshFix = latestFix.current
        if (result.navigation && freshFix && freshFix.accuracy <= MAX_ACCURACY_M
          && Date.now() - freshFix.timestamp < FIX_MAX_AGE_MS) {
          updateProgress(result, measureNavigation(result.navigation), freshFix)
        }
        onRouteChange(result, fix.location)
        setRerouteStatus('idle')
      }
    } catch {
      if (rerouteRequest.current === controller) setRerouteStatus('failed')
    } finally {
      if (rerouteRequest.current === controller) rerouteRequest.current = null
    }
  }

  function handleFix(fix: PositionFix | null) {
    latestFix.current = fix
    if (!fix || !(fix.accuracy <= MAX_ACCURACY_M)) {
      missedFixes.current = 0
      arrivalFixes.current = 0
      setProgress(null)
      if (!fix && document.visibilityState !== 'visible' && rerouteRequest.current) {
        rerouteRequest.current.abort()
        rerouteRequest.current = null
        lastReroute.current = 0
        setRerouteStatus('idle')
      }
      return
    }
    if (!navigation?.length || rerouteRequest.current) return
    const projected = updateProgress(route, navigation, fix)
    if (!projected) {
      arrivalFixes.current = 0
      missedFixes.current += 1
      if (missedFixes.current >= 3 && rerouteStatus !== 'failed' && Date.now() - lastReroute.current >= 15000) void reroute(fix)
      return
    }
    missedFixes.current = 0
    setRerouteStatus('idle')
    if (locations.end && isRouteArrival(projected, fix, locations.end)) {
      arrivalFixes.current += 1
      if (arrivalFixes.current >= 2) onArrive()
    } else arrivalFixes.current = 0
  }

  const { fix, error, retry } = useCurrentPosition(handleFix, FIX_MAX_AGE_MS)
  const accurateFix = fix && fix.accuracy <= MAX_ACCURACY_M ? fix : null
  const positionMessage = error || (!fix ? 'GPS로 현재 위치를 확인하고 있어요.'
    : !accurateFix ? '위치 정확도가 낮아요. 정확한 위치를 기다리고 있어요.' : '')
  const rerouting = rerouteStatus === 'loading'
  const rerouteFailed = rerouteStatus === 'failed'
  const statusMessage = rerouting ? '현재 위치에서 경로를 다시 찾고 있어요.'
    : rerouteFailed ? '새 경로를 찾지 못했어요. 지도에 기존 경로를 표시하고 있어요.'
    : positionMessage || (!navigation?.length ? '이 경로의 실시간 구간 안내 데이터가 없습니다.'
      : !progress ? '현재 위치와 경로를 확인하고 있어요.' : '')
  const upcomingIndex = progress && navigation
    ? navigation.steps.findIndex(({ pathIndex }) => navigation.cumulative[pathIndex] > progress.meters)
    : -1
  const next = upcomingIndex >= 0 ? navigation?.steps[upcomingIndex] : undefined
  const current = upcomingIndex < 0 ? navigation?.steps.at(-1) : navigation?.steps[upcomingIndex - 1]

  return (
    <div className="min-h-dvh bg-ui-canvas text-ui-ink">
      <div className="mx-auto w-full max-w-[480px] space-y-4 px-4 py-6 sm:px-6">
        <header className="flex items-center justify-between gap-3 rounded-2xl bg-ui-surface p-4">
          <div>
            <h1 className="text-xl font-semibold">귀가 안내</h1>
            <p className="mt-1 text-sm text-ui-muted">{locations.end?.name || locations.end?.address}</p>
          </div>
          <button type="button" onClick={onEnd} className="shrink-0 rounded-lg bg-ui-soft px-3 py-2 text-sm font-semibold">안내 종료</button>
        </header>
        {storageMessage && <p role="status" className="text-sm text-ui-muted">{storageMessage}</p>}
        <section aria-label="다음 안내" className="rounded-2xl bg-ui-surface p-4">
          <h2 className="text-sm font-semibold text-ui-muted">다음 안내</h2>
          <p role="status" className={statusMessage
            ? `mt-2 flex items-center gap-2 text-sm ${!rerouting && (error || rerouteFailed) ? 'text-[#9d3037]' : 'text-ui-muted'}`
            : 'sr-only'}>
            {(rerouting || (!fix && !error && !rerouteFailed)) && <span aria-hidden="true"
              className="size-4 shrink-0 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" />}
            {statusMessage}
          </p>
          {rerouteFailed && positionMessage && <p className="mt-1 text-sm text-ui-muted">{positionMessage}</p>}
          {!rerouting && (error || rerouteFailed) && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            {error && <button type="button" className="min-h-11 font-semibold underline" onClick={retry}>위치 다시 확인</button>}
            {rerouteFailed && <button type="button" disabled={!accurateFix} className="min-h-11 font-semibold underline disabled:opacity-50"
              onClick={() => { if (accurateFix) void reroute(accurateFix) }}>경로 다시 찾기</button>}
          </div>}
          {!statusMessage && navigation && progress && <div className="mt-2 text-sm">
            {next ? <p className="text-lg font-semibold leading-snug">
              약 {Math.round(navigation.cumulative[next.pathIndex] - progress.meters)} m 앞 <span aria-live="polite">{next.instruction}</span>
            </p> : current && <p className="text-lg font-semibold leading-snug" aria-live="polite">{current.instruction}</p>}
            {next && current && <p className="mt-1 text-ui-muted">현재 구간 · {current.instruction}</p>}
            <p className="mt-1 text-ui-muted">남은 경로 약 {Math.round(progress.remaining)} m</p>
          </div>}
        </section>
        <KaKaoMap target={target} locations={locations} currentPosition={fix?.location} serviceArea={serviceArea} route={route} onReady={handleMapReady} />
        <div className="rounded-2xl bg-ui-surface p-4">
          <p className="text-sm font-semibold">전체 {route.distanceM.toLocaleString('ko-KR')} m · 약 {route.durationMin}분</p>
          {!route.lines.length && <p className="mt-1 text-sm text-ui-muted">일반 도보 안내 · 위험도 평가 데이터 없음</p>}
          {fix && !error && <button type="button" className="mt-3 rounded-lg bg-ui-sage/30 px-3 py-2 text-sm font-semibold"
            onClick={() => setTarget({ ...fix.location })}>현재 위치로 이동</button>}
        </div>
        {facilityPanel.visible && facilityMap && <FacilityDetails panel={facilityPanel} {...facilityMap} />}
      </div>
    </div>
  )
}
