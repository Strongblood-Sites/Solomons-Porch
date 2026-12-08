"use client";

import { useEffect, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Map as MapLibre, Marker, NavigationControl, type StyleSpecification } from "maplibre-gl";
import { Building2, Church, Map, Orbit } from "lucide-react";
import { formatChurchName } from "./nameFormatting";

// This component owns the MapLibre map itself. The directory page decides
// which church records to pass in; this file turns those records into markers
// and moves the camera when a search or selection asks it to.
type MapChurch = {
  name: string;
  city: string;
  country?: string;
  lat: number;
  lng: number;
  website: string;
  status: string;
  kind?: "church" | "office";
};
type MapStyle = "standard" | "satellite" | "transit";
type MapView = "flat" | "globe";

// MapLibre describes map styles as data: sources provide tiles and layers say
// how to draw them. These objects are similar to configuration dictionaries in
// Python; they are not separate map-rendering algorithms.
const standardStyle: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [
    { id: "background", type: "background", paint: { "background-color": "#c9d0d4" } },
    { id: "osm", type: "raster", source: "osm" },
  ],
};

const satelliteStyle: StyleSpecification = {
  version: 8,
  sources: {
    imagery: {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      attribution: "Tiles © Esri",
    },
  },
  layers: [
    { id: "background", type: "background", paint: { "background-color": "#08090b" } },
    { id: "imagery", type: "raster", source: "imagery" },
  ],
};

const transitStyle: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
    rail: {
      type: "raster",
      tiles: ["https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "Rail overlay © OpenRailwayMap contributors",
    },
  },
  layers: [
    { id: "background", type: "background", paint: { "background-color": "#c9d0d4" } },
    {
      id: "osm",
      type: "raster",
      source: "osm",
      paint: { "raster-saturation": -0.35, "raster-brightness-max": 0.92 },
    },
    { id: "rail", type: "raster", source: "rail" },
  ],
};

const mapStyles: Record<MapStyle, StyleSpecification> = {
  standard: standardStyle,
  satellite: satelliteStyle,
  transit: transitStyle,
};
const churchMarkerIcon = renderToStaticMarkup(
  <Church size={17} strokeWidth={2.25} aria-hidden="true" />,
);
const officeMarkerIcon = renderToStaticMarkup(
  <Building2 size={16} strokeWidth={2.25} aria-hidden="true" />,
);

