// 역할: 전체 위치 선택 상태를 관리하고 LocationCard, LocationSearch, KaKaoMap, LocationConfirm을 연결합니다.
import LocationCard from "../components/location/LocationCard"
import FacilityDetails from '../components/FacilityDetails'
import KaKaoMap from "../components/KaKaoMap"
import { useCallback, useEffect, useRef, useState } from 'react'
import LocationSearch from '../components/location/LocationSearch'
import LocationConfirm from '../components/location/LocationConfirm'
import type { Location, LocationType, SearchResult, SelectedLocations } from '../types/location'
import type { KakaoMaps, MapInstance } from '../lib/kakaoMaps'
import { useLocationSearch } from '../hooks/useLocationSearch'
import { useRouteFacilities } from '../hooks/useRouteFacilities'
import { getServiceArea, recommendRoute, riskStyles, routeExample, unassessedRouteColor } from '../lib/routes'
import type { RecommendedRoute, ServiceArea } from '../lib/routes'
import HomeGuide from '../components/HomeGuide'
import { positionError, positionOptions, toPositionFix } from '../hooks/useCurrentPosition'
import { discardGuide, readStoredGuide, saveGuide } from '../lib/guideStorage'
import type { StoredGuide } from '../lib/guideStorage'

type RouteError = { message: string; retryable: boolean }


