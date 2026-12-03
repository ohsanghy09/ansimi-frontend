// 역할: 출발·도착 선택 버튼과 확정 주소를 표시합니다.
import type { LocationType, SelectedLocations } from '../../types/location'

type LocationCardProps = {
  searchType: LocationType | null
  locations: SelectedLocations
  highlightedLocation?: LocationType
  onSelect: (type: LocationType) => void
}

function LocationCard({ searchType, locations, highlightedLocation, onSelect }: LocationCardProps) {
  return (
    <section aria-label="출발지와 도착지" className="rounded-2xl bg-ui-surface p-4 shadow-sm">
      <div className="space-y-2">
        {(['start', 'end'] as const).map((type) => {
          const location = locations[type]
          return (
            <button key={type} type="button" aria-pressed={searchType === type}
              onClick={() => onSelect(type)}
              data-location-type={type}
              data-location-highlighted={location && highlightedLocation === type ? '' : undefined}
              className={`location-confirmation flex min-h-12 w-full items-center rounded-xl border-2 px-3 py-2 text-left ${searchType === type ? 'border-ui-control bg-ui-sage/25' : 'border-transparent bg-ui-soft'}`}>
              <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${type === 'start' ? 'bg-ui-accent' : 'bg-ui-ink'}`} />
              <span className="ml-2.5 w-14 shrink-0 text-sm font-semibold text-ui-ink">{type === 'start' ? '출발지' : '도착지'}</span>
              <span className={`min-w-0 wrap-break-word text-sm ${location ? 'font-medium text-ui-ink' : 'text-ui-muted'}`}>
                {location?.name || location?.address || '주소 또는 장소 선택'}
                {location?.name && location.name !== location.address && <span className="mt-0.5 block text-xs text-ui-muted">{location.address}</span>}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export default LocationCard