export default function InteractiveMap({
  churches,
  focus,
  onSelect,
}: {
  churches: MapChurch[];
  focus?: {
    lat: number;
    lng: number;
    zoom: number;
    token: number;
    church?: MapChurch;
  } | null;
  onSelect?: (church: MapChurch) => void;
}) {
  // Refs keep handles to things that are not ordinary display data: the map,
  // its HTML container, and the markers. Unlike state, changing a ref does not
  // make React redraw the component.
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const markersRef = useRef<Marker[]>([]);
  // The map initializes once, so refs let its event handlers see the latest
  // props. This avoids recreating the entire map just because a result changed.
  const churchesRef = useRef(churches);
  const onSelectRef = useRef(onSelect);
  const viewRef = useRef<MapView>("flat");
  const [active, setActive] = useState<MapChurch | null>(null);
  const [mapStyle, setMapStyle] = useState<MapStyle>("standard");
  const [mapView, setMapView] = useState<MapView>("flat");
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    churchesRef.current = churches;
  }, [churches]);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    // Create the map once when this component appears, then remove it when the
    // component goes away. This effect is like setup/cleanup for a C++ object.
    let map: MapLibre;
    try {
      map = new MapLibre({
        container: containerRef.current,
        style: mapStyles.standard,
        center: [-38, 43],
        zoom: 1.55,
        minZoom: 1,
        maxZoom: 16,
        attributionControl: true,
        dragRotate: true,
        touchZoomRotate: true,
      });
    } catch {
      setMapError(true);
      return;
    }
    mapRef.current = map;
    map.addControl(new NavigationControl({ visualizePitch: true }), "bottom-right");

    // A marker is a small HTML button placed at a church's latitude/longitude.
    // Its click handler both opens details and tells the parent page what was chosen.
    const addMarkers = () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = churchesRef.current.map((church) => {
        const button = document.createElement("button");
        const icon = document.createElement("span");
        button.type = "button";
        button.className = `directory-map-marker ${church.kind === "office" ? "is-office" : "is-church"}`;
        button.setAttribute("aria-label", `${formatChurchName(church.name)}, ${church.city}`);
        button.title = `${formatChurchName(church.name)} — ${church.city}`;
        icon.innerHTML = church.kind === "office" ? officeMarkerIcon : churchMarkerIcon;
        button.appendChild(icon);
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          setActive(church);
          onSelectRef.current?.(church);
        });
        return new Marker({ element: button, anchor: "bottom" })
          .setLngLat([church.lng, church.lat])
          .addTo(map);
      });
    };

    addMarkers();
    const showDirectoryMarkers = () => {
      if (!map.isStyleLoaded()) return;
      map.setProjection({ type: viewRef.current === "globe" ? "globe" : "mercator" });
      setReady(true);
    };
    map.on("style.load", showDirectoryMarkers);
    map.on("load", showDirectoryMarkers);
    if (map.isStyleLoaded()) showDirectoryMarkers();
    map.on("dragstart", () => {
      map.getCanvas().style.cursor = "grabbing";
    });
    map.on("dragend", () => {
      map.getCanvas().style.cursor = "grab";
    });
    // Cleanup matters in React: remove old markers and the map so revisiting
    // the page does not leave duplicate maps behind.
    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    // Refresh markers when the parent changes the map list. A ZIP search passes
    // the closest three; a normal directory view can pass all visible churches.
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = churches.map((church) => {
      const button = document.createElement("button");
      const icon = document.createElement("span");
      button.type = "button";
      button.className = `directory-map-marker ${church.kind === "office" ? "is-office" : "is-church"}`;
      button.setAttribute("aria-label", `${formatChurchName(church.name)}, ${church.city}`);
      button.title = `${formatChurchName(church.name)} — ${church.city}`;
      icon.innerHTML = church.kind === "office" ? officeMarkerIcon : churchMarkerIcon;
      button.appendChild(icon);
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        setActive(church);
        onSelectRef.current?.(church);
      });
      return new Marker({ element: button, anchor: "bottom" })
        .setLngLat([church.lng, church.lat])
        .addTo(map);
    });
  }, [churches]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focus) return;
    // `flyTo` animates the camera. Coordinates are passed as [longitude, latitude]
    // because that is MapLibre's order, even though our records store lat first.
    map.flyTo({ center: [focus.lng, focus.lat], zoom: focus.zoom, duration: 900 });
    setActive(focus.church ?? null);
  }, [focus, ready]);

  // Switching styles reloads map tiles, so mark the map as loading until the
  // new style fires its load event.
  const changeStyle = (nextStyle: MapStyle) => {
    setMapStyle(nextStyle);
    setReady(false);
    mapRef.current?.setStyle(mapStyles[nextStyle]);
  };

  // Flat/globe changes the map projection. The globe starts farther out so it
  // shows the full Earth instead of looking at the surface too closely.
  const changeView = (nextView: MapView) => {
    const map = mapRef.current;
    viewRef.current = nextView;
    setMapView(nextView);
    map?.setProjection({ type: nextView === "globe" ? "globe" : "mercator" });
    if (nextView === "globe" && map && map.getZoom() > 5) map.easeTo({ zoom: 2.4, duration: 900 });
  };

  return (
    <div
      className="interactive-map interactive-map--maplibre"
      aria-label="Interactive directory map. Switch between a flat map and a movable 3-D globe, drag to move, and use the controls to zoom."
    >
      <div ref={containerRef} className="interactive-map__canvas" />
      {!mapError && (
        <div className="interactive-map__mode-panel">
          <div className="interactive-map__style-switch" role="group" aria-label="Map style">
            {(["standard", "satellite", "transit"] as MapStyle[]).map((style) => (
              <button
                type="button"
                key={style}
                className={mapStyle === style ? "is-active" : ""}
                aria-pressed={mapStyle === style}
                onClick={() => changeStyle(style)}
              >
                {style[0].toUpperCase() + style.slice(1)}
              </button>
            ))}
          </div>
          <div className="interactive-map__view-switch" role="group" aria-label="Map view">
            <button
              type="button"
              className={mapView === "flat" ? "is-active" : ""}
              aria-pressed={mapView === "flat"}
              onClick={() => changeView("flat")}
            >
              <Map size={17} aria-hidden="true" /> Flat map
            </button>
            <button
              type="button"
              className={mapView === "globe" ? "is-active" : ""}
              aria-pressed={mapView === "globe"}
              onClick={() => changeView("globe")}
            >
              <Orbit size={18} aria-hidden="true" /> 3-D globe
            </button>
          </div>
        </div>
      )}
      {mapError ? (
        <div className="interactive-map__loading" role="status">
          The map is unavailable in this browser. Use the directory results to find a church.
        </div>
      ) : (
        !ready && <div className="interactive-map__loading">Loading map…</div>
      )}
      {active && (
        <div className="interactive-map__popup">
          <button type="button" aria-label="Close church details" onClick={() => setActive(null)}>
            ×
          </button>
          <strong>{formatChurchName(active.name)}</strong>
          <span>
            {active.city}
            {active.country ? `, ${active.country}` : ""}
          </span>
          {active.kind === "office" && (
            <span className="interactive-map__status is-office">
              <Building2 size={15} aria-hidden="true" />
              Voice of God Recordings office
            </span>
          )}
          <a
            href={active.website}
            target={active.website.startsWith("http") ? "_blank" : undefined}
            rel="noreferrer"
          >
            {active.kind === "office" ? "VGR information" : "View church"} →
          </a>
        </div>
      )}
      {!mapError && (
        <div className="interactive-map__help">
          {mapView === "globe" ? (
            <>
              <Orbit size={15} aria-hidden="true" /> Drag to rotate the globe
            </>
          ) : (
            <>
              <Church size={15} aria-hidden="true" /> Drag to move · Scroll to zoom
            </>
          )}
        </div>
      )}
    </div>
  );
}