function MainPage () {
    // 여러 컴포넌트가 공유하는 선택 상태는 부모 페이지에서 관리합니다.
    const [searchType, setSearchType] = useState<LocationType | null>(null)
    const [facilityMap, setFacilityMap] = useState<MapInstance | null>(null)
    const [locations, setLocations] = useState<SelectedLocations>({ start: null, end: null })
    const [locationConfirmation, setLocationConfirmation] = useState<{ type: LocationType } | null>(null)
    const [candidate, setCandidate] = useState<Location | null>(null)
    const [candidateMessage, setCandidateMessage] = useState('')
    const [maps, setMaps] = useState<KakaoMaps | null>(null)
    const [mapTarget, setMapTarget] = useState<Location | null>(null)
    const [area, setArea] = useState<ServiceArea | null>(null)
    const [areaFailed, setAreaFailed] = useState(false)
    const [areaAttempt, setAreaAttempt] = useState(0)
    const [route, setRoute] = useState<RecommendedRoute | null>(null)
    const [loadingRoute, setLoadingRoute] = useState(false)
    const [routeError, setRouteError] = useState<RouteError | null>(null)
    const routeRequest = useRef<AbortController | null>(null)
    const findRouteButton = useRef<HTMLButtonElement>(null)
    const positionRequest = useRef(0)
    const [locating, setLocating] = useState(false)
    const [positionMessage, setPositionMessage] = useState('')
    const [guiding, setGuiding] = useState(false)
    const [arrived, setArrived] = useState(false)
    const [resumable, setResumable] = useState<StoredGuide | null>(() => readStoredGuide())
    const [storageMessage, setStorageMessage] = useState('')
    const guideId = useRef<string | null>(null)
    const { results, searching, message, search, resetSearch } = useLocationSearch(maps)
    const facilityPanel = useRouteFacilities(maps, route)
    const handleMapReady = useCallback((sdk: KakaoMaps, map: MapInstance) => {
        setMaps(sdk)
        setFacilityMap(map)
    }, [])

    useEffect(() => {
        const controller = new AbortController()
        getServiceArea(controller.signal).then((result) => {
            if (!controller.signal.aborted) setArea(result)
        }).catch(() => {
            if (!controller.signal.aborted) setAreaFailed(true)
        })
        return () => controller.abort()
    }, [areaAttempt])

    useEffect(() => () => routeRequest.current?.abort(), [])
    useEffect(() => () => { positionRequest.current += 1 }, [])

    useEffect(() => {
        if (!locationConfirmation) return
        const timer = window.setTimeout(() => setLocationConfirmation(null), 600)
        return () => window.clearTimeout(timer)
    }, [locationConfirmation])

    function clearRoute() {
        routeRequest.current?.abort()
        routeRequest.current = null
        setRoute(null)
        setArrived(false)
        setRouteError(null)
        setLoadingRoute(false)
    }

    async function findRoute() {
        const { start, end } = locations
        if (!start || !end || searchType || routeRequest.current) return
        clearRoute()
        if (start.latitude === end.latitude && start.longitude === end.longitude) {
            setRouteError({ message: '출발지와 도착지를 서로 다른 위치로 선택해주세요.', retryable: false })
            return
        }
        const controller = new AbortController()
        routeRequest.current = controller
        setLoadingRoute(true)
        try {
            const recommendation = await recommendRoute(start, end, controller.signal)
            if (routeRequest.current === controller) setRoute(recommendation)
        } catch (reason) {
            if (routeRequest.current === controller && !controller.signal.aborted) {
                const message = reason instanceof Error && !(reason instanceof TypeError || reason instanceof DOMException)
                    ? reason.message : '경로 조회에 실패했습니다. 연결을 확인하고 다시 시도해주세요.'
                setRouteError({ message, retryable: true })
            }
        } finally {
            if (routeRequest.current === controller) {
                routeRequest.current = null
                setLoadingRoute(false)
            }
        }
    }

    function cancelSelection() {
        resetSearch()
        setMapTarget(null)
        setSearchType(null)
        setCandidate(null)
        setCandidateMessage('')
    }

    function selectLocation(type: LocationType) {
        positionRequest.current += 1
        setLocating(false)
        setPositionMessage('')
        if (searchType === type) {
            cancelSelection()
            return
        }
        setCandidate(locations[type])
        setCandidateMessage(maps ? '검색하거나 지도에서 위치를 선택해주세요.' : '지도를 불러온 뒤 위치를 선택해주세요.')
        resetSearch()
        setMapTarget(locations[type])
        setSearchType(type)
    }

    function selectSearchResult(result: SearchResult) {
        if (!searchType) return
        resetSearch()
        setCandidate(result)
        setCandidateMessage('')
        setMapTarget(result)
    }

    function updateConfirmedLocation(type: LocationType, location: Location) {
        clearRoute()
        setLocations((previous) => ({ ...previous, [type]: location }))
        setLocationConfirmation({ type })
    }

    function confirmLocation() {
        if (!searchType || !candidate) return
        updateConfirmedLocation(searchType, candidate)
        cancelSelection()
    }

    function usePositionAsStart() {
        if (locating) return
        if (!navigator.geolocation) {
            setPositionMessage('이 브라우저에서는 현재 위치를 사용할 수 없습니다.')
            return
        }
        const request = ++positionRequest.current
        setLocating(true)
        setPositionMessage('')
        navigator.geolocation.getCurrentPosition((position) => {
            if (request !== positionRequest.current) return
            const { location } = toPositionFix(position)
            updateConfirmedLocation('start', location)
            setMapTarget(location)
            setLocating(false)
        }, (reason) => {
            if (request !== positionRequest.current) return
            setPositionMessage(positionError(reason))
            setLocating(false)
        }, positionOptions)
    }

    function startGuide() {
        const { start, end } = locations
        if (!start || !end || !route) return
        const id = crypto.randomUUID()
        guideId.current = id
        setResumable(null)
        setStorageMessage(saveGuide({ id, savedAt: Date.now(), start, end, route }, true) ? ''
            : '이 기기에는 귀가 상태를 저장할 수 없습니다.')
        setFacilityMap(null)
        setGuiding(true)
    }

    function restoreGuide() {
        const stored = readStoredGuide()
        setResumable(null)
        if (!stored || stored.id !== resumable?.id) {
            setStorageMessage('이전 귀가 안내의 저장 시간이 지났거나 상태가 변경됐습니다.')
            return
        }
        positionRequest.current += 1
        setLocating(false)
        clearRoute()
        cancelSelection()
        guideId.current = stored.id
        setStorageMessage('')
        setLocations({ start: stored.start, end: stored.end })
        setRoute(stored.route)
        setFacilityMap(null)
        setGuiding(true)
    }

    function finishGuide(didArrive: boolean) {
        if (guideId.current) discardGuide(guideId.current)
        guideId.current = null
        setStorageMessage('')
        setGuiding(false)
        setArrived(didArrive)
    }

    if (guiding && route) {
        return <HomeGuide route={route} locations={locations} serviceArea={area} facilityPanel={facilityPanel} onMapReady={setMaps}
            storageMessage={storageMessage} onEnd={() => finishGuide(false)}
            onArrive={() => finishGuide(true)}
            onRouteChange={(result, start) => {
                setRoute(result)
                setLocations((previous) => ({ ...previous, start }))
                const id = guideId.current
                const end = locations.end
                if (id && end && !saveGuide({ id, savedAt: Date.now(), start, end, route: result }, false)) {
                    setStorageMessage('업데이트된 귀가 상태를 이 기기에 저장할 수 없습니다.')
                }
            }} />
    }

    const canStartGuide = !arrived && !!route && (route.lines.length > 0 || !!route.navigation)

    return (

        // 배경은 화면을 채우고 콘텐츠는 패딩을 포함해 최대 480px로 가운데 정렬합니다.
        <main className='min-h-dvh bg-ui-canvas'>
            <div className="mx-auto w-full max-w-[480px] px-4 py-6 sm:px-6">
            

            <header className="mb-4">
                <p className="text-xs font-medium tracking-widest text-ui-muted">당신의 일상에 안심을</p>
                <h1 className="mt-2 text-2xl font-semibold leading-snug text-ui-ink">
                    오늘의 귀갓길, <br />
                    어디로 향하시나요?
                </h1>
            </header>

            {resumable && <section aria-label="귀가 안내 복원" className="mb-5 space-y-3 rounded-2xl bg-ui-surface p-4 text-ui-ink shadow-ui-card">
                <h2 className="font-semibold">이전 귀가 안내를 이어갈까요?</h2>
                <p className="text-sm">목적지 · {resumable.end.name || resumable.end.address}</p>
                <div className="flex flex-wrap gap-2">
                    <button type="button" className="rounded-lg bg-ui-ink px-3 py-2 text-sm font-semibold text-white" onClick={restoreGuide}>이어가기</button>
                    <button type="button" className="rounded-lg bg-ui-soft px-3 py-2 text-sm font-semibold" onClick={() => {
                        discardGuide(resumable.id)
                        setResumable(null)
                    }}>저장된 안내 종료</button>
                </div>
            </section>}
            {storageMessage && <p role="status" className="mb-5 text-sm text-ui-muted">{storageMessage}</p>}

            {/* 화면 상단 카드 컴포넌트*/}
            <LocationCard searchType={searchType} locations={locations} highlightedLocation={locationConfirmation?.type} onSelect={selectLocation} />

            {!searchType && <div className="mt-3">
                <button type="button" onClick={usePositionAsStart} disabled={locating}
                    className="min-h-11 rounded-lg bg-ui-surface px-3 py-2 text-sm font-semibold text-ui-ink disabled:opacity-50">
                    {locating ? '현재 위치 확인 중…' : '현재 위치를 출발지로 사용'}
                </button>
                {positionMessage && <p role="alert" className="mt-2 text-sm text-[#9d3037]">{positionMessage}</p>}
            </div>}

            {searchType && (
                <div className="mt-6">
                    {/* 선택 대상 변경 시 입력 상태도 초기화합니다. */}
                    <LocationSearch key={searchType} searchType={searchType}
                        results={results} searching={searching} message={message} ready={!!maps}
                        onSearch={search} onQueryChange={resetSearch} onSelectResult={selectSearchResult} />
                </div>
            )}

            {searchType && (
                <div className="sticky top-2 z-20 mt-3">
                    <LocationConfirm
                        searchType={searchType}
                        candidate={candidate}
                        message={candidateMessage}
                        onCancel={cancelSelection}
                        onConfirm={confirmLocation}
                    />
                </div>
            )}

            {/* 카카오맵 컴포넌트*/}
            <div className="mt-6">
                <KaKaoMap target={mapTarget} onReady={handleMapReady}
                    searchType={searchType} locations={locations} highlightedLocation={locationConfirmation?.type}
                    initialCityView serviceArea={area} route={route}
                    onCandidateChange={setCandidate} onMessageChange={setCandidateMessage} />
                {area && maps && <p className="mt-2 flex items-center gap-2 text-xs font-medium text-[#244569]">
                    <span aria-hidden="true" className="size-3 rounded-sm border border-[#305787] bg-[#5284be]/20" />
                    서울시 시범 서비스 권역
                </p>}
                {areaFailed && <p className="mt-2 text-xs text-[#244569]">
                    서비스 권역을 불러오지 못했습니다.{' '}
                    <button type="button"
                        className="min-h-11 rounded-lg bg-ui-surface px-3 font-semibold"
                        onClick={() => {
                            setAreaFailed(false)
                            setAreaAttempt((attempt) => attempt + 1)
                        }}>
                        다시 불러오기
                    </button>
                </p>}
            </div>

            {!searchType && <section aria-label="추천 경로" className="mt-5 space-y-3">
                {arrived && <p role="status" className="rounded-xl bg-ui-surface p-4 font-semibold text-ui-ink shadow-ui-card">목적지에 도착했습니다.</p>}
                {routeExample && <p className="text-sm font-semibold text-[#825900]">개발용 예시 경로</p>}
                {routeError && <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-ui-surface p-3 text-sm text-[#9d3037] shadow-ui-card">
                    <p role="alert" className="min-w-0 flex-1 basis-40">{routeError.message}</p>
                    {routeError.retryable && <button type="button"
                        className="min-h-11 shrink-0 rounded-lg bg-ui-soft px-3 font-semibold text-ui-ink"
                        onClick={() => {
                            findRouteButton.current?.focus({ preventScroll: true })
                            void findRoute()
                        }}>
                        다시 시도
                    </button>}
                </div>}
                {route && <div role="status" className="rounded-xl bg-ui-surface p-4 text-ui-ink shadow-ui-card">
                    <p className="font-semibold">{route.lines.length ? '추천 경로' : '일반 도보 경로'} · {route.distanceM.toLocaleString('ko-KR')} m · 약 {route.durationMin}분</p>
                    {route.lines.length ? <ul aria-label="경로 위험도 범례" className="mt-3 flex flex-wrap gap-x-3 gap-y-2 text-xs">
                        {Object.entries(riskStyles).map(([level, { color, label }]) => <li key={level} className="flex items-center gap-1.5">
                            <span aria-hidden="true" className="h-1 w-4 rounded" style={{ backgroundColor: color }} />{label}
                        </li>)}
                        {route.navigation && <li className="flex items-center gap-1.5">
                            <span aria-hidden="true" className="h-1 w-4 rounded" style={{ backgroundColor: unassessedRouteColor }} />위험도 평가 정보 없음
                        </li>}
                    </ul> : <p className="mt-2 text-sm">이 경로의 위험도 평가 데이터가 없습니다.</p>}
                </div>}
                {canStartGuide && <button type="button" disabled={locating} onClick={startGuide}
                    className="w-full rounded-xl bg-ui-ink px-4 py-3 font-semibold text-white disabled:opacity-50">
                    귀가 시작
                </button>}
                {(!locations.start || !locations.end) && <p className="text-sm text-ui-muted">
                    {locations.start ? '도착지를 먼저 설정해주세요.' : locations.end ? '출발지를 먼저 설정해주세요.' : '출발지와 도착지를 먼저 설정해주세요.'}
                </p>}
                <button ref={findRouteButton} type="button" disabled={!locations.start || !locations.end}
                    aria-disabled={loadingRoute || undefined} onClick={findRoute}
                    className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 font-semibold disabled:opacity-50 aria-disabled:cursor-wait ${canStartGuide
                        ? 'bg-ui-surface text-ui-ink'
                        : 'bg-ui-ink text-white'}`}>
                    {loadingRoute && <span aria-hidden="true"
                        className="size-4 shrink-0 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" />}
                    {loadingRoute ? '경로를 찾고 있어요' : route || routeError ? '경로 다시 찾기' : '경로 찾기'}
                </button>
                <span role="status" className="sr-only">{loadingRoute ? '경로를 찾고 있어요' : ''}</span>
            </section>}

            {!searchType && facilityPanel.visible && <div className="mt-4">
                <FacilityDetails panel={facilityPanel} maps={maps} map={facilityMap} />
            </div>}
            </div>
        </main>


        
    )

}

export default MainPage
