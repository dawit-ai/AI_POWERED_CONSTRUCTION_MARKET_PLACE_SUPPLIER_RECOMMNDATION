import { useEffect, useState } from 'react'
import {
  APIProvider,
  AdvancedMarker,
  Map,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps'

interface MapPickerProps {
  latitude: number
  longitude: number
  onChange: (latitude: number, longitude: number) => void
  height?: string
}

const ADDIS_ABABA = { lat: 9.03, lng: 38.74 }

function RecenterMap({ latitude, longitude }: { latitude: number; longitude: number }) {
  const map = useMap()

  useEffect(() => {
    map.panTo({ lat: latitude, lng: longitude })
  }, [latitude, longitude, map])

  return null
}

export function MapPicker({ latitude, longitude, onChange, height = '20rem' }: MapPickerProps) {
  const [loadError, setLoadError] = useState(false)
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_DEMO_KEY ??
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY) as string | undefined

  if (!apiKey) {
    return (
      <div className="flex h-80 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        Google Maps Demo Key is missing. Add VITE_GOOGLE_MAPS_DEMO_KEY to the root .env.local file.
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex h-80 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-center text-sm text-destructive">
        Google Maps could not load. Check the Demo Key restrictions or the daily Demo Key quota.
      </div>
    )
  }

  const hasPosition =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    !(latitude === 0 && longitude === 0)
  const position = hasPosition ? { lat: latitude, lng: longitude } : ADDIS_ABABA

  return (
    <div className="overflow-hidden rounded-xl border border-border" style={{ height }}>
      <APIProvider
        apiKey={apiKey}
        libraries={['marker']}
        region="ET"
        language="en"
        onError={() => setLoadError(true)}
      >
        <Map
          mapId="DEMO_MAP_ID"
          defaultCenter={position}
          defaultZoom={14}
          style={{ height: '100%', width: '100%' }}
          gestureHandling="greedy"
          disableDefaultUI={false}
          onClick={(event) => {
            const latLng = event.detail.latLng
            if (latLng) {
              onChange(latLng.lat, latLng.lng)
            }
          }}
        >
          <RecenterMap latitude={position.lat} longitude={position.lng} />
          {hasPosition && (
            <AdvancedMarker position={position} title="Selected location">
              <Pin background="#d97706" borderColor="#fff7ed" glyphColor="#fff7ed" />
            </AdvancedMarker>
          )}
        </Map>
      </APIProvider>
    </div>
  )
}
