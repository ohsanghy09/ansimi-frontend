// 역할: 지도 이동과 중심 주소 조회, 선택 안내 및 후보·확정 마커를 표시합니다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadKakaoMaps } from '../lib/kakaoMaps'
import type { KakaoMaps, MapInstance } from '../lib/kakaoMaps'
import type { Location, LocationType, SelectedLocations } from '../types/location'
import { riskStyles, unassessedRouteColor } from '../lib/routes'
import type { RecommendedRoute, ServiceArea } from '../lib/routes'
import currentLocationIcon from '../assets/icons/current-location.svg'

type KaKaoMapProps = {
  target?: Location | null
  onReady?: (maps: KakaoMaps, map: MapInstance) => void
  searchType?: LocationType | null
  locations?: SelectedLocations
  highlightedLocation?: LocationType
  serviceArea?: ServiceArea | null
  initialCityView?: boolean
  showGuideControls?: boolean
  route?: RecommendedRoute | null
  currentPosition?: Location
  onCandidateChange?: (location: Location | null) => void
  onMessageChange?: (message: string) => void
}

function KaKaoMap({ target, onReady, searchType, locations, highlightedLocation, serviceArea, initialCityView, showGuideControls, route, currentPosition, onCandidateChange, onMessageChange }: KaKaoMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapInstance | null>(null)
  const confirmedMarkerContents = useRef<Partial<Record<LocationType, HTMLSpanElement>>>({})
  const initialAreaFitHandled = useRef(false)
  const [maps, setMaps] = useState<KakaoMaps | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let active = true
    loadKakaoMaps().then((sdk) => {
      if (!active) return
      mapRef.current = new sdk.Map(container, {
        center: new sdk.LatLng(37.5665, 126.978),
        level: initialCityView ? 11 : 2,
      })
      setMaps(sdk)
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : '지도를 불러오지 못했습니다.')
    })
    return () => {
      active = false
      mapRef.current = null
      container.replaceChildren()
    }
  }, [initialCityView])

  useEffect(() => {
    if (maps && mapRef.current) onReady?.(maps, mapRef.current)
  }, [maps, onReady])

  // 검색이나 확정 위치로 이동한 뒤에는 사용자가 핀을 옮길 때까지 해당 위치를 유지합니다.
  useEffect(() => {
    const map = mapRef.current
    if (!maps || !map) return
    if (target) map.setCenter(new maps.LatLng(target.latitude, target.longitude))
    if (!searchType) return
    const geocoder = new maps.services.Geocoder()
    let active = true
    let requestId = 0
    let timer: number | undefined
    let selectedLocation = target
    let interactionCenter: ReturnType<MapInstance['getCenter']> | null = null

    function beginMapInteraction() {
      if (selectedLocation && map) {
        interactionCenter ??= map.getCenter()
      } else {
        invalidate()
      }
    }

    function invalidate() {
      if (selectedLocation && !interactionCenter) return
      requestId += 1
      window.clearTimeout(timer)
      onCandidateChange?.(null)
      onMessageChange?.('지도를 움직여 위치를 맞춰주세요.')
    }

    function lookup() {
      if (!map || !maps) return
      const center = map.getCenter()
      if (selectedLocation) {
        if (!interactionCenter) return
        const centerUnchanged = Math.abs(center.getLat() - interactionCenter.getLat()) < 0.000001
          && Math.abs(center.getLng() - interactionCenter.getLng()) < 0.000001
        interactionCenter = null
        if (centerUnchanged) {
          onCandidateChange?.(selectedLocation)
          onMessageChange?.('')
          return
        }
        selectedLocation = null
      }
      const id = ++requestId
      window.clearTimeout(timer)
      onCandidateChange?.(null)
      onMessageChange?.('주소를 확인하고 있습니다…')
      timer = window.setTimeout(() => {
        if (!active || id !== requestId) return
        requestId += 1
        onMessageChange?.('주소 조회 시간이 초과되었습니다. 지도를 조금 움직여 다시 시도해주세요.')
      }, 10000)
      try {
        geocoder.coord2Address(center.getLng(), center.getLat(), (results, status) => {
          if (!active || id !== requestId) return
          window.clearTimeout(timer)
          const address = results[0]?.road_address?.address_name || results[0]?.address?.address_name
          if (status !== maps.services.Status.OK || !address) {
            onMessageChange?.('주소를 찾지 못했습니다. 다른 위치로 지도를 움직여주세요.')
            return
          }
          onCandidateChange?.({ latitude: center.getLat(), longitude: center.getLng(), address })
          onMessageChange?.('')
        })
      } catch {
        window.clearTimeout(timer)
        onMessageChange?.('주소 조회에 실패했습니다. 지도를 움직여 다시 시도해주세요.')
      }
    }

    maps.event.addListener(map, 'center_changed', invalidate)
    maps.event.addListener(map, 'dragstart', beginMapInteraction)
    maps.event.addListener(map, 'zoom_start', beginMapInteraction)
    maps.event.addListener(map, 'idle', lookup)
    if (!target) lookup()
    return () => {
      active = false
      window.clearTimeout(timer)
      maps.event.removeListener(map, 'center_changed', invalidate)
      maps.event.removeListener(map, 'dragstart', beginMapInteraction)
      maps.event.removeListener(map, 'zoom_start', beginMapInteraction)
      maps.event.removeListener(map, 'idle', lookup)
    }
  }, [maps, target, searchType, onCandidateChange, onMessageChange])

  useEffect(() => {
    const map = mapRef.current
    if (!maps || !map || !locations) return
    const markers = (['start', 'end'] as const).flatMap((type) => {
      const location = locations[type]
      if (!location) return []
      const label = type === 'start' ? '출발' : '도착'
      const content = document.createElement('span')
      content.className = `location-confirmation pointer-events-none relative block whitespace-nowrap rounded-full border-2 border-white px-2.5 py-1 text-xs font-bold shadow-md ${type === 'start'
        ? 'bg-ui-sage text-ui-pin-label after:bg-ui-sage'
        : 'bg-ui-ink text-white after:bg-ui-ink'} after:absolute after:-bottom-1 after:left-1/2 after:size-2 after:-translate-x-1/2 after:rotate-45`
      content.dataset.locationType = type
      content.textContent = label
      content.setAttribute('role', 'img')
      content.setAttribute('aria-label', `${label} ${location.name || location.address}`)
      confirmedMarkerContents.current[type] = content
      return [new maps.CustomOverlay({ map, content,
        position: new maps.LatLng(location.latitude, location.longitude),
        xAnchor: 0.5, yAnchor: 1, zIndex: 4,
      })]
    })
    return () => {
      markers.forEach((marker) => marker.setMap(null))
      confirmedMarkerContents.current = {}
    }
  }, [maps, locations])

  useEffect(() => {
    for (const type of ['start', 'end'] as const) {
      confirmedMarkerContents.current[type]?.toggleAttribute('data-location-highlighted', highlightedLocation === type)
    }
  }, [maps, locations, highlightedLocation])

  useEffect(() => {
    const map = mapRef.current
    if (!maps || !map || !currentPosition) return
    const marker = new maps.Marker({ map,
      position: new maps.LatLng(currentPosition.latitude, currentPosition.longitude),
      image: new maps.MarkerImage(currentLocationIcon, new maps.Size(36, 36), { offset: new maps.Point(18, 18) }),
      title: '현재 위치', zIndex: 3,
    })
    return () => marker.setMap(null)
  }, [maps, currentPosition])

  useEffect(() => {
    const map = mapRef.current
    if (!maps || !map || !serviceArea) return
    const polygons = serviceArea.map((polygon) => new maps.Polygon({
      map,
      path: polygon.map((ring) => ring.map(([lng, lat]) => new maps.LatLng(lat, lng))),
      strokeWeight: 3, strokeColor: '#305787', strokeOpacity: 0.9,
      fillColor: '#5284be', fillOpacity: 0.13, zIndex: 1,
    }))
    return () => polygons.forEach((polygon) => polygon.setMap(null))
  }, [maps, serviceArea])

  const routeDrawing = useMemo(() => {
    if (!maps || !route) return null
    const bounds = new maps.LatLngBounds()
    const paths = route.lines.map(({ level, path }) => ({ path, color: riskStyles[level].color, zIndex: 3 }))
    if (route.navigation) paths.unshift({ path: route.navigation.path, color: unassessedRouteColor, zIndex: 2 })
    const lines = paths.filter(({ path }) => path.length > 0).map(({ path, color, zIndex }) => {
      const points = path.map(([lng, lat]) => new maps.LatLng(lat, lng))
      points.forEach((point) => bounds.extend(point))
      return { path: points, strokeColor: color, zIndex }
    })
    return lines.length ? { bounds, lines } : null
  }, [maps, route])

  const fitRoute = useCallback(() => {
    const map = mapRef.current
    if (!map || !routeDrawing) return
    map.setBounds(routeDrawing.bounds, showGuideControls ? 72 : 32, 32, 32, 32)
  }, [routeDrawing, showGuideControls])

  useEffect(() => {
    const map = mapRef.current
    if (!maps || !map || !routeDrawing) return
    const lines = routeDrawing.lines.map((line) => new maps.Polyline({ ...line, map, strokeWeight: 6, strokeOpacity: 1 }))
    return () => lines.forEach((line) => line.setMap(null))
  }, [maps, routeDrawing])

  useEffect(() => {
    if (!searchType) fitRoute()
  }, [fitRoute, searchType])

  function moveToCurrentPosition() {
    const map = mapRef.current
    if (!maps || !map || !currentPosition) return
    map.jump(new maps.LatLng(currentPosition.latitude, currentPosition.longitude), 3)
  }

  const fitArea = useCallback(() => {
    const map = mapRef.current
    if (!maps || !map || !serviceArea) return
    const bounds = new maps.LatLngBounds()
    for (const [outer] of serviceArea) {
      outer.forEach(([lng, lat]) => bounds.extend(new maps.LatLng(lat, lng)))
    }
    map.setBounds(bounds, 24, 24, 24, 24)
  }, [maps, serviceArea])

  useEffect(() => {
    if (!initialCityView || initialAreaFitHandled.current) return
    function skipInitialAreaFit() {
      initialAreaFitHandled.current = true
    }
    if (searchType || target || route) {
      skipInitialAreaFit()
      return
    }
    const map = mapRef.current
    if (!maps || !map) return
    if (serviceArea) {
      initialAreaFitHandled.current = true
      fitArea()
      return
    }
    maps.event.addListener(map, 'dragstart', skipInitialAreaFit)
    maps.event.addListener(map, 'zoom_start', skipInitialAreaFit)
    return () => {
      maps.event.removeListener(map, 'dragstart', skipInitialAreaFit)
      maps.event.removeListener(map, 'zoom_start', skipInitialAreaFit)
    }
  }, [initialCityView, searchType, target, route, maps, serviceArea, fitArea])

  const guideControlClass = 'group pointer-events-auto inline-flex min-h-11 items-center rounded-lg text-xs font-semibold text-ui-ink shadow-none disabled:cursor-not-allowed'
  const guideControlLabelClass = 'button-surface inline-flex min-h-9 items-center rounded-lg bg-ui-surface px-2.5 group-disabled:bg-ui-soft group-disabled:text-ui-muted'

  return (
    <div className="relative isolate overflow-hidden rounded-lg border-2 border-ui-border shadow-ui-card">
      <div ref={containerRef} data-map-canvas aria-label={showGuideControls ? '귀가 안내 지도' : '위치 선택 지도'} className="h-[50dvh] w-full" />
      {maps && showGuideControls && <div role="group" aria-label="귀가 안내 지도 보기"
        className="pointer-events-none absolute inset-x-2 top-2 z-10 flex flex-wrap justify-end gap-2">
        <button type="button" className={guideControlClass} disabled={!routeDrawing} onClick={fitRoute}>
          <span className={guideControlLabelClass}>전체 경로 보기</span>
        </button>
        <button type="button" className={guideControlClass} disabled={!currentPosition} onClick={moveToCurrentPosition}>
          <span className={guideControlLabelClass}>현재 위치로 이동</span>
        </button>
      </div>}
      {maps && serviceArea && !searchType && (
        <button type="button" onClick={fitArea}
          className={`absolute right-2 z-10 rounded-lg bg-ui-surface px-3 py-2 text-xs font-semibold text-[#244569] ${showGuideControls ? 'bottom-6' : 'top-2'}`}>
          시범 권역 보기
        </button>
      )}
      {!maps && <p role="status" className="absolute inset-0 z-10 flex items-center justify-center bg-ui-canvas p-6 text-center text-sm text-ui-ink">{error || '지도를 불러오고 있습니다…'}</p>}
      {maps && searchType && <>
        <p className="pointer-events-none absolute inset-x-3 top-3 z-10 rounded-xl bg-ui-surface/95 p-3 text-center text-sm font-semibold text-ui-ink shadow-ui-card">
          지도를 움직여 {searchType === 'start' ? '출발' : '도착'} 위치를 선택해주세요.
        </p>
        {/* 마커 끝은 지도 중심에 고정하고 지도만 움직입니다. */}
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full">
          <svg width="40" height="48" viewBox="0 0 40 48" className="drop-shadow-lg">
            <path d="M20 47C16 40 2 27 2 19a18 18 0 1 1 36 0c0 8-14 21-18 28Z"
              className={searchType === 'start' ? 'fill-ui-accent' : 'fill-ui-ink'} stroke="white" strokeWidth="2" />
            <circle cx="20" cy="19" r="6" fill="white" />
          </svg>
        </div>
      </>}
    </div>
  )
}

export default KaKaoMap
